#include "PSGHUD.h"
#include "PSGGolfer.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"

using namespace PSG;

void APSGHUD::Text(const FString& S, float X, float Y, const FLinearColor& C, float Scale)
{
	if (!Canvas) return;
	UFont* F = GEngine->GetMediumFont();
	Canvas->SetDrawColor(FColor(0, 0, 0, 160));
	Canvas->DrawText(F, S, X + 1.5f, Y + 1.5f, Scale, Scale);
	Canvas->SetDrawColor(C.ToFColor(true));
	Canvas->DrawText(F, S, X, Y, Scale, Scale);
}

void APSGHUD::DrawHUD()
{
	Super::DrawHUD();
	APSGGolfer* Golfer = Cast<APSGGolfer>(GetOwningPawn());
	if (!Golfer || !Canvas) return;
	const float W = Canvas->ClipX, H = Canvas->ClipY, S = FMath::Max(1.f, H / 720.f);
	const FLinearColor Gold(1.f, 0.85f, 0.3f), Soft(0.85f, 0.95f, 0.85f);

	// score box
	DrawRect(FLinearColor(0, 0, 0, 0.45f), 16 * S, 16 * S, 270 * S, 108 * S);
	Text(FString::Printf(TEXT("Hole %d   Par %d"), Golfer->HoleNum, Golfer->Par), 28 * S, 24 * S, Gold, 1.3f * S);
	Text(FString::Printf(TEXT("Strokes %d"), Golfer->Strokes), 28 * S, 52 * S, FLinearColor::White, 1.1f * S);
	const int32 Tot = Golfer->TotalStrokes, TP = Golfer->TotalPar;
	Text(TP > 0 ? FString::Printf(TEXT("Round %d (%s%d)"), Tot, Tot - TP >= 0 ? TEXT("+") : TEXT(""), Tot - TP) : FString(TEXT("Round: first hole")), 28 * S, 76 * S, Soft, S);
	Text(FString::Printf(TEXT("%s  %.0f yd to pin"), LieFor(Golfer->LieSurf()).Name, Golfer->DistToPinYd()), 28 * S, 98 * S, Soft, S);

	// wind: arrow shows where the wind blows relative to your aim (up = toward the target)
	{
		const double Mph = GWind.Size() / 0.48889;
		DrawRect(FLinearColor(0, 0, 0, 0.45f), 16 * S, 132 * S, 270 * S, 64 * S);
		const float Cx = 52 * S, Cy = 164 * S, R = 22 * S;
		if (Mph > 0.5)
		{
			const double Rel = FMath::DegreesToRadians(FMath::RadiansToDegrees(FMath::Atan2(GWind.X, GWind.Y)) - Golfer->AimDeg);
			const float Dx = (float)FMath::Sin(Rel), Dy = (float)-FMath::Cos(Rel);
			const FLinearColor Wc(0.55f, 0.85f, 1.f);
			DrawLine(Cx - Dx * R, Cy - Dy * R, Cx + Dx * R, Cy + Dy * R, Wc, 3 * S);
			DrawLine(Cx + Dx * R, Cy + Dy * R, Cx + Dx * R * 0.4f - Dy * R * 0.45f, Cy + Dy * R * 0.4f + Dx * R * 0.45f, Wc, 3 * S);
			DrawLine(Cx + Dx * R, Cy + Dy * R, Cx + Dx * R * 0.4f + Dy * R * 0.45f, Cy + Dy * R * 0.4f - Dx * R * 0.45f, Wc, 3 * S);
			const TCHAR* Kind = Dy < -0.6f ? TEXT("helping") : Dy > 0.6f ? TEXT("into you") : Dx > 0 ? TEXT("left to right") : TEXT("right to left");
			Text(FString::Printf(TEXT("Wind %.0f mph, %s"), Mph, Kind), 86 * S, 142 * S, FLinearColor::White, S);
		}
		else Text(TEXT("Calm"), 86 * S, 142 * S, FLinearColor::White, S);
		Text(FString::Printf(TEXT("Air %.0f%%   Ground %s"), GAir * 100, GFirm > 1.08 ? TEXT("firm") : GFirm < 0.93 ? TEXT("soft") : TEXT("normal")), 86 * S, 166 * S, Soft, 0.9f * S);
	}

	// club and settings
	const FClub& C = Clubs()[Golfer->ClubIdx];
	DrawRect(FLinearColor(0, 0, 0, 0.45f), W - 286 * S, 16 * S, 270 * S, 108 * S);
	Text(C.Name, W - 274 * S, 24 * S, Gold, 1.3f * S);
	Text(C.bPutter ? FString(TEXT("Putter")) : FString::Printf(TEXT("Full carry about %.0f yd"), C.Carry), W - 274 * S, 52 * S, Soft, S);
	Text(FString::Printf(TEXT("Shape %s   Spin %s"),
		FMath::Abs(Golfer->Shape) < 0.01 ? TEXT("straight") : Golfer->Shape < 0 ? TEXT("draw") : TEXT("fade"),
		FMath::Abs(Golfer->SpinIntent) < 0.01 ? TEXT("normal") : Golfer->SpinIntent > 0 ? TEXT("more") : TEXT("less")), W - 274 * S, 74 * S, Soft, S);
	Text(TEXT("Q/E club  A/D aim  Z/C shape  R/F spin"), W - 274 * S, 98 * S, FLinearColor(0.7f, 0.7f, 0.7f), 0.85f * S);

	// swing meter
	if (Golfer->State == EPSGState::Aim || Golfer->State == EPSGState::Swing)
	{
		const float Mx = W * 0.5f - 150 * S, My = H - 70 * S;
		DrawRect(FLinearColor(0, 0, 0, 0.5f), Mx, My, 300 * S, 18 * S);
		DrawRect(FLinearColor(0.3f, 0.85f, 0.35f), Mx, My, 300 * S * (float)Golfer->SwingPower, 18 * S);
		Text(Golfer->State == EPSGState::Swing ? FString::Printf(TEXT("%.0f%%  - push the mouse forward to swing"), Golfer->SwingPower * 100)
			: FString(TEXT("Hold left mouse, pull back for power, push forward to hit")), Mx, My - 26 * S, FLinearColor::White, S);
	}
	if (Golfer->State == EPSGState::Flight) Text(FString::Printf(TEXT("%.0f yd"), FVector2D::Distance(FVector2D(Golfer->BallYd().X, Golfer->BallYd().Y), Golfer->PinYd())), W * 0.5f - 30 * S, H - 70 * S, FLinearColor::White, 1.3f * S);

	// launch monitor
	if (Golfer->bHaveShot && Golfer->State != EPSGState::Swing)
	{
		const FImpact& I = Golfer->LastImpact;
		DrawRect(FLinearColor(0, 0, 0, 0.45f), W - 286 * S, 140 * S, 270 * S, (I.bPutt ? 70 : 230) * S);
		float Y = 148 * S;
		auto Row = [&](const FString& Key, const FString& V) { Text(Key, W - 274 * S, Y, Soft, 0.95f * S); Text(V, W - 140 * S, Y, FLinearColor::White, 0.95f * S); Y += 20 * S; };
		auto Deg = [](double V, const TCHAR* P, const TCHAR* N) { return FMath::Abs(V) < 0.05 ? FString(TEXT("0.0")) : FString::Printf(TEXT("%.1f %s"), FMath::Abs(V), V > 0 ? P : N); };
		Row(TEXT("Carry / total"), FString::Printf(TEXT("%.0f / %.0f yd"), Golfer->LastCarry, Golfer->LastTotal));
		if (I.bPutt) { Row(TEXT("Face"), Deg(I.Face, TEXT("open"), TEXT("closed"))); }
		else
		{
			Row(TEXT("Ball speed"), FString::Printf(TEXT("%.0f mph"), I.BallSpeed * 2.045));
			Row(TEXT("Club speed"), FString::Printf(TEXT("%.0f mph"), I.ClubSpeed * 2.045));
			Row(TEXT("Smash"), FString::Printf(TEXT("%.2f"), I.Smash));
			Row(TEXT("Launch / spin"), FString::Printf(TEXT("%.1f deg / %.0f"), I.Launch, I.Spin));
			Row(TEXT("Face"), Deg(I.Face, TEXT("open"), TEXT("closed")));
			Row(TEXT("Path"), Deg(I.Path, TEXT("in-out"), TEXT("out-in")));
			Row(TEXT("Spin axis"), Deg(I.SpinAxis, TEXT("R"), TEXT("L")));
			Row(TEXT("Strike"), FString::Printf(TEXT("%s, %s"), FMath::Abs(I.OffH) < 0.3 ? TEXT("centre") : I.OffH > 0 ? TEXT("toe") : TEXT("heel"), *Golfer->LastStrike));
		}
	}

	// messages
	if (Golfer->MessageTime > 0 && !Golfer->Message.IsEmpty())
	{
		float TW = 0, TH = 0; Canvas->StrLen(GEngine->GetMediumFont(), Golfer->Message, TW, TH);
		const float Sc = 1.4f * S;
		DrawRect(FLinearColor(0, 0, 0, 0.5f), W * 0.5f - TW * Sc * 0.5f - 16 * S, H * 0.22f - 8 * S, TW * Sc + 32 * S, TH * Sc + 16 * S);
		Text(Golfer->Message, W * 0.5f - TW * Sc * 0.5f, H * 0.22f, Gold, Sc);
	}
}
