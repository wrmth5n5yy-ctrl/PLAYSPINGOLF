// Shared look for PlaySpin Golf's menus and HUD: the brand palette from the web game (deep green glass panels, gold
// accent, mint highlight, Fredoka type), font and sound loading, and small Canvas text helpers.
#pragma once

#include "CoreMinimal.h"

class UCanvas;
class UFont;
class UTexture2D;
class UObject;

namespace PSGUI
{
	// palette (web game: --panel rgba(10,36,22,.84), --acc #ffd54a, --g #7ee081, --ink #f3fff1, --dim #b5d8b8)
	extern const FLinearColor Panel, PanelLo, Gold, Mint, Ink, Dim, Red;

	UFont* Font();                    // Fredoka (imported as /Game/PSG/UI/F_Fredoka) or the engine font if missing
	UTexture2D* Logo();               // /Game/PSG/UI/T_PSG_Logo
	float FontScale();                // the engine fallback is drawn larger so sizes match
	void Play(UObject* Ctx, const TCHAR* Sound, float Volume = 1.f);   // /Game/PSG/Audio/<Sound>
	void StartAmbience(UObject* Ctx); // looping course ambience

	FLinearColor A(FLinearColor C, float Alpha);
	void Text(UCanvas* C, const FString& S, float X, float Y, const FLinearColor& Col, float Size);
	float TextW(UCanvas* C, const FString& S, float Size);
	void TextC(UCanvas* C, const FString& S, float Cx, float Y, const FLinearColor& Col, float Size);
	void TextR(UCanvas* C, const FString& S, float Rx, float Y, const FLinearColor& Col, float Size);
	void Rect(UCanvas* C, float X, float Y, float W, float H, const FLinearColor& Col);
}
