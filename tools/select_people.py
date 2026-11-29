"""Pick COCO val2017 pictures with a main person and at least one other, smaller person.

The main person (the "patient") is the largest labeled person; the others play people in the background.
Usage: python3 -I select_people.py <keypoints.json> <out_manifest.json>
"""
import json
import sys
from collections import defaultdict

LIMIT = 150


def main(src, dst):
    data = json.load(open(src))
    images = {im["id"]: im for im in data["images"]}
    people = defaultdict(list)
    for a in data["annotations"]:
        if not a["iscrowd"] and a["num_keypoints"] > 0:
            people[a["image_id"]].append(a)

    manifest = []
    for image_id in sorted(people):
        anns = sorted(people[image_id], key=lambda a: a["bbox"][2] * a["bbox"][3], reverse=True)
        if len(anns) < 2:
            continue
        im = images[image_id]
        main_area = anns[0]["bbox"][2] * anns[0]["bbox"][3]
        second = anns[1]["bbox"][2] * anns[1]["bbox"][3]
        # A clear main person, plus someone noticeable but smaller.
        if anns[0]["bbox"][3] < 0.3 * im["height"] or not (0.1 <= second / main_area <= 0.7):
            continue
        box = lambda a: [a["bbox"][0], a["bbox"][1], a["bbox"][0] + a["bbox"][2], a["bbox"][1] + a["bbox"][3]]
        manifest.append({
            "file": im["file_name"], "url": im["coco_url"], "width": im["width"], "height": im["height"],
            "target": box(anns[0]), "others": [box(a) for a in anns[1:]],
        })
        if len(manifest) >= LIMIT:
            break
    json.dump(manifest, open(dst, "w"), indent=1)
    print(f"{len(manifest)} pictures, others per picture: {sum(len(m['others']) for m in manifest) / len(manifest):.1f}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
