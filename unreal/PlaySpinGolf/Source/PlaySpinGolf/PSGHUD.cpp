// PlaySpin Golf HUD, laid out like a golf broadcast:
//   top left     scorebug (hole, par, yards, strokes, round to par) with the lie and distance under it
//   top right    wind compass (arrow relative to your aim) with air density and ground firmness
//   bottom right club card (club, carry, shot shape and spin)
//   bottom       segmented swing meter with the full-power zone marked
//   right        launch monitor after a shot (Tab hides it)
//   in the world a target ring where a full shot with this club lands, a yardage tag on the flag and a shot tracer
//   centre       hole intro card, the result of each shot, and messages
#include "PSGHUD.h"
#include "PSGGolfer.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "GameFramework/PlayerController.h"

using namespace PSG;

namespace
{
	const FLinearColor Panel(0.012f, 0.030f, 0.024f, 0.78f), PanelLo(0.0f, 0.0f, 0.0f, 0.55f);
	const FLinearColor Gold(1.f, 0.80f, 0.28f), Mint(0.45f, 0.92f, 0.55f), Soft(0.80f, 0.88f, 0.82f), Dim(0.55f, 0.62f, 0.58f);
	FLinearColor WithA(FLinearColor C, float A) { C.A *= A; return C; }
	FLinearColor SurfColour(ESurf S)
	{
		switch (S)
		{
		case ESurf::Green: return FLinearColor(0.35f, 0.85f, 0.40f);
		case ESurf::Fairway: case ESurf::Tee: case ESurf::Fringe: return FLinearColor(0.55f, 0.85f, 0.35f);
		case ESurf::Sand: return FLinearColor(0.95f, 0.85f, 0.55f);
		case ESurf::Water: return FLinearColor(0.35f, 0.65f, 1.f);
		case ESurf::DeepRough: return FLinearColor(0.75f, 0.55f, 0.25f);
		default: return FLinearColor(0.40f, 0.65f, 0.30f);
		}
	}
}

void APSGHUD::Text(const FString& S, float X, float Y, const FLinearColor& C, float Scale)
{
	if (!Canvas) return;
	UFont* F = GEngine->GetMediumFont();
	Canvas->SetDrawColor(FColor(0, 0, 0, (uint8)(150 * C.A)));
	Canvas->DrawText(F, S, X + 1.5f, Y + 1.5f, Scale, Scale);
	Canvas->SetDrawColor(C.ToFColor(true));
	Canvas->DrawText(F, S, X, Y, Scale, Scale);
}

float APSGHUD::TextW(const FString& S, float Scale)
{
	float W = 0, H = 0; Canvas->StrLen(GEngine->GetMediumFont(), S, W, H); return W * Scale;
}

void APSGHUD::TextC(const FString& S, float Cx, float Y, const FLinearColor& C, float Scale) { Text(S, Cx - TextW(S, Scale) * 0.5f, Y, C, Scale); }

void APSGHUD::Ring(float Cx, float Cy, float R, const FLinearColor& C, float Th, int32 Segs)
{
	for (int32 i = 0; i < Segs; i++)
	{
		const float A0 = 2 * PI * i / Segs, A1 = 2 * PI * (i + 1) / Segs;
		DrawLine(Cx + R * FMath::Cos(A0), Cy + R * FMath::Sin(A0), Cx + R * FMath::Cos(A1), Cy + R * FMath::Sin(A1), C, Th);
	}
}

bool APSGHUD::ToScreen(const FVector& W, FVector2D& Out) const
{
	return PlayerOwner && PlayerOwner->ProjectWorldLocationToScreen(W, Out, true);
}

