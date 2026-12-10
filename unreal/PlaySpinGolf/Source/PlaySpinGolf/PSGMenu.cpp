#include "PSGMenu.h"
#include "PSGSession.h"
#include "PSGUI.h"
#include "PSGPhysics.h"
#include "Camera/CameraComponent.h"
#include "Engine/Canvas.h"
#include "Engine/Texture2D.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Kismet/KismetSystemLibrary.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Dom/JsonObject.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"

using namespace PSGSession;
using namespace PSGUI;

// ======================================================================= game mode
APSGMenuGameMode::APSGMenuGameMode()
{
	DefaultPawnClass = APSGMenuPawn::StaticClass();
	HUDClass = APSGMenuHUD::StaticClass();
}

// ======================================================================= cinematic camera
APSGMenuPawn::APSGMenuPawn()
{
	PrimaryActorTick.bCanEverTick = true;
	Cam = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	RootComponent = Cam;
	Cam->SetFieldOfView(55);
	AutoPossessPlayer = EAutoReceiveInput::Player0;
}

void APSGMenuPawn::BeginPlay()
{
	Super::BeginPlay();
	// tee and pin of hole 1 (Import/holes.json, Blender metres; Unreal y is mirrored)
	FString Json; TSharedPtr<FJsonObject> Obj;
	if (FFileHelper::LoadFileToString(Json, *FPaths::Combine(FPaths::ProjectDir(), TEXT("Import"), TEXT("holes.json"))) &&
		FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Json), Obj) && Obj.IsValid())
	{
		const TSharedPtr<FJsonObject> H = Obj->GetArrayField(TEXT("holes"))[0]->AsObject();
		auto V = [&](const TCHAR* K) { const TArray<TSharedPtr<FJsonValue>>& A = H->GetArrayField(K); return FVector(A[0]->AsNumber() * 100, -A[1]->AsNumber() * 100, A[2]->AsNumber() * 100); };
		Tee = V(TEXT("tee")); Pin = V(TEXT("pin"));
	}
}

float APSGMenuPawn::GroundZ(const FVector& P) const
{
	FHitResult Hit; FCollisionQueryParams Q(SCENE_QUERY_STAT(PSGMenuCam), true, this);
	if (GetWorld()->LineTraceSingleByChannel(Hit, P + FVector(0, 0, 20000), P - FVector(0, 0, 20000), ECC_Visibility, Q)) return Hit.ImpactPoint.Z;
	return P.Z;
}

void APSGMenuPawn::Tick(float Dt)
{
	Super::Tick(Dt);
	T += Dt;
	// three slow shots, 14 s each, with a short dip to black between them
	constexpr double ShotLen = 14.0;
	const int32 Shot = (int32)(T / ShotLen) % 3; const double U = FMath::Fmod(T, ShotLen) / ShotLen;
	ShotFade = (float)FMath::Max(FMath::Clamp(1 - U / 0.06, 0.0, 1.0), FMath::Clamp((U - 0.94) / 0.06, 0.0, 1.0));
	const FVector Dir = (Pin - Tee).GetSafeNormal2D(), Side(-Dir.Y, Dir.X, 0);
	FVector P, Look;
	if (Shot == 0)
	{
		// low dolly down the fairway from behind the tee
		const FVector A = Tee - Dir * 1500 + Side * 400;
		P = FMath::Lerp(A, FMath::Lerp(Tee, Pin, 0.45), U * 0.55);
		P.Z = GroundZ(P) + 260 + 120 * U;
		Look = Pin + FVector(0, 0, 400);
	}
	else if (Shot == 1)
	{
		// slow orbit of the green
		const double Ang = FMath::DegreesToRadians(-40 + U * 70);
		const FVector Off = (Dir * -FMath::Cos(Ang) + Side * FMath::Sin(Ang)) * 4200;
		P = Pin + Off; P.Z = GroundZ(P) + 650;
		Look = Pin + FVector(0, 0, 80);
	}
	else
	{
		// high crane over the trees looking back up the hole
		const FVector A = FMath::Lerp(Tee, Pin, 0.8) + Side * 2500;
		P = A - Side * 1600 * U; P.Z = GroundZ(P) + 2400 - 900 * U;
		Look = FMath::Lerp(Tee, Pin, 0.35);
	}
	SetActorLocation(P);
	SetActorRotation((Look - P).Rotation());
}

// ======================================================================= menu HUD
void APSGMenuHUD::BeginPlay()
{
	Super::BeginPlay();
	LoadAll(); ApplySettings();
	Round().bActive = false;                     // back at the menu: no round in progress
	if (APlayerController* PC = GetOwningPlayerController())
	{
		PC->bShowMouseCursor = true;
		FInputModeGameAndUI M; M.SetHideCursorDuringCapture(false); PC->SetInputMode(M);
	}
	StartAmbience(this);
	static bool bSeenTitle = false;               // the title shows once per session; later returns go to the menu
	if (bSeenTitle) Screen = EScreen::Main;
	bSeenTitle = true;
}

void APSGMenuHUD::Go(EScreen To) { Screen = To; ScreenT = 0; bConfirmReset = false; Play(this, TEXT("A_PSG_UIClick"), 0.7f); }

