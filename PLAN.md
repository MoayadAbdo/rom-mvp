# ROM MVP plan

Browser app that measures joint angles with a camera. Goal: find out how accurate we can get.

## Decisions

- Users: a clinician with the patient
- App: browser only, React + Vite + TypeScript
- Models, all in the browser: RTMPose-m with the RTMDet-nano person finder for the body (default; MediaPipe Pose in the menu), MediaPipe Hand Landmarker for fingers and thumb, RTMPose hand with an RTMDet hand finder for wrist and forearm
- Devices: laptop, phone, tablet (front/back camera switch)
- Scope: therapists, patients, visits and readings, kept in this browser only (IndexedDB), nothing sent to a server; sign-in is a name with no password (see "Product design and records")
- Joints: shoulder, elbow, wrist, fingers (each has its own setup screen)
- Screen: live angle + skeleton overlay + camera-position check
- Goniometer: the testers have one; the comparison plan is `TESTING-shoulder-flexion.md`, using check mode (`&check=1`)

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

Status (2026-12-11): phases 0–4 are built and live, with patient records on top; phase 5 (against a goniometer) has started with the testers.

## Accuracy features (from day one)

The first two were changed by tests, see below: 2D picture points beat 3D world points (4–5° vs 15–17°), and a reading is the best still 1.5 s of raw angles ("Holds and the stabilizer").

- ~~Use 3D world landmarks, not 2D image points~~
- ~~Average over about 1-2 seconds, drop low-confidence frames~~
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

## Shoulder movements (2026-11-30)

New: backward raise (extension, side view), across the body (adduction, front view), turn out and turn in (external and internal rotation, side view, arm out at shoulder height pointing at the camera, elbow bent, forearm forward = 0°).
Angles are signed against the trunk line (shoulder → hip): negative means the arm went the other way, so a forward raise can never count as a backward one. Facing comes from the nose and needs the nose at least 0.08 × torso length off the shoulders (on 376 labeled people: keeps 92%, never wrong).

Default model is now RTMPose-m 384×288; the 256×192 one stays in the menu as "RTMPose light".

Photos: COCO people cropped one at a time; label = the app's own angle on the human-labeled points. Val pictures are unseen by RTMPose; train pictures were in its training, so their numbers are optimistic.

| Movement, RTMPose 384×288 | Val: measured, median, within 10°, right direction | Train (optimistic) |
|---|---|---|
| Extension | 59/67 arms, 3.0°, 93%, 100% | 85/92, 3.3°, 92%, 100% |
| Adduction | 117/136, 2.4°, 98%, 98% | 138/150, 2.6°, 95%, 100% |
| Rotation | 5/5, 2.2°, 100%, 100% | 32/38, 3.9°, 94%, 100% |

MediaPipe heavy on the same val arms: extension 4.9°, adduction 3.9° (only 75/136 measured), rotation 7.0°.
Extension and adduction only need hip, shoulder and elbow seen (the wrist is often hidden across the body): 117 instead of 99 adduction arms, same error.

Still-arm hold clips (10 s shaky video of each photo, app hold rule, 384×288):

| | Finished | Reading error (median / worst) |
|---|---|---|
| Extension start / end | 5/6, 6/6 | 1.7° / 6.4°, 2.0° / 4.3° |
| Adduction start / end | 6/6, 5/6 | 4.7° / 7.1°, 3.1° / 5.4° |
| Rotation start / out / in | 2/5, 3/3, 2/5 | 1.8°, 0.6° / 0.8°, 4.1° |

