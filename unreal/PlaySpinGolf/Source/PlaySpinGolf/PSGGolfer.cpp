#include "PSGGolfer.h"
#include "Components/StaticMeshComponent.h"
#include "Components/PrimitiveComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Dom/JsonObject.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "UObject/ConstructorHelpers.h"

using namespace PSG;
using namespace PSGTiming;

namespace
{
	// running round totals survive level changes (one level per hole)
	int32 GRoundStrokes = 0, GRoundPar = 0;
	constexpr double PullFull = 320.0;   // mouse counts for a full backswing
	constexpr double FaceScale = 140.0;  // mouse counts sideways at impact for a fully open/closed face
	// objects the ball has already hit this shot (it falls through them afterwards)
	TArray<TWeakObjectPtr<UPrimitiveComponent>> HitThisShot;
	double GTempC = 20;

	bool IsTerrain(const UPrimitiveComponent* C)
	{
		const UStaticMeshComponent* S = Cast<UStaticMeshComponent>(C);
		if (!S || !S->GetStaticMesh()) return false;
		const FString N = S->GetStaticMesh()->GetName();
		return N.Contains(TEXT("Terrain"));
	}
	bool IsWater(const UPrimitiveComponent* C)
	{
		const UStaticMeshComponent* S = Cast<UStaticMeshComponent>(C);
		return S && S->GetStaticMesh() && S->GetStaticMesh()->GetName().Contains(TEXT("Water"));
	}
}