void APSGHUD::DrawHUD()
{
	Super::DrawHUD();
	APSGGolfer* Golfer = Cast<APSGGolfer>(GetOwningPawn());
	if (!Golfer || !Canvas) return;
	const float W = Canvas->ClipX, H = Canvas->ClipY, S = FMath::Max(0.8f, H / 820.f);
	const EPSGState St = Golfer->State;
	const bool bAddress = St == EPSGState::Aim || St == EPSGState::Swing;
	const float Intro = (float)FMath::Clamp(Golfer->IntroTime / 0.6, 0.0, 1.0);          // 1 while the intro card shows
	const float UiA = 1.f - (float)FMath::Clamp((Golfer->IntroTime - 0.6) / 0.6, 0.0, 1.0); // panels fade in as the intro ends
	const FClub& Club = Clubs()[Golfer->ClubIdx];

	// ---------- world overlays ----------
	if (Golfer->Trail.Num() > 1 && (St == EPSGState::Flight || St == EPSGState::Result || St == EPSGState::Holed))
	{
		FVector2D A, B; bool bA = ToScreen(Golfer->Trail[0], A);
		const int32 N = Golfer->Trail.Num();
		for (int32 i = 1; i < N; i++)
		{
			const bool bB = ToScreen(Golfer->Trail[i], B);
			const float T = (float)i / N;
			if (bA && bB) DrawLine(A.X, A.Y, B.X, B.Y, FLinearColor(1.f, 0.35f + 0.5f * T, 0.2f + 0.6f * T, 0.9f), 3.f * S);
			A = B; bA = bB;
		}
	}
	if (bAddress && UiA > 0.5f)
	{
		FVector Tw; double Yd; FVector2D P;
		if (Golfer->AimTargetWorld(Tw, Yd) && ToScreen(Tw + FVector(0, 0, 5), P))
		{
			const float R = FMath::Clamp(5200.f / FMath::Max(300.f, (float)FVector::Dist(Tw, Golfer->BallWorld())) * 18.f * S, 8.f * S, 34.f * S);
			Ring(P.X, P.Y, R, FLinearColor(1, 1, 1, 0.85f), 2.f * S);
			Ring(P.X, P.Y, R * 0.35f, WithA(Gold, 0.9f), 2.f * S, 16);
			if (!Club.bPutter) TextC(FString::Printf(TEXT("%.0f"), Yd), P.X, P.Y - R - 22 * S, FLinearColor::White, 0.9f * S);
		}
	}
	{
		FVector2D P;
		if (St != EPSGState::Flight && ToScreen(Golfer->PinWorld() + FVector(0, 0, 250), P) && Golfer->LieSurf() != ESurf::Green && UiA > 0.5f)
		{
			const FString L = FString::Printf(TEXT("%.0f yd"), Golfer->DistToPinYd());
			const float Tw = TextW(L, 0.9f * S);
			DrawRect(Panel, P.X - Tw * 0.5f - 8 * S, P.Y - 26 * S, Tw + 16 * S, 22 * S);
			DrawRect(Gold, P.X - Tw * 0.5f - 8 * S, P.Y - 4 * S, Tw + 16 * S, 2 * S);
			TextC(L, P.X, P.Y - 24 * S, FLinearColor::White, 0.9f * S);
		}
	}

	// ---------- scorebug (top left) ----------
	if (UiA > 0)
	{
		const float X = 24 * S, Y = 24 * S, Wd = 300 * S;
		DrawRect(WithA(Panel, UiA), X, Y, Wd, 44 * S);
		DrawRect(WithA(Gold, UiA), X, Y, 6 * S, 44 * S);
		Text(FString::Printf(TEXT("HOLE %d"), Golfer->HoleNum), X + 18 * S, Y + 8 * S, WithA(FLinearColor::White, UiA), 1.45f * S);
		const FString Info = FString::Printf(TEXT("PAR %d    %d YDS"), Golfer->Par, Golfer->HoleYards);
		Text(Info, X + Wd - TextW(Info, 0.95f * S) - 14 * S, Y + 14 * S, WithA(Soft, UiA), 0.95f * S);
		DrawRect(WithA(PanelLo, UiA), X, Y + 44 * S, Wd, 30 * S);
		Text(FString::Printf(TEXT("Stroke %d"), Golfer->Strokes + (St == EPSGState::Holed ? 0 : 1)), X + 18 * S, Y + 50 * S, WithA(FLinearColor::White, UiA), S);
		const int32 Tot = Golfer->TotalStrokes, TP = Golfer->TotalPar;
		const FString Rd = TP > 0 ? (Tot == TP ? FString(TEXT("Round E")) : FString::Printf(TEXT("Round %s%d"), Tot > TP ? TEXT("+") : TEXT(""), Tot - TP)) : FString(TEXT("Round E"));
		Text(Rd, X + Wd - TextW(Rd, S) - 14 * S, Y + 50 * S, WithA(Tot > TP && TP > 0 ? FLinearColor(1.f, 0.6f, 0.5f) : Mint, UiA), S);
		// lie chip
		const ESurf L = Golfer->LieSurf();
		const FString Lie = FString::Printf(TEXT("%s    %.0f yd to pin"), LieFor(L).Name, Golfer->DistToPinYd());
		const float Lw = TextW(Lie, 0.95f * S) + 40 * S;
		DrawRect(WithA(Panel, UiA), X, Y + 84 * S, Lw, 28 * S);
		DrawRect(WithA(SurfColour(L), UiA), X + 10 * S, Y + 93 * S, 10 * S, 10 * S);
		Text(Lie, X + 28 * S, Y + 89 * S, WithA(FLinearColor::White, UiA), 0.95f * S);
	}

	// ---------- wind compass (top right) ----------
	if (UiA > 0)
	{
		const float Pw = 210 * S, X = W - Pw - 24 * S, Y = 24 * S;
		DrawRect(WithA(Panel, UiA), X, Y, Pw, 88 * S);
		const float Cx = X + 44 * S, Cy = Y + 44 * S, R = 30 * S;
		Ring(Cx, Cy, R, WithA(Dim, UiA), 1.5f * S);
		DrawLine(Cx, Cy - R - 4 * S, Cx, Cy - R + 5 * S, WithA(Gold, UiA), 2 * S);   // tick at the top = your aim
		const double Mph = GWind.Size() / 0.48889;
		FString Kind = TEXT("Calm");
		if (Mph > 0.5)
		{
			const double Rel = FMath::DegreesToRadians(FMath::RadiansToDegrees(FMath::Atan2(GWind.X, GWind.Y)) - Golfer->AimDeg);
			const float Dx = (float)FMath::Sin(Rel), Dy = (float)-FMath::Cos(Rel);
			const FLinearColor Wc = WithA(FLinearColor(0.55f, 0.85f, 1.f), UiA);
			const float L = R * 0.8f;
			DrawLine(Cx - Dx * L, Cy - Dy * L, Cx + Dx * L, Cy + Dy * L, Wc, 3 * S);
			DrawLine(Cx + Dx * L, Cy + Dy * L, Cx + Dx * L * 0.35f - Dy * L * 0.5f, Cy + Dy * L * 0.35f + Dx * L * 0.5f, Wc, 3 * S);
			DrawLine(Cx + Dx * L, Cy + Dy * L, Cx + Dx * L * 0.35f + Dy * L * 0.5f, Cy + Dy * L * 0.35f - Dx * L * 0.5f, Wc, 3 * S);
			Kind = Dy < -0.6f ? TEXT("Helping") : Dy > 0.6f ? TEXT("Into you") : Dx > 0 ? TEXT("Left to right") : TEXT("Right to left");
		}
		Text(Mph > 0.5 ? FString::Printf(TEXT("%.0f mph"), Mph) : FString(TEXT("Calm")), X + 88 * S, Y + 10 * S, WithA(FLinearColor::White, UiA), 1.3f * S);
		if (Mph > 0.5) Text(Kind, X + 88 * S, Y + 38 * S, WithA(Soft, UiA), 0.9f * S);
		Text(FString::Printf(TEXT("Air %.0f%%   %s"), GAir * 100, GFirm > 1.08 ? TEXT("Firm") : GFirm < 0.93 ? TEXT("Soft") : TEXT("Normal")), X + 88 * S, Y + 60 * S, WithA(Dim, UiA), 0.85f * S);
	}

	// ---------- club card (bottom right) ----------
	if (bAddress && UiA > 0)
	{
		const float Pw = 250 * S, X = W - Pw - 24 * S, Y = H - 120 * S;
		DrawRect(WithA(Panel, UiA), X, Y, Pw, 96 * S);
		DrawRect(WithA(Mint, UiA), X, Y, 6 * S, 96 * S);
		Text(Club.Name, X + 18 * S, Y + 8 * S, WithA(FLinearColor::White, UiA), 1.4f * S);
		Text(Club.bPutter ? FString(TEXT("Putter")) : FString::Printf(TEXT("Carry %.0f yd"), Club.Carry), X + 18 * S, Y + 40 * S, WithA(Gold, UiA), S);
		const FString Shape = FMath::Abs(Golfer->Shape) < 0.01 ? TEXT("Straight") : Golfer->Shape < 0 ? TEXT("Draw") : TEXT("Fade");
		const FString Spin = FMath::Abs(Golfer->SpinIntent) < 0.01 ? TEXT("Normal spin") : Golfer->SpinIntent > 0 ? TEXT("More spin") : TEXT("Less spin");
		Text(Shape + TEXT("   ") + Spin, X + 18 * S, Y + 66 * S, WithA(Soft, UiA), 0.9f * S);
	}

	// ---------- swing meter ----------
	if (bAddress && UiA > 0.5f)
	{
		const float Mw = 380 * S, Mh = 14 * S, Mx = W * 0.5f - Mw * 0.5f, My = H - 64 * S;
		DrawRect(PanelLo, Mx - 4 * S, My - 4 * S, Mw + 8 * S, Mh + 8 * S);
		const int32 Seg = 20; const float Gap = 3 * S, Sw = (Mw - Gap * (Seg - 1)) / Seg;
		for (int32 i = 0; i < Seg; i++)
		{
			const float F0 = (float)i / Seg;
			const bool bOn = Golfer->SwingPower > F0 + 0.001;
			const FLinearColor C = F0 >= 0.9f ? Gold : FLinearColor(0.35f, 0.85f, 0.45f);
			DrawRect(bOn ? C : FLinearColor(1, 1, 1, 0.12f), Mx + i * (Sw + Gap), My, Sw, Mh);
		}
		const FString L = St == EPSGState::Swing ? FString::Printf(TEXT("%.0f%%   push forward to swing"), Golfer->SwingPower * 100)
			: (Club.bPutter ? FString(TEXT("Hold left mouse, pull back for pace, push forward to putt")) : FString(TEXT("Hold left mouse, pull back for power, push forward to hit")));
		TextC(L, W * 0.5f, My - 28 * S, FLinearColor::White, 0.95f * S);
	}

	// ---------- launch monitor (right) ----------
	if (Golfer->bHaveShot && Golfer->bShowMonitor && St != EPSGState::Swing && UiA > 0)
	{
		const FImpact& I = Golfer->LastImpact;
		const float Pw = 250 * S, X = W - Pw - 24 * S, Y = 128 * S;
		const int32 Rows = I.bPutt ? 2 : 8;
		DrawRect(Panel, X, Y, Pw, (36 + Rows * 22) * S);
		Text(TEXT("LAUNCH MONITOR"), X + 14 * S, Y + 8 * S, Gold, 0.85f * S);
		float Ry = Y + 32 * S;
		auto Row = [&](const FString& Key, const FString& V) { Text(Key, X + 14 * S, Ry, Dim, 0.9f * S); Text(V, X + Pw - TextW(V, 0.95f * S) - 14 * S, Ry, FLinearColor::White, 0.95f * S); Ry += 22 * S; };
		auto Deg = [](double V, const TCHAR* P, const TCHAR* N) { return FMath::Abs(V) < 0.05 ? FString(TEXT("0.0")) : FString::Printf(TEXT("%.1f %s"), FMath::Abs(V), V > 0 ? P : N); };
		Row(TEXT("Carry / total"), FString::Printf(TEXT("%.0f / %.0f yd"), Golfer->LastCarry, Golfer->LastTotal));
		if (I.bPutt) Row(TEXT("Face"), Deg(I.Face, TEXT("open"), TEXT("closed")));
		else
		{
			Row(TEXT("Ball speed"), FString::Printf(TEXT("%.0f mph"), I.BallSpeed * 2.045));
			Row(TEXT("Club speed"), FString::Printf(TEXT("%.0f mph"), I.ClubSpeed * 2.045));
			Row(TEXT("Smash"), FString::Printf(TEXT("%.2f"), I.Smash));
			Row(TEXT("Launch / spin"), FString::Printf(TEXT("%.1f deg / %.0f rpm"), I.Launch, I.Spin));
			Row(TEXT("Face / path"), Deg(I.Face, TEXT("open"), TEXT("closed")) + TEXT("  ") + Deg(I.Path, TEXT("in-out"), TEXT("out-in")));
			Row(TEXT("Spin axis"), Deg(I.SpinAxis, TEXT("R"), TEXT("L")));
			Row(TEXT("Strike"), FString::Printf(TEXT("%s, %s"), FMath::Abs(I.OffH) < 0.3 ? TEXT("Centre") : I.OffH > 0 ? TEXT("Toe") : TEXT("Heel"), *Golfer->LastStrike));
		}
	}

	// ---------- flight distance ----------
	if (St == EPSGState::Flight)
	{
		const FString D = FString::Printf(TEXT("%.0f yd"), FVector2D::Distance(FVector2D(Golfer->BallYd().X, Golfer->BallYd().Y), Golfer->PinYd()));
		const float Tw = TextW(D, 1.4f * S);
		DrawRect(Panel, W * 0.5f - Tw * 0.5f - 16 * S, H - 86 * S, Tw + 32 * S, 40 * S);
		TextC(D, W * 0.5f, H - 80 * S, FLinearColor::White, 1.4f * S);
		TextC(TEXT("to the pin"), W * 0.5f, H - 40 * S, Soft, 0.85f * S);
	}

	// ---------- result of the shot ----------
	if (St == EPSGState::Result)
	{
		const float A = (float)FMath::Clamp(Golfer->ResultTime / 0.4, 0.0, 1.0) * (float)FMath::Clamp((APSGGolfer::ResultLen - Golfer->ResultTime) / 0.25, 0.0, 1.0);
		const float Tw = FMath::Max(TextW(Golfer->ResultLine, 1.5f * S), TextW(Golfer->ResultSub, S)) + 60 * S;
		const float Y = H * 0.70f;
		DrawRect(WithA(Panel, A), W * 0.5f - Tw * 0.5f, Y, Tw, 76 * S);
		DrawRect(WithA(SurfColour(Golfer->LieSurf()), A), W * 0.5f - Tw * 0.5f, Y, Tw, 4 * S);
		TextC(Golfer->ResultLine, W * 0.5f, Y + 12 * S, WithA(FLinearColor::White, A), 1.5f * S);
		TextC(Golfer->ResultSub, W * 0.5f, Y + 46 * S, WithA(Soft, A), S);
	}

	// ---------- hole intro card ----------
	if (Golfer->IntroTime > 0)
	{
		const float A = FMath::Min(1.f, Intro);
		const float Cw = 420 * S, X = W * 0.5f - Cw * 0.5f, Y = H * 0.30f;
		DrawRect(WithA(Panel, A), X, Y, Cw, 120 * S);
		DrawRect(WithA(Gold, A), X, Y, Cw, 5 * S);
		TextC(FString::Printf(TEXT("HOLE %d"), Golfer->HoleNum), W * 0.5f, Y + 16 * S, WithA(FLinearColor::White, A), 2.2f * S);
		TextC(FString::Printf(TEXT("Par %d    %d yards"), Golfer->Par, Golfer->HoleYards), W * 0.5f, Y + 66 * S, WithA(Gold, A), 1.1f * S);
		const double Mph = GWind.Size() / 0.48889;
		TextC(Mph > 0.5 ? FString::Printf(TEXT("Wind %.0f mph"), Mph) : FString(TEXT("Calm")), W * 0.5f, Y + 92 * S, WithA(Soft, A), 0.9f * S);
	}

	// ---------- help (bottom left; hidden after the first shot, H toggles) ----------
	if (Golfer->bShowHelp && bAddress && UiA > 0)
	{
		const TCHAR* Lines[] = { TEXT("Mouse: hold, pull back, push forward"), TEXT("A / D  aim     Q / E  club"), TEXT("Z / C  draw / fade     R / F  spin"), TEXT("Tab  launch monitor     H  help") };
		const float X = 24 * S, Y = H - 128 * S;
		DrawRect(WithA(PanelLo, UiA), X, Y, 300 * S, 104 * S);
		for (int32 i = 0; i < 4; i++) Text(Lines[i], X + 14 * S, Y + 10 * S + i * 22 * S, WithA(Soft, UiA), 0.85f * S);
	}

	// ---------- messages ----------
	if (Golfer->MessageTime > 0 && !Golfer->Message.IsEmpty() && Golfer->IntroTime <= 0)
	{
		const float A = (float)FMath::Clamp(Golfer->MessageTime / 0.5, 0.0, 1.0);
		const float Sc = 1.25f * S, Tw = TextW(Golfer->Message, Sc);
		const float Y = H * 0.18f;
		DrawRect(WithA(Panel, A), W * 0.5f - Tw * 0.5f - 22 * S, Y - 10 * S, Tw + 44 * S, 46 * S);
		DrawRect(WithA(Gold, A), W * 0.5f - Tw * 0.5f - 22 * S, Y + 33 * S, Tw + 44 * S, 3 * S);
		TextC(Golfer->Message, W * 0.5f, Y, WithA(FLinearColor::White, A), Sc);
	}
}
