"""Picks COCO-WholeBody val arms whose forearm points roughly at (or away from) the camera: the
forearm looks short next to the upper arm, and the hand's wrist and four knuckles are labeled.
These test the forearm-rotation setup on real photos (the body model's arm and the hand model's
knuckle line). Labels are rough (a few pixels), so angles against them are an upper bound.
Usage: python3 -I select_forearm_coco.py <val_labels.json> <out_manifest.json> <out_urls.txt>
"""
import json
import math
import sys

MAX_FOREARM_SHARE = 0.5  # forearm length in the picture ÷ upper arm length
MIN_HAND_PX = 50
MIN_UPPER_ARM_PX = 30
CROP_MARGIN = 0.25
ARM = {"left": (5, 7, 9), "right": (6, 8, 10)}  # shoulder, elbow, wrist
KNUCKLES = (0, 5, 9, 13, 17)


def crop_box(bbox, width, height):
    x, y, w, h = bbox
    mx, my = CROP_MARGIN * w, CROP_MARGIN * h
    x0, y0 = max(0, x - mx), max(0, y - my)
    x1, y1 = min(width, x + w + mx), min(height, y + h + my)
    return [round(x0), round(y0), round(x1 - x0), round(y1 - y0)]


def main(src, dst, urls_out):
    rows = json.load(open(src))
    chosen = {}
    for r in rows:
        o = r["objects"]
        for i in range(len(o["bbox"])):
            if o["iscrowd"][i]:
                continue
            kp = o["keypoints"][i]
            for side, (sh, el, wr) in ARM.items():
                if not o[f"{side}hand_valid"][i] or any(kp[3 * j + 2] == 0 for j in (sh, el, wr)):
                    continue
                hand = o[f"{side}hand_kpts"][i]
                if any(hand[3 * j + 2] <= 0 for j in KNUCKLES):
                    continue
                box = o[f"{side}hand_box"][i]
                shoulder, elbow, wrist = (kp[3 * j:3 * j + 2] for j in (sh, el, wr))
                upper = math.dist(shoulder, elbow)
                if max(box[2], box[3]) < MIN_HAND_PX or upper < MIN_UPPER_ARM_PX:
                    continue
                share = math.dist(elbow, wrist) / upper
                if share >= MAX_FOREARM_SHARE:
                    continue
                key = (r["image_id"], i)
                if key not in chosen:
                    chosen[key] = {"file": r["coco_url"].rsplit("/", 1)[1], "url": r["coco_url"],
                                   "crop": crop_box(o["bbox"][i], r["width"], r["height"]), "arms": []}
                chosen[key]["arms"].append({"side": side, "forearmShare": round(share, 3),
                                            "keypoints": kp, "hand": hand, "handBox": box})
    manifest = list(chosen.values())
    json.dump(manifest, open(dst, "w"))
    with open(urls_out, "w") as f:
        f.write("\n".join(sorted({m["url"] for m in manifest})) + "\n")
    print(f"people={len(manifest)} arms={sum(len(m['arms']) for m in manifest)}")


if __name__ == "__main__":
    main(*sys.argv[1:4])