bool APSGMenuHUD::Back()
{
	APlayerController* PC = GetOwningPlayerController();
	return PC && (PC->WasInputKeyJustPressed(EKeys::Escape) || PC->WasInputKeyJustPressed(EKeys::BackSpace));
}

void APSGMenuHUD::StartLevel(const FString& Level, const FString& Title, const FString& Sub)
{
	PendingLevel = Level; LoadTitle = Title; LoadSub = Sub; LoadT = 0; Go(EScreen::Loading);
}

void APSGMenuHUD::StartRound()
{
	const FRound& R = Round();
	const TArray<FCourse>& C = Courses();
	const FString CName = C.IsValidIndex(R.Course) ? C[R.Course].Name : TEXT("");
	StartLevel(LevelFor(R.Course, R.First), FString::Printf(TEXT("Hole %d"), R.First),
		FString::Printf(TEXT("%s  -  %s"), *CName, R.EventName.IsEmpty() ? ModeName(R.Mode) : *R.EventName));
}

bool APSGMenuHUD::Button(const FString& Id, float X, float Y, float Wd, float Ht, const FString& Label, const FString& Sub, bool bEnabled, bool bPrimary)
{
	const bool bIn = bEnabled && Mx >= X && Mx <= X + Wd && My >= Y && My <= Y + Ht;
	float& Hv = Hover.FindOrAdd(Id);
	Hv = FMath::FInterpTo(Hv, bIn ? 1.f : 0.f, GetWorld()->GetDeltaSeconds(), 14.f);
	if (bIn && HotId != Id) { HotId = Id; Play(this, TEXT("A_PSG_UIHover"), 0.35f); }
	const float Ap = bEnabled ? 1.f : 0.45f;
	Rect(Canvas, X, Y, Wd, Ht, A(bPrimary ? FLinearColor(0.08f, 0.32f, 0.12f, 0.92f) : Panel, Ap));
	Rect(Canvas, X, Y, Wd, Ht, A(FLinearColor(1, 1, 1, 0.07f), Hv));
	Rect(Canvas, X, Y, (4 + 6 * Hv) * S, Ht, A(bPrimary ? Gold : FLinearColor::LerpUsingHSV(Mint, Gold, Hv), Ap));
	const float Tx = X + (22 + 10 * Hv) * S;
	if (Sub.IsEmpty()) Text(Canvas, Label, Tx, Y + Ht * 0.5f - 13 * S, A(Ink, Ap), 1.25f * S);
	else
	{
		Text(Canvas, Label, Tx, Y + 10 * S, A(Ink, Ap), 1.2f * S);
		Text(Canvas, Sub, Tx, Y + 40 * S, A(Dim, Ap), 0.82f * S);
	}
	const bool bHit = bIn && bClick;
	if (bHit) Play(this, TEXT("A_PSG_UIClick"), 0.8f);
	return bHit;
}

void APSGMenuHUD::Selector(const FString& Id, float X, float Y, float Wd, const FString& Label, const TArray<FString>& Opts, int32& Idx)
{
	const float Ht = 50 * S;
	Rect(Canvas, X, Y, Wd, Ht, Panel);
	Text(Canvas, Label, X + 18 * S, Y + 13 * S, Dim, 1.f * S);
	const float Vx = X + Wd * 0.45f, Vw = Wd * 0.55f - 10 * S;
	const bool bL = Mx >= Vx && Mx < Vx + Vw * 0.5f && My >= Y && My <= Y + Ht, bR = Mx >= Vx + Vw * 0.5f && Mx <= Vx + Vw && My >= Y && My <= Y + Ht;
	Text(Canvas, TEXT("<"), Vx, Y + 11 * S, bL ? Gold : Dim, 1.15f * S);
	TextR(Canvas, TEXT(">"), Vx + Vw, Y + 11 * S, bR ? Gold : Dim, 1.15f * S);
	TextC(Canvas, Opts.IsValidIndex(Idx) ? Opts[Idx] : FString(), Vx + Vw * 0.5f, Y + 12 * S, Ink, 1.05f * S);
	if (bClick && (bL || bR) && Opts.Num() > 0)
	{
		Idx = (Idx + (bR ? 1 : -1) + Opts.Num()) % Opts.Num();
		Play(this, TEXT("A_PSG_UIHover"), 0.6f);
	}
}

void APSGMenuHUD::Header(const FString& Title, const FString& Sub)
{
	if (UTexture2D* L = Logo())
	{
		const float Lh = 54 * S, Lw = Lh * L->GetSizeX() / FMath::Max(1, L->GetSizeY());
		DrawTexture(L, 48 * S, 34 * S, Lw, Lh, 0, 0, 1, 1, FLinearColor::White);
	}
	else Text(Canvas, TEXT("PLAYSPIN GOLF"), 48 * S, 40 * S, Ink, 1.6f * S);
	Text(Canvas, Title, 48 * S, 118 * S, Ink, 2.1f * S);
	if (!Sub.IsEmpty()) Text(Canvas, Sub, 50 * S, 174 * S, Dim, 0.95f * S);
}

