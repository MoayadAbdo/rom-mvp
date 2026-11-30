# ROM MVP plan

Browser app that measures joint angles with a camera. Goal: find out how accurate we can get.

## Decisions

- Users: a clinician with the patient
- App: browser only, React + Vite + TypeScript
- Models: MediaPipe Tasks Vision (Pose and Hands), run in the browser
- Devices: laptop, phone, tablet (front/back camera switch)
- Scope: one live scan, nothing saved, nothing sent to a server
- Joints: shoulder, elbow, wrist, fingers (each has its own setup screen)
- Screen: live angle + skeleton overlay + camera-position check
- No goniometer yet: check accuracy with a phone level app, known-angle wedges, or a cheap plastic goniometer later

## Phases

| Phase | What we build | Time |
|---|---|---|
| 0. Base | Camera, MediaPipe loading, skeleton overlay, smoothing, device layout | 3-4 days |
| 1. Elbow | Side-view setup screen, position check, live angle | 3-4 days |
| 2. Shoulder | Forward and side raises, angle against the trunk | 3-4 days |
| 3. Wrist | Pose + Hands together, forearm alignment | about 1 week |
| 4. Fingers | Close-up setup, per-joint angles for each finger | 2+ weeks |
| 5. Check | Compare with a reference, tune | ongoing |

Total: about 4-6 weeks with Claude's help.

## Accuracy features (from day one)

- Use 3D world landmarks, not 2D image points
- Average over about 1-2 seconds, drop low-confidence frames
- Distance and framing check before measuring
- On-screen guide for each pose

## Test results (2026-11-27, elbow)

Tested on 200 hand-labeled arms from COCO photos, plus 10 shaky, noisy videos made from them.

| | Old (3D points, lite) | New (2D points, heavy) |
|---|---|---|
| Median error, photos | 15-17° | 4-5° |
| Within 10°, photos | 37% | 79-85% |
| Swing on a still arm, video | 6-8° | 3° |
| Mean error, video | 18.6° | 3.7° |

- 3D depth is only a guess, so angles use 2D picture points. That needs a side view.
- Rerun: `tools/run-harness.sh`, scored by `tools/score_images.py` and `tools/score_video.py`
- Not yet tested: real arm movement, phones, real goniometer readings

## Model comparison (2026-11-27, elbow, same 200 arms + 10 shaky videos)

| Model | Arm found | Median error | Within 10° | Still-arm swing | Video error | Size |
|---|---|---|---|---|---|---|
| MediaPipe heavy | 180/200 | 5.1° | 79% | 4° | 3.5° | ~30 MB |
| RTMPose-m | 200/200 | 4.0° | 88% | 2° | 2.6° | 58 MB |
| RTMPose-l | 200/200 | 4.0° | 90% | 1° | 3.0° | 114 MB (over the 100 MB Pages limit) |
| RTMW3D-L, 2D | 200/200 | 3.8° | 86% | - | - | 230 MB |
| RTMW3D-L, 3D | 200/200 | 6.7° | 62% | - | - | 230 MB |

- RTMPose-m was trained on COCO-style labels, so this photo test may flatter it. Decide after real use.
- RTMPose gives hidden joints high scores, so the near arm is picked from where the person faces (`nearSide`), not from scores. That rule fails on views from behind.
- RTMW3D 3D is better than MediaPipe 3D (6.7° vs 14.8°), but worse than 2D even side-on (7.4° vs 4.6°). Kept in the harness only.
- Mirror averaging and the hand-model wrist added nothing, so they were dropped.
- Smoothing: a 5-frame median followed by a One Euro filter cuts lag while moving from 24° to 9°, about as steady (`tools/compare_filters.mjs`).
- Default switched to RTMPose on 2026-11-27, after he tested it. MediaPipe is still in the menu (`?engine=mediapipe-heavy`).

## Capture flow (modelled on DIGITS, 2026-11-27)

Their flow, read from digitsrehab.com: lock-in, then for each step a card that fills green while you hold, a demo clip that plays once and stops on the pose, spoken instructions and warnings, 3–5 s holds after a short settling time, "Well done" between steps, "switch hands", skip, and results.

Ours, for the elbow: Start assessment → get into position (checklist, held 1 s) → per arm: straighten and hold 3 s, then bend and hold 3 s → "Well done" (1.5 s) between steps → "Now your right arm, turn around" (3 s) → results for both arms. The demo is our own figure, not their videos. Logic is in `RomSession` (pure, unit tested).

## Holds and the stabilizer (2026-11-29)

The old hold (stay within ±3°, any bad frame restarts) almost never finished with normal sway. The hold now works like DIGITS':
- The 3 s clock runs while the pose stays in its zone.
- It only stops when 3 of the last 5 frames agree something is wrong (position, arm not seen, or out of the zone).
- The reading is the best position held for 1.5 s.

| Test | Old rule + steadied readings | New rule + raw readings |
|---|---|---|
| Simulated ±4° sway | 0% finish | 100%, 2.5° |
| Real model output, 10 still-arm clips (RTMPose) | 8/10 | 9/10, median 1.5° |
| Same clips (MediaPipe) | 7/10 | 10/10 |

On 16 real Penn Action exercise videos (joints marked on every frame), the stabilizer added lag: 7.6° raw against 11.4° steadied, for moving arms with RTMPose. So readings use the raw angle, and the screen uses a lighter stabilizer (3-frame median, then One Euro at 1 Hz with β 0.1): 9.2° on moving arms, 0.10° frame-to-frame jump on a still arm.

Bigger test (same day), with real model output:

| Test | Before (old rule, strong-stabilized readings) | Now (new rule, raw readings) |
|---|---|---|
| 40 hold clips, RTMPose | 30/40 finished | 37/40, median 4.0° |
| 40 hold clips, MediaPipe | 19/40 | 26/40, median 3.1° |
| 100 elbow videos (122 arms), RTMPose, every frame | 9.5° | 7.7° (raw better for 89% of arms; stabilizer adds 5.7°, 95% range 4.3–7.2) |
| 40 jumping-jack videos (78 arms), RTMPose, shoulder | 21.8° | 5.9° (raw better for 100% of arms) |

Readings skip frames where the arm isn't seen, unless that lasts more than 0.5 s. Without this, raw readings failed holds on arms whose confidence score hovers near 0.5.

To compare live: `?readings=smoothed` and `?holds=old`. Tools: `tools/compare_holds.mjs`, `replay_holds.mjs`, `score_penn.mjs`, `tune_stabilizer.mjs`.

## Angle formula

```
v1 = A - B
v2 = C - B
angle = arccos((v1 . v2) / (|v1| |v2|))
flexion = 180 - angle
```

Hand points: 21 per hand. Body points: 33.

## Open questions

- Folder layout and component names
- Which reference to use for the first accuracy check
- Whether to add a depth camera later