APSGGolfer::APSGGolfer()
{
	PrimaryActorTick.bCanEverTick = true;
	Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	RootComponent = Root;
	BallMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Ball"));
	BallMesh->SetupAttachment(Root);
	BallMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	BallMesh->SetUsingAbsoluteLocation(true);
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Sphere(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	if (Sphere.Succeeded()) BallMesh->SetStaticMesh(Sphere.Object);
	BallMesh->SetWorldScale3D(FVector(0.06));
	Arm = CreateDefaultSubobject<USpringArmComponent>(TEXT("Arm"));
	Arm->SetupAttachment(Root);
	Arm->SetUsingAbsoluteRotation(true);
	Arm->SetUsingAbsoluteLocation(true);
	Arm->bDoCollisionTest = false;
	Arm->TargetArmLength = CamDist;
	Cam = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	Cam->SetupAttachment(Arm);
	Cam->SetFieldOfView(70);
	AutoPossessPlayer = EAutoReceiveInput::Player0;
}

void APSGGolfer::BeginPlay()
{
	Super::BeginPlay();
	FString Map = UGameplayStatics::GetCurrentLevelName(this, true);
	Map.RemoveFromStart(TEXT("UEDPIE_0_"));
	FString Num = Map; Num.RemoveFromStart(TEXT("Hole"));
	HoleNum = FMath::Max(1, FCString::Atoi(*Num));
	if (HoleNum == 1) { GRoundStrokes = 0; GRoundPar = 0; }
	TotalStrokes = GRoundStrokes; TotalPar = GRoundPar;
	LoadHoleData();
	for (TActorIterator<AActor> It(GetWorld()); It; ++It)
	{
		TArray<UPrimitiveComponent*> Prims; It->GetComponents<UPrimitiveComponent>(Prims);
		for (UPrimitiveComponent* P : Prims) if (IsTerrain(P)) TerrainComps.Add(P);
	}
	if (TerrainComps.Num() == 0) Say(TEXT("No terrain mesh found in this level"));
	const FVector Start = ToYards(GetActorLocation());
	double Gz; FVector N;
	Ball.P = FVector(Start.X, Start.Y, GroundAt(Start.X, Start.Y, Gz, N) ? Gz : Start.Z - 1.3);
	AimDeg = FMath::RadiansToDegrees(FMath::Atan2(Pin.X - Ball.P.X, Pin.Y - Ball.P.Y));
	CamYaw = AimDeg;
	ClubIdx = 0; AutoClub();
	// conditions for this hole: wind up to 16 mph from any direction, 8-32 C, firmness 0.85-1.2
	{
		FRandomStream Rs((int32)(FDateTime::Now().GetTicks() % 100000) + HoleNum * 7919);
		const double Mph = FMath::Square(Rs.FRand()) * 16.0, Dir = Rs.FRandRange(0, 360);
		GWind = FVector2D(FMath::Sin(FMath::DegreesToRadians(Dir)), FMath::Cos(FMath::DegreesToRadians(Dir))) * (Mph * 0.48889);
		GTempC = Rs.FRandRange(8, 32);
		GAir = AirDensity(GTempC, 0);
		GFirm = Rs.FRandRange(0.85, 1.2);
	}
	Arm->bDoCollisionTest = true;   // keep the camera out of trees
	Arm->ProbeSize = 15.f;
	Arm->bEnableCameraLag = true; Arm->CameraLagSpeed = 12.f; Arm->CameraLagMaxDistance = 2500.f;
	Arm->bEnableCameraRotationLag = true; Arm->CameraRotationLagSpeed = 7.f;
	if (APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		PC->SetInputMode(FInputModeGameOnly());
		PC->bShowMouseCursor = false;
	}
	HoleYards = FMath::RoundToInt(DistToPinYd());
	IntroTime = IntroLen;   // the HUD shows the hole card while the camera drops from a high view behind the tee
	PlaceVisuals();
}

void APSGGolfer::LoadHoleData()
{
	const FString Dir = FPaths::Combine(FPaths::ProjectDir(), TEXT("Import"));
	FString Json;
	if (FFileHelper::LoadFileToString(Json, *FPaths::Combine(Dir, TEXT("holes.json"))))
	{
		TSharedPtr<FJsonObject> Obj;
		if (FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Json), Obj) && Obj.IsValid())
		{
			for (const TSharedPtr<FJsonValue>& V : Obj->GetArrayField(TEXT("holes")))
			{
				const TSharedPtr<FJsonObject> H = V->AsObject();
				if (H->GetIntegerField(TEXT("n")) != HoleNum) continue;
				Par = H->GetIntegerField(TEXT("par"));
				const TArray<TSharedPtr<FJsonValue>>& P = H->GetArrayField(TEXT("pin"));
				Pin = FVector2D(P[0]->AsNumber() / 0.9144, P[1]->AsNumber() / 0.9144); // metres -> yards
			}
		}
	}
	TArray<FString> Lines;
	if (FFileHelper::LoadFileToStringArray(Lines, *FPaths::Combine(Dir, FString::Printf(TEXT("PSG_Hole%d_surface.txt"), HoleNum))) && Lines.Num() > 1)
	{
		TArray<FString> Hd; Lines[0].ParseIntoArrayWS(Hd);
		if (Hd.Num() >= 5)
		{
			SurfX0 = FCString::Atod(*Hd[0]); SurfY0 = FCString::Atod(*Hd[1]); SurfSt = FCString::Atod(*Hd[2]);
			SurfNx = FCString::Atoi(*Hd[3]); SurfNy = FCString::Atoi(*Hd[4]);
			Surf.SetNumZeroed(SurfNx * SurfNy);
			for (int32 J = 0; J < SurfNy && J + 1 < Lines.Num(); J++)
			{
				const FString& L = Lines[J + 1];
				for (int32 I = 0; I < SurfNx && I < L.Len(); I++) Surf[J * SurfNx + I] = (uint8)(L[I] - TEXT('0'));
			}
			// deep rough: rough more than ~6 yards from any short grass, sand or water (the first cut stays playable)
			const int32 Rc = FMath::Max(1, FMath::RoundToInt(6.0 / FMath::Max(0.25, SurfSt)));
			TArray<uint8> Out = Surf;
			for (int32 J = 0; J < SurfNy; J++) for (int32 I = 0; I < SurfNx; I++)
			{
				if (Surf[J * SurfNx + I] != 0) continue;
				bool bNear = false;
				for (int32 Dj = -Rc; Dj <= Rc && !bNear; Dj++) for (int32 Di = -Rc; Di <= Rc; Di++)
				{
					const int32 X = I + Di, Y = J + Dj;
					if (X < 0 || Y < 0 || X >= SurfNx || Y >= SurfNy || Di * Di + Dj * Dj > Rc * Rc) continue;
					if (Surf[Y * SurfNx + X] != 0) { bNear = true; break; }
				}
				if (!bNear) Out[J * SurfNx + I] = (uint8)ESurf::DeepRough;
			}
			Surf = MoveTemp(Out);
		}
	}
}

