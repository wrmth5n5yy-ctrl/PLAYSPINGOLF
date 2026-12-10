using UnrealBuildTool;

public class PlaySpinGolfTarget : TargetRules
{
	public PlaySpinGolfTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("PlaySpinGolf");
	}
}
