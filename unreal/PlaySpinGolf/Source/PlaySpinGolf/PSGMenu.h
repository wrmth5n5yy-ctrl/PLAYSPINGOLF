// PlaySpin Golf front end: the MainMenu level uses this game mode. A camera pawn flies slow cinematic shots over the
// first hole (golden hour, pines, the green) behind a title screen and the main menu drawn on the HUD canvas.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/HUD.h"
#include "PSGMenu.generated.h"

class UCameraComponent;

UCLASS()
class PLAYSPINGOLF_API APSGMenuGameMode : public AGameModeBase
{
	GENERATED_BODY()
public:
	APSGMenuGameMode();
};

UCLASS()
class PLAYSPINGOLF_API APSGMenuPawn : public APawn
{
	GENERATED_BODY()
public:
	APSGMenuPawn();
	virtual void BeginPlay() override;
	virtual void Tick(float Dt) override;
	float ShotFade = 0;   // 0..1 dip to black between camera shots (drawn by the HUD)
private:
	UPROPERTY(VisibleAnywhere) TObjectPtr<UCameraComponent> Cam;
	FVector Tee = FVector::ZeroVector, Pin = FVector(0, -30000, 0);
	double T = 0;
	float GroundZ(const FVector& P) const;
};

UCLASS()
class PLAYSPINGOLF_API APSGMenuHUD : public AHUD
{
	GENERATED_BODY()
public:
	virtual void BeginPlay() override;
	virtual void DrawHUD() override;
private:
	enum class EScreen : uint8 { Title, Main, Setup, Career, Tour, Practice, Challenge, Courses, Profile, Stats, Settings, Multi, Exit, Loading };
	EScreen Screen = EScreen::Title;
	float ScreenT = 0, TitleT = 0, LoadT = 0;
	FString PendingLevel, LoadTitle, LoadSub;
	TMap<FString, float> Hover; FString HotId;
	bool bClick = false, bConfirmReset = false;
	float Mx = 0, My = 0, S = 1, W = 0, H = 0;
	// round setup choices
	int32 SetCourse = 0, SetHoles = 0, SetFormat = 0, SetPracticeHole = 1;

	void Go(EScreen To);
	void StartLevel(const FString& Level, const FString& Title, const FString& Sub);
	void StartRound();
	bool Button(const FString& Id, float X, float Y, float Wd, float Ht, const FString& Label, const FString& Sub = FString(), bool bEnabled = true, bool bPrimary = false);
	void Selector(const FString& Id, float X, float Y, float Wd, const FString& Label, const TArray<FString>& Opts, int32& Idx);
	void Header(const FString& Title, const FString& Sub);
	bool Back();

	void DrawTitle(); void DrawMain(); void DrawSetup(); void DrawCareer(); void DrawTour(); void DrawPractice(); void DrawChallenge();
	void DrawCourses(); void DrawProfile(); void DrawStats(); void DrawSettings(); void DrawMulti(); void DrawExit(); void DrawLoading();
};