ESurf APSGGolfer::SurfAt(double X, double Y) const
{
	if (SurfNx == 0) return ESurf::Fairway;
	const int32 I = FMath::RoundToInt((X - SurfX0) / SurfSt), J = FMath::RoundToInt((Y - SurfY0) / SurfSt);
	if (I < 0 || J < 0 || I >= SurfNx || J >= SurfNy) return ESurf::Out;
	const uint8 V = Surf[J * SurfNx + I];
	return V == (uint8)ESurf::DeepRough ? ESurf::DeepRough : (ESurf)FMath::Min<uint8>(V, 6);
}
ESurf APSGGolfer::LieSurf() const { return SurfAt(Ball.P.X, Ball.P.Y); }
double APSGGolfer::DistToPinYd() const { return FVector2D::Distance(FVector2D(Ball.P.X, Ball.P.Y), Pin); }
bool APSGGolfer::HasNextHole() const
{
	return FPaths::FileExists(FPaths::Combine(FPaths::ProjectDir(), TEXT("Import"), FString::Printf(TEXT("PSG_Hole%d.glb"), HoleNum + 1)));
}

FVector APSGGolfer::PinWorld() const
{
	double Gz; FVector N;
	return ToWorld(FVector(Pin.X, Pin.Y, GroundAt(Pin.X, Pin.Y, Gz, N) ? Gz : Ball.P.Z));
}

bool APSGGolfer::AimTargetWorld(FVector& Out, double& OutYd) const
{
	const FClub& C = Clubs()[ClubIdx];
	OutYd = C.bPutter ? DistToPinYd() : FMath::Min(C.Carry, DistToPinYd() + 15);
	const double R = FMath::DegreesToRadians(AimDeg);
	const double X = Ball.P.X + FMath::Sin(R) * OutYd, Y = Ball.P.Y + FMath::Cos(R) * OutYd;
	double Gz; FVector N;
	if (!GroundAt(X, Y, Gz, N)) return false;
	Out = ToWorld(FVector(X, Y, Gz)); return true;
}

bool APSGGolfer::GroundAt(double X, double Y, double& OutZ, FVector& OutN) const
{
	const FVector A = ToWorld(FVector(X, Y, 400)), B = ToWorld(FVector(X, Y, -400));
	FCollisionQueryParams Q(SCENE_QUERY_STAT(PSGGround), true, this);
	FHitResult Best; bool bHit = false;
	for (const TWeakObjectPtr<UPrimitiveComponent>& C : TerrainComps)
	{
		FHitResult H;
		if (C.IsValid() && C->LineTraceComponent(H, A, B, Q) && (!bHit || H.ImpactPoint.Z > Best.ImpactPoint.Z)) { Best = H; bHit = true; }
	}
	if (!bHit) return false;
	OutZ = Best.ImpactPoint.Z / YardCm;
	const FVector Nw = Best.ImpactNormal;
	OutN = FVector(Nw.X, -Nw.Y, Nw.Z).GetSafeNormal();
	if (OutN.Z < 0.2) OutN = FVector(0, 0, 1);
	return true;
}

