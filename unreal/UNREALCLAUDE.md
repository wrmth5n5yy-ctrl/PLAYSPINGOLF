# UnrealClaude: Claude inside the Unreal editor (Windows)

`unreal/PlaySpinGolf/Plugins/UnrealClaude` is the UnrealClaude plugin (v1.5.1, MIT, github.com/Natfii/UnrealClaude).
It adds a Claude chat panel to the editor and an MCP server with 20+ tools (spawn and move actors, edit Blueprints,
materials, levels, input). Unreal compiles it automatically with the project's C++ code.

It is written for Unreal 5.7; this project is on 5.8. Project plugins built from source usually compile on the next
version, but if the build fails, open the project in UE 5.7 or send the build log to Claude.

## One-time setup on your PC
1. **Visual Studio 2022 Community** with "Game development with C++" (already needed for the gameplay code).
2. **Node.js LTS** from https://nodejs.org (Windows installer, keep "Add to PATH" ticked). This also fixes the
   Playwright, Chrome DevTools and Three.js DevTools connections in your Claude desktop app, which fail today
   because `node` and `npx` are missing. Restart the Claude app afterwards.
3. **Claude Code**: open PowerShell and run
   ```powershell
   npm install -g @anthropic-ai/claude-code
   claude auth login
   ```
4. **MCP bridge packages**:
   ```powershell
   cd <your PLAYSPINGOLF folder>\unreal\PlaySpinGolf\Plugins\UnrealClaude\Resources\mcp-bridge
   npm install
   ```
5. Pull the latest repo, then double-click `unreal\PlaySpinGolf\PlaySpinGolf.uproject`. When Unreal asks to rebuild
   modules, click **Yes** (the first build takes a few minutes).

## Using it
- Open the panel from **Tools > Claude Assistant**, or press **Ctrl+Shift+C**.
- Ask for editor work in plain words, e.g. "build Hole 1, add tee markers and a clubhouse near the first tee",
  "make the fairway material greener with mown stripes", "set up a camera that follows the ball".
- The project's `CLAUDE.md` tells it what this project is and what to leave alone.