void APSGMenuHUD::DrawHUD()
{
	Super::DrawHUD();
	if (!Canvas) return;
	W = Canvas->ClipX; H = Canvas->ClipY; S = FMath::Max(0.6f, H / 1080.f);
	const float Dt = GetWorld()->GetDeltaSeconds();
	ScreenT += Dt; TitleT += Dt;
	APlayerController* PC = GetOwningPlayerController();
	if (PC) { PC->GetMousePosition(Mx, My); bClick = PC->WasInputKeyJustPressed(EKeys::LeftMouseButton); }

	// cinematic grade: darken the left side for the menu, letterbox on the title, dips to black between camera shots
	if (APSGMenuPawn* P = Cast<APSGMenuPawn>(GetOwningPawn())) Rect(Canvas, 0, 0, W, H, FLinearColor(0, 0, 0, P->ShotFade * 0.9f));
	if (Screen != EScreen::Title)
		for (int32 i = 0; i < 24; i++) Rect(Canvas, W * 0.55f * i / 24.f, 0, W * 0.55f / 24.f + 1, H, FLinearColor(0.0f, 0.02f, 0.01f, 0.62f * (1 - i / 24.f)));

	switch (Screen)
	{
	case EScreen::Title: DrawTitle(); break;
	case EScreen::Main: DrawMain(); break;
	case EScreen::Setup: DrawSetup(); break;
	case EScreen::Career: DrawCareer(); break;
	case EScreen::Tour: DrawTour(); break;
	case EScreen::Practice: DrawPractice(); break;
	case EScreen::Challenge: DrawChallenge(); break;
	case EScreen::Courses: DrawCourses(); break;
	case EScreen::Profile: DrawProfile(); break;
	case EScreen::Stats: DrawStats(); break;
	case EScreen::Settings: DrawSettings(); break;
	case EScreen::Multi: DrawMulti(); break;
	case EScreen::Exit: DrawExit(); break;
	case EScreen::Loading: DrawLoading(); break;
	}
	if (Screen != EScreen::Title && Screen != EScreen::Main && Screen != EScreen::Loading && Back()) Go(EScreen::Main);

	// fade in from black when the menu level opens
	if (TitleT < 1.6f) Rect(Canvas, 0, 0, W, H, FLinearColor(0, 0, 0, 1 - TitleT / 1.6f));
}

// ----------------------------------------------------------------------- title
void APSGMenuHUD::DrawTitle()
{
	const float Bar = 90 * S;
	Rect(Canvas, 0, 0, W, Bar, FLinearColor(0, 0, 0, 0.85f)); Rect(Canvas, 0, H - Bar, W, Bar, FLinearColor(0, 0, 0, 0.85f));
	const float In = FMath::Clamp((TitleT - 0.8f) / 1.2f, 0.f, 1.f);
	if (UTexture2D* L = Logo())
	{
		const float Breathe = 1 + 0.012f * FMath::Sin(TitleT * 1.3f);
		const float Lw = FMath::Min(W * 0.62f, 1300 * S) * Breathe, Lh = Lw * L->GetSizeY() / FMath::Max(1, L->GetSizeX());
		DrawTexture(L, W * 0.5f - Lw * 0.5f, H * 0.40f - Lh * 0.5f + (1 - In) * 30 * S, Lw, Lh, 0, 0, 1, 1, FLinearColor(1, 1, 1, In));
	}
	else TextC(Canvas, TEXT("PLAYSPIN GOLF"), W * 0.5f, H * 0.36f, A(Ink, In), 4.f * S);
	TextC(Canvas, TEXT("Championship golf simulator"), W * 0.5f, H * 0.53f, A(Gold, In), 1.25f * S);
	const float Pulse = 0.55f + 0.45f * FMath::Sin(TitleT * 3.f);
	if (TitleT > 2.f) TextC(Canvas, TEXT("Click or press any key"), W * 0.5f, H - Bar - 70 * S, A(Ink, Pulse), 1.1f * S);
	TextR(Canvas, TEXT("Desktop preview  -  Unreal Engine 5"), W - 30 * S, H - 56 * S, Dim, 0.75f * S);
	APlayerController* PC = GetOwningPlayerController();
	if (TitleT > 1.f && PC && (bClick || PC->WasInputKeyJustPressed(EKeys::Enter) || PC->WasInputKeyJustPressed(EKeys::SpaceBar) || PC->WasInputKeyJustPressed(EKeys::Escape))) Go(EScreen::Main);
}