void APSGGolfer::AutoClub()
{
	const TArray<FClub>& C = Clubs();
	const ESurf Lie = LieSurf();
	if (Lie == ESurf::Green) { ClubIdx = C.Num() - 1; return; }
	// the shortest club that still carries the distance (allowing for wind along the line)
	const double R = FMath::DegreesToRadians(AimDeg);
	const double Along = GWind.X * FMath::Sin(R) + GWind.Y * FMath::Cos(R); // yd/s, + = helping
	const double D = DistToPinYd() * (1 - 0.012 * Along / 0.48889);
	ClubIdx = 0;
	for (int32 i = 0; i < C.Num() - 1; i++) if (C[i].Carry >= D * 0.97) ClubIdx = i;
	if ((Lie == ESurf::Sand || Lie == ESurf::DeepRough) && D < 40) ClubIdx = ClubIndex(TEXT("SW"));
	if (Lie == ESurf::DeepRough && C[ClubIdx].Loft < 19) ClubIdx = ClubIndex(TEXT("6I")); // no woods or long irons out of deep rough
	if (Lie == ESurf::Sand && C[ClubIdx].Loft < 21) ClubIdx = ClubIndex(TEXT("7I"));
}

void APSGGolfer::ResetToBall()
{
	State = EPSGState::Aim; SwingPower = SwingPeak = 0;
	AimDeg = FMath::RadiansToDegrees(FMath::Atan2(Pin.X - Ball.P.X, Pin.Y - Ball.P.Y));
	AutoClub();
}

void APSGGolfer::Tick(float Dt)
{
	Super::Tick(Dt);
	MessageTime = FMath::Max(0.0, MessageTime - Dt);
	IntroTime = FMath::Max(0.0, IntroTime - Dt);
	APlayerController* PC = Cast<APlayerController>(GetController());
	if (!PC) return;
	if (PC->WasInputKeyJustPressed(EKeys::H)) bShowHelp = !bShowHelp;
	if (PC->WasInputKeyJustPressed(EKeys::Tab)) bShowMonitor = !bShowMonitor;
	switch (State)
	{
	case EPSGState::Result:
		// hold on the ball for a moment so the shot registers, then ease back to address (a click skips the wait)
		ResultTime -= Dt;
		if (ResultTime <= 0 || PC->WasInputKeyJustPressed(EKeys::LeftMouseButton) || PC->WasInputKeyJustPressed(EKeys::SpaceBar)) ResetToBall();
		break;
	case EPSGState::Aim: TickAim(Dt); break;
	case EPSGState::Swing: TickSwing(Dt); break;
	case EPSGState::Flight: TickFlight(Dt); break;
	case EPSGState::Holed:
	case EPSGState::Finished:
		if (PC->WasInputKeyJustPressed(EKeys::Enter) || PC->WasInputKeyJustPressed(EKeys::SpaceBar))
		{
			if (HasNextHole()) UGameplayStatics::OpenLevel(this, FName(*FString::Printf(TEXT("Hole%d"), HoleNum + 1)));
			else { GRoundStrokes = 0; GRoundPar = 0; UGameplayStatics::OpenLevel(this, FName(TEXT("Hole1"))); }
		}
		break;
	}
	PlaceVisuals();
}

