#include "PSGUI.h"
#include "PSGSession.h"
#include "Engine/Canvas.h"
#include "CanvasItem.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Engine/Texture2D.h"
#include "Sound/SoundBase.h"
#include "Kismet/GameplayStatics.h"
#include "Components/AudioComponent.h"

namespace PSGUI
{
	const FLinearColor Panel(0.010f, 0.028f, 0.016f, 0.82f), PanelLo(0.f, 0.f, 0.f, 0.55f);
	const FLinearColor Gold(1.f, 0.67f, 0.07f), Mint(0.21f, 0.75f, 0.22f), Ink(0.90f, 1.f, 0.88f), Dim(0.46f, 0.69f, 0.48f), Red(0.95f, 0.30f, 0.28f);

	namespace { TWeakObjectPtr<UAudioComponent> GAmb; }

	UFont* Font()
	{
		static TWeakObjectPtr<UFont> Cached; static bool bTried = false;
		if (!Cached.IsValid() && !bTried)
		{
			bTried = true;
			Cached = LoadObject<UFont>(nullptr, TEXT("/Game/PSG/UI/F_Fredoka.F_Fredoka"), nullptr, LOAD_NoWarn | LOAD_Quiet);
		}
		return Cached.IsValid() ? Cached.Get() : GEngine->GetMediumFont();
	}
	float FontScale()
	{
		// the Fredoka asset is a runtime font at a 40 px legacy size; the engine medium font is about 16 px
		return Font() == GEngine->GetMediumFont() ? 1.f : 0.42f;
	}
	UTexture2D* Logo()
	{
		static TWeakObjectPtr<UTexture2D> Cached; static bool bTried = false;
		if (!Cached.IsValid() && !bTried) { bTried = true; Cached = LoadObject<UTexture2D>(nullptr, TEXT("/Game/PSG/UI/T_PSG_Logo.T_PSG_Logo"), nullptr, LOAD_NoWarn | LOAD_Quiet); }
		return Cached.Get();
	}

	void Play(UObject* Ctx, const TCHAR* Sound, float Volume)
	{
		if (!Ctx) return;
		USoundBase* S = LoadObject<USoundBase>(nullptr, *FString::Printf(TEXT("/Game/PSG/Audio/%s.%s"), Sound, Sound), nullptr, LOAD_NoWarn | LOAD_Quiet);
		if (S) UGameplayStatics::PlaySound2D(Ctx, S, Volume * PSGSession::Settings().Volume);
	}
	void StartAmbience(UObject* Ctx)
	{
		if (!Ctx || GAmb.IsValid()) return;
		USoundBase* S = LoadObject<USoundBase>(nullptr, TEXT("/Game/PSG/Audio/A_PSG_Ambience.A_PSG_Ambience"), nullptr, LOAD_NoWarn | LOAD_Quiet);
		if (S) GAmb = UGameplayStatics::SpawnSound2D(Ctx, S, 0.55f * PSGSession::Settings().Volume);
	}

	FLinearColor A(FLinearColor C, float Alpha) { C.A *= Alpha; return C; }

	void Text(UCanvas* C, const FString& S, float X, float Y, const FLinearColor& Col, float Size)
	{
		if (!C) return;
		const float Sc = Size * FontScale();
		C->SetDrawColor(FColor(0, 0, 0, (uint8)(140 * Col.A)));
		C->DrawText(Font(), S, X + 1.5f * Size, Y + 1.5f * Size, Sc, Sc);
		C->SetDrawColor(Col.ToFColor(true));
		C->DrawText(Font(), S, X, Y, Sc, Sc);
	}
	float TextW(UCanvas* C, const FString& S, float Size)
	{
		float W = 0, H = 0; C->StrLen(Font(), S, W, H); return W * Size * FontScale();
	}
	void TextC(UCanvas* C, const FString& S, float Cx, float Y, const FLinearColor& Col, float Size) { Text(C, S, Cx - TextW(C, S, Size) * 0.5f, Y, Col, Size); }
	void TextR(UCanvas* C, const FString& S, float Rx, float Y, const FLinearColor& Col, float Size) { Text(C, S, Rx - TextW(C, S, Size), Y, Col, Size); }
	void Rect(UCanvas* C, float X, float Y, float W, float H, const FLinearColor& Col)
	{
		if (!C || W <= 0 || H <= 0) return;
		FCanvasTileItem T(FVector2D(X, Y), FVector2D(W, H), Col);
		T.BlendMode = SE_BLEND_Translucent;
		C->DrawItem(T);
	}
}