// ----------------------------------------------------------------------- main menu
void APSGMenuHUD::DrawMain()
{
	Header(FString(), FString());
	const float X = 60 * S, Bw = 440 * S, Bh = 52 * S, Gap = 9 * S;
	float Y = 150 * S;
	const float In = FMath::Clamp(ScreenT / 0.35f, 0.f, 1.f);
	int32 k = 0;
	auto Item = [&](const TCHAR* Label) -> bool
	{
		const float Off = (1 - FMath::Clamp(In * 1.6f - k * 0.06f, 0.f, 1.f)) * -60 * S;
		const bool b = Button(FString::Printf(TEXT("main%d"), k), X + Off, Y, Bw, Bh, Label, FString(), true, k == 0);
		Y += Bh + Gap; k++; return b;
	};
	if (Item(TEXT("PLAY"))) Go(EScreen::Setup);
	if (Item(TEXT("QUICK PLAY")))
	{
		// straight onto the course: front nine, stroke play, current conditions
		Round().Practice = 0; BeginRound(EMode::Stroke, 0, 1, 9); StartRound();
	}
	if (Item(TEXT("CAREER"))) Go(EScreen::Career);
	if (Item(TEXT("TOURNAMENTS"))) Go(EScreen::Tour);
	if (Item(TEXT("CHALLENGES"))) Go(EScreen::Challenge);
	if (Item(TEXT("PRACTICE"))) Go(EScreen::Practice);
	if (Item(TEXT("MULTIPLAYER"))) Go(EScreen::Multi);
	if (Item(TEXT("COURSE SELECT"))) Go(EScreen::Courses);
	if (Item(TEXT("PLAYER PROFILE"))) Go(EScreen::Profile);
	if (Item(TEXT("STATISTICS"))) Go(EScreen::Stats);
	if (Item(TEXT("SETTINGS"))) Go(EScreen::Settings);
	if (Item(TEXT("EXIT"))) Go(EScreen::Exit);

	// player card (right)
	const FProfile& P = Profile();
	const float Cw = 420 * S, Cx = W - Cw - 60 * S, Cy = H - 290 * S;
	Rect(Canvas, Cx, Cy, Cw, 230 * S, Panel); Rect(Canvas, Cx, Cy, Cw, 4 * S, Gold);
	Text(Canvas, P.Name, Cx + 24 * S, Cy + 20 * S, Ink, 1.4f * S);
	Text(Canvas, FString::Printf(TEXT("World rank #%d   -   %d career points"), CareerRank(), P.CareerPoints), Cx + 24 * S, Cy + 64 * S, Gold, 0.9f * S);
	Text(Canvas, FString::Printf(TEXT("Rounds %d     Wins %d     Top 10s %d"), P.Rounds, P.Wins, P.Top10), Cx + 24 * S, Cy + 104 * S, Dim, 0.9f * S);
	Text(Canvas, FString::Printf(TEXT("Best 18: %s     Best 9: %s"), P.Best18 ? *FString::FromInt(P.Best18) : TEXT("-"), P.Best9 ? *FString::FromInt(P.Best9) : TEXT("-")), Cx + 24 * S, Cy + 140 * S, Dim, 0.9f * S);
	const TArray<FCourse>& C = Courses();
	Text(Canvas, FString::Printf(TEXT("Course: %s"), C.Num() ? *C[0].Name : TEXT("")), Cx + 24 * S, Cy + 182 * S, Mint, 0.9f * S);
}

// ----------------------------------------------------------------------- round setup (PLAY)
void APSGMenuHUD::DrawSetup()
{
	Header(TEXT("Play a round"), TEXT("Choose the course, format and conditions, then tee it up."));
	FRound& R = Round();
	const TArray<FCourse>& C = Courses();
	TArray<FString> CourseNames; TArray<int32> Built;
	for (int32 i = 0; i < C.Num(); i++) if (C[i].bBuilt) { CourseNames.Add(C[i].Name); Built.Add(i); }
	if (Built.Num() == 0) { Text(Canvas, TEXT("No course is built yet."), 60 * S, 230 * S, Red, 1.f * S); return; }
	SetCourse = FMath::Clamp(SetCourse, 0, Built.Num() - 1);
	const float X = 60 * S, Wd = 640 * S; float Y = 220 * S; const float St = 60 * S;
	Selector(TEXT("course"), X, Y, Wd, TEXT("Course"), CourseNames, SetCourse); Y += St;
	const FCourse& Co = C[Built[SetCourse]];
	TArray<FString> HoleOpts = { FString::Printf(TEXT("All %d holes"), Co.Holes), TEXT("Front nine"), TEXT("Back nine") };
	if (Co.Holes < 18) HoleOpts.SetNum(1);
	SetHoles = FMath::Clamp(SetHoles, 0, HoleOpts.Num() - 1);
	Selector(TEXT("holes"), X, Y, Wd, TEXT("Holes"), HoleOpts, SetHoles); Y += St;
	Selector(TEXT("format"), X, Y, Wd, TEXT("Format"), { TEXT("Stroke play"), TEXT("Match play vs CPU"), TEXT("Stableford") }, SetFormat); Y += St;
	Selector(TEXT("diff"), X, Y, Wd, TEXT("Difficulty"), { TEXT("Amateur"), TEXT("Pro"), TEXT("Tour") }, R.Difficulty); Y += St;
	Selector(TEXT("wind"), X, Y, Wd, TEXT("Wind"), { TEXT("Calm"), TEXT("Normal"), TEXT("Windy") }, R.Wind); Y += St;
	Selector(TEXT("tees"), X, Y, Wd, TEXT("Tees"), { TEXT("Forward"), TEXT("Championship") }, R.Tees); Y += St;
	Selector(TEXT("pins"), X, Y, Wd, TEXT("Greens"), { TEXT("Receptive"), TEXT("Normal"), TEXT("Firm and fast") }, R.Pins); Y += St + 20 * S;
	const TCHAR* DiffHelp[] = { TEXT("Amateur: a forgiving clubface - small mouse errors are softened."), TEXT("Pro: the swing as measured."), TEXT("Tour: every degree of face and path counts more.") };
	Text(Canvas, DiffHelp[FMath::Clamp(R.Difficulty, 0, 2)], X, Y, Dim, 0.85f * S); Y += 50 * S;
	if (Button(TEXT("teeoff"), X, Y, 300 * S, 60 * S, TEXT("TEE OFF"), FString(), true, true))
	{
		const int32 First = SetHoles == 2 ? 10 : 1, Last = SetHoles == 1 ? 9 : Co.Holes;
		const EMode M = SetFormat == 1 ? EMode::Match : SetFormat == 2 ? EMode::Stableford : EMode::Stroke;
		BeginRound(M, Built[SetCourse], First, Last); StartRound();
	}
	if (Button(TEXT("back"), X + 320 * S, Y, 200 * S, 60 * S, TEXT("BACK"))) Go(EScreen::Main);
	// course card
	const float Cx = W - 560 * S, Cy = 220 * S;
	Rect(Canvas, Cx, Cy, 500 * S, 180 * S, Panel); Rect(Canvas, Cx, Cy, 500 * S, 4 * S, Gold);
	Text(Canvas, Co.Name, Cx + 24 * S, Cy + 20 * S, Ink, 1.4f * S);
	int32 Par = 0; for (int32 p : Co.Pars) Par += p;
	Text(Canvas, FString::Printf(TEXT("%d holes   -   Par %d"), Co.Holes, Par), Cx + 24 * S, Cy + 64 * S, Gold, 0.95f * S);
	Text(Canvas, Co.Blurb.Left(60), Cx + 24 * S, Cy + 104 * S, Dim, 0.85f * S);
	Text(Canvas, Co.Blurb.Mid(60), Cx + 24 * S, Cy + 132 * S, Dim, 0.85f * S);
}

