using UnrealBuildTool;

public class PlaySpinGolfEditorTarget : TargetRules
{
	public PlaySpinGolfEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("PlaySpinGolf");
	}
}
