// PlaySpin Golf session state shared by the menu and the course levels: the course list, the round being played
// (mode, holes, difficulty, conditions, scores, opponent and tournament field), the saved player profile and statistics,
// and the game settings. Plain C++ statics, so it survives the level change between holes within one game session;
// the profile and settings are saved as JSON in Saved/PlaySpinGolf/.
#pragma once

#include "CoreMinimal.h"

class UWorld;

namespace PSGSession
{
	enum class EMode : uint8 { Stroke, Match, Stableford, Tournament, Career, Practice, Challenge };

	struct FCourse
	{
		FString Id, Name, Blurb, Prefix;   // Prefix + hole number = level name (e.g. "Hole3")
		int32 Holes = 18;
		bool bBuilt = false;               // false: shown in Course Select as in development, not playable yet
		TArray<int32> Pars;
	};

	struct FAIPlayer
	{
		FString Name; double Skill = 0;     // average strokes over par per hole
		TArray<int32> Scores;
		int32 Total() const { int32 T = 0; for (int32 S : Scores) T += S; return T; }
	};

	struct FChallenge { FString Name, Goal; int32 Kind = 0; };
	struct FEvent { FString Name; int32 First = 1, Last = 18, Field = 40; double Strength = 0.1; int32 Wind = 1; int32 Points = 500; };

	struct FRound
	{
		bool bActive = false;
		EMode Mode = EMode::Stroke;
		int32 Course = 0, First = 1, Last = 18;
		int32 Difficulty = 1;   // 0 amateur, 1 pro, 2 tour
		int32 Wind = 1;         // 0 calm, 1 normal, 2 windy
		int32 Tees = 1;         // 0 forward, 1 championship
		int32 Pins = 1;         // 0 easy, 1 normal, 2 sunday
		int32 Challenge = 0, ChallengeStars = 0;
		int32 Practice = 0;     // 0 driving range, 1 short game, 2 putting, 3 bunker, 4 free play
		FString EventName; int32 EventPoints = 0;
		TArray<int32> Strokes, Pars, Putts, Opp;
		TArray<bool> Fairway, FairwayChance, GIR;
		TArray<FAIPlayer> Field;
		bool bFinished = false;
		int32 Total() const { int32 T = 0; for (int32 S : Strokes) T += S; return T; }
		int32 TotalPar() const { int32 T = 0; for (int32 S : Pars) T += S; return T; }
	};

	struct FProfile
	{
		FString Name = TEXT("Player");
		int32 Rounds = 0, Holes = 0, Strokes = 0, Par = 0;
		int32 HolesInOne = 0, Eagles = 0, Birdies = 0, Pars = 0, Bogeys = 0, Worse = 0;
		int32 Fairways = 0, FairwayChances = 0, GIR = 0, Putts = 0, Best18 = 0, Best9 = 0;
		double LongestDrive = 0;
		int32 CareerEvent = 0, CareerPoints = 0, Wins = 0, Top10 = 0, Events = 0;
		int32 MatchWins = 0, MatchLosses = 0, MatchHalves = 0;
		TArray<int32> ChallengeBest;
	};

	struct FSettings { int32 Quality = 1; int32 ResScale = 100; bool bTracer = true; bool bAimRing = true; float Volume = 0.8f; };

	TArray<FCourse>& Courses();
	const TArray<FChallenge>& Challenges();
	const TArray<FEvent>& Tournaments();
	const TArray<FEvent>& CareerSchedule();
	FRound& Round();
	FProfile& Profile();
	FSettings& Settings();

	void LoadAll();                       // once per process: courses, profile, settings
	void SaveProfile();
	void SaveSettings();
	void ApplySettings();                 // graphics preset and resolution scale

	const TCHAR* ModeName(EMode M);
	FString LevelFor(int32 Course, int32 Hole);
	int32 ParFor(int32 Course, int32 Hole);
	void BeginRound(EMode M, int32 Course, int32 First, int32 Last);
	void BeginEvent(const FEvent& E, bool bCareer);
	int32 StablefordPoints(int32 Strokes, int32 Par);
	int32 SimHole(double Skill, int32 Par, FRandomStream& Rs);
	void SimFieldHole(int32 Par);         // opponent and tournament field play the hole just finished
	int32 MatchStatus();                  // + = holes up for the player
	int32 PlayerPosition(int32& OutTied); // tournament position (1 = leading)
	FString ToPar(int32 D);
	void RecordHole(int32 Strokes, int32 Par, int32 Putts, bool bFairwayChance, bool bFairway, bool bGIR, double Drive);
	void FinishRound();                   // fold the round into the profile (once)
	int32 CareerRank();
}