// ----------------------------------------------------------------------- career
void APSGMenuHUD::DrawCareer()
{
	FProfile& P = Profile();
	const TArray<FEvent>& E = CareerSchedule();
	Header(TEXT("Career"), FString::Printf(TEXT("World rank #%d   -   %d points   -   %d wins, %d top-10s"), CareerRank(), P.CareerPoints, P.Wins, P.Top10));
	const float X = 60 * S, Wd = 760 * S; float Y = 220 * S;
	for (int32 i = 0; i < E.Num(); i++)
	{
		const bool bDone = i < P.CareerEvent, bNext = i == P.CareerEvent;
		const FLinearColor C = bDone ? Dim : bNext ? Gold : FLinearColor(0.5f, 0.55f, 0.5f);
		Rect(Canvas, X, Y, Wd, 52 * S, bNext ? FLinearColor(0.08f, 0.32f, 0.12f, 0.9f) : Panel);
		Text(Canvas, FString::Printf(TEXT("%d.  %s"), i + 1, *E[i].Name), X + 18 * S, Y + 13 * S, bNext ? Ink : C, 1.f * S);
		TextR(Canvas, bDone ? FString(TEXT("Played")) : bNext ? FString::Printf(TEXT("Next  -  %d holes, field of %d, %d pts"), E[i].Last - E[i].First + 1, E[i].Field, E[i].Points) : FString(TEXT("Locked")),
			X + Wd - 18 * S, Y + 15 * S, C, 0.85f * S);
		Y += 58 * S;
	}
	Y += 16 * S;
	if (P.CareerEvent < E.Num())
	{
		if (Button(TEXT("cnext"), X, Y, 360 * S, 60 * S, TEXT("PLAY NEXT EVENT"), FString(), true, true))
		{ BeginEvent(E[P.CareerEvent], true); StartRound(); }
	}
	else
	{
		Text(Canvas, TEXT("Season complete! Start the next season to keep climbing the ranking."), X, Y - 6 * S, Gold, 0.95f * S);
		if (Button(TEXT("cnew"), X, Y + 30 * S, 360 * S, 60 * S, TEXT("START NEXT SEASON"), FString(), true, true)) { P.CareerEvent = 0; SaveProfile(); }
	}
	if (Button(TEXT("back"), X + 380 * S, Y, 200 * S, 60 * S, TEXT("BACK"))) Go(EScreen::Main);
}

// ----------------------------------------------------------------------- tournaments
void APSGMenuHUD::DrawTour()
{
	Header(TEXT("Tournaments"), TEXT("Play against a full field with a live leaderboard. Wins and top-10s count toward your profile."));
	const TArray<FEvent>& E = Tournaments();
	const float X = 60 * S; float Y = 220 * S;
	const TCHAR* Wn[] = { TEXT("calm"), TEXT("normal wind"), TEXT("windy") };
	for (int32 i = 0; i < E.Num(); i++)
	{
		if (Button(FString::Printf(TEXT("tour%d"), i), X, Y, 760 * S, 78 * S, E[i].Name,
			FString::Printf(TEXT("Holes %d-%d   -   field of %d   -   %s"), E[i].First, E[i].Last, E[i].Field, Wn[FMath::Clamp(E[i].Wind, 0, 2)])))
		{ BeginEvent(E[i], false); StartRound(); }
		Y += 88 * S;
	}
	if (Button(TEXT("back"), X, Y + 10 * S, 200 * S, 60 * S, TEXT("BACK"))) Go(EScreen::Main);
}