void APSGGolfer::TickAim(float Dt)
{
	APlayerController* PC = Cast<APlayerController>(GetController());
	const double Fast = PC->IsInputKeyDown(EKeys::LeftShift) ? 3 : 1;
	if (PC->IsInputKeyDown(EKeys::A) || PC->IsInputKeyDown(EKeys::Left)) AimDeg -= 20 * Fast * Dt;
	if (PC->IsInputKeyDown(EKeys::D) || PC->IsInputKeyDown(EKeys::Right)) AimDeg += 20 * Fast * Dt;
	const int32 NC = Clubs().Num();
	if (PC->WasInputKeyJustPressed(EKeys::E) || PC->WasInputKeyJustPressed(EKeys::MouseScrollDown) || PC->WasInputKeyJustPressed(EKeys::Down)) ClubIdx = FMath::Min(NC - 1, ClubIdx + 1);
	if (PC->WasInputKeyJustPressed(EKeys::Q) || PC->WasInputKeyJustPressed(EKeys::MouseScrollUp) || PC->WasInputKeyJustPressed(EKeys::Up)) ClubIdx = FMath::Max(0, ClubIdx - 1);
	if (PC->WasInputKeyJustPressed(EKeys::Z)) Shape = FMath::Max(-1.0, Shape - 0.25);
	if (PC->WasInputKeyJustPressed(EKeys::C)) Shape = FMath::Min(1.0, Shape + 0.25);
	if (PC->WasInputKeyJustPressed(EKeys::X)) Shape = 0;
	if (PC->WasInputKeyJustPressed(EKeys::R)) SpinIntent = FMath::Min(1.0, SpinIntent + 0.5);
	if (PC->WasInputKeyJustPressed(EKeys::F)) SpinIntent = FMath::Max(-1.0, SpinIntent - 0.5);
#if WITH_EDITOR
	// testing (editor builds only): P drops the ball on the green about 9 yards from the pin, O on the fairway about 40 yards out
	if (PC->WasInputKeyJustPressed(EKeys::P) || PC->WasInputKeyJustPressed(EKeys::O))
	{
		const bool bGreen = PC->WasInputKeyJustPressed(EKeys::P);
		const double Want = bGreen ? 9 : 40; double Best = 1e9; FVector2D BestP = Pin;
		for (int32 J = 0; J < SurfNy; J++) for (int32 I = 0; I < SurfNx; I++)
		{
			const ESurf Sf = (ESurf)Surf[J * SurfNx + I];
			if (bGreen ? Sf != ESurf::Green : Sf != ESurf::Fairway) continue;
			const FVector2D P(SurfX0 + I * SurfSt, SurfY0 + J * SurfSt);
			const double E = FMath::Abs(FVector2D::Distance(P, Pin) - Want) + (P.Y > Pin.Y ? 3 : 0);
			if (E < Best) { Best = E; BestP = P; }
		}
		double Gz; FVector N;
		Ball = FBall(); Ball.P = FVector(BestP.X, BestP.Y, GroundAt(BestP.X, BestP.Y, Gz, N) ? Gz : Ball.P.Z);
		ResetToBall(); CamYaw = AimDeg;
		Say(FString::Printf(TEXT("Test: ball moved to the %s, %.0f yd from the pin"), bGreen ? TEXT("green") : TEXT("fairway"), DistToPinYd()));
	}
#endif
	if (PC->WasInputKeyJustPressed(EKeys::LeftMouseButton) && IntroTime < IntroLen - 0.6)
	{
		IntroTime = FMath::Min(IntroTime, 0.4);
		State = EPSGState::Swing; SwingY = SwingX = 0; SwingPeak = 0; TopX = 0; DownPts.Reset();
		BackStartT = GetWorld()->GetTimeSeconds(); TopT = BackStartT;
	}
	CamYaw = FMath::FInterpTo(CamYaw, AimDeg, Dt, 5);
}

