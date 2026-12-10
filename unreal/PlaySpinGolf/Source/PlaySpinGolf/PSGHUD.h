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
};