// ----------------------------------------------------------------------- practice
void APSGMenuHUD::DrawPractice()
{
	Header(TEXT("Practice"), TEXT("No score is kept. On the course: P green, O 40-yard pitch, B bunker, T tee, Tab launch monitor."));
	const float X = 60 * S; float Y = 220 * S;
	struct FP { const TCHAR* L; const TCHAR* Sub; };
	const FP Items[] = {
		{ TEXT("Driving range"), TEXT("Hit from the first tee as often as you like; the ball comes back after every shot.") },
		{ TEXT("Short game"), TEXT("Pitches from about 40 yards into the first green.") },
		{ TEXT("Putting green"), TEXT("Putts on the first green from about 9 yards.") },
		{ TEXT("Bunker practice"), TEXT("Splash shots from the greenside sand.") },
		{ TEXT("Free play"), TEXT("Play any hole without a scorecard.") } };
	for (int32 i = 0; i < 5; i++)
	{
		if (Button(FString::Printf(TEXT("prac%d"), i), X, Y, 760 * S, 78 * S, Items[i].L, Items[i].Sub))
		{
			Round().Practice = i;
			const int32 Hl = i == 4 ? SetPracticeHole : 1;
			BeginRound(EMode::Practice, 0, Hl, Hl); StartRound();
		}
		Y += 88 * S;
	}
	const TArray<FCourse>& C = Courses();
	TArray<FString> Holes; for (int32 h = 1; h <= (C.Num() ? C[0].Holes : 18); h++) Holes.Add(FString::Printf(TEXT("Hole %d"), h));
	int32 Hi = SetPracticeHole - 1; Selector(TEXT("phole"), X + 780 * S, Y - 88 * S + 14 * S, 300 * S, TEXT("Free play"), Holes, Hi); SetPracticeHole = Hi + 1;
	if (Button(TEXT("back"), X, Y + 10 * S, 200 * S, 60 * S, TEXT("BACK"))) Go(EScreen::Main);
}

// ----------------------------------------------------------------------- challenges
void APSGMenuHUD::DrawChallenge()
{
	Header(TEXT("Challenges"), TEXT("Skill tests with three attempts. Earn up to three stars each."));
	const TArray<FChallenge>& Ch = Challenges();
	const FProfile& P = Profile();
	const float X = 60 * S; float Y = 220 * S;
	for (int32 i = 0; i < Ch.Num(); i++)
	{
		const int32 Best = P.ChallengeBest.IsValidIndex(i) ? P.ChallengeBest[i] : 0;
		FString Stars; for (int32 s = 0; s < 3; s++) Stars += s < Best ? TEXT("*") : TEXT("-");
		if (Button(FString::Printf(TEXT("ch%d"), i), X, Y, 900 * S, 78 * S, FString::Printf(TEXT("%s   [%s]"), *Ch[i].Name, *Stars), Ch[i].Goal))
		{ Round().Challenge = i; BeginRound(EMode::Challenge, 0, 1, 1); StartRound(); }
		Y += 88 * S;
	}
	if (Button(TEXT("back"), X, Y + 10 * S, 200 * S, 60 * S, TEXT("BACK"))) Go(EScreen::Main);
}

// ----------------------------------------------------------------------- course select
void APSGMenuHUD::DrawCourses()
{
	Header(TEXT("Courses"), TEXT("Each course is its own set of levels. New courses are added through the same build pipeline."));
	const TArray<FCourse>& C = Courses();
	const float X = 60 * S; float Y = 220 * S;
	int32 BuiltIdx = 0;
	for (int32 i = 0; i < C.Num(); i++)
	{
		const FString Status = C[i].bBuilt ? FString::Printf(TEXT("%d holes  -  playable"), C[i].Holes) : FString(TEXT("In development  -  not playable yet"));
		if (Button(FString::Printf(TEXT("course%d"), i), X, Y, 900 * S, 78 * S, C[i].Name, Status + TEXT("   -   ") + C[i].Blurb, C[i].bBuilt))
		{ SetCourse = BuiltIdx; Go(EScreen::Setup); }
		if (C[i].bBuilt) BuiltIdx++;
		Y += 88 * S;
	}
	if (Button(TEXT("back"), X, Y + 10 * S, 200 * S, 60 * S, TEXT("BACK"))) Go(EScreen::Main);
}

// ----------------------------------------------------------------------- profile
void APSGMenuHUD::DrawProfile()
{
	FProfile& P = Profile();
	Header(TEXT("Player profile"), TEXT("Saved on this computer."));
	const float X = 60 * S; float Y = 220 * S;
	auto Row = [&](const FString& K, const FString& V) { Rect(Canvas, X, Y, 700 * S, 48 * S, Panel); Text(Canvas, K, X + 18 * S, Y + 12 * S, Dim, 0.95f * S); TextR(Canvas, V, X + 682 * S, Y + 12 * S, Ink, 0.95f * S); Y += 54 * S; };
	Row(TEXT("Name"), P.Name);
	Row(TEXT("World rank"), FString::Printf(TEXT("#%d (%d points)"), CareerRank(), P.CareerPoints));
	Row(TEXT("Career"), FString::Printf(TEXT("Event %d of %d this season"), FMath::Min(P.CareerEvent + 1, CareerSchedule().Num()), CareerSchedule().Num()));
	Row(TEXT("Events / wins / top 10s"), FString::Printf(TEXT("%d / %d / %d"), P.Events, P.Wins, P.Top10));
	Row(TEXT("Match play"), FString::Printf(TEXT("%d won, %d lost, %d halved"), P.MatchWins, P.MatchLosses, P.MatchHalves));
	Row(TEXT("Best rounds"), FString::Printf(TEXT("18 holes: %s    9 holes: %s"), P.Best18 ? *FString::FromInt(P.Best18) : TEXT("-"), P.Best9 ? *FString::FromInt(P.Best9) : TEXT("-")));
	int32 Stars = 0; for (int32 b : P.ChallengeBest) Stars += b;
	Row(TEXT("Challenge stars"), FString::Printf(TEXT("%d of %d"), Stars, Challenges().Num() * 3));
	Y += 14 * S;
	if (!bConfirmReset) { if (Button(TEXT("reset"), X, Y, 320 * S, 60 * S, TEXT("RESET PROFILE"))) bConfirmReset = true; }
	else
	{
		Text(Canvas, TEXT("Erase all stats, career progress and challenge stars?"), X, Y - 4 * S, Red, 0.95f * S);
		if (Button(TEXT("resety"), X, Y + 30 * S, 200 * S, 56 * S, TEXT("ERASE"))) { const FString N = P.Name; P = FProfile(); P.Name = N; P.ChallengeBest.SetNum(Challenges().Num()); SaveProfile(); bConfirmReset = false; }
		if (Button(TEXT("resetn"), X + 220 * S, Y + 30 * S, 200 * S, 56 * S, TEXT("KEEP"))) bConfirmReset = false;
	}
	if (Button(TEXT("back"), X + 460 * S, Y, 200 * S, 60 * S, TEXT("BACK"))) Go(EScreen::Main);
}