Rotation is the weak one: when the upper arm points at the camera the model's elbow is less sure, so the arm-position check or the facing drops out and holds don't finish. COCO has no real 90/90 poses (5 of 18 picked photos weren't the test pose even by their labels), so rotation needs a recorded test with someone in the real position.
Textbook check (Pedretti OT, Ch. 7, sent 2026-12-01): abduction and adduction now use a 0° line parallel to the spine, where the goniometer goes. The same-side shoulder→hip line leaned in by a median 8.5° on 4,954 upright COCO arms facing the camera, so side raises read about 8° high. Model error with the spine line: abduction 2.8° median on 103 val arms (same-side line 3.2°), adduction 2.7°. The form lists no normal value for adduction, so none is shown. Movements use the book names, in the form's order.
Left out on the therapist's marked-up form: horizontal abduction/adduction, the alternative rotation positions, thumb CM flexion/extension, palmar and radial abduction, opposition, and finger abduction/adduction. Kept for the hand: thumb MP and IP; finger MP 0–90, PIP 0–100, DIP 0–90 for all four fingers.

Tools: `tools/select_planes.py`, `make_plane_sequences.py` (main tree), `score_planes.mjs`, `replay_planes.mjs` (shoulder tree).

## Wrist: picking the hand model (2026-12-02)

Wrist angle = forearm (body model: elbow → wrist) against the third metacarpal (hand model: wrist → middle knuckle), as the goniometer is placed (Pedretti). The hand model gets a box made from the body model's elbow and wrist.

| Test | RTMPose-m hand (256×256) | MediaPipe Hand |
|---|---|---|
| FreiHAND test set (3,960 hand pictures, precise 3D labels, unseen by RTMPose): middle-finger bone direction | 2.6° median, 90% under 9°, hand found 100% | 4.0°, 79%, found 91% |
| COCO-WholeBody val (331 labeled hands with forearm): whole wrist angle, forearm in view | 5.2° median, 76% under 9° | 6.4°, 69% (finds only 45% of hands) |

Forearm line from the body model (384×288) on the same COCO arms: 2.0° median with the forearm in view.
COCO hand labels are too rough to judge below ~8°: the body and hand labels of the same wrist differ by a median 6.5 px, up to 8° over the middle-finger bone. So the COCO wrist number is an upper bound; FreiHAND is the clean measure of the hand part.
Decision: RTMPose-m hand. Finger joints on FreiHAND (2D, against picture labels): 5–7° median with RTMPose, 6–11° with MediaPipe; fingers get their own test later (side view).

Tools: `tools/select_hands.py`, `select_freihand.py` (main tree), `score_hands.mjs`, `score_freihand.mjs` (shoulder tree); harness modes `hands` and `handcrops`.

## Wrist in the app (2026-12-03)

Two setups, picked with "Wrist setup" (or `?wrist=table`), for the team to compare:
- Upright (default): elbow on the table, forearm up, camera in front. Flexion/extension: little finger toward the camera (a right palm faces the picture's right). Deviation: palm toward the camera.
- Table (textbook): forearm flat on the table, palm down, hand over the edge, camera beside at table height (flexion/extension) or above looking down (deviation).

Checks per setup: forearm upright or level, hand edge-on or flat to the camera, thumb on the palm side (else flexion would read as extension). Forearm must fill at least 25% of the picture height.
The hand model runs only for wrist movements, on a box made from the measured arm's elbow and wrist; its points follow the body's 33.
Hand scores: 0.3 counts as seen (FreiHAND: 0.3–0.4 still 4.7° on the bone; real phone photos from HaGRID score 0.34 median at 59 px, 0.43 from 80 px).
FreiHAND by palm direction (bone direction, median): edge-on 3.0°, face-on 1.8° (scores ≥ 0.3).
Still-hand clips (10 s shaky video of 20 HaGRID phone photos, upright setup, app hold rule): 7 of 9 holds in the test pose finished in 4.5 s, readings within 0.8° of the clip's typical angle, jitter ±0.6–1.6°. The 2 misses: a forearm at the 30° "upright" limit and a reading at the zone edge; 11 photos weren't in the test pose.
Not yet checked: flexion with the hand edge-on on real video (no labeled data), the table setup's top view for deviation (the body model may not find a person seen from above), and real patients.

Tools: `tools/replay_wrist.mjs`, `score_wrist_setups.mjs`; harness modes `wristclips`, `hands`, `handcrops`.

## Live wrist tests and app changes (2026-12-03)

From four screen recordings of live tests on a laptop camera:
- Bug, all joints: frames where the arm or hand isn't seen also failed the position checks, and that vote restarted the hold, so the "skip gaps under 0.5 s" rule never worked. Now an unseen frame gets no vote; gaps over unseenFrames still restart. (Replays had always passed "position ok", so they missed it.)
- Hand box: the first look assumed the hand continues the forearm, so a bent wrist fell out of it. Now the hand is followed from frame to frame (box around last frame's hand) and the first look is big enough for a 90° bend. A found hand must start at the arm's wrist (within 0.35 × forearm), or it's ignored (a face beside the hand was taken for it).
- Removed the thumb-side checks (thumb often hidden, the model guesses it, the check flickered). Loosened: forearm upright 45°, level 35°, edge-on 0.45, face-on 0.4, forearm ≥ 18% of the picture, elbow may touch the picture edge.
- Table setup needs the camera at table height beside the table; a laptop camera can't see the hand over the edge.
- Still open: the edge-on check interrupts the hold mid-bend as the hand turns slightly. Proposed middle way: small turns marked "hand turned" (≤ ~4° low), large turns still block.

Wrist flexion and extension were hidden until 2026-12-04, then turned on at his request (all four wrist movements are offered; the mid-bend hold issue is still open).
Home screen: one button per joint (Shoulder, Elbow, Wrist; Forearm, Thumb, Fingers "Soon"); each joint opens the assessment with only its movements (`?joint=wrist`; old `?movement=` links still work).

## Shoulder flexion and abduction holds, check mode (2026-12-04)

Photos (app's own formulas on model points vs labeled points): shoulder flexion 2.7° median, 92% within 10° (53 unseen COCO arms; 3.6° on 78 training-set arms); abduction 3.3° (155 training-set arms; 2.8° on unseen earlier). Direction right 100%.
Hold clips (32 shaky 10 s clips from those photos): 27/32 finished in 4.5 s, reading 3.1° from the label (median). A few overhead-arm action photos (frisbee, baseball catch, skateboard) read 12–26° off; with every app check applied most COCO clips are refused (not framed like a patient), so photos can't tell how often that happens with real patients: real video with 3D truth (Panoptic) is being collected.
Check mode (`?check=1`): after each measurement, type the goniometer reading next to each app reading (plus a person code); "Accuracy so far" shows per movement the average error, share within 9°, bias, 95% limits of agreement (Bland–Altman), ICC(2,1) app vs goniometer, and ICC(2,1) of people measured twice (app and goniometer); CSV download. Kept in this browser only. ICC checked against Shrout & Fleiss (1979): 0.29 on their example.

## Shoulder adduction/abduction as one movement (2026-12-04)

At his request abduction and adduction are one movement, "Shoulder adduction/abduction": arm down 0°, straight up 180°, raising out to the side is abduction and coming back down is adduction (normal 0–180, AAOS). Hyperadduction (across the body) reads 0 and hyperabduction (past straight up) reads 180; an arm more than 45° past straight up, or raised across the body above the shoulder, reads 0 so it can never give a false full range. Out to the side is taken as away from the other shoulder, so it reads right with the back to the camera too (the first try assumed facing the camera: on COCO, people seen from behind read 0 or a false 180). The across-the-body movement and its figures are gone; the movement keeps the id `shoulder-abduction`, so old links and saved check readings still match.
COCO (118 labeled arms, RTMPose-m 384): median 2.5° (was 2.8°), 95% within 10°; one arm leaning 42° past straight up reads 0 against a label of 180, which raises the 90–180° mean. Hold clips: 27/32 finished as before, start error 3.1° (was 3.4°).

## Hand finder (2026-12-04)

Live finger test failed to start: with the hand close to a laptop camera the elbow was out of view, and the hand was only looked for from the body model's elbow and wrist ("Sit back so your elbow is in the picture", hand never found). Added RTMPose's own hand finder, RTMDet-nano hand (`rtmdet-hand.onnx`, 4 MB, same source and format as the person finder; `BoxFinder` now serves both). When the hand isn't being followed, the app asks the finder: the hand nearest the measured arm's wrist (within a forearm's length), or with no arm in view (fingers) the biggest hand; if that hand isn't on the arm, or none is found, the old box from the arm is used. Fingers never ask for the elbow now ("Hold your hand up in front of the camera").

| Test | Arm box only (before) | Finder only | Finder, then arm box (now) |
|---|---|---|---|
| FreiHAND close-ups, no arm (3,960) | needs the elbow | 99.1% found, bone 2.7° (perfect box 2.6°) | same |
| COCO-WholeBody, arm in view (331) | 282 measured, 5.9° median | – | 285 measured, 5.7° |
| HaGRID, people 1–2 m away (300, hands 25–40 px) | 223 found | 167 (too small for it) | 225 found |

MediaPipe as the finder: 91.4% on FreiHAND (bone 4.0°), and on COCO it finds only 45% of hands. RTMPose stays for the finger points. Heavier 3D hand models (WiLoR, HaMeR, 2024) handle hidden fingers much better but need a server.
Tools: harness `handcrops&box=finder`, `hands&roi=finder`.

## Bigger body models (2026-12-05)

Same frames, RTMPose 384×288 m (55 MB, the default) against l (111 MB) and x (198 MB). CMU Panoptic, 4 sessions, 10 people, true 3D angles; median error, share under 9°:

| | m | l | x |
|---|---|---|---|
| Elbow, bend square to the camera (all frames) | 3.7°, 95% | 3.2°, 96% | 2.5°, 96% |
| Elbow, held peak (what the app reports, 35 runs) | 3.4°, 100% | 3.1°, 97% | 3.1°, 97% |
| Shoulder flexion, side view | 5.8°, 72% | 5.6°, 73% | 5.7°, 73% |
| Shoulder flexion, held peak (19 runs) | 3.7°, 89% | 3.2°, 84% | 3.5°, 79% |
| Adduction/abduction, facing | 3.6°, 87% | 3.4°, 88% | 3.0°, 89% |
| Adduction/abduction, held peak (33 runs) | 3.2°, 85% | 3.5°, 82% | 2.7°, 88% |
| Model alone vs perfect 2D points | 1.9–2.8° | 2.1–2.5° | 1.6–2.3° |
| Time per picture (headless laptop GPU) | 34 ms | 43 ms | 58 ms |

Photos (COCO, same arms): elbow 4.0 / 4.0 / 3.6°, shoulder 3.4 / 4.0 / 3.7°. Decision: keep m. The bigger models shave 0.5–1° off single frames for the elbow and the side raise, nothing for forward raises, and the held readings are no better; most of the error is the camera's view, not the model. x would triple the download and cut the frame rate.

## Elbow bend check and camera height (2026-12-05)

On CMU Panoptic (10 people, true 3D) elbow readings were 3.7° off when the bend is square to the camera but 33° when it's edge-on (the bend toward the camera). A bend toward the camera shortens the arm in the picture, but not always the forearm: often the upper arm points at the camera too, so the forearm looks long next to it. So each part is measured against the trunk (same-side shoulder → hip) and against its own length with the arm straight (learned in the start position, 90th percentile of the last 45 straight frames). Bends of 30°+, side and oblique views, model points (`rom-mvp-data/tools/panoptic/elbow_bend.mjs`):

| Rule | Keeps | Median, under 9° (kept) | Keeps square / at an angle / edge-on |
|---|---|---|---|
| No check | 100% | 14.3°, 38% | all |
| Upper arm and forearm each ≥ 70% of straight | 42% | 5.8°, 70% | 97% / 45% / 3% |
| Forearm ÷ upper arm only (first try) | 80% at 0.8 | 14.0°, 38% | fails: edge-on bends make the forearm look longer |

Built: check "Elbow bends across the camera's view" (fix: "Bend your elbow straight forward, not toward the camera"), only once the arm has been seen straight and is bent 30°+; the end instruction now says to keep the elbow at the side and bend straight forward. Correcting the angle from the known forearm length was tried and didn't help (13.0° vs 13.9° at an angle, worse edge-on: the upper arm is out of the picture's plane too).
Camera height: standing setups now say "with the camera at chest height" (side raises 1.4° off from chest height, 3.7° from higher up, `view_error.mjs`); the 3D label says "about 2 m, chest height".

## Shoulder extension and rotation on 3D video (2026-12-05)

CMU Panoptic (4 sessions, 10 people, true 3D), RTMPose-m 384, the app's own angle code, arm toward the camera (`rom-mvp-data/tools/lib/armMoves.mjs`: extension within 30° of straight back; rotation in 90/90: arm 65–115° up within 35° of the side plane, elbow 55–125°, forearm about the upper arm, 0 = forward):

| Movement, side view (the app's setup) | Frames | Median, under 9° | Held peak |
|---|---|---|---|
| External rotation | 1,976 (10 people) | 3.2°, 91% | 5.8°, 100% under 9° (13 runs) |
| Internal rotation | same frames; only 39 with the forearm turned down past 45° | – | too few to judge |
| Extension | 3,919 (true −20 to 50°, mostly small) | 5.3°, 82% | 7.9°, 67% (15 runs) |

From the front the same angles read 16–20° off (the app refuses those views). Rotation's weak spot is the holds restarting (tracking the elbow when the upper arm points at the camera), not the angle.

## Hand test (2026-12-05)

One test for every finger and thumb joint, next to the 14 single-joint movements (`?joint=hand&dev=1`): 8 holds per hand (open hand thumb side, palm, little-finger side; curl little, ring, middle, index one at a time with the others straight; bend the thumb), each done after 1.5 s steady (every needed joint seen in 70% of frames and within 8°; a curl must total 30°+). Results like DIGITS: TAM (bending less what stays short of straight; grades by share of normal, Strickland: 85/70/50%), flexion and extension per finger with MCP/PIP/DIP on a drawn hand, left hand mirrored; joints not read show as not measured.
First live try (his recording): steps 1–2 finished. He used his left hand while the test was on the right: the app took the biggest hand and read it as a right one, so the curl read backwards (PIP −90°) and could never finish; his fingertips also went off the top of the picture in step 3. Now: in close-ups the arm isn't used (a foreshortened forearm made the found hand look "not on this arm"), the hand on the measured side is picked from the body model's wrists, and the step says "Use your right hand" when it's the other one, "Keep your whole hand in the picture" when points are at the edge, and a curl reading backwards past −60° says to use the right hand and side. The live line under the video shows "Hand found: MCP… PIP… DIP…" or "Looking for your hand…".
Second live try (right hand): steps 1–5 finished in 2–12 s each, the ring curl included (upright, little-finger side, coming out from behind the little finger). The middle curl from the thumb side never finished: with the hand across the table the middle finger hid behind the index (readings jumped 66° → 0° → 75°), and held upright the app expected the thumb side. Now the middle and index curl upright from the little-finger side like the others; only the first open-hand step uses the thumb side (finished in 6 s). The 3D demo takes the edge per step.

## Hidden fingers, MediaPipe 3D, side by side (2026-12-05)

Third live try: the middle curl from the little-finger side never finished: side-on, the curled middle finger hides behind two straight fingers and the model reads it straight (PIP 4–7°); turned half toward the palm it is seen (PIP 98°) but the side-on check (rightly) refuses. Correcting a half-turned view for the turn (knuckle spread → turn, tan(seen) = tan(true)·cos turn) made FreiHAND worse (bent joints 30–45° turned: 11.6° → 12.4°). Guessing hidden joints: DIP from ⅔ PIP 8–16° off, from neighbours 5–12° (37–73% under 9°) even with the neighbours' true angles, and any such guess reports a stiff finger as normal. Decision: measure only what is seen, each finger from the side where at most one finger is in front: index and middle from the thumb side (step 1's position), ring and little from the little side; the steps are grouped so the hand turns twice. Holds now finish when 70% of frames are within 8° of the median (the curled-finger guesses jumped 49–112°), and a joint under 85% agreement is shown "(check)" (confirm with a goniometer).
MediaPipe 3D on FreiHAND (3,960; MediaPipe found 91%), bent finger joints (30°+), median and under 9°: side-on RTMPose 2D 9.1° 49% vs MediaPipe world 12.8° 37%; half-turned 14.9° 32% vs 14.3° 34%; palm-on 35.4° 12% vs 14.9° 32%. MediaPipe's depth guess reads bends toward the camera at ~15° from any view (how a DIGITS-style fist can work), not under 9°; side-on RTMPose stays the more accurate. Straight joints: MediaPipe picture + z 6–7°, 62–67%.
Side by side: `?joint=hand&dev=1&compare=1` runs the hand test with RTMPose and MediaPipe (video mode, `&hand=mp` alone) on one camera, one shared body model, each with its own holds and results. Models load one after another, and the page reloads once if the ONNX engine's file fails to download (seen in fresh headless browsers). `&overlay=0` hides the skeleton and demo for recordings that can be run through the models again. Tools: `tools/score_mp3d.mjs`, harness `handcrops3d`.
Hand model per movement (decided 2026-12-05, after he compared both side by side): MediaPipe for the finger and thumb joints and the hand test (steadier live, knows which hand, palm-on depth guess), RTMPose for the wrist and forearm (closer on FreiHAND: bone 2.6° vs 4.0°, 90% vs 79% under 9°; finds 99% vs 91% of close-ups). `&hand=rtm|mp` overrides; goniometer readings to settle it (`src/handEngine.ts`).
No guessing (2026-12-05): the open hand from the thumb side no longer reads the middle finger (it's behind the index), and the open hand from the little side no longer reads the ring (behind the little finger). Their straight readings come from the step where they are uncovered: the middle while the index curls, the ring while the little finger curls (`alsoStraight` in handSteps.ts). A joint never seen stays "Not measured" (no TAM for that finger); a joint that only just settled is shown "(check)".
Upright or sideways (2026-12-05, his question): FreiHAND split by which way the fingers point, side-on bent joints: upright RTMPose 8.2° 54% / MediaPipe 11.8° 40% vs sideways 10.0° 44% / 14.5° 33%. But the same pictures turned 90° (harness `turn=1`) change MediaPipe by 1° or less (upright laid sideways 11.8° → 12.9°, sideways stood up 14.5° → 14.5°) and it finds the hand as often, so the direction itself doesn't matter; the gap is from the poses in those pictures (`tools/score_upright.mjs`, `tools/score_turned.mjs`). Side-on, a finger behind one other reads about as well as the nearest one (MediaPipe MP 12.0° vs 10.7°), behind two worse (15.4°) (`tools/score_behind.mjs`).
Fourth live try (left hand): the middle curl never finished. Thumb side, palm up, index straight: the middle's knuckle is right behind the index knuckle, and MediaPipe put it in the wrong place: readings jumped MP 5° PIP 12° → MP 18° PIP 56° → MP −2° PIP 10° while the finger stood up about 90° at the knuckle; tilting the palm to show it made the side-on check refuse. FreiHAND, middle curled from the thumb side: curled alone behind a straight index MediaPipe 24.4° (4 pictures), pointing hand (index straight, the rest curled) 12.7° (14), index curled too 13.4° (131): few pictures, but the lone curl is the one the model gets wrong. Step 3 is now a pointing hand (index straight, the other three curled; figure `finger-point`); only the middle is read.
Correction: those FreiHAND numbers were MediaPipe's 3D points; the app reads its flat picture points. Side-on bent joints, the app's reading: MCP/PIP 13–14°, DIP 8° (RTMPose 7–10°); pointing hands (14 pictures) 24–31°. A background agent is looking for public 3D hand data (InterHand2.6M first) to settle it per step and joint.
Fifth live try (compare screen, both models): every finger "Poor" on a healthy hand (index MCP 20°, thumb MP 16°), and the ring 25° "short of straight": curling the little finger pulls the ring with it (shared tendons), so reading the ring straight during that curl was wrong (the middle during the index curl too, 11–18°). Now the two open-hand steps turn the palm a little toward the camera (knuckle spread 0.32–0.55 of the hand's length, about 20–45°; edge-on says "Turn your palm a little toward the camera") and read two fingers each: index + middle from the thumb side, little + ring from the little side; curls read only their own finger. FreiHAND, near-straight joints, the app's reading: side-on MCP 9.6° PIP 7.8° DIP 9.9° vs turned 30–45° 9.6° 8.0° 9.8°: the turn costs nothing. Knuckle spread by turn (FreiHAND labels / MediaPipe): 0–10° 0.09/0.24, 20–30° 0.32/0.37, 30–40° 0.43/0.47, 40–50° 0.54/0.56: the curls' side-on bar (0.55) lets the hand turn ~45°, where bends read low (60° reads ~51°); to check against the low live readings.
Sixth live try (left hand, the turned open hands; 85 s, every step finished): straightness now right (ring 100%, was 25° short; little 100%, index 99%, middle 93%). The curls stayed low because he bent only the middle joint, as the curl demo showed (`finger-pip`: the PIP alone): knuckles index −9°, little 16°, ring 25°, while the pointing step, whose demo curls the whole finger, read the middle knuckle 68°. Now every curl demo is a full curl (`finger-curl`: knuckle and both joints, others straight) and the text says "bending at the knuckle too, so the fingertip comes to your palm"; the ring step is the pointing hand from the little side (little finger out, the other three curled; `finger-point` keeps the nearest finger straight). Thumb: "Excellent" was wrong: IP read 117–129° (normal 80°) with the thumb out to the side, its tip folding toward the camera; MP 13° (the demo bends the tip alone). Step 1 took ~28 s: the hand held exactly edge-on, "turn your palm a little" until it turned.
Thumb fix (FreiHAND, thumb joints bent 20°+, the app's MediaPipe flat reading): when the thumb's bend lies within 30° of the picture's plane 7.0° MP / 7.7° IP (61% under 9°), 30–60° 9.7°/10.6°, 60–90° (bending toward the camera) 17.3°/16.0° (22%). A thumb bone looking under half its length reads 18.3° off, 0.5–0.7 13.8°, longer 12°; thumb beside vs out to the side alone made little difference on these random poses. Now: palm to the camera, the thumb straight and resting beside the index, then sliding flat across the palm toward the little finger, knuckle and tip bending together (demo `thumb-bend`, 50:80 MP:IP); the open palm step keeps the thumb's three bone lengths (median of its last 30 frames, `thumbFlat.ts`), and in the bend a bone under 0.65 of that says "Keep your thumb flat against your palm" instead of reading.
Seventh live try (left hand, ~70 s): TAM middle 236° Good, index 209° Good (knuckle 55°, was −9°), ring 198° Good, little 131° Poor (knuckle 35°: curled alone it holds back), thumb MP 70° (the flat-thumb check refused ~10 s first); straightness 95–100%. Still off: DIPs 21–32° (normal 70–90°; model or not bent, unknown), ring knuckle 110° and index PIP 121° above normal. Now the little finger is read in a fist from its own side (it is the nearest finger there; demo `finger-fist`), then "Little finger out, curl the rest" opens it for the ring. The index stays a single curl: from the thumb side a fist wraps the thumb over it.
InterHand2.6M (CC BY-NC, ~75 cameras, 3D joints; 5.6 GB in testdata/interhand, never commit; 9,803 pictures, 24 people), the app's reading as of 21:38 (full report `tools/out-hand-accuracy.md`): straight joints PIP/DIP 2.5–6° (77–93% under 9°), middle MCP 4.5°, but the index MCP 11.5° in the turned open hand (5.7° edge-on). Bent joints 7–18°: pointing hand middle MCP 14.3° (34%, reads 13° too straight) PIP 10.6° DIP 9.7°; ring (little out) MCP 17.9° PIP 10.3° DIP 11.1°; thumb bent MP 15° IP 14°. Tried: curls only when nearly edge-on (spread ≤ 0.35, now 0.55) pointing 8.0/8.8/10.5°, ring 11.8/8.2/12.8°; plus MediaPipe and RTMPose points averaged 5.2/5.5/15.1° and 8.7/4.9/7.1°; RTMPose alone or MediaPipe 3D no better; the hold's median doesn't help (the error is steady per view); flat-thumb check helps a little. Limits: following imitated, seeds from labels (a little optimistic), little-side steps and full fists barely in the data, label accuracy unknown.

## Backlog (updated 2026-12-11)

- Done since the first backlog: the product design and therapist records went live (`records-v1`, see "Patient records live"), and fingers, thumb, forearm and the hand test are on the home screen without `?dev=1` (`fingers-v2`).
- Arabic and right-to-left: the words are in `src/text/en.ts` ready for an Arabic table; the movement names and spoken prompts are still in the movement files. 21 of 50 critics asked for it.
- Real sign-in and a server (see "Real backend and sign-in"). Today it's a name with no password, and records stay in one browser.
- The camera screen has no phone layout yet.
- The full patient page (`?view=full`): tapping a joint on the other side rings it but keeps the first side's numbers (the simple page switches side).
- Accuracy: goniometer results for shoulder flexion first (`TESTING-shoulder-flexion.md`), then abduction, then the forearm, wrist and fingers. Bent finger joints (7–18°) probably need a hand model trained on side views of bent fingers. Thumb ICC is 0.64–0.68.
## 3D guide (2026-12-03)

The flat stick figures are replaced by a 3D person (`Guide3D`) in the demo over the camera, the intro and the results. The flat figure still shows while the 3D loads, and stays if WebGL is missing, the model fails to load or the graphics context is lost. `?guide=2d` keeps the flat figures (to compare). The home screen keeps the flat figures.

- Model: Microsoft Rocketbox Male_Adult_01 (MIT, credit in `web/public/guide3d/CREDITS.md`): realistic body, polo shirt and shorts, full hand skeleton. `tools/guide3d/convert-model.mjs` drops the textures and hair cards, folds the face bones into the head and stores flat part colours: 248 KB, 6,946 triangles, 52 bones, no compression. Rejected: Mixamo and Ready Player Me (terms don't allow the raw file in a public repo), Quaternius base characters (free ones are superhero-built, download only through itch.io), Khronos samples (no realistic person).
- Size and speed: three.js is its own chunk (684 kB, 175 kB gzipped), loaded only when a guide shows; the main chunk grew by 3 kB (the wrapper). Production build on localhost: 3D ready 0.53 s after the page starts (phone or laptop size). A guide frame costs about 0.2 ms; it draws only while playing or being dragged.
- Frame rate (pose models running, fake camera): laptop 1280×800, shoulder: 20 fps with the flat figure, 20 fps with the 3D replaying every 2 s, 20 fps idle. Phone size 390×844, wrist (body and hand models): 15 fps flat; 15 fps with 3D replaying non-stop, 2 of 13 samples at 13. In use the demo plays once (2–2.6 s) per step.
- Each movement: start position eased into, then the textbook end (shoulder flexion and abduction 180, extension 60, adduction 40, external rotation 90, internal 70, elbow 150, wrist flexion 80, extension 70, ulnar 30, radial 20). Rotation start shows getting into 90/90: arm out to shoulder height, then elbow bent. The intro shows the setup (phone, stand, distance: about 2 m, or 60–90 cm) and plays the whole movement once; results show the arm at the measured end with the measured range in amber and the typical range faint. Tap replays; drag turns the view; reduced motion shows the end pose straight away.
- Setups: shoulder and elbow standing, phone 2 m beside the measured arm (front for abduction and adduction); wrist upright sitting at a table, both elbows on it, leaning 19°, phone propped 75 cm in front; wrist on a table beside the chair, palm down, hand over the edge, phone at table height beside it (bending) or on an arm above the hand (tilting, hand flat on the table).
- Anatomy (unit tested in `tests/guide3d.test.mjs`): elbow flexion with the palm up; adduction/abduction keeps the palm forward from start to end (upper arm turned outward, as the textbook starts it; thumb toward the head at 180), the other palm forward too (anatomical position); adduction passes 60° in front of the body so the arm clears the chest, and its front-view angle equals the reading; 90/90 starts palm down; upright flexion has the little finger toward the camera, upright tilting the palm toward the camera (the thumb then points to the other side, so ulnar tilts outward); table palm down. Joint limits hold readings in range. Left and right mirror.
- Tools: `web/harness/guide3d.html?figures=…&modes=start,end,whole` (review page), `tools/cdp_shot.py` now takes `CHROME_EXTRA` flags and `REDUCED_MOTION=1`; headless Chrome draws WebGL without extra flags. Screenshots: `design-shots/` (kept outside the repo).
- Forearm, fingers and thumb (2026-12-04): every finger and thumb joint is posed exactly (`features/guide3d/handPose.ts`; the bones' own axes run along them). Forearm turning: seated, elbow at the side, fist pointing at the phone 60–90 cm away, thumb up at 0; the arc follows the thumb about the forearm. Fingers, phone 30–60 cm in front on the table: index and middle with the forearm across the table, palm up, thumb edge toward the phone (the other forearm moves to the lap); ring and little with the elbow on the table, forearm up, little-finger edge toward the phone; only the measured finger is amber and bends (PIP takes the fingertip a little with it). Thumb: palm toward the phone, thumb out to the side, bending across and in front of the palm. Unit tested: each drawn bend equals the reading, the right edge faces the phone, both sides.
- Photo textures (2026-12-04, he found the flat colours cheap-looking): the model's own skin, face, clothes and hair cards are back (`convert-model.mjs --textured`): model 324 KB, `skin.jpg` 472 KB (body | head, 2048×1024), `hair.png` 455 KB (512, see-through); 1.25 MB in all, loaded with three.js only when a guide shows. The amber highlight is mixed over the texture by a small shader change (`guide3d/skinMaterial.ts`), keeping its light and shade; soft room light (three's RoomEnvironment) shades skin and cloth. If the textures fail to load, the flat colours are used.
- Mirror (2026-12-05): next to a mirrored camera preview (front camera) the guide is a mirror image too, done by posing the other arm seen from the mirrored side (mirroring the scene's coordinates broke the bone turning), so the person's right hand shows on the same side of the screen in both. Not right yet: the palm-up forearm turn slightly thins the elbow (the model has no forearm twist bone); fingers are low-detail; not yet looked at on a real phone or by the therapist.
- Realistic look (2026-12-11, he found the 3D figures cheap-looking): avatar changed to Rocketbox Sports_Male_04 (same skeleton and bone positions; plain navy vest and white shorts, bare arms, reads as a clinic patient; no hair cards). Full-size textures as WebP: `skin.webp` 4096×2048 (848 KB), `normal.webp` 4096×2048 (671 KB), `surface.webp` (skin share + roughness, 33 KB), model 318 KB: 1.87 MB in all (was 1.26 MB). Physically based skin (`guide3d/skinMaterial.ts`: normal and roughness maps, sheen, light passing into skin past the shadow edge); studio light that rides with the viewer (`guide3d/lighting.ts`: warm key with soft shadows, cool fill, rim, dimmer room light); soft contact shadow under the person and furniture, drawn from below each frame (`guide3d/contactShadow.ts`); rounded satin furniture; amber highlight keeps 28% of the skin's own colour. The converter is split: `tools/guide3d/avatars.mjs` (part colour rules per avatar), `textures.mjs` (atlases, needs cwebp).
## Forearm rotation (2026-12-03)

Idea: with the forearm pointing at the camera, the rotation happens in the picture, and the knuckle line (little-finger knuckle → index knuckle) turns like the pencil in the textbook's pencil method. Reading = its angle from straight up.

Setups rated on the FreiHAND test set (3,960 hand pictures, precise 3D labels; RTMPose-m hand with a box around the hand; one picture each). "Perfect points" = the labels, so only the camera geometry adds error. The test pictures weren't in RTMPose's training, but FreiHAND's training pictures (same studio, same people) were, so the model numbers are on the kind side.

| Setup | Perfect points, median | Hand model: median, under 9° | Problems |
|---|---|---|---|
| End-on: forearm points at the camera, within 15° (built) | 1.4° | 4.8°, 81% (53 pictures) | elbow hides behind the fist; knuckle line's own tilt (below) |
| End-on, 15–30° off | 4.8° | 6.3°, 70% (253) | the knuckle line isn't square to the forearm, so tilting adds error |
| End-on, 30–45° off | 7.7° | 8.1°, 56% (431) | too far off |
| Side camera, back of the hand face-on at the start; reading from how short the knuckle line looks | 0.6° | 5.7°, 68% (273, end of range, start width from the model) | can't tell supination from pronation (mirror images); camera height adds about 1° per 1°; forearm must cross the picture squarely |
| Camera in front, forearm upright, hand edge-on at the start (same reading) | 1.5° | 7.6°, 56% (349) | least sensitive at the end of the range, where it matters |
| Camera above, forearm upright | as end-on | – | body model can't find a person from above; camera hard to place |

The model's own error on the knuckle line's direction (against the labels, end-on within 30°) is 3.2° median, 82% under 9°, 2–6% flipped end for end. The total error hardly depends on how closed the hand is (open 6.7°, half closed 4.9°, closed 6.8°; only 23 closed hands) or on the model's score.

The knuckle line isn't where the goniometer goes (across the wrist). FreiHAND's per-picture MANO hand mesh has the wrist edge, so the wrist's width line can be compared: with a closed hand the knuckle line sits a median 14.6° toward supination (13.2–19.4° for 8 in 10), with an open hand about 8°. So the app takes 14.5° off (thumb-up fist reads about 0°), the fist must stay closed the same way all through, and open hands read several degrees off.
Whole chain against that wrist line (model knuckle line − 14.5°, end-on within 30°): closed hands 5.1° median, 74% under 9° (23 pictures); all hand shapes 8.5°, 54%. This uses the mesh, not people.

Still-hand clips (each FreiHAND picture, end-on within 30°, as two 10 s shaky 30 fps videos, set in a border so the shake doesn't cut the hand; the hand model follows the hand; app's own code and hold rule; truth = the 3D labels):

| 155 clips, 2 runs each | Start (thumb up, true within ±15°) | End (true 40–110°) |
|---|---|---|
| Holds finished | 73% (116/158) | 64% (97/152) |
| Reading vs 3D truth | 5.1° median, 73% under 9°, bias −3.8°, SD 7.2° | 5.0° median, 82% under 9°, bias +1.7°, SD 7.3° |
| Hand within 15° of the camera's line | 10/18 finished, 2.8°, 80% under 9° | 28/32 finished, 4.3°, 93% under 9° |
| Hand 15–30° off | 106/140 finished, 5.2°, 73% | 69/120 finished, 5.2°, 78% |
| Same clip again (other 10 s) | 0.4° apart (median), ICC 0.998 | 0.3° apart, ICC 0.999 |

Jitter on a still hand ±1.7° (median; 9 in 10 runs under ±3.8°). Holds that didn't finish: the fist check on hands 15–30° off the camera's line (43), restarts from that check flickering near its limit (29), readings outside the zone (23), knuckle line flipped end for end (2).
The repeat ICC is the same picture twice: it shows the app is steady, not that a person re-placing the hand gets the same reading (optimistic). Agreement with the truth depends on how much people's true ranges differ: with this error it would be ICC 0.53 if they spread SD 8° (healthy adults) and 0.80 if SD 15° (patients). So the 0.75 bar is met only for a wide spread.

Verdict: partly feasible. Median errors are well under 9° (about 5° against precise 3D truth), but 1 in 5 end readings is 9° or more off (1 in 14 with the hand within 15° of the camera's line), and agreement passes ICC 0.75 only for a wide spread of patients. Good enough to try live; not yet good enough to replace a goniometer.

Real photos (COCO-WholeBody val, 93 arms whose forearm looks short next to the upper arm): almost all are hands holding food, phones or controllers, so the knuckles are covered. The body model's wrist lands within half a hand of the labeled one for 98%, so a box centred on it holds the hand. The hand model is unsure (knuckle scores under 0.3) for 76% of these hands; the new end-on box (shoulder → wrist sizes it) finds 24% against 9% with the wrist movements' box (elbow → wrist, which collapses end-on). The 22 found read 4.5° median from the rough labels (68% under 9°). In the app with one of them as a fake camera (both forearms forward, open hands), all position checks passed and the left hand read 38° of supination, which looks right for a palm turned partly up; there is no true value for it.

Built (hidden until a live test, `?dev=1` shows Forearm on the home screen): forearm supination and pronation, start = thumb up, end = palm up or down, held 3 s.
- Camera in front, level, at hand height; elbow tucked against the side, forearm pointing at the camera, fist closed with the thumb on top.
- One position check, "fist pointing at the camera": the hand's bone (wrist → middle knuckle) looks no longer than the knuckle line. It needs no hidden point to be sure (the hand's wrist hides behind the fist and scores under 0.3 in 1 in 10 frames, so it isn't required). On FreiHAND the ratio is 0.34 median within 15°, 0.66 at 15–30°, and 1.0 or more for 9 in 10 hands at 45–60°, so 1.0 leaves a wide margin.
- Distance from the knuckle line's size (0.06–0.35 of the picture height); shoulder and hand must be in view.
- Hand box: shoulder → wrist sizes the first look; the hand is then followed on its knuckles alone.
- End-on, a knuckle score of 0.1 counts as seen (elsewhere 0.3). On shaky clips the scores ran low (median 0.28, against 0.68 for the same still pictures) but didn't tell good points from bad: over 186,000 clip frames the knuckle line read 6.2–6.4° off (median) at scores 0.1–0.3 and 5.4–6.4° above 0.3. With 0.3, only 28% of frames were usable (first clip run); with 0.1, 100% (median).
- Start counts within 20° (wrist: 15°), end at least 30° past the start. Normal 0–80° both ways (Pedretti form, AAOS).

Camera height matters: a laptop camera sits ~25–35° above a hand held over the desk, right where the fist check stops passing and flickers (hands 26–30° off in the clips restarted their holds). Pointing the forearm up at the camera (elbow still at the side) or a phone propped at hand height should avoid it (not tried).
Not checked: a real fist pointing at a camera (no labeled data; FreiHAND has 23 closed hands end-on), the 14.5° correction on real people, camera roll (a phone tipped sideways adds its tilt directly; the tilt sensor only checks forward/back), substitution from the shoulder (no check: the elbow is hidden), and real patients.
Would help: a recorded set of real forearm rotations with a goniometer or a phone level on a pencil (half a day, gives the real error and the offset); a pencil or coloured marker finder (1–2 days, removes the knuckle-line tilt question); using the phone's sensor for "up" (half a day, removes camera roll). Training a model isn't needed for this setup.

Tools: `tools/score_forearm_freihand.mjs` (setups, `--anno` for the wrist line), `replay_forearm.mjs` (still-hand clips through the app's code), `score_forearm_coco.mjs`, `select_forearm_coco.py`, `forearm_truth.mjs`; harness mode `handclips` and `roi=endon` in `hands`.
## Fingers and thumb (2026-12-03)

Kept from the marked-up form: finger MP flexion 0–90, PIP 0–100, DIP 0–90 (index to little); thumb MP 0–50, IP 0–80. One movement per joint (`thumb-mp`, `thumb-ip`, `index-mp` … `little-dip`; 14), each held straight, then bent as far as possible, 3 s each. Bend = 180° − the angle at the joint, between the goniometer's arms: MP = wrist → knuckle (metacarpal) against the first finger bone, PIP and DIP along the finger; thumb MP = first metacarpal against the first thumb bone, IP = the two thumb bones. Signed: + toward the palm, − bent back (so a hand the wrong way round never counts as flexion).

**Camera setup, from FreiHAND** (3,960 test pictures, precise 3D labels, unseen by RTMPose; "true" MP bend = flexion only, as the goniometer reads it). Fingers bend about the knuckle line, so a finger is seen side-on when that line points at the camera; the thumb bends across the palm, so it is seen side-on with the palm toward the camera. All 14 joints pooled:

| How far the bend is turned from the picture | Fingers: picture alone vs 3D (median, <9°) | Fingers: model vs 3D | Thumb: picture alone | Thumb: model |
|---|---|---|---|---|
| 0–15° | 1.2°, 98% | 6.8°, 62% | 1.6°, 94% | 6.0°, 66% |
| 15–30° | 2.2°, 93% | 7.1°, 60% | 2.1°, 88% | 6.4°, 65% |
| 30–45° | 3.8°, 79% | 7.8°, 55% | 3.7°, 77% | 7.7°, 56% |
| 45–60° | 6.6°, 60% | 9.4°, 48% | 6.5°, 60% | 10.5°, 45% |
| 60–90° | 13.8°, 37% | 15.1°, 33% | 12.6°, 40% | 15.1°, 31% |

- Views up to 30° off are fine for the geometry; 30–45° costs a few degrees; past 45° is unusable. The model's own error (5–7°) is the bigger part in good views.
- Which edge faces the camera matters for the far fingers: little-finger joints read 6–7° off from the little-finger edge but 10–11° from the thumb edge; ring was better from the little edge too. Index and middle were mixed (MP and index DIP better from the thumb edge, PIP from the little edge); the thumb edge is used because then only the index is in front, and the index is easy to keep straight.
- Chosen: **hand side-on, thumb edge toward the camera for index and middle, little-finger edge for ring and little; palm toward the camera for the thumb.** Middle and ring are always behind another finger, so their end pose says "keep your index (little) finger straight" so the bent finger comes out from behind it (not tested: FreiHAND has no such poses).
- Strongly bent fingers (60° or more, the end poses) read much worse even side-on: 10.4° median, 48% under 9° (140 joints; many FreiHAND hands hold objects). FreiHAND has no DIP bends past 60° and thumb MP only up to ~40°, so DIP and thumb end poses are barely tested.
- Model score matters: in the setup, joints scoring 0.3–0.5 were off 9.3° (median), 0.5 and up 5.9°. A 0.5 bar left almost no readable frames in shaky clips (1%), so the app keeps the usual 0.3.

Checks: hand side-on (knuckle spread ≤ 0.55 of the hand's length: passes 97% of hands within 30° on stills, 19% at 45–60°, 2% past 60°; on shaky side-on clips it fails 4–7% of frames, where the wrist's 0.45 failed 14–18%), palm toward the camera for the thumb (≥ 0.4), hand big enough (wrist → middle knuckle ≥ 0.12 of the picture height, about FreiHAND's pixels on a 480p camera). Only the measured joint's three points must be seen; the wrist alone scored under 0.3 in 14–19% of shaky frames, which restarted holds when it was required. No "fingers up" check: the angle doesn't depend on how the hand is turned in the picture.
Hand finding: the first look still comes from the arm, but the hand is now followed when the arm leaves the picture, and for fingers a big, clear hand in the middle of the picture is taken with no arm at all (close-ups). Fake-camera runs of a FreiHAND side view (true index PIP 54°) and a palm view (thumb MP 31°) found the hand with no body and finished the end holds at 49° and 31°.

**Per joint, recommended setup.** Stills: one FreiHAND picture = one reading, against 3D truth. Clips: 10 s shaky clip per picture (two clips each, different shake), the app's checks and hold rule; start pose = joints under 15°, end pose = joints past the app's end limit. ICC(2,1).

| Joint | Stills: n, median, <9°, ICC | Clips start: finished, median | Clips end: finished, median | Repeat: ICC, |Δ| | Held vs 3D ICC |
|---|---|---|---|---|---|
| Thumb MP | 479, 5.7°, 72%, 0.64 | 4/8, 1.6° | 9/30, 2.3° | 1.00, 1–2° | 0.74 |
| Thumb IP | 479, 7.1°, 58%, 0.68 | 21/40, 3.5° | 0/2 | 0.97, 1° | 0.62 |
| Index MP | 158, 7.1°, 61%, 0.85 | 15/22, 3.7° | 5/10, 1.1° | 1.00, 0.5–2.5° | 0.97 |
| Index PIP | 158, 6.4°, 66%, 0.93 | 19/22, 9.0° | 18/28, 7.7° | 1.00, 0.6–1.4° | 0.95 |
| Index DIP | 158, 5.6°, 79%, 0.88 | 32/36, 6.3° | 2/10, 6.1° | 0.99, 0.7–1.4° | 0.83 |
| Middle MP | 158, 5.1°, 72%, 0.92 | 13/18, 6.6° | 12/22, 9.3° | 1.00, 0.4–0.9° | 0.96 |
| Middle PIP | 158, 6.4°, 65%, 0.89 | 18/20, 8.4° | 11/20, **27.0°** | 1.00, 0.5° | 0.87 |
| Middle DIP | 158, 6.9°, 63%, 0.73 | 27/38, 6.1° | 0/4 | 0.99, 0.7° | 0.47 |
| Ring MP | 104, 6.8°, 66%, 0.92 | 16/24, 3.6° | 4/28, 1.9° | 1.00, 1.6–1.7° | 0.98 |
| Ring PIP | 104, 8.2°, 57%, 0.85 | 16/22, 9.2° | 7/22, 11.7° | 1.00, 0.9–1.9° | 0.91 |
| Ring DIP | 104, 6.9°, 66%, 0.76 | 26/34, 6.1° | 5/16, 10.8° | 1.00, 0.9–2.4° | 0.91 |
| Little MP | 104, 7.2°, 57%, 0.93 | 17/24, 5.8° | 4/22, 8.3° | 1.00, 1–2° | 0.91 |
| Little PIP | 104, 6.6°, 63%, 0.86 | 16/26, 5.5° | 4/16, 14.4° | 1.00, 0.8–1.9° | 0.94 |
| Little DIP | 104, 6.1°, 63%, 0.63 | 28/40, 8.0° | 2/10, 10.7° | 1.00, 0.6–3.0° | 0.80 |

All joints pooled, clips: start 72% finished, 6.1° median, 71% under 9°; end 35% finished, 8.3°, 52% under 9°. Unfinished holds were mostly the joint itself not seen (score under 0.3 in 73% of their frames), not the checks.
- Against the targets: median error under 9° for every joint on stills and at the start pose, but only 57–79% of single readings are under 9°. End poses fail for middle PIP (the bent middle finger behind the index is guessed), ring and little PIP and DIP (11–14°). ICC against 3D is under 0.75 for both thumb joints, middle DIP and little DIP (FreiHAND's thumb bends span only ~10–40°, which also pulls ICC down).
- Repeatability (ICC 0.97–1.00, 0.4–3° apart) is optimistic: the same still picture twice, only shake and noise differ; no re-positioning, no real movement.
- COCO-WholeBody val (330 hands, rough labels, any view, median 76 px): model vs labels 6.7–16° per joint, 46% under 9° overall; too rough to judge below ~10°.
- Not yet checked: a real camera with a real hand (any of it), clean fists and hooks (FreiHAND end poses are mostly grasps), whether patients can bend middle or ring alone with the front finger straight, MP against a goniometer on the back of the metacarpal (wrist → knuckle may sit a few degrees off it), left hands (FreiHAND is all right hands; the left is the mirror rule).
- Getting end poses under 9° likely needs the hand model fine-tuned on side views of bent fingers (out of scope here).

Tools: `tools/score_finger_views.mjs` (FreiHAND by view, side, hiding, bend, score), `score_finger_coco.mjs`, `select_finger_clips.mjs`, `replay_fingers.mjs`, shared `freihand_fingers.mjs`, `agreement.mjs` (ICC); harness mode `fingerclips` (`set=finger-clips`).
## Product design and records (2026-12-03, branch `design`)

Therapist accounts, patients, sessions and readings over time. Everything stays in this browser and nothing is sent anywhere. Sign-in is a name with no password. The first version marked it as a demo; since `records-v1` (2026-12-11) the owner chose to show no demo notice.

### What other products do (public pages only)

- DIGITS (digitsrehab.com): now sold mainly to researchers, hand only. Capture shows "Step 1 of 6", left/right hand status, a rest screen, skip, then results per hand. Its API compares angles with age/sex norms and flags low ones, exports FHIR, and stores only measurements (servers in Canada); pose detection runs on the device. Therapist screens aren't public.
- Physitrack: webcam capture (coming soon) reports "ROM achieved vs target" and "ROM trends across sessions"; says no video is stored; separate AWS hosting per country (UAE, EU, UK, US).
- Kinetisense: the same capture repeated each visit "on the same scale"; side-to-side difference shown to the patient.
- Jane and Cliniko (physio notes): patient, then chart, then entries; entries are signed and locked, later changes are timestamped amendments; print/PDF for one entry or a date range, with a signature.
- Taken from them: one row per movement with left and right side by side, the unaffected side as the reference, change since last time, repeat last session, a one-session report and a history report, plain privacy wording ("only the angles are saved"). Not copied: any look, text or colours.

### Directions (first round; the pictures are kept outside the repo, on the local `design` branch)

| | A. Recording form (picked) | B. Goniometer | C. Clinic chart |
|---|---|---|---|
| Idea | The paper ROM form: Left, Movement, Right, with bars growing away from the movement name | Each reading drawn as a protractor arc | Patient list always on the left, small trend charts, a session timeline |
| Type | Serif names and headings, sans for the rest | One condensed, instrument-like face | System sans, compact |
| Good | Therapists know the layout; left vs right and "limited" read at a glance; prints well; mirrors for Arabic | Memorable, the angle itself is the picture | Familiar from health record systems |
| Weak | Plainer | Small wrist angles (18° vs 31°) are hard to compare; card-on-grey look | Looks like any dashboard |

Bars in A are scaled to each movement's normal range, so a wrist and an elbow are equally readable.

### What's built

Flow: sign in (demo) → patients (search, add) → patient (latest reading per movement and side, change since last time, progress chart, sessions) → new session (AROM/PROM/AAROM, joint, movements, sides) → measuring (unchanged flow, one movement after another; camera starts only here) → session summary (saved automatically; degrees, normal range, side, limitation, left vs right, note) → report (all readings, printable, signature line).
Also: edit or delete a patient, delete a session, "Repeat last session", "Measure without a patient" (old `?joint=` links still work, nothing saved).

Rules (all unit tested):
- Limited = end reading more than 10° short of the normal end, or the start more than 10° short of the normal start (an elbow that can't straighten). 10° because the camera's target is under 9° from a goniometer. No normal value (adduction) = no flag. The therapist can change any flag; the record says who set it.
- With both sides, the side that isn't affected is measured first, as the reference.
- Each reading keeps the normal range shown at the time and how it was measured (model, wrist setup).
- Every record carries the therapist's id; every read and change compares it with the signed-in therapist. Another therapist's records act as not found (tests cover both directions).

Code: records logic in `src/features/records/` (types, `RecordsStore` interface, `LocalRecordsStore` with the rules, `IndexedDbBackend`, `MemoryBackend`, `limitation`, `history`, `sessionPlan`, made-up `demoData`); demo sign-in in `src/features/auth/`; screens in `src/screens/`; record pieces in `src/components/records/`; the measuring panel split into `src/components/panel/`; all new words in `src/text/en.ts`; dependencies wired in `src/app/deps.ts`. Accessibility: AA contrast (checked), labelled fields, word badges (not colour alone), chart with a table view, focus outlines, 42–48 px buttons. Arabic: logical CSS properties throughout (checked with `dir=rtl`; screenshot kept outside the repo); degrees stay left-to-right.

### Real backend and sign-in (proposal, nothing set up)

Never our own passwords: use a hosted sign-in (OpenID Connect with PKCE), require MFA for therapists, and let the server or database decide whose records a request may touch, from the verified token, never from what the page sends.

| | AWS: Cognito + API Gateway/Lambda + DynamoDB | Supabase: Postgres + Auth + row-level security | Google: Identity Platform + Firestore |
|---|---|---|---|
| Where data can live | UAE and Bahrain regions (Saudi announced) | EU, UK, US, Asia; no Middle East region | Doha, Dammam, Tel Aviv (check per service) |
| Whose records | IAM condition on the user's id as the key, or a check in Lambda | Policy `owner_id = auth.uid()` in the database | Security rules on `ownerId` |
| Health-data terms | AWS business associate agreement, no extra cost; these services are eligible | BAA + HIPAA add-on, only on Team plan ($599/month and up) | Google BAA covers Firestore and Identity Platform (not for storing the health data itself) |
| Cost for a few clinics | A few dollars a month (Cognito: 10,000 users free) | $599+/month once health data is stored | A few dollars a month |
| Work | Most: API, infrastructure code | Least: SQL policies and one client library | Middle |

Recommendation: AWS in the region where the patients are (UAE or Bahrain), because health-data laws in the region can require local storage and only AWS and Google offer Middle East regions; AWS also has the agreement at no cost and the team knows it. Supabase is the fastest way to a pilot if hosting in the EU is allowed.

To plug it in: a `HostedAuth` implementing `AuthProvider` (token from the provider's sign-in page), a `RemoteRecordsStore` implementing `RecordsStore` (calls the API with the token), and a sign-in button instead of the demo form; the screens don't change. The server repeats the owner checks `LocalRecordsStore` does today.

### Before real patients

- Legal: which law applies where the patients are (health data is "sensitive" in most of the region's data laws, some require it stored in-country), patient consent wording (camera use, what's kept), an agreement with the host, retention period, breach steps; ethics approval for the goniometer study; check whether the claims make it a medical device.
- Hosting: the backend above, MFA, audit log (who opened or changed what), backups, export and delete for a patient, automatic sign-out on shared clinic devices, security review.
- Product: sign and lock a session with amendments after; clinic accounts (more than one therapist per patient); Arabic table and Arabic voice; manual entry of goniometer readings; PROM/AAROM tested with the therapist's hands in view; offline app shell.

### Risks

- Records sit unencrypted in this browser; anyone on it can sign in with any name. There is no notice saying so (the owner's choice for `records-v1`), so a therapist could type in real patients. Real patients need the items in "Before real patients" first.
- The 10° rule and the AAOS norms are a starting point, not validated; norms vary with age and sex.
- Measuring was checked end to end only with still fake-camera pictures (surfer-close: start step skipped, end held).
- Movement names, checks and spoken prompts are still English inside the movement files, outside `src/text/`.

## Angle formula

```
v1 = A - B
v2 = C - B
angle = arccos((v1 . v2) / (|v1| |v2|))
flexion = 180 - angle
```

Hand points: 21 per hand. Body points: 33.

## Open questions

- The app's name (not decided)
- Whether to add a depth camera later
- When goniometer readings come in: whether a steady offset per movement can be corrected (check mode's leave-one-out correction)

## Tester feedback round 1 (2026-12-09)

From the team's iPad and tablet tests (items as they listed them):
- **Model failed on the third assessment (5).** Every assessment loaded the models again: 10 in a row created 28 ONNX sessions plus 2 MediaPipe hand models (harness `repeat.html`, fake camera). Tablets ran out of memory. Now each model loads once per page and is reused (`vision/ModelSlot.ts`; the person lock is reset for each assessment). 12 assessments in a row gave 4 ONNX sessions and 1 MediaPipe hand model, with no failures. A failed load shows "Try again" instead of needing a reopened page.
- **Bar finished before the position was reached (4).**
  - Get-ready time is now 2.5 s (was 1.5 s).
  - A hold no longer ends while the reading is still moving: the last half second's median must be within 4° of the half second before, for at most 3 s extra. The zone starts 30° past the start, so a slow raise used to count as holding.
  - On 84 recorded still holds (real model jitter) this added no time and changed no reading.
- **Voice accent (2).** The browser's default voice was used, and an iPad set to Arabic read English with the Arabic voice. Now:
  - the language is always set to English;
  - an English voice is picked in a fixed order: Samantha/Ava… on Apple, Google US English on Android and Chrome, Microsoft Aria/Jenny on Edge;
  - joke and robotic voices are never picked;
  - abbreviations and "°" are said as words (`features/voice/voicePick.ts`).
- **Camera view differed between tablets (3).**
  - The camera is asked for its full picture with no browser crop (`resizeMode: none`, 16:9).
  - Zoom starts at the widest setting and has a slider where the browser allows it (Chrome on Android; Safari doesn't).
  - A camera menu appears when there are several.
  - On iPads, a tip says to turn off Center Stage.
  - Choices are remembered.
  - Angles use the picture's own proportions, so zoom doesn't change them.
- **Adduction/abduction read 7–11° with the arm at the side (1).**
  - COCO labels, 91 arms hanging straight by the side, facing the camera: median 6°, 10–90% −0.4° to 12°. The upper arm's line leans out from the spine's.
  - Now each person's own arm-down reading (if 0–15°) is taken as 0°. The correction fades to nothing at 90°, where the level arm is read right already (`features/rom/restZero.ts`).
  - Above 15° it is kept as read, as a real limitation.
  - The results say "Arm down at your side is taken as 0° (read 8°)".
  - To check with the goniometer at 0, 45, 90, 135 and 180°.
- **Shoulder flexion against the goniometer (6).** Test plan in `TESTING-shoulder-flexion.md`, using check mode (`&check=1`, CSV). COCO side-view arms "hanging" read a median 12.8°, but these are mostly walking people with swinging arms, so it is not settled: the plan checks 0° first.
- **Forearm, wrist and fingers (7):** after the shoulder results.

## Patient records live (2026-12-11)

Live as `records-v1` (1f91bec), then `records-v2` (deep palette by default). Built from a copy styled with the Hallmark design skill.

**What the therapist sees**
- **Sign in:** a plain centred card, the name only. The welcome says "Welcome, Lina"; elsewhere it's written as therapists sign, "Lina Haddad, OT" (`features/records/therapistName.ts`).
- **Patients:** click anywhere on a row or phone card to open it. Remove sits under More, names the patient and asks first, then shows "Removed Rana Khalil. Undo" for 8 seconds before it really deletes.
- **Patient page:** the simple page is the default (`?view=full` gives the record sheet). The body, one card per joint and the progress chart sit side by side, with the chart staying in view. It starts on the limited movement furthest from normal, and tapping a movement or joint switches it (`chartMovement` in `features/records/simpleView.ts`). Tapping a joint on the other side switches the side.
- **Camera screen:** the developer details are under Advanced (`?dev=1` opens it). Under the camera there's one plain status line, and "Starting the camera…" while it loads. Start stays off with the reason shown. In a visit, a full-width bar shows the patient, file, side, "Step n of N" and Back to visit.
- **Saved screen:** one status word per reading, "23° short of normal" only when limited, and a "Mark as limited" override with a line saying what it does. A side that wasn't measured is hidden.
- **Dropdowns** are drawn by the app (`components/Select.tsx`, the select-only combobox pattern, keys in `features/select/`), so they look the same on Mac, iPhone, Windows and Android. Short choices are a row of buttons.
- **Every summary number** ("4 of 7 movements limited, right side, as of 9 Dec") comes from one function (`features/records/latestSummary.ts`). A test checks that the list and the page agree.

**Look:** light frosted glass. The defaults are the deep palette, golden-ratio spacing and silhouette bodies. `?palette=sage|navy|sky|teal`, `?golden=0` and `?body=photo` switch back (`features/display/displaySwitches.ts`). Every palette's text was checked for AA contrast, and its dots for 3:1.

**Made-up patients:** four for each new account, three of them with 4–5 visits so the charts have a line. Accounts made before this keep their old data.

**Review:** 50 critic personas rated the earlier version 7.0/10 for the screens and 5.8/10 for the experience. Measuring was the weakest screen at 4.5, the report the strongest at 7.4. The top 5 findings were fixed: developer details on the camera screen, numbers that disagreed between screens, Remove next to Open, the camera screen losing whose visit it was, and the saved screen repeating itself. Still open: Arabic, and real sign-in.

Tests: 279, plus a build and lint on every push.

## Tester feedback round 2 and records-v4 (2026-12-21)

Live as `records-v4` (f8a8705). Tests: 328.

### What the team said

1. Shoulder rotation lags and doesn't lock.
2. Steps repeat, and things reset after an error.
3. It keeps crashing.

### What we found

**1. Rotation lags and doesn't lock** (Panoptic and REHAB24-6 replays, three live clips)
- The lag is real only without WebGPU. With WebGPU the model takes 37 ms at 20 fps. On the CPU it takes 250 ms at 4 fps, so the number trails a steady turn by about 0.5 s.
- Holds failed on the arm-out check. The model reads the elbow a median 0.20 of the torso off shoulder height when it is really 0.13, right on the 0.20 limit.
- Held 90/90 frames at 0.20: 48% usable, 10/15 holds locked. At 0.25: 74% usable, 12/15 locked. One live clip that never locked in 20 s (6 restarts) locked in 5.2 s.
- 0.30 locks 14/15 but lets low arms through: at 65–75° arm height 57% of frames pass, against 27% at 0.25.
- A lower frame rate doesn't help: the same clip locked 0/10 at 20, 10 and 5 fps.

**2. Repeated steps and resets** (headless Chrome with a fake camera, and the session logic replayed)
- A hold dropped to 0 after 3 bad frames in 0.1 s (0.89 → 0), or a 9° wobble (0.98 → 0). In the hand test one bad frame did it (0.77 → 0).
- The unseen gap was 15 frames: 0.25 s at 60 fps, 1 s at 15 fps.
- Skip during the arm switch or "Well done" did nothing, and the step came back. Setup had no Skip: a check that never passed kept the person there (60 s in the replay).
- A reload, the browser's Back, or Back to visit lost every finished joint (saved sessions stayed at 2), and the visit started again at step 1.
- When the engine file failed to download, the page reloaded itself and lost the plan. After a second failure Try again never worked ("previous call to initWasm() failed"; Start still off at 103 s).
- A stopped camera left "Step into view" on screen for ever.
- The hand test link loaded the page again and lost the ticked movements.

**3. Crashes** (a 640 s visit at laptop and phone sizes, memory logged; the crash itself wasn't reproduced)
- When the next joint opened, two model runs overlapped: "Session already started", then "Session mismatch", and one visit froze at 100% CPU.
- A new voice was made on every render: 2,600 voice listeners on the laptop run, 18,681 on the phone run. One voice event took 432 ms.
- Each 3D guide held 85 MB of textures, and the demo made a new 3D scene at every step (57 in one visit).
- Both hand models stayed loaded after a visit's wrist and fingers.
- The hand test link kept two copies of the app.
- Peak page memory, before → after the fixes: laptop 1,506 → 1,120 MB, phone 1,465 → 1,139 MB, hand test from a visit 2,247 → 1,389 MB. Voice listeners: 1. Overlapping-run errors: 0.
- Not changed: ONNX keeps 410 MB of GPU memory. Without WebGPU the page's main thread is busy 99% of the time, at 4.3 model runs a second, with freezes up to 1.8 s.

**Hand test** (the owner's recordings, InterHand2.6M and FreiHAND)
- Step 2: 59% (right hand) and 79% (left) of frames were too edge-on. The right finished after 68.5 s, the left never. A wider window (0.28–0.60) lets the left finish in 23 s, but the ring knuckle's error on held-out InterHand people goes 1.7° → 7.1°. So only the words changed.
- Curls: one bent only at the knuckle (50/9/−4) passed, because the rule adds up the whole bend. Asking for PIP ≥ 45° never locks a stiff finger (0/7), so the hold now waits 4.5 s and asks for the middle of the finger.
- Fist: in a fist the knuckle line runs along the hand, and leaning fists were refused (right 0/37 frames, left 3/113). Now the banner says it leans.
- Wrong hand: both body wrists sat on the shown hand. Trusting MediaPipe's label (0.8 or more) there: false banners 69 → 0, holds on the wrong hand 5 → 0.
- A thumbs-up fist for step 3 was scored on InterHand: it passes the view check 7% of the time against 22%, and reads the index PIP 8.7° off against 4.7°. Not used.

### What shipped in records-v4

- **Visits:** each joint saved as it finishes, "Not finished" for a visit left early. A joint measured again keeps both tries; summaries use the newest.
- **Crashes:** one queue for model runs (a failed run is logged), one hand model at a time, one voice per page, tilt re-renders only when what's shown changes, 3D textures at 2048×1024 (21 MB a guide), one demo scene per visit, and the hand test in the same page.
- **Errors:** the camera opens again when it stops ("The camera stopped." with Try again). The engine file is fetched up to 4 times, with no reload.
- **Holds:** bad frames pause the bar. It restarts after 0.5 s bad or unseen, on any device. Skip shows only when it works, and setup has one.
- **Position:** rotation's arm-out limit is 0.25. The turn messages say which way. A side or front view the camera can't judge (shoulder and hip not seen, or a trunk under 100 px) asks the person to move. Advanced shows the camera's real size and frame rate.
- **Hand test:** step 2's words and title, the knuckle-only hint, the leaning-fist banner and the wrong-hand fix. Hand facts are kept apart from the points.

### Rejected or parked

Don't propose these again without new evidence. The code for most is on local `acc/*` branches, not pushed.

| Idea | Why not now |
|---|---|
| Stricter turn limit (side 0.25, not 0.35) | Rotation error 4.3° → 3.1°, but usable frames 72% → 45%. Against goniometer-like truth only 0.2° better. No gain on other movements. |
| Hand quality checks (`?track=quality`) | Thumb bend 16.3° → 14.2°, but frames read 87% → 80%; holds the same. Never tried live. |
| Retry message (a plain fix after a 400 ms problem) | No one has tried it; no measured effect. |
| 3D-hand mirror fix | MediaPipe's 3D points are mirrored in 5–12% of hands, but the app reads 2D points, so it changes nothing. |
| Failed frames not counting (`?capture=gaps`) | Same error (4.3°) and readings (40/43), slower (90th percentile 5.5 → 6.1 s). |
| No forced reading | A 12° wobble is read 6% of the time instead of 100%, but more failed tries, with no message yet. |
| Stricter still rule (`?capture=still`) | Error unchanged. Still arms found 77% → 55% (Penn); on the live hand recording 52% against 76%. |
| Elbow rule (`?geometry=elbow`) | External rotation 4.5° → 3.0°, but usable frames 23% → 14% (one person 228 → 11). Never tried live. |
| Posture notes (`?geometry=posture`) | Notes only, limits not tuned. Flagged frames read worse on held-out people (15.6° vs 9.0°) but not on the others (9.7° vs 9.3°). |
| `trial=1` (turn, quality and still rules together) | Gains almost only on rotation (0.2° or less elsewhere). Clip readings 35 → 30. |
| Check-mode export | Changes no reading; only its wiring was checked. |
| Stats script (`tools/validation_stats.mjs`) | Run only on made-up CSVs. |
| Fist limit 0.40 | Left fist frames 3 → 32 of 113 (hold 16.3 → 11.9 s), right 0 → 1 of 37. Fist readings are 13–25° off at 25–60° of turn whatever the limit. |
| 1080p camera | Not measured. |
| Light model without WebGPU | 7.8 fps instead of 4.0 on the CPU, but no accuracy data, and it reads the elbow's height differently (median 0.17, not 0.20). |
| Models in a worker | Not built or measured. |
| Testing protocol doc | No study run. The number of people and the acceptable error need a researcher and an OT. |

### Backlog

- Older iPads without WebGPU (the CPU runs 4 fps), and the 410 MB of GPU memory ONNX keeps.
- The phone New visit layout: the Wrist cards overlap the hands.
- A real goniometer comparison.
- Arabic.
- Real sign-in.

## records-v5 to records-v11 (2026-12-22 to 2026-12-23)

Each change was approved on its own before it was built. Tests: 356.

| Release | Commit | What changed | Checked on |
|---|---|---|---|
| v5 | 7109e79 | One visit across Stop and Start; a failed save is kept and tried again; deleting a joint no longer marks a finished visit "Not finished" | Headless Chrome, before and after |
| v6 | f887ce0 | madaLense wordmark (logo A-02) in the top bar and on sign-in, the mark as the tab icon, the tab name | — |
| v7 | f8b4967 | Shoulder flexion negative behind the body (facing-signed); NaN when the facing can't be told | Unit tests |
| v8 | 4ad9e53, 5fbc80d | Elbow: a blocking "Keep your elbow at your side" at 30° from each arm's start hold (passes again under 25°). Abduction: the start as measured, the 8.9° at-side lean (563 COCO arms) faded out by 90°, negative across the body, a 15° start tolerance | 0 false blocks on 14 still arm-down clips and Penn Action (0/87 still windows); the 4 straight-arm start holds still take 5.5 s |
| v9 | 885bd65, 5688561 | Rotation: elbow and wrist seen from a 0.3 score (they point at the camera, and a dark sleeve scored under 0.5); the facing kept while the nose can't be told, changed only after the other way is seen 5 frames in a row | A live external rotation clip: 48% of its frames had no facing, none wrong |
| v10 | 03ce43c, 9840b2f | Hand test: left before right, Both hands / Left only / Right only, starts on Both | — |
| v11 | bf5ba73 | Wrist, forearm, thumb and fingers: the hand may be unseen 1.5 s before a hold restarts (`HAND_UNSEEN_GAP_MS`); arms keep 0.5 s; a wrong position still restarts after 0.5 s (`badGapMs`) | See below |

### Upright wrist felt worse (records-v11)

The owner said the upright wrist felt worse than before, as if it had a bug.

- The four Dec 3 upright wrist screen recordings were cut to the camera picture, flipped back, and played as a fake camera in headless Chrome (12–15 fps, as on the owner's Mac). They went through a621370 (before records-v4) and 9840b2f.
- Both versions read the angle and passed the position checks on exactly the same frames, on all four runs. The hand model, the hand matching, the wrist rules and the camera request hadn't changed.
- The one difference was the hold's unseen gap. 15 frames was about 1 s at the wrist's 12–15 fps; records-v4 made it 0.5 s. On one run a hold at 93% restarted when the hand came back 1.4 s later. With 1.5 s it finishes, and 1 s wasn't enough there.
- At a steady 14 fps the gap changed the outcome on only one of the four runs, so it isn't the whole story.
- The main limit is in every version: the hand is lost. The angle couldn't be read in 58–94% of frames. The body points were always seen; the hand's wrist point wasn't (no hand kept, or a score of about 0.36 against the 0.5 needed). The clips have the app's lines drawn over the hand, and the 3D guide covered the right arm, so real numbers will be better. Working on this needs a clean camera recording.
