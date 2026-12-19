# Matched A/B preview
The 19-second video plays A from model progression 0 to 8, then B from 0 to 8; the final three seconds are silent. Identical starting pitches, drift, timbre, synthesis gains, and graph. One +8 dB gain is applied to the entire video for phone playback. Only assignment of the same (strength, preferred interval) pairs differs. The picture shows both runs at the same model progression while highlighting the one being heard.

Rebuild in a scratch directory (Node, Python with Pillow, DejaVu Sans fonts, ffmpeg). Starting in the candidate repo:
```sh
repo="$PWD"
cd "$(mktemp -d)"
node "$repo/demo/matched/render_pair.cjs" > verification.json
python "$repo/demo/matched/make_matched_demo.py"
```
The replay validates that A is byte-identical to the existing Frustrate CLI preset and that B uses the same renderer with only its configuration replaced. Media tools are optional and not required to run the instrument.
