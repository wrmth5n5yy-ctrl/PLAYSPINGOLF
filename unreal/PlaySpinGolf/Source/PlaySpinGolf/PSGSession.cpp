#include "PSGSession.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Dom/JsonObject.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonWriter.h"
#include "Serialization/JsonSerializer.h"
#include "GameFramework/GameUserSettings.h"
#include "HAL/IConsoleManager.h"
#include "Engine/Engine.h"

namespace PSGSession
{
	namespace
	{
		TArray<FCourse> GCourses;
		FRound GRound; FProfile GProfile; FSettings GSettings;
		bool GLoaded = false;
		FString SaveDir() { return FPaths::Combine(FPaths::ProjectSavedDir(), TEXT("PlaySpinGolf")); }

		// a fictional tour: none of these are real players
		const TCHAR* GNames[] = {
			TEXT("Callum Reyes"), TEXT("Tomas Lindqvist"), TEXT("Ari Okafor"), TEXT("Jun Watanabe"), TEXT("Mateo Ferraro"), TEXT("Liam Doherty"),
			TEXT("Sven Halvorsen"), TEXT("Rafael Quintana"), TEXT("Owen Prescott"), TEXT("Kenji Morita"), TEXT("Elias Brandt"), TEXT("Noah Whitlock"),
			TEXT("Diego Salcedo"), TEXT("Hugo Marchetti"), TEXT("Finn Gallagher"), TEXT("Arjun Mehra"), TEXT("Lucas Moreau"), TEXT("Theo Vance"),
			TEXT("Malik Osei"), TEXT("Jonas Keller"), TEXT("Pablo Ibarra"), TEXT("Ryan Castellano"), TEXT("Wes Harlow"), TEXT("Bram de Vries"),
			TEXT("Cole Ashby"), TEXT("Iker Zubiri"), TEXT("Nils Engstrom"), TEXT("Grant Mercer"), TEXT("Tariq Haddad"), TEXT("Reid Calloway"),
			TEXT("Seo-jun Park"), TEXT("Emil Novak"), TEXT("Brody Sutton"), TEXT("Marco Bellini"), TEXT("Quinn Abernathy"), TEXT("Dev Raman"),
			TEXT("Oscar Lund"), TEXT("Felix Hartmann"), TEXT("Jasper Coyle"), TEXT("Rory Fenwick"), TEXT("Anton Petrov"), TEXT("Kai Mendes") };

		void DefaultCourses()
		{
			GCourses.Reset();
			auto Add = [](const TCHAR* Id, const TCHAR* Name, const TCHAR* Blurb, const TCHAR* Prefix, bool bBuilt)
			{ FCourse C; C.Id = Id; C.Name = Name; C.Blurb = Blurb; C.Prefix = Prefix; C.bBuilt = bBuilt; GCourses.Add(C); };
			Add(TEXT("meadow"), TEXT("Meadow Pines"), TEXT("Championship parkland: tall pines, wide fairways, ponds and guarded greens."), TEXT("Hole"), true);
			Add(TEXT("cliffs"), TEXT("Seaside Cliffs"), TEXT("Clifftop links with the ocean in play and strong coastal wind."), TEXT("Cliffs_Hole"), false);
			Add(TEXT("alpine"), TEXT("Alpine Pines"), TEXT("Elevated tees and narrow valleys below snowy peaks."), TEXT("Alpine_Hole"), false);
			Add(TEXT("autumn"), TEXT("Autumn Ridge"), TEXT("Dense golden woods, narrow fairways and plenty of water."), TEXT("Autumn_Hole"), false);
			Add(TEXT("mesa"), TEXT("Desert Mesa"), TEXT("Green ribbons through sand, rock and cactus under a hard desert sun."), TEXT("Mesa_Hole"), false);
		}

