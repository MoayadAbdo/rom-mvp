"""Pick COCO val2017 pictures with one clearly labeled person and a fully visible arm.

Writes a manifest with the human-labeled elbow angle for each usable arm.
Usage: python3 -I select_coco.py <keypoints.json> <out_manifest.json>
"""
import json
import math
import sys
from collections import defaultdict

ARMS = {"left": (5, 7, 9), "right": (6, 8, 10)}  # shoulder, elbow, wrist
BUCKETS = [(0, 30), (30, 60), (60, 90), (90, 120), (120, 181)]
PER_BUCKET = 40
MIN_SEGMENT_PX = 40


def point(kps, i):
    return kps[3 * i], kps[3 * i + 1], kps[3 * i + 2]


def flexion(a, b, c):
    u = (a[0] - b[0], a[1] - b[1])
    v = (c[0] - b[0], c[1] - b[1])
    cos = (u[0] * v[0] + u[1] * v[1]) / (math.hypot(*u) * math.hypot(*v))
    return 180 - math.degrees(math.acos(max(-1, min(1, cos))))


def main(src, dst):
    data = json.load(open(src))
    images = {im["id"]: im for im in data["images"]}
    people = defaultdict(list)
    for ann in data["annotations"]:
        people[ann["image_id"]].append(ann)

    candidates = []
    for image_id in sorted(people):
        anns = people[image_id]
        if len(anns) != 1 or anns[0]["iscrowd"]:
            continue
        ann, im = anns[0], images[image_id]
        if ann["bbox"][3] < 0.4 * im["height"]:
            continue
        for side, (s, e, w) in ARMS.items():
            a, b, c = point(ann["keypoints"], s), point(ann["keypoints"], e), point(ann["keypoints"], w)
            if min(a[2], b[2], c[2]) < 2:
                continue
            if math.dist(a[:2], b[:2]) < MIN_SEGMENT_PX or math.dist(c[:2], b[:2]) < MIN_SEGMENT_PX:
                continue
            candidates.append((image_id, side, flexion(a, b, c), [a[:2], b[:2], c[:2]]))

    chosen, counts = defaultdict(list), defaultdict(int)
    for image_id, side, angle, pts in candidates:
        bucket = next(i for i, (lo, hi) in enumerate(BUCKETS) if lo <= angle < hi)
        if counts[bucket] < PER_BUCKET:
            counts[bucket] += 1
            chosen[image_id].append({"side": side, "label": round(angle, 2), "points": pts})

    manifest = [
        {
            "file": images[i]["file_name"],
            "url": images[i]["coco_url"],
            "width": images[i]["width"],
            "height": images[i]["height"],
            "arms": arms,
        }
        for i, arms in sorted(chosen.items())
    ]
    json.dump(manifest, open(dst, "w"), indent=1)
    print(f"candidates={len(candidates)} images={len(manifest)} arms={sum(counts.values())} per bucket={dict(counts)}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
