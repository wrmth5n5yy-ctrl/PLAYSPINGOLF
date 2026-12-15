# Soundtrack (ACE-Step 1.5)

The game plays music files from `public/music/`, listed in `public/music/tracks.json`. Until a file is listed for
the menu, a quiet built-in theme plays there; rounds stay music-free until you add tracks for them.
Players set the level in Settings > Music (Off, Low, Medium, High). Sound Off silences music too.

## Make the tracks
ACE-Step 1.5 makes full instrumental songs from a text prompt. Either:
- free in a browser at https://acemusic.ai (no install), or
- on a PC with an NVIDIA graphics card: https://github.com/ace-step/ACE-Step-1.5 (Python 3.11, Gradio web UI).

Settings for every track: **instrumental** (no vocals), 90 to 150 seconds, export as MP3. Keep each file under about 4 MB
(128 to 160 kbps) so the page stays quick on phones.

| File name | Used for | Prompt |
|---|---|---|
| `menu.mp3` | Main menu all year | relaxed sunny golf clubhouse theme, warm electric piano, soft brushed drums, upright bass, light acoustic guitar, 84 bpm, F major, smooth jazz-pop, instrumental, seamless loop |
| `xmas.mp3` | Menu in December and North Pole Pines | cozy Christmas golf lodge music, sleigh bells, celesta, warm strings, soft piano, gentle swing, 90 bpm, instrumental, festive but calm |
| `round-1.mp3`, `round-2.mp3` | Any course without its own track | calm ambient golf course background music, soft synth pads, light plucked guitar, subtle percussion, 76 bpm, focused and peaceful, instrumental, no melody hooks |
| `tour.mp3` | Tournament courses (Magnolia, Sawgrass, Pebble, Old Links, East Lake) | prestigious championship golf broadcast music, cinematic strings, soft brass, timpani swells, 80 bpm, D major, instrumental, understated |
| `mesa.mp3` | Desert Mesa | dusty desert western ambient, slide guitar, soft hand percussion, open fifths, 72 bpm, instrumental |
| `cliffs.mp3` | Seaside Cliffs and Pebble Cliffs | windswept celtic coastal ambient, low whistle, harp, soft strings, 70 bpm, instrumental |
| `sakura.mp3` | Sakura Gardens | serene Japanese garden, koto, shakuhachi, soft pads, 68 bpm, instrumental |
| `obsidian.mp3` | Obsidian Isle | dark volcanic ambient, deep taiko pulses, low drones, tense but slow, 70 bpm, instrumental |

## Add them to the game
1. Put the MP3 files in `public/music/`.
2. List them in `public/music/tracks.json`. Keys are `menu`, `xmas`, `tour`, `round` or any course id
   (`meadow`, `mesa`, `cliffs`, `alpine`, `autumn`, `augusta`, `eastlake`, `pebble`, `sawgrass`, `standrews`, `sakura`,
   `obsidian`, `palm`, `moor`, `redwood`, `fjord`, `northpole`). The most specific key wins:
   ```json
   {
     "menu": ["menu.mp3"],
     "xmas": ["xmas.mp3"],
     "round": ["round-1.mp3", "round-2.mp3"],
     "tour": ["tour.mp3"],
     "mesa": ["mesa.mp3"],
     "cliffs": ["cliffs.mp3"], "pebble": ["cliffs.mp3"],
     "sakura": ["sakura.mp3"],
     "obsidian": ["obsidian.mp3"]
   }
   ```
3. Commit and push. No build step is needed for music files.

A key with several files picks one at random and moves on to another when it ends. A missing file is skipped.
ACE-Step 1.5 output may be used commercially (see its license on the model page).
