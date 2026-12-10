// The player: owns the ball, the camera, the mouse swing and the hole's scoring.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "PSGPhysics.h"
#include "PSGGolfer.generated.h"

class UStaticMeshComponent;
class USpringArmComponent;
class UCameraComponent;
class UPrimitiveComponent;

// timing of the hole intro card and the pause after each shot (seconds)
namespace PSGTiming { constexpr double IntroLen = 3.2, ResultLen = 2.4; }

UENUM()
enum class EPSGState : uint8 { Aim, Swing, Flight, Result, Holed, Finished };

UCLASS()
class PLAYSPINGOLF_API APSGGolfer : public APawn
{
	GENERATED_BODY()

public:
	APSGGolfer();
	virtual void Tick(float DeltaSeconds) override;
	virtual void BeginPlay() override;

	// read by the HUD
	EPSGState State = EPSGState::Aim;
	int32 HoleNum = 1, Par = 4, Strokes = 0, ClubIdx = 0;
	double AimDeg = 0, Shape = 0, SpinIntent = 0;
	double SwingPower = 0, SwingPeak = 0;
	bool bHaveShot = false;
	PSG::FImpact LastImpact;
	double LastCarry = 0, LastTotal = 0;
	FString Message, LastStrike;
	double MessageTime = 0;
	int32 TotalStrokes = 0, TotalPar = 0;
	// presentation: hole intro card, the pause after each shot, the shot tracer, help and launch-monitor toggles
	double IntroTime = 0, ResultTime = 0;
	FString ResultLine, ResultSub;
	TArray<FVector> Trail;           // world positions of the last shot's flight, for the tracer
	bool bShowHelp = true, bShowMonitor = true;
	int32 HoleYards = 0;
	// round flow (PSGSession holds the round): pause menu, per-hole stats, practice spots and challenge attempts
	bool bPaused = false;
	int32 Attempt = 0, AttemptStars = 0, PuttsThisHole = 0;
	bool bFairwayHit = false, bGIR = false;
	double DriveYd = 0;
	void PauseAction(int32 Action);   // 0 resume, 1 restart hole, 2 quit to the main menu
	void GoToMenu();
	bool RoundOver() const;

	PSG::ESurf LieSurf() const;
	double DistToPinYd() const;
	FVector2D PinYd() const { return Pin; }
	FVector BallYd() const { return Ball.P; }
	bool HasNextHole() const;
	FVector PinWorld() const;
	FVector BallWorld() const { return ToWorld(Ball.P); }
	bool AimTargetWorld(FVector& Out, double& OutYd) const;   // where a full shot with this club would land

private:
	UPROPERTY(VisibleAnywhere) TObjectPtr<USceneComponent> Root;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> BallMesh;
	UPROPERTY(VisibleAnywhere) TObjectPtr<USpringArmComponent> Arm;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UCameraComponent> Cam;

	PSG::FBall Ball;
	TArray<TWeakObjectPtr<UPrimitiveComponent>> TerrainComps;
	FVector ShotStart = FVector::ZeroVector;
	FVector2D Pin = FVector2D::ZeroVector;
	TArray<uint8> Surf; double SurfX0 = 0, SurfY0 = 0, SurfSt = 1; int32 SurfNx = 0, SurfNy = 0;
	double Accum = 0, FlightTime = 0, CamYaw = 0, CamPitch = -14, CamDist = 420;
	bool bCarryDone = false;

	// swing gesture (mouse): hold left button, pull back (down) for the backswing, push forward (up) through impact
	double SwingY = 0, SwingX = 0, BackStartT = 0, TopT = 0, TopX = 0, DownDev = 0; int32 DownN = 0;
	TArray<FVector2D> DownPts;

	void LoadHoleData();
	PSG::ESurf SurfAt(double X, double Y) const;
	bool GroundAt(double X, double Y, double& OutZ, FVector& OutN) const; // yards
	void ResetToBall();
	void TickAim(float Dt);
	void TickSwing(float Dt);
	void HitShot(double Power, double FaceErr, double Tempo, double Path, double OffH);
	void TickFlight(float Dt);
	void EndShot(bool bWater, bool bOut, bool bHoled);
	void PlaceVisuals();
	void Say(const FString& M) { Message = M; MessageTime = 4; }
	void AutoClub();
	FVector2D SpotStart = FVector2D::ZeroVector, TeeXY = FVector2D::ZeroVector; bool bHaveSpot = false, bBackToTee = false;
	bool FindSpot(int32 Kind, double Want, FVector2D& Out) const;   // Kind: 0 green, 1 fairway, 2 sand, 3 tee
	void PlaceBallAt(const FVector2D& P);
	void SetupStart();
	void AfterResult();
	void ChallengeShot(bool bHoled, bool bLost);
	void HoleDone();

	static FVector ToWorld(const FVector& Yd) { return FVector(Yd.X * PSG::YardCm, -Yd.Y * PSG::YardCm, Yd.Z * PSG::YardCm); }
	static FVector ToYards(const FVector& W) { return FVector(W.X / PSG::YardCm, -W.Y / PSG::YardCm, W.Z / PSG::YardCm); }
};
