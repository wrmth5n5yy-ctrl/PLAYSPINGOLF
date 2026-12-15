#!/bin/sh
# One command: "Shape It", a Play Spin Golf trailer (Silkscreen Travel Poster), 33.75 s, 1920x1080, 24 fps.
#   LIB=<lemo-opuscar folder> sh build.sh        (WORKERS=3 for more render workers)
# Needs ffmpeg 7+ on PATH and the FreePats, Karoryfer, VCSL and VSCO 2 CE sample libraries (sh tools/fetch.sh instruments <lib>).
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
LIB=${LIB:-$(cd "$HERE/../.." && pwd)}
export LIB
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the library folder"; exit 1; }
PY="$LIB/.venv/bin/python"; WORKERS=${WORKERS:-2}
cd "$LIB"
"$PY" core/audio/sampler.py --need "$HERE/music/compose.py"
node core/render/events.mjs "$HERE"
"$PY" "$HERE/music/compose.py"
"$PY" "$HERE/mix.py"
node core/render/video.mjs "$HERE" --fps 24 --workers "$WORKERS" --out "$HERE/out/video.mp4"
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/play-spin-golf-trailer.mp4" 24 0
node core/render/readcheck.mjs "$HERE" > "$HERE/out/readcheck.txt" && echo "readcheck ok" || grep -v '^OK' "$HERE/out/readcheck.txt" | tail -8
node core/render/still.mjs "$HERE" 32.5 --out "$HERE/out/poster" > /dev/null
ffmpeg -v error -y -i "$HERE/out/poster/t_32.5.jpg" -q:v 3 "$HERE/poster.jpg"
echo "done: $HERE/play-spin-golf-trailer.mp4"