void APSGGolfer::TickSwing(float Dt)
{
	APlayerController* PC = Cast<APlayerController>(GetController());
	float Mx = 0, My = 0; PC->GetInputMouseDelta(Mx, My);
	if (!PC->IsInputKeyDown(EKeys::LeftMouseButton)) { State = EPSGState::Aim; SwingPower = 0; Say(TEXT("Swing cancelled")); return; }
	const double T = GetWorld()->GetTimeSeconds();
	// Unreal scales raw mouse movement by about 0.07; convert back to screen pixels so the swing distances below are pixels
	SwingY += -My * 14.0; SwingX += Mx * 14.0;    // mouse down = backswing (positive SwingY)
	if (SwingY > SwingPeak) { SwingPeak = SwingY; TopT = T; TopX = SwingX; DownPts.Reset(); }
	else DownPts.Add(FVector2D(SwingX, SwingY));
	SwingPower = FMath::Clamp(SwingPeak / PullFull, 0.0, 1.0);
	if (SwingPeak > PullFull * 0.04 && SwingY <= 0)
	{
		// impact: face from where the forward stroke crosses the start line, path from the flick direction through it,
		// strike point from how far the forward stroke wandered off a straight line, tempo from back vs forward time
		const double Face = FMath::Clamp((SwingX - TopX * 0.5) / FaceScale, -1.0, 1.0);
		double Path = 0, Dev = 0;
		if (DownPts.Num() > 2)
		{
			const FVector2D Tail = DownPts[FMath::Max(0, DownPts.Num() - 1 - FMath::Max(2, DownPts.Num() * 2 / 5))];
			Path = FMath::Clamp(FMath::RadiansToDegrees(FMath::Atan2(SwingX - Tail.X, FMath::Max(4.0, Tail.Y))) * 0.3, -8.0, 8.0);
			for (const FVector2D& Pt : DownPts) { const double F = FMath::Clamp(1 - Pt.Y / FMath::Max(1.0, SwingPeak), 0.0, 1.0); Dev += Pt.X - (TopX + (SwingX - TopX) * F); }
			Dev /= DownPts.Num();
		}
		const double Back = FMath::Max(0.05, TopT - BackStartT), Down = FMath::Max(0.02, T - TopT);
		const double Ratio = Down / Back; // about 1/3 is on tempo
		const double Tempo = FMath::Clamp(1 - FMath::Abs(Ratio - 0.33) * 1.4, 0.0, 1.0);
		LastStrike = Ratio < 0.18 ? TEXT("Quick") : Ratio > 0.6 ? TEXT("Slow") : TEXT("On tempo");
		HitShot(SwingPower, Face, Tempo, Path, FMath::Clamp(Dev / 50.0, -1.0, 1.0));
	}
}

void APSGGolfer::HitShot(double Power, double FaceErr, double Tempo, double Path, double OffH)
{
	const FClub& Club = Clubs()[ClubIdx];
	FSwing Sw; Sw.Power = Power; Sw.FaceErr = FaceErr; Sw.Tempo = Tempo; Sw.Path = Path; Sw.OffH = OffH; Sw.Shape = Shape; Sw.Back = SpinIntent;
	const ESurf Lie = LieSurf();
	if (!Club.bPutter && Lie != ESurf::Tee)
	{
		double Gz; FVector N;
		if (GroundAt(Ball.P.X, Ball.P.Y, Gz, N))
		{
			const double R = FMath::DegreesToRadians(AimDeg), Ax = FMath::Sin(R), Ay = FMath::Cos(R);
			const double Gx = -N.X / N.Z, Gy = -N.Y / N.Z;
			Sw.SlopeAlong = FMath::RadiansToDegrees(FMath::Atan(Gx * Ax + Gy * Ay));
			Sw.SlopeTilt = FMath::RadiansToDegrees(FMath::Atan(Gx * Ay - Gy * Ax));
		}
	}
	ShotStart = Ball.P;
	Ball = Launch(Club, Lie == ESurf::Out ? ESurf::Rough : Lie, Sw, AimDeg, Ball.P, LastImpact);
	bHaveShot = true; bCarryDone = Club.bPutter; LastCarry = 0; LastTotal = 0;
	Strokes++; FlightTime = 0; Accum = 0; HitThisShot.Reset();
	Trail.Reset(); Trail.Add(ToWorld(Ball.P)); bShowHelp = false;
	State = EPSGState::Flight;
}