		void LoadCourses()
		{
			DefaultCourses();
			const FString Dir = FPaths::Combine(FPaths::ProjectDir(), TEXT("Import"));
			// optional registry: Import/courses.json [{id,name,blurb,prefix,built}] replaces the defaults
			FString Json;
			if (FFileHelper::LoadFileToString(Json, *FPaths::Combine(Dir, TEXT("courses.json"))))
			{
				TArray<TSharedPtr<FJsonValue>> Arr;
				if (FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Json), Arr) && Arr.Num() > 0)
				{
					GCourses.Reset();
					for (const TSharedPtr<FJsonValue>& V : Arr)
					{
						const TSharedPtr<FJsonObject> O = V->AsObject(); FCourse C;
						C.Id = O->GetStringField(TEXT("id")); C.Name = O->GetStringField(TEXT("name")); C.Blurb = O->GetStringField(TEXT("blurb"));
						C.Prefix = O->GetStringField(TEXT("prefix")); C.bBuilt = O->GetBoolField(TEXT("built"));
						GCourses.Add(C);
					}
				}
			}
			// pars and hole counts of the built courses come from their holes file (Import/holes.json for the first course,
			// Import/<id>/holes.json for the others)
			for (int32 Ci = 0; Ci < GCourses.Num(); Ci++)
			{
				FCourse& C = GCourses[Ci];
				const FString Path = Ci == 0 ? FPaths::Combine(Dir, TEXT("holes.json")) : FPaths::Combine(Dir, C.Id, TEXT("holes.json"));
				TSharedPtr<FJsonObject> Obj;
				if (FFileHelper::LoadFileToString(Json, *Path) && FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Json), Obj) && Obj.IsValid())
				{
					C.Pars.Reset();
					for (const TSharedPtr<FJsonValue>& H : Obj->GetArrayField(TEXT("holes"))) C.Pars.Add(H->AsObject()->GetIntegerField(TEXT("par")));
					C.Holes = C.Pars.Num();
				}
				else if (C.bBuilt) C.bBuilt = false;
			}
		}

		TSharedRef<FJsonObject> ProfileJson()
		{
			const FProfile& P = GProfile; TSharedRef<FJsonObject> O = MakeShared<FJsonObject>();
			O->SetStringField(TEXT("name"), P.Name);
			auto I = [&](const TCHAR* K, int32 V) { O->SetNumberField(K, V); };
			I(TEXT("rounds"), P.Rounds); I(TEXT("holes"), P.Holes); I(TEXT("strokes"), P.Strokes); I(TEXT("par"), P.Par);
			I(TEXT("aces"), P.HolesInOne); I(TEXT("eagles"), P.Eagles); I(TEXT("birdies"), P.Birdies); I(TEXT("pars"), P.Pars);
			I(TEXT("bogeys"), P.Bogeys); I(TEXT("worse"), P.Worse); I(TEXT("fairways"), P.Fairways); I(TEXT("fwChances"), P.FairwayChances);
			I(TEXT("gir"), P.GIR); I(TEXT("putts"), P.Putts); I(TEXT("best18"), P.Best18); I(TEXT("best9"), P.Best9);
			O->SetNumberField(TEXT("longestDrive"), P.LongestDrive);
			I(TEXT("careerEvent"), P.CareerEvent); I(TEXT("careerPoints"), P.CareerPoints); I(TEXT("wins"), P.Wins); I(TEXT("top10"), P.Top10);
			I(TEXT("events"), P.Events); I(TEXT("matchW"), P.MatchWins); I(TEXT("matchL"), P.MatchLosses); I(TEXT("matchH"), P.MatchHalves);
			TArray<TSharedPtr<FJsonValue>> CB; for (int32 V : P.ChallengeBest) CB.Add(MakeShared<FJsonValueNumber>(V));
			O->SetArrayField(TEXT("challengeBest"), CB);
			return O;
		}

		void ProfileFrom(const TSharedPtr<FJsonObject>& O)
		{
			FProfile& P = GProfile;
			O->TryGetStringField(TEXT("name"), P.Name);
			auto I = [&](const TCHAR* K, int32& V) { double D; if (O->TryGetNumberField(K, D)) V = (int32)D; };
			I(TEXT("rounds"), P.Rounds); I(TEXT("holes"), P.Holes); I(TEXT("strokes"), P.Strokes); I(TEXT("par"), P.Par);
			I(TEXT("aces"), P.HolesInOne); I(TEXT("eagles"), P.Eagles); I(TEXT("birdies"), P.Birdies); I(TEXT("pars"), P.Pars);
			I(TEXT("bogeys"), P.Bogeys); I(TEXT("worse"), P.Worse); I(TEXT("fairways"), P.Fairways); I(TEXT("fwChances"), P.FairwayChances);
			I(TEXT("gir"), P.GIR); I(TEXT("putts"), P.Putts); I(TEXT("best18"), P.Best18); I(TEXT("best9"), P.Best9);
			O->TryGetNumberField(TEXT("longestDrive"), P.LongestDrive);
			I(TEXT("careerEvent"), P.CareerEvent); I(TEXT("careerPoints"), P.CareerPoints); I(TEXT("wins"), P.Wins); I(TEXT("top10"), P.Top10);
			I(TEXT("events"), P.Events); I(TEXT("matchW"), P.MatchWins); I(TEXT("matchL"), P.MatchLosses); I(TEXT("matchH"), P.MatchHalves);
			const TArray<TSharedPtr<FJsonValue>>* CB;
			if (O->TryGetArrayField(TEXT("challengeBest"), CB)) { P.ChallengeBest.Reset(); for (const TSharedPtr<FJsonValue>& V : *CB) P.ChallengeBest.Add((int32)V->AsNumber()); }
		}

		bool WriteJson(const FString& File, const TSharedRef<FJsonObject>& O)
		{
			FString Out; TSharedRef<TJsonWriter<>> W = TJsonWriterFactory<>::Create(&Out);
			FJsonSerializer::Serialize(O, W);
			return FFileHelper::SaveStringToFile(Out, *FPaths::Combine(SaveDir(), File));
		}
		TSharedPtr<FJsonObject> ReadJson(const FString& File)
		{
			FString In; TSharedPtr<FJsonObject> O;
			if (FFileHelper::LoadFileToString(In, *FPaths::Combine(SaveDir(), File))) FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(In), O);
			return O;
		}
	}

	TArray<FCourse>& Courses() { LoadAll(); return GCourses; }
	FRound& Round() { return GRound; }
	FProfile& Profile() { LoadAll(); return GProfile; }
	FSettings& Settings() { LoadAll(); return GSettings; }

	const TArray<FChallenge>& Challenges()
	{
		static const TArray<FChallenge> C = {
			{ TEXT("Stick It"), TEXT("Approach from 150 yards. Inside 15 ft for 3 stars, 30 ft for 2, the green for 1. Best of 3 balls."), 0 },
			{ TEXT("Find the Fairway"), TEXT("Three drives on the opening hole. A star for each one that finishes on the fairway."), 1 },
			{ TEXT("Sand Save"), TEXT("Splash out of a greenside bunker. Inside 6 ft for 3 stars, 15 ft for 2, the green for 1. Best of 3."), 2 },
			{ TEXT("Lag Master"), TEXT("A 40-foot putt. Hole it or leave it inside 3 ft for 3 stars, 6 ft for 2, 10 ft for 1. Best of 3."), 3 },
			{ TEXT("Clutch Putt"), TEXT("A 20-footer to win. Hole it for 3 stars; inside 2 ft for 1. Three tries."), 4 } };
		return C;
	}
	const TArray<FEvent>& Tournaments()
	{
		static const TArray<FEvent> E = {
			{ TEXT("PlaySpin Open"), 1, 18, 40, 0.05, 1, 1000 },
			{ TEXT("Meadow Pines Classic"), 1, 18, 30, 0.15, 1, 600 },
			{ TEXT("Twilight Nine (front)"), 1, 9, 24, 0.20, 0, 250 },
			{ TEXT("Back Nine Shootout"), 10, 18, 24, 0.12, 2, 300 },
			{ TEXT("Windy City Invitational"), 1, 18, 36, 0.10, 2, 800 } };
		return E;
	}
	const TArray<FEvent>& CareerSchedule()
	{
		// a season: start on the regional tour (9-hole events, weaker field) and climb to the majors
		static const TArray<FEvent> E = {
			{ TEXT("Q-School: Stage One"), 1, 9, 30, 0.45, 1, 100 },
			{ TEXT("Regional Tour: Pines Pro-Am"), 10, 18, 30, 0.35, 1, 150 },
			{ TEXT("Regional Tour: Lakeside Open"), 1, 18, 36, 0.28, 1, 250 },
			{ TEXT("Challenger: Golden Hour Classic"), 1, 18, 36, 0.20, 2, 400 },
			{ TEXT("Challenger: Fairway Championship"), 1, 18, 40, 0.14, 1, 500 },
			{ TEXT("Tour: Meadow Pines Invitational"), 1, 18, 40, 0.08, 1, 800 },
			{ TEXT("Major: The PlaySpin Championship"), 1, 18, 42, 0.02, 2, 1500 } };
		return E;
	}

	void LoadAll()
	{
		if (GLoaded) return;
		GLoaded = true;
		LoadCourses();
		if (TSharedPtr<FJsonObject> P = ReadJson(TEXT("profile.json"))) ProfileFrom(P);
		if (TSharedPtr<FJsonObject> S = ReadJson(TEXT("settings.json")))
		{
			double D; bool B;
			if (S->TryGetNumberField(TEXT("quality"), D)) GSettings.Quality = (int32)D;
			if (S->TryGetNumberField(TEXT("resScale"), D)) GSettings.ResScale = (int32)D;
			if (S->TryGetNumberField(TEXT("volume"), D)) GSettings.Volume = (float)D;
			if (S->TryGetBoolField(TEXT("tracer"), B)) GSettings.bTracer = B;
			if (S->TryGetBoolField(TEXT("aimRing"), B)) GSettings.bAimRing = B;
		}
		GProfile.ChallengeBest.SetNum(Challenges().Num());
	}

	void SaveProfile() { LoadAll(); WriteJson(TEXT("profile.json"), ProfileJson()); }
	void SaveSettings()
	{
		TSharedRef<FJsonObject> S = MakeShared<FJsonObject>();
		S->SetNumberField(TEXT("quality"), GSettings.Quality); S->SetNumberField(TEXT("resScale"), GSettings.ResScale);
		S->SetNumberField(TEXT("volume"), GSettings.Volume); S->SetBoolField(TEXT("tracer"), GSettings.bTracer); S->SetBoolField(TEXT("aimRing"), GSettings.bAimRing);
		WriteJson(TEXT("settings.json"), S);
	}
	void ApplySettings()
	{
		LoadAll();
		if (GEngine)
			if (UGameUserSettings* U = GEngine->GetGameUserSettings())
			{
				U->SetOverallScalabilityLevel(FMath::Clamp(GSettings.Quality, 0, 3));
				U->ApplyNonResolutionSettings();
			}
		if (IConsoleVariable* V = IConsoleManager::Get().FindConsoleVariable(TEXT("r.ScreenPercentage"))) V->Set((float)FMath::Clamp(GSettings.ResScale, 50, 100), ECVF_SetByGameSetting);
	}

	const TCHAR* ModeName(EMode M)
	{
		switch (M)
		{
		case EMode::Match: return TEXT("Match Play");
		case EMode::Stableford: return TEXT("Stableford");
		case EMode::Tournament: return TEXT("Tournament");
		case EMode::Career: return TEXT("Career");
		case EMode::Practice: return TEXT("Practice");
		case EMode::Challenge: return TEXT("Challenge");
		default: return TEXT("Stroke Play");
		}
	}

	FString LevelFor(int32 Course, int32 Hole)
	{
		const TArray<FCourse>& C = Courses();
		return FString::Printf(TEXT("%s%d"), C.IsValidIndex(Course) ? *C[Course].Prefix : TEXT("Hole"), Hole);
	}
	int32 ParFor(int32 Course, int32 Hole)
	{
		const TArray<FCourse>& C = Courses();
		return C.IsValidIndex(Course) && C[Course].Pars.IsValidIndex(Hole - 1) ? C[Course].Pars[Hole - 1] : 4;
	}

	void BeginRound(EMode M, int32 Course, int32 First, int32 Last)
	{
		const int32 D = GRound.Difficulty, W = GRound.Wind, T = GRound.Tees, P = GRound.Pins, Pr = GRound.Practice, Ch = GRound.Challenge;   // keep the chosen options
		GRound = FRound(); GRound.Difficulty = D; GRound.Wind = W; GRound.Tees = T; GRound.Pins = P; GRound.Practice = Pr; GRound.Challenge = Ch;
		GRound.bActive = true; GRound.Mode = M; GRound.Course = Course; GRound.First = First; GRound.Last = FMath::Max(First, Last);
		if (M == EMode::Match)
		{
			FAIPlayer O; O.Name = TEXT("CPU"); O.Skill = D == 0 ? 0.55 : D == 1 ? 0.25 : 0.05; GRound.Field.Add(O);
		}
	}

	void BeginEvent(const FEvent& E, bool bCareer)
	{
		BeginRound(bCareer ? EMode::Career : EMode::Tournament, 0, E.First, E.Last);
		GRound.Wind = E.Wind; GRound.EventName = E.Name; GRound.EventPoints = E.Points;
		FRandomStream Rs((int32)(FDateTime::Now().GetTicks() % 1000003));
		TArray<int32> Idx; for (int32 i = 0; i < UE_ARRAY_COUNT(GNames); i++) Idx.Add(i);
		for (int32 i = Idx.Num() - 1; i > 0; i--) Idx.Swap(i, Rs.RandRange(0, i));
		for (int32 i = 0; i < FMath::Min(E.Field - 1, Idx.Num()); i++)
		{
			FAIPlayer A; A.Name = GNames[Idx[i]];
			A.Skill = E.Strength + Rs.FRandRange(-0.12, 0.25);      // spread of form across the field
			GRound.Field.Add(A);
		}
	}

	int32 StablefordPoints(int32 Strokes, int32 Par) { return FMath::Max(0, 2 + Par - Strokes); }

	int32 SimHole(double Skill, int32 Par, FRandomStream& Rs)
	{
		// distribution of scores relative to par for a player averaging `Skill` over par per hole
		const double S = FMath::Clamp(Skill, -0.3, 1.5);
		const double PEagle = Par >= 5 ? FMath::Max(0.0, 0.05 - S * 0.06) : 0.003;
		const double PBirdie = FMath::Clamp(0.20 - S * 0.22, 0.02, 0.4) + (Par >= 5 ? 0.12 : 0);
		const double PBogey = FMath::Clamp(0.14 + S * 0.45, 0.04, 0.55);
		const double PDouble = FMath::Clamp(0.015 + S * 0.18, 0.0, 0.3);
		const double R = Rs.FRand();
		if (R < PEagle) return Par - 2;
		if (R < PEagle + PBirdie) return Par - 1;
		if (R < PEagle + PBirdie + PDouble) return Par + 2 + (Rs.FRand() < S * 0.3 ? 1 : 0);
		if (R < PEagle + PBirdie + PDouble + PBogey) return Par + 1;
		return Par;
	}

	void SimFieldHole(int32 Par)
	{
		static FRandomStream Rs((int32)(FDateTime::Now().GetTicks() % 999983));
		for (FAIPlayer& A : GRound.Field) A.Scores.Add(SimHole(A.Skill, Par, Rs));
		if (GRound.Mode == EMode::Match && GRound.Field.Num() > 0) GRound.Opp.Add(GRound.Field[0].Scores.Last());
	}

	int32 MatchStatus()
	{
		int32 Up = 0;
		for (int32 i = 0; i < GRound.Strokes.Num() && i < GRound.Opp.Num(); i++) Up += GRound.Strokes[i] < GRound.Opp[i] ? 1 : GRound.Strokes[i] > GRound.Opp[i] ? -1 : 0;
		return Up;
	}

	int32 PlayerPosition(int32& OutTied)
	{
		const int32 N = GRound.Strokes.Num(), Me = GRound.Total();
		int32 Better = 0; OutTied = 0;
		for (const FAIPlayer& A : GRound.Field)
		{
			int32 T = 0; for (int32 i = 0; i < N && i < A.Scores.Num(); i++) T += A.Scores[i];
			if (T < Me) Better++; else if (T == Me) OutTied++;
		}
		return Better + 1;
	}

	FString ToPar(int32 D) { return D == 0 ? FString(TEXT("E")) : FString::Printf(TEXT("%+d"), D); }

	void RecordHole(int32 Strokes, int32 Par, int32 Putts, bool bChance, bool bFw, bool bGir, double Drive)
	{
		GRound.Strokes.Add(Strokes); GRound.Pars.Add(Par); GRound.Putts.Add(Putts);
		GRound.FairwayChance.Add(bChance); GRound.Fairway.Add(bFw); GRound.GIR.Add(bGir);
		FProfile& P = Profile();
		P.Holes++; P.Strokes += Strokes; P.Par += Par; P.Putts += Putts; P.GIR += bGir ? 1 : 0;
		P.FairwayChances += bChance ? 1 : 0; P.Fairways += bChance && bFw ? 1 : 0;
		const int32 D = Strokes - Par;
		if (Strokes == 1) P.HolesInOne++;
		if (D <= -2) P.Eagles++; else if (D == -1) P.Birdies++; else if (D == 0) P.Pars++; else if (D == 1) P.Bogeys++; else P.Worse++;
		P.LongestDrive = FMath::Max(P.LongestDrive, Drive);
		SaveProfile();
	}

	void FinishRound()
	{
		if (GRound.bFinished) return;
		GRound.bFinished = true;
		FProfile& P = Profile();
		const int32 N = GRound.Strokes.Num(), T = GRound.Total();
		if (N >= 18) { P.Rounds++; P.Best18 = P.Best18 == 0 ? T : FMath::Min(P.Best18, T); }
		else if (N >= 9) { P.Rounds++; P.Best9 = P.Best9 == 0 ? T : FMath::Min(P.Best9, T); }
		if (GRound.Mode == EMode::Match)
		{
			const int32 S = MatchStatus();
			(S > 0 ? P.MatchWins : S < 0 ? P.MatchLosses : P.MatchHalves)++;
		}
		if (GRound.Mode == EMode::Tournament || GRound.Mode == EMode::Career)
		{
			int32 Tied = 0; const int32 Pos = PlayerPosition(Tied);
			P.Events++;
			if (Pos == 1 && Tied == 0) P.Wins++;
			if (Pos <= 10) P.Top10++;
			if (GRound.Mode == EMode::Career)
			{
				// points by finish: win 100%, then sliding down the field
				const double Share = Pos == 1 ? 1.0 : FMath::Max(0.03, 0.6 * FMath::Pow(0.86, Pos - 2));
				P.CareerPoints += FMath::RoundToInt(GRound.EventPoints * Share);
				P.CareerEvent = FMath::Min(P.CareerEvent + 1, CareerSchedule().Num());
			}
		}
		SaveProfile();
	}

	int32 CareerRank()
	{
		// a 250-player world ranking; points needed for each place fall off steeply from the top
		const int32 Pts = Profile().CareerPoints;
		return FMath::Clamp(250 - FMath::RoundToInt(FMath::Sqrt((double)Pts) * 6.2), 1, 250);
	}
}
