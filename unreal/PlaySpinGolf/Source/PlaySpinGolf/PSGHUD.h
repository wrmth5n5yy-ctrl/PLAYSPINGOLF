#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "PSGHUD.generated.h"

UCLASS()
class PLAYSPINGOLF_API APSGHUD : public AHUD
{
	GENERATED_BODY()
public:
	virtual void DrawHUD() override;
private:
	void Text(const FString& S, float X, float Y, const FLinearColor& C = FLinearColor::White, float Scale = 1.f);
	void TextC(const FString& S, float Cx, float Y, const FLinearColor& C = FLinearColor::White, float Scale = 1.f);
	float TextW(const FString& S, float Scale);
	void Ring(float Cx, float Cy, float R, const FLinearColor& C, float Th, int32 Segs = 32);
	bool ToScreen(const FVector& W, FVector2D& Out) const;
	void DrawRoundPanels(class APSGGolfer* Golfer, float W, float H, float S, float UiA);
	bool Btn(const FString& Label, float X, float Y, float Wd, float Ht);
};
