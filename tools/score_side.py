"""Checks the near-arm rule: in pictures where COCO marks one arm visible and the other hidden,
does nearSide() pick the visible one?
Usage: python3 -I score_side.py <coco keypoints.json> <result.json> [...]
"""
import json
import sys

ARMS = {"left": (7, 9), "right": (8, 10)}  # elbow, wrist


def hidden(kps, side):
    return all(kps[3 * i + 2] < 2 for i in ARMS[side])


coco = json.load(open(sys.argv[1]))
ann = {}
for a in coco["annotations"]:
    ann.setdefault(a["image_id"], []).append(a)
names = {im["file_name"]: im["id"] for im in coco["images"]}

for path in sys.argv[2:]:
    result = json.load(open(path))
    seen, right, wrong, unsure = set(), 0, 0, 0
    side_on = [0, 0, 0]
    for r in result["data"]:
        if r["file"] in seen or "nearSide" not in r:
            continue
        seen.add(r["file"])
        kps = ann[names[r["file"]]][0]["keypoints"]
        other = "left" if r["side"] == "right" else "right"
        if not hidden(kps, other):
            continue  # only pictures where the other arm is truly hidden
        guess = r["nearSide"]
        bucket = 0 if guess is None else (1 if guess == r["side"] else 2)
        if r["shoulderRatio"] <= 0.35:
            side_on[bucket] += 1
        unsure += bucket == 0
        right += bucket == 1
        wrong += bucket == 2
    print(f"{result['model']}: right arm {right}, wrong arm {wrong}, can't tell {unsure}  |  side-on only: right {side_on[1]}, wrong {side_on[2]}, can't tell {side_on[0]}")
