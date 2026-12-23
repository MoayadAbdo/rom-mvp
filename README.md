# ROM MVP

Live: https://moayadabdo.github.io/rom-mvp/

A browser app for occupational therapists. It measures range of motion in the arm and hand with the camera and keeps each patient's readings over time. It isn't a medical device, and its readings haven't been checked against a goniometer yet.

## What it does

1. **Sign in** with your name. A new account starts with four made-up patients, each with a few weeks of visits.
2. **Your patients**: search, add, open (click anywhere on the row), and remove (under More, asks first, can be undone).
3. **Patient page**: the body, one card per joint with today's numbers and the change since last visit, and a progress chart beside them. Tap a movement to show it on the chart. `?view=full` shows the full record sheet instead.
4. **New visit**: pick joints on the body, AROM, PROM or AAROM, and the side. The date and the therapist fill themselves in.
5. **Measuring**: a voice and a 3D guide take the patient through each movement. Each position is held until the reading is still. A bar at the top shows whose visit it is and which step.
6. **Saved**: what changed since last time, a "Mark as limited" override, a note, and a printable report.

There's also "Measure without a patient" on the patient list, which saves nothing.

Movements:
- **Shoulder:** flexion, extension, adduction/abduction, internal and external rotation.
- **Elbow:** flexion–extension.
- **Forearm:** supination and pronation.
- **Wrist:** flexion, extension, ulnar and radial deviation, upright or at a table.
- **Thumb:** MP and IP.
- **Fingers:** MCP, PIP and DIP.
- **Hand test:** 10 holds that cover every finger and thumb joint.

## New in records-v5 to records-v11

- **Visits (v5):** Stop and Start keep one visit. A save that fails is kept and tried again ("Couldn't save. Try again."). Deleting a joint no longer marks a finished visit "Not finished".
- **Name (v6):** madaLense. Its wordmark is in the top bar and on sign-in, and its mark is the tab icon.
- **Shoulder flexion (v7):** negative when the arm goes behind the body, positive forward.
- **Elbow (v8):** "Keep your elbow at your side" shows when the upper arm moves 30° from where it was at the start. The hold pauses, then restarts.
- **Shoulder adduction/abduction (v8):** the start is shown as measured: about 0° with the arm at the side, negative across the body. A start up to 15° isn't marked limited.
- **Shoulder rotation (v9):** an elbow or wrist the model scores 0.3 or more counts as seen, since the arm points at the camera. The facing is remembered while the nose can't be told.
- **Hand test (v10):** left hand before right, with Both hands, Left only or Right only. It starts on Both hands.
- **Wrist, forearm, thumb and fingers (v11):** the hand may be missing for 1.5 s before a hold restarts. The arms keep 0.5 s, and a wrong position still restarts after 0.5 s.

## New in records-v4

- **Visits:** each joint is saved as soon as it's finished. A visit left early is labelled "Not finished".
- **Measured twice:** a joint measured again keeps both tries. The newest is shown.
- **Hand test:** opens in the same page from a visit. "All joints" brings you back with the ticked movements kept.
- **Camera and models:** the camera opens again when it stops. A model download that fails is tried again, with no page reload.
- **Holds:** a bad frame pauses the bar instead of resetting it. It restarts only after 0.5 s of bad or unseen frames, the same on every device.
- **Skip** shows only when it works.
- **Turning:** the messages say which way to turn.
- **Hand test steps:** step 2 says "Lower your hand a little", in its words and its title. A curl bent only at the knuckle asks you to bend the middle of the finger too. A fist leaning toward the camera gets its own banner. The "Use your … hand" banner no longer shows by mistake.
- **Shoulder rotation:** the elbow may sit up to 0.25 of the torso off shoulder height (was 0.20).
- **Advanced** shows the camera's real picture size and frame rate.

## Privacy and sign-in

- The camera picture stays on the device and is never saved. Only the angles are saved.
- Records are kept in this browser (IndexedDB) and aren't sent anywhere. Clearing the browser's data deletes them.
- Sign-in is a name with no password. Anyone using the same browser can open an account by typing its name. A plan for real sign-in is in `PLAN.md` ("Real backend and sign-in").

## Address options

| Add to the address | What it does |
|---|---|
| `?view=full` | The full record sheet as the patient page, instead of the simple one |
| `?palette=navy` (or `sage`, `sky`, `teal`) | Another colour palette; `deep` is the default |
| `?golden=0` | Turns off the golden-ratio spacing |
| `?body=photo` | Realistic body pictures instead of silhouettes |
| `?joint=shoulder&movement=shoulder-flexion` | Opens one movement straight away, nothing saved |
| `&check=1` | After each reading, type the goniometer's number; shows accuracy and exports CSV |
| `&dev=1` | Opens the developer details on the camera screen |
| `&engine=mediapipe-heavy` | Another body model (`rtmpose` is the default) |
| `&hand=rtm` or `&hand=mp` | One hand model for everything (default: MediaPipe for fingers, RTMPose for the wrist) |

## Run

```
cd web
npm install
npm run dev
```

Open http://localhost:5173 and allow the camera. The models are downloaded on first run (`web/scripts/fetch-models.sh` checks each file's checksum).

## Test

- `npm test`: the angle maths, holds, movements, records rules and screen logic (Node's test runner).
- `npm run lint` and `npx tsc -b`.
- `tools/run-harness.sh`: accuracy on labeled photos and videos (see `PLAN.md`). Test data goes in `testdata/`, which is never committed.

Every push to `main` runs the tests, builds and deploys to GitHub Pages. Tags (`elbow-v1` … `records-v11`) mark each live version.

## Models

- **Body:** RTMPose-m 384×288 with the RTMDet-nano person finder (OpenMMLab, Apache-2.0), the default. MediaPipe Pose Landmarker (Google, Apache-2.0) is in the model menu.
- **Hand:** MediaPipe Hand Landmarker for fingers and thumb; RTMPose hand with an RTMDet hand finder for wrist and forearm.
- **3D guide:** Microsoft Rocketbox avatar Sports_Male_04 (MIT), converted by `tools/guide3d/convert-model.mjs`. Credits in `web/public/guide3d/CREDITS.md`.
- **Body pictures and silhouettes:** Rocketbox avatars (MIT). Credits in `web/public/bodies/CREDITS.md`.

## Accuracy so far

On public labeled data, not on patients:
- **Elbow:** a median error of 4.0° on 200 hand-labeled COCO arms.
- **Shoulder:** 2–4°.
- **Straight finger joints:** 2.5–6° (InterHand2.6M). Bent ones are 7–18°, the weak spot.

The details and every test are in `PLAN.md`. The goniometer comparison plan is in `TESTING-shoulder-flexion.md`.