void APSGGolfer::TickFlight(float Dt)
{
	constexpr double Step = 1.0 / 120.0;
	Accum += FMath::Min<double>(Dt, 0.1);
	FlightTime += Dt;
	if (!Ball.bRoll && (Trail.Num() == 0 || FVector::Dist(Trail.Last(), ToWorld(Ball.P)) > 150)) Trail.Add(ToWorld(Ball.P));
	// the camera swings round to follow the ball's direction of travel, so hooks and slices read clearly
	if (FVector2D(Ball.V.X, Ball.V.Y).Size() > 4) CamYaw = FMath::FInterpTo(CamYaw, FMath::RadiansToDegrees(FMath::Atan2(Ball.V.X, Ball.V.Y)), Dt, 1.2);
	while (Accum >= Step && State == EPSGState::Flight)
	{
		Accum -= Step;
		if (!Ball.bRoll)
		{
			const FVector Prev = Ball.P;
			AirStep(Ball, Step, GWind);
			// trees and other objects in the way: knock the ball down
			FHitResult H; FCollisionQueryParams Q(SCENE_QUERY_STAT(PSGFlight), true, this);
			for (const TWeakObjectPtr<UPrimitiveComponent>& C : TerrainComps) if (C.IsValid()) Q.AddIgnoredComponent(C.Get());
			for (const TWeakObjectPtr<UPrimitiveComponent>& C : HitThisShot) if (C.IsValid()) Q.AddIgnoredComponent(C.Get());
			if (GetWorld()->LineTraceSingleByChannel(H, ToWorld(Prev), ToWorld(Ball.P), ECC_Visibility, Q) && !IsWater(H.GetComponent()))
			{
				// a tree (or the flag) knocks the ball down; it then falls through that object instead of hitting it again
				const FVector N(H.ImpactNormal.X, -H.ImpactNormal.Y, H.ImpactNormal.Z);
				Ball.V = (Ball.V - 2 * FVector::DotProduct(Ball.V, N) * N) * 0.25;
				Ball.W *= 0.3; Ball.P = Prev;
				HitThisShot.Add(H.GetComponent());
				if (HitThisShot.Num() == 1) Say(TEXT("Into the trees!"));
			}
			double Gz; FVector N;
			const ESurf S = SurfAt(Ball.P.X, Ball.P.Y);
			if (S == ESurf::Out && Ball.P.Z < -50) { EndShot(false, true, false); return; }
			if (GroundAt(Ball.P.X, Ball.P.Y, Gz, N) && Ball.P.Z <= Gz && Ball.V.Z < 0)
			{
				if (!bCarryDone) { bCarryDone = true; LastCarry = FVector2D::Distance(FVector2D(ShotStart.X, ShotStart.Y), FVector2D(Ball.P.X, Ball.P.Y)); }
				if (S == ESurf::Water) { EndShot(true, false, false); return; }
				if (S == ESurf::Out) { EndShot(false, true, false); return; }
				Ball.P.Z = Gz;
				if (Bounce(Ball, S, N)) Ball.P.Z = Gz + 0.002;
			}
		}
		else
		{
			double Gz; FVector N(0, 0, 1);
			const ESurf S = SurfAt(Ball.P.X, Ball.P.Y);
			if (S == ESurf::Out) { EndShot(false, true, false); return; }
			GroundAt(Ball.P.X, Ball.P.Y, Gz, N);
			const FVector2D Slope = FVector2D(N.X / N.Z, N.Y / N.Z) * (G * 0.714);
			const ERoll R = RollStep(Ball, Step, S, Slope, Pin);
			if (GroundAt(Ball.P.X, Ball.P.Y, Gz, N)) Ball.P.Z = Gz;
			if (R == ERoll::Holed) { EndShot(false, false, true); return; }
			if (R == ERoll::Water) { EndShot(true, false, false); return; }
			if (R == ERoll::Rest) { EndShot(false, false, false); return; }
		}
		if (FlightTime > 40) { Ball.V = FVector::ZeroVector; EndShot(false, false, false); return; }
	}
}

