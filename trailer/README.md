# Trailer: "Shape It" (Lemo-Opuscar, Silkscreen Travel Poster style)

A 34-second trailer made entirely in code with the Lemo-Opuscar film library (github.com/lemomo-ai/lemo-opuscar).
The finished video is served by the site at `/trailer/play-spin-golf-trailer.mp4` (poster image `/trailer/poster.jpg`).

To rebuild it: clone Lemo-Opuscar, run its `setup.sh deps`, copy this folder to `films/spin-golf-trailer/` inside it,
fetch the sample libraries (`sh tools/fetch.sh instruments freepats|karoryfer|vcsl|vsco2ce`), then `sh films/spin-golf-trailer/build.sh`.
Needs ffmpeg 7 or newer. `TREATMENT.md` has the shot list and cue map; `CREDITS` lists fonts and samples.
