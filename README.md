# ROM MVP

Measures elbow angle from a camera, in the browser. Built with React, TypeScript and MediaPipe Pose.

Video stays on your device. Nothing is uploaded or saved.

## How a measurement works

Start assessment, then get into position (side-on, whole arm and hip in view). For each arm: straighten and hold 3 s, then bend as far as you can and hold 3 s. A voice and a demo figure guide each step.

## Run

```
cd web
npm install
npm run dev
```

Open http://localhost:5173 and allow the camera. Stand side-on, 1.5–2 m away, whole arm and hip in view.

## Test

- `npm test` — angle math and smoothing
- `tools/run-harness.sh` — accuracy on labeled photos (see `PLAN.md`)

## Models

- RTMPose-m and RTMDet-nano (OpenMMLab, Apache-2.0), the default. Downloaded at build time by `web/scripts/fetch-models.sh`, which checks each file's checksum.
- MediaPipe Pose Landmarker (Google, Apache-2.0), in the model menu (`?engine=mediapipe-heavy`)
- 3D guide person: Microsoft Rocketbox avatar Sports_Male_04 (MIT), converted to `web/public/guide3d/person.glb` and its textures by `tools/guide3d/convert-model.mjs`; credits in `web/public/guide3d/CREDITS.md`

## Accuracy so far

Median error 5.1° (MediaPipe heavy) and 4.0° (RTMPose-m) on 200 hand-labeled arms from COCO photos. See `PLAN.md`. Not yet checked against a goniometer. Not a medical device.