// ----------------------------------------------------------------------- statistics
void APSGMenuHUD::DrawStats()
{
	const FProfile& P = Profile();
	Header(TEXT("Statistics"), TEXT("Every hole you finish in a scored round counts."));
	const float X = 60 * S, Cw = 300 * S, Ch = 96 * S; const float Y0 = 220 * S;
	const double Holes = FMath::Max(1, P.Holes);
	const FString Avg = P.Holes ? FString::Printf(TEXT("%.1f"), (double)P.Strokes / Holes * 18.0) : FString(TEXT("-"));
	const FString VsPar = P.Holes ? FString::Printf(TEXT("%+.2f"), (double)(P.Strokes - P.Par) / Holes) : FString(TEXT("-"));
	const FString Fw = P.FairwayChances ? FString::Printf(TEXT("%.0f%%"), 100.0 * P.Fairways / P.FairwayChances) : FString(TEXT("-"));
	const FString Gir = P.Holes ? FString::Printf(TEXT("%.0f%%"), 100.0 * P.GIR / Holes) : FString(TEXT("-"));
	const FString Pt = P.Holes ? FString::Printf(TEXT("%.2f"), P.Putts / Holes) : FString(TEXT("-"));
	struct FS { FString K, V; };
	const TArray<FS> Cells = {
		{ TEXT("Rounds"), FString::FromInt(P.Rounds) }, { TEXT("Holes played"), FString::FromInt(P.Holes) }, { TEXT("Scoring average (18)"), Avg },
		{ TEXT("Average vs par / hole"), VsPar }, { TEXT("Fairways hit"), Fw }, { TEXT("Greens in regulation"), Gir },
		{ TEXT("Putts per hole"), Pt }, { TEXT("Longest drive"), P.LongestDrive > 0 ? FString::Printf(TEXT("%.0f yd"), P.LongestDrive) : FString(TEXT("-")) },
		{ TEXT("Holes in one"), FString::FromInt(P.HolesInOne) }, { TEXT("Eagles"), FString::FromInt(P.Eagles) }, { TEXT("Birdies"), FString::FromInt(P.Birdies) },
		{ TEXT("Pars"), FString::FromInt(P.Pars) }, { TEXT("Bogeys"), FString::FromInt(P.Bogeys) }, { TEXT("Double or worse"), FString::FromInt(P.Worse) },
		{ TEXT("Match record"), FString::Printf(TEXT("%d-%d-%d"), P.MatchWins, P.MatchLosses, P.MatchHalves) } };
	for (int32 i = 0; i < Cells.Num(); i++)
	{
		const float Cx = X + (i % 3) * (Cw + 14 * S), Cy = Y0 + (i / 3) * (Ch + 14 * S);
		Rect(Canvas, Cx, Cy, Cw, Ch, Panel); Rect(Canvas, Cx, Cy, 4 * S, Ch, Mint);
		Text(Canvas, Cells[i].K, Cx + 20 * S, Cy + 14 * S, Dim, 0.85f * S);
		Text(Canvas, Cells[i].V, Cx + 20 * S, Cy + 44 * S, Ink, 1.5f * S);
	}
	if (Button(TEXT("back"), X, Y0 + 5 * (Ch + 14 * S) + 10 * S, 200 * S, 60 * S, TEXT("BACK"))) Go(EScreen::Main);
}

