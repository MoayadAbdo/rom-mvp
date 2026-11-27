"""Score harness picture results against the human-labeled elbow angles.

Usage: python3 -I score_images.py <result.json> [...]
"""
import json
import math
import statistics
import sys

MATCH = 0.5  # model elbow must be within half an upper-arm length of the labeled elbow


def stats(errors):
    if not errors:
        return "n=0"
    errors = sorted(errors)
    p90 = errors[int(0.9 * (len(errors) - 1))]
    within = lambda d: 100 * sum(e <= d for e in errors) / len(errors)
    return (f"n={len(errors):3d}  mean={statistics.mean(errors):5.1f}°  median={statistics.median(errors):5.1f}°  "
            f"p90={p90:5.1f}°  ≤5°={within(5):3.0f}%  ≤10°={within(10):3.0f}%")


def score(path):
    result = json.load(open(path))
    if "error" in result:
        print(path, "ERROR", result["error"])
        return
    rows = result["data"]
    found = [r for r in rows if "angle2d" in r]
    matched, swapped, wrong = [], 0, 0
    for r in found:
        shoulder, elbow, _ = r["points"]
        upper = math.dist(shoulder, elbow)
        if math.dist(r["elbowPx"], elbow) <= MATCH * upper:
            matched.append(r)
        elif math.dist(r["swapped"]["elbowPx"], elbow) <= MATCH * upper:
            swapped += 1
        else:
            wrong += 1

    ms = statistics.median(r["ms"] for r in rows)
    print(f"\n== {result['model']} / {result['delegate']}  ({ms:.0f} ms per picture)")
    print(f"arms={len(rows)}  person found={len(found)}  same arm={len(matched)}  left/right swapped={swapped}  wrong spot={wrong}")
    print("2D (picture points):   ", stats([abs(r["angle2d"] - r["label"]) for r in matched]))
    print("3D (world points, app):", stats([abs(r["angle3d"] - r["label"]) for r in matched]))
    good = [r for r in matched if r["visibility"] >= 0.5]
    print("2D, visibility ≥ 0.5:  ", stats([abs(r["angle2d"] - r["label"]) for r in good]))
    print("3D, visibility ≥ 0.5:  ", stats([abs(r["angle3d"] - r["label"]) for r in good]))


for p in sys.argv[1:]:
    score(p)
