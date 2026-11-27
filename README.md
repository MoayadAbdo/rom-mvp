# ROM MVP

Measures elbow angle from a camera, in the browser. Built with React, TypeScript and MediaPipe Pose.

Video stays on your device. Nothing is uploaded or saved.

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

## Accuracy so far

Median error about 5° on 200 hand-labeled arms from COCO photos. Not yet checked against a goniometer. Not a medical device.
