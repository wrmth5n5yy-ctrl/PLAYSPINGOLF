#include "PSGGameMode.h"
#include "PSGGolfer.h"
#include "PSGHUD.h"

APSGGameMode::APSGGameMode()
{
	DefaultPawnClass = APSGGolfer::StaticClass();
	HUDClass = APSGHUD::StaticClass();
}
