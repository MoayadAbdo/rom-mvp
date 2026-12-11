# Body pictures: source and licence

## What is here

| Files | Person | Rocketbox avatar |
|---|---|---|
| `woman-cardigan-*` | Woman, long-sleeved cardigan and trousers | Female_Adult_14 |
| `man-shirt-*` | Man, shirt with rolled sleeves and trousers | Male_Adult_08 |

For each person and view (`front`, `back`):

- `<name>-<view>.png`: 900 px tall, transparent background
- `<name>-<view>-160.png`: 160 px tall, for the marks in the patient list
- `<name>-<view>.json`: joint positions (shoulder, elbow, forearm, wrist, hand, both sides) as fractions of the
  picture's width and height. Left and right are the person's own sides. They come from the avatar's skeleton
  after posing.

`silhouettes/<name>-<colour>.png` (and `-160.png`): the front picture's outline filled with a top-to-bottom fade
in one palette's colour (`sage`, `navy`, `slate`, `deep`, `sky`, `teal`). The same JSON joint positions apply.
Made with `tools/bodies/silhouette.swift <in.png> <out.png> <top hex> <bottom hex>` (macOS).

Two more people were rendered (`woman-tshirt`, Female_Adult_17, and `man-tshirt`, Male_Adult_16) but aren't
shipped. For a clinic in Jordan or the Gulf, `woman-cardigan` is the most modest.

## Source

Microsoft Rocketbox Avatar Library, https://github.com/microsoft/Microsoft-Rocketbox, MIT License (since
November 2020), Copyright (c) 2020 Microsoft. Full text below.

Paper: Gonzalez-Franco M, Ofek E, Pan Y, et al. "The Rocketbox library and the utility of freely available
rigged avatars." Frontiers in Virtual Reality, 2020. DOI 10.3389/frvir.2020.561558

What was changed: the avatars were posed from their A-pose into the anatomical position (arms down a little away
from the body, palms forward) and rendered in three.js with studio light.

## What may be shipped

- May ship: the PNGs and JSON files here, in the app, the website, documents and slides, including for
  commercial use.
- Must do: keep the MIT copyright and licence notice below with the app (for example in the app's credits or
  licence file).
- Not needed in the app: the avatar's 3D files (FBX, TGA). They stay in `rom-mvp/testdata/guide3d-models/rocketbox/`,
  which git ignores. MIT would allow sharing them, but the app has no use for them.
- Do not suggest Microsoft made or backs the app.

## RenderPeople was not used

RenderPeople free models were the first choice. Their download page runs a check that the request comes from a
person, so it was not downloaded by a script. Their terms (renderpeople.com/general-terms-and-conditions, read
11 Dec 2026) would allow still renders for commercial use (4.1a), but forbid passing on the 3D files (4.2b, 4.3b),
putting them in software that others use (4.2c), and using them for computer-vision datasets or model training
(4.2a). If RenderPeople pictures are added later: only the rendered PNGs may leave
`rom-mvp/testdata/renderpeople/`, and they must not be used as test or training data for the app's pose models.

## How they were made

Harness page `web/harness/bodies.html` (code in `web/harness/bodies/`) and scripts in `tools/bodies/` in the
sandbox copy `~/development/rom-mvp-guide3d`. Run the dev server with
`npx vite --config vite.bodies.config.ts` (127.0.0.1:5181), then for each person:
`python3 -I tools/bodies/render_bodies.py "http://127.0.0.1:5181/harness/bodies.html?person=<name>" <out dir> <check dir> <name> "<source>"`
and `python3 -I tools/bodies/contact_sheet.py <out dir> <out dir>/contact-sheet.png` (the contact sheet
showing every picture with its dots is kept with the renders, not shipped).

## MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