void APSGGolfer::EndShot(bool bWater, bool bOut, bool bHoled)
{
	LastTotal = FVector2D::Distance(FVector2D(ShotStart.X, ShotStart.Y), FVector2D(Ball.P.X, Ball.P.Y));
	if (!bCarryDone) LastCarry = LastTotal;
	if (bWater || bOut)
	{
		Strokes++;
		Ball = FBall(); Ball.P = ShotStart;
		Say(bWater ? TEXT("In the water - penalty stroke, replay from where you hit") : TEXT("Out of bounds - penalty stroke"));
		ResetToBall(); return;
	}
	if (bHoled)
	{
		State = EPSGState::Holed;
		GRoundStrokes += Strokes; GRoundPar += Par; TotalStrokes = GRoundStrokes; TotalPar = GRoundPar;
		const int32 D = Strokes - Par;
		static const TCHAR* Names[] = { TEXT("Albatross!"), TEXT("Eagle!"), TEXT("Birdie!"), TEXT("Par"), TEXT("Bogey"), TEXT("Double bogey") };
		const FString Name = Strokes == 1 ? FString(TEXT("Hole in one!")) : (D >= -3 && D <= 2) ? FString(Names[D + 3]) : FString::Printf(TEXT("+%d"), D);
		Say(FString::Printf(TEXT("%s  %d stroke%s.  Press Enter for %s"), *Name, Strokes, Strokes == 1 ? TEXT("") : TEXT("s"), HasNextHole() ? TEXT("the next hole") : TEXT("a new round")));
		MessageTime = 1e9;
		return;
	}
	Ball.V = FVector::ZeroVector; Ball.W = FVector::ZeroVector; Ball.bRoll = false; Ball.Bounces = 0; Ball.Creep = 0;
	if (!Trail.IsEmpty()) Trail.Add(ToWorld(Ball.P));
	// result beat: name the lie and what's left
	const ESurf L = LieSurf(); const double Left = DistToPinYd();
	ResultLine = L == ESurf::Green ? (Left * 3 < 10 ? FString::Printf(TEXT("On the green, %.0f ft"), Left * 3) : FString::Printf(TEXT("On the green, %.0f ft to the hole"), Left * 3))
		: FString::Printf(TEXT("%s, %.0f yd to the pin"), LieFor(L).Name, Left);
	ResultSub = LastImpact.bPutt ? FString::Printf(TEXT("Putt rolled %.0f ft"), LastTotal * 3) : FString::Printf(TEXT("Carry %.0f yd   Total %.0f yd"), LastCarry, LastTotal);
	State = EPSGState::Result; ResultTime = ResultLen;
}

void APSGGolfer::PlaceVisuals()
{
	const FVector W = ToWorld(Ball.P) + FVector(0, 0, 3);
	BallMesh->SetWorldLocation(W);
	SetActorLocation(W);
	double YawDeg = CamYaw; double Pitch = CamPitch, Dist = CamDist;
	const bool bMoving = State == EPSGState::Flight || State == EPSGState::Result;
	if (State == EPSGState::Flight && !Ball.bRoll) { Dist = 1100; Pitch = -9; }
	else if (bMoving) { Dist = 700; Pitch = -18; }
	if (LieSurf() == ESurf::Green && !bMoving) { Dist = 320; Pitch = -24; }
	// hole intro: start high behind the tee looking down the hole, then settle to address
	if (IntroTime > 0)
	{
		const double A = FMath::InterpEaseInOut(0.0, 1.0, (float)FMath::Clamp(IntroTime / IntroLen, 0.0, 1.0), 2.f);
		Dist = FMath::Lerp(Dist, 3400.0, A); Pitch = FMath::Lerp(Pitch, -30.0, A);
	}
	// in flight the camera trails the ball (lag) so you see it climb away; at address it sits still
	Arm->CameraLagSpeed = State == EPSGState::Flight ? 2.6f : 12.f;
	Arm->TargetArmLength = FMath::FInterpTo(Arm->TargetArmLength, Dist, GetWorld()->GetDeltaSeconds(), IntroTime > 0 ? 6 : 2.5);
	// yard heading -> Unreal yaw: yard (sin a, cos a) is world (sin a, -cos a)
	const double R = FMath::DegreesToRadians(YawDeg);
	const double UeYaw = FMath::RadiansToDegrees(FMath::Atan2(-FMath::Cos(R), FMath::Sin(R)));
	Arm->SetWorldLocation(W + FVector(0, 0, 60));
	Arm->SetWorldRotation(FRotator(Pitch, UeYaw, 0));
}
