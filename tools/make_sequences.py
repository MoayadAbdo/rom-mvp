"""Pick labeled still pictures to turn into shaky, noisy videos (frames are made in the browser).

The camera moves, zooms, tilts and adds sensor noise, but the arm does not move,
so the true elbow angle stays the label in every frame.
Usage: python3 -I make_sequences.py <image results.json> <out dir>
"""
import json
import math
import os
import sys

FRAMES, FPS, PER_BUCKET = 90, 30, 2
BUCKETS = [(0, 30), (30, 60), (60, 90), (90, 120), (120, 181)]


def main(results, out_dir):
    rows = json.load(open(results))["data"]
    chosen, counts = [], {}
    for r in rows:
        if "angle2d" not in r or r["visibility"] < 0.5:
            continue
        shoulder, elbow, _ = r["points"]
        if math.dist(r["elbowPx"], elbow) > 0.5 * math.dist(shoulder, elbow):
            continue
        b = next(i for i, (lo, hi) in enumerate(BUCKETS) if lo <= r["label"] < hi)
        if counts.get(b, 0) < PER_BUCKET:
            counts[b] = counts.get(b, 0) + 1
            chosen.append(r)

    sequences = [
        {"name": f"{r['file'][:-4]}-{r['side']}", "file": r["file"], "side": r["side"],
         "label": r["label"], "frames": FRAMES, "fps": FPS}
        for r in chosen
    ]
    json.dump(sequences, open(os.path.join(out_dir, "sequences.json"), "w"), indent=1)
    print(f"{len(sequences)} sequences: {[round(s['label']) for s in sequences]}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