// ----------------------------------------------------------------------- settings
void APSGMenuHUD::DrawSettings()
{
	FSettings& St = Settings();
	Header(TEXT("Settings"), TEXT("Low or Medium keeps a laptop smooth; High and Epic turn on the full lighting and shadow quality."));
	const float X = 60 * S, Wd = 640 * S; float Y = 220 * S;
	Selector(TEXT("q"), X, Y, Wd, TEXT("Graphics quality"), { TEXT("Low"), TEXT("Medium"), TEXT("High"), TEXT("Epic") }, St.Quality); Y += 60 * S;
	int32 Rs = FMath::Clamp((St.ResScale - 50) / 10, 0, 5);
	Selector(TEXT("rs"), X, Y, Wd, TEXT("Render resolution"), { TEXT("50%"), TEXT("60%"), TEXT("70%"), TEXT("80%"), TEXT("90%"), TEXT("100%") }, Rs); St.ResScale = 50 + Rs * 10; Y += 60 * S;
	int32 Tr = St.bTracer ? 1 : 0; Selector(TEXT("tr"), X, Y, Wd, TEXT("Shot tracer"), { TEXT("Off"), TEXT("On") }, Tr); St.bTracer = Tr == 1; Y += 60 * S;
	int32 Ar = St.bAimRing ? 1 : 0; Selector(TEXT("ar"), X, Y, Wd, TEXT("Target ring"), { TEXT("Off"), TEXT("On") }, Ar); St.bAimRing = Ar == 1; Y += 60 * S;
	int32 Vo = FMath::Clamp(FMath::RoundToInt(St.Volume * 10), 0, 10);
	TArray<FString> Vols; for (int32 v = 0; v <= 10; v++) Vols.Add(FString::Printf(TEXT("%d%%"), v * 10));
	Selector(TEXT("vo"), X, Y, Wd, TEXT("Volume"), Vols, Vo); St.Volume = Vo / 10.f; Y += 80 * S;
	if (Button(TEXT("apply"), X, Y, 300 * S, 60 * S, TEXT("APPLY AND SAVE"), FString(), true, true)) { SaveSettings(); ApplySettings(); }
	if (Button(TEXT("back"), X + 320 * S, Y, 200 * S, 60 * S, TEXT("BACK"))) Go(EScreen::Main);
}

// ----------------------------------------------------------------------- multiplayer (honest status)
void APSGMenuHUD::DrawMulti()
{
	Header(TEXT("Multiplayer"), TEXT("In development"));
	const float X = 60 * S; float Y = 220 * S;
	Rect(Canvas, X, Y, 900 * S, 260 * S, Panel); Rect(Canvas, X, Y, 900 * S, 4 * S, Gold);
	const TCHAR* L[] = {
		TEXT("Online play is not available in this version."),
		TEXT("Planned: online stroke and match play rounds, friend lobbies and shared leaderboards."),
		TEXT("The round, scoring and match-play rules already work offline against the CPU,"),
		TEXT("so multiplayer will reuse them once networking is added."),
		TEXT("Until then: Match play vs CPU (Play) and Tournaments give you an opponent and a leaderboard.") };
	for (int32 i = 0; i < 5; i++) Text(Canvas, L[i], X + 24 * S, Y + 24 * S + i * 44 * S, i == 0 ? Ink : Dim, 0.95f * S);
	if (Button(TEXT("back"), X, Y + 290 * S, 200 * S, 60 * S, TEXT("BACK"))) Go(EScreen::Main);
}

// ----------------------------------------------------------------------- exit
void APSGMenuHUD::DrawExit()
{
	Header(TEXT("Exit PlaySpin Golf?"), TEXT("Your profile and settings are saved."));
	const float X = 60 * S, Y = 240 * S;
	if (Button(TEXT("quit"), X, Y, 260 * S, 60 * S, TEXT("EXIT GAME"), FString(), true, true))
		UKismetSystemLibrary::QuitGame(this, GetOwningPlayerController(), EQuitPreference::Quit, false);
	if (Button(TEXT("back"), X + 280 * S, Y, 200 * S, 60 * S, TEXT("BACK"))) Go(EScreen::Main);
}

// ----------------------------------------------------------------------- loading
void APSGMenuHUD::DrawLoading()
{
	LoadT += GetWorld()->GetDeltaSeconds();
	const float F = FMath::Clamp(LoadT / 0.6f, 0.f, 1.f);
	Rect(Canvas, 0, 0, W, H, FLinearColor(0.0f, 0.012f, 0.006f, F));
	if (UTexture2D* L = Logo())
	{
		const float Lw = 520 * S, Lh = Lw * L->GetSizeY() / FMath::Max(1, L->GetSizeX());
		DrawTexture(L, W * 0.5f - Lw * 0.5f, H * 0.32f, Lw, Lh, 0, 0, 1, 1, FLinearColor(1, 1, 1, F));
	}
	TextC(Canvas, LoadTitle, W * 0.5f, H * 0.50f, A(Ink, F), 2.f * S);
	TextC(Canvas, LoadSub, W * 0.5f, H * 0.50f + 70 * S, A(Gold, F), 1.f * S);
	static const TCHAR* Tips[] = {
		TEXT("Tip: a smooth tempo - back slowly, through quickly - gives the most club speed."),
		TEXT("Tip: the wind compass shows the wind relative to your aim. Into you, take more club."),
		TEXT("Tip: push straight up through impact; drifting left or right opens or closes the face."),
		TEXT("Tip: deep rough costs distance and spin. A wedge out sideways is no shame.") };
	TextC(Canvas, Tips[((int32)FPlatformTime::Seconds() / 7) % 4], W * 0.5f, H * 0.78f, A(Dim, F), 0.85f * S);
	if (LoadT > 0.8f && !PendingLevel.IsEmpty())
	{
		const FString L = PendingLevel; PendingLevel.Reset();
		UGameplayStatics::OpenLevel(this, FName(*L));
	}
}
