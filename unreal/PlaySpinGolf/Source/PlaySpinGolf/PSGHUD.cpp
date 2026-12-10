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
	APSGGolfer* G = Cast<APSGGolfer>(GetOwningPawn());
	if (!G || !Canvas) return;
	const float W = Canvas->ClipX, H = Canvas->ClipY, S = FMath::Max(1.f, H / 720.f);
	const FLinearColor Gold(1.f, 0.85f, 0.3f), Soft(0.85f, 0.95f, 0.85f);

	// score box
	DrawRect(FLinearColor(0, 0, 0, 0.45f), 16 * S, 16 * S, 270 * S, 108 * S);
	Text(FString::Printf(TEXT("Hole %d   Par %d"), G->HoleNum, G->Par), 28 * S, 24 * S, Gold, 1.3f * S);
	Text(FString::Printf(TEXT("Strokes %d"), G->Strokes), 28 * S, 52 * S, FLinearColor::White, 1.1f * S);
	const int32 Tot = G->TotalStrokes, TP = G->TotalPar;
	Text(TP > 0 ? FString::Printf(TEXT("Round %d (%s%d)"), Tot, Tot - TP >= 0 ? TEXT("+") : TEXT(""), Tot - TP) : FString(TEXT("Round: first hole")), 28 * S, 76 * S, Soft, S);
	Text(FString::Printf(TEXT("%s  %.0f yd to pin"), LieFor(G->LieSurf()).Name, G->DistToPinYd()), 28 * S, 98 * S, Soft, S);

	// club and settings
	const FClub& C = Clubs()[G->ClubIdx];
	DrawRect(FLinearColor(0, 0, 0, 0.45f), W - 286 * S, 16 * S, 270 * S, 108 * S);
	Text(C.Name, W - 274 * S, 24 * S, Gold, 1.3f * S);
	const double Full[] = { 250, 225, 190, 160, 132, 110, 85 };
	Text(C.bPutter ? FString(TEXT("Putter")) : FString::Printf(TEXT("Full carry about %.0f yd"), Full[FMath::Min(G->ClubIdx, 6)]), W - 274 * S, 52 * S, Soft, S);
	Text(FString::Printf(TEXT("Shape %s   Spin %s"),
		FMath::Abs(G->Shape) < 0.01 ? TEXT("straight") : G->Shape < 0 ? TEXT("draw") : TEXT("fade"),
		FMath::Abs(G->SpinIntent) < 0.01 ? TEXT("normal") : G->SpinIntent > 0 ? TEXT("more") : TEXT("less")), W - 274 * S, 74 * S, Soft, S);
	Text(TEXT("Q/E club  A/D aim  Z/C shape  R/F spin"), W - 274 * S, 98 * S, FLinearColor(0.7f, 0.7f, 0.7f), 0.85f * S);

	// swing meter
	if (G->State == EPSGState::Aim || G->State == EPSGState::Swing)
	{
		const float Mx = W * 0.5f - 150 * S, My = H - 70 * S;
		DrawRect(FLinearColor(0, 0, 0, 0.5f), Mx, My, 300 * S, 18 * S);
		DrawRect(FLinearColor(0.3f, 0.85f, 0.35f), Mx, My, 300 * S * (float)G->SwingPower, 18 * S);
		Text(G->State == EPSGState::Swing ? FString::Printf(TEXT("%.0f%%  - push the mouse forward to swing"), G->SwingPower * 100)
			: FString(TEXT("Hold left mouse, pull back for power, push forward to hit")), Mx, My - 26 * S, FLinearColor::White, S);
	}
	if (G->State == EPSGState::Flight) Text(FString::Printf(TEXT("%.0f yd"), FVector2D::Distance(FVector2D(G->BallYd().X, G->BallYd().Y), G->PinYd())), W * 0.5f - 30 * S, H - 70 * S, FLinearColor::White, 1.3f * S);

	// launch monitor
	if (G->bHaveShot && G->State != EPSGState::Swing)
	{
		const FImpact& I = G->LastImpact;
		DrawRect(FLinearColor(0, 0, 0, 0.45f), W - 286 * S, 140 * S, 270 * S, (I.bPutt ? 70 : 230) * S);
		float Y = 148 * S;
		auto Row = [&](const FString& K, const FString& V) { Text(K, W - 274 * S, Y, Soft, 0.95f * S); Text(V, W - 140 * S, Y, FLinearColor::White, 0.95f * S); Y += 20 * S; };
		auto Deg = [](double V, const TCHAR* P, const TCHAR* N) { return FMath::Abs(V) < 0.05 ? FString(TEXT("0.0")) : FString::Printf(TEXT("%.1f %s"), FMath::Abs(V), V > 0 ? P : N); };
		Row(TEXT("Carry / total"), FString::Printf(TEXT("%.0f / %.0f yd"), G->LastCarry, G->LastTotal));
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
			Row(TEXT("Strike"), FString::Printf(TEXT("%s, %s"), FMath::Abs(I.OffH) < 0.3 ? TEXT("centre") : I.OffH > 0 ? TEXT("toe") : TEXT("heel"), *G->LastStrike));
		}
	}

	// messages
	if (G->MessageTime > 0 && !G->Message.IsEmpty())
	{
		float TW = 0, TH = 0; Canvas->StrLen(GEngine->GetMediumFont(), G->Message, TW, TH);
		const float Sc = 1.4f * S;
		DrawRect(FLinearColor(0, 0, 0, 0.5f), W * 0.5f - TW * Sc * 0.5f - 16 * S, H * 0.22f - 8 * S, TW * Sc + 32 * S, TH * Sc + 16 * S);
		Text(G->Message, W * 0.5f - TW * Sc * 0.5f, H * 0.22f, Gold, Sc);
	}
}
