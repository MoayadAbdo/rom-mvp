# ROM MVP plan

Browser app that measures joint angles with a camera. Goal: find out how accurate we can get.

## Decisions

- Users: a clinician with the patient
- App: browser only, React + Vite + TypeScript
- Models: MediaPipe Tasks Vision (Pose and Hands), run in the browser
- Devices: laptop, phone, tablet (front/back camera switch)
- Scope: live scans; since 2026-12-03 patients and readings are kept in this browser only (prototype, see "Product design and records"), nothing sent to a server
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

Wrist flexion and extension are hidden from the app until that's settled (`?dev=1` shows them).
Home screen: one button per joint (Shoulder, Elbow, Wrist; Forearm, Thumb, Fingers "Soon"); each joint opens the assessment with only its movements (`?joint=wrist`; old `?movement=` links still work).

## Product design and records (2026-12-03, branch `design`)

Therapist accounts, patients, sessions and readings over time, built as a local prototype: everything stays in this browser, nothing is sent anywhere, and sign-in is a clearly marked demo.

### What other products do (public pages only)

- DIGITS (digitsrehab.com): now sold mainly to researchers, hand only. Capture shows "Step 1 of 6", left/right hand status, a rest screen, skip, then results per hand. Its API compares angles with age/sex norms and flags low ones, exports FHIR, and stores only measurements (servers in Canada); pose detection runs on the device. Therapist screens aren't public.
- Physitrack: webcam capture (coming soon) reports "ROM achieved vs target" and "ROM trends across sessions"; says no video is stored; separate AWS hosting per country (UAE, EU, UK, US).
- Kinetisense: the same capture repeated each visit "on the same scale"; side-to-side difference shown to the patient.
- Jane and Cliniko (physio notes): patient, then chart, then entries; entries are signed and locked, later changes are timestamped amendments; print/PDF for one entry or a date range, with a signature.
- Taken from them: one row per movement with left and right side by side, the unaffected side as the reference, change since last time, repeat last session, a one-session report and a history report, plain privacy wording ("only the angles are saved"). Not copied: any look, text or colours.

### Directions (`design-shots/direction-*.png`, mockups in `design-shots/directions/`)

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

Code: records logic in `src/features/records/` (types, `RecordsStore` interface, `LocalRecordsStore` with the rules, `IndexedDbBackend`, `MemoryBackend`, `limitation`, `history`, `sessionPlan`, made-up `demoData`); demo sign-in in `src/features/auth/`; screens in `src/screens/`; record pieces in `src/components/records/`; the measuring panel split into `src/components/panel/`; all new words in `src/text/en.ts`; dependencies wired in `src/app/deps.ts`. Accessibility: AA contrast (checked), labelled fields, word badges (not colour alone), chart with a table view, focus outlines, 42–48 px buttons. Arabic: logical CSS properties throughout (checked with `dir=rtl`, `design-shots/check-rtl-profile-laptop.png`); degrees stay left-to-right.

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

- Demo records sit unencrypted in this browser; anyone on it can sign in with any name. Made-up patients only.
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

- Folder layout and component names
- Which reference to use for the first accuracy check
- Whether to add a depth camera later
