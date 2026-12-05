# Hand test accuracy on public 3D hand data (2026-12-05)

Goal: how close the hand test's finger and thumb readings are to true 3D angles, per step and joint, and which changes bring them under 9°. No goniometer, so labeled data is the only check.

## Short answer

- **Straight readings are good**: PIP and DIP 2.5–6° (77–93% under 9°), middle MCP 4.5°. **Index MCP is not** (11.5°, 36%): the open step's "palm turned a little" makes it read wrong. Seen edge-on it is 5.7° (83%).
- **Bent joints are not under 9°**: curls, the pointing hand and the thumb bend are 7–18° off (median), 18–57% under 9°.
- **Pointing hand, middle finger, thumb side** (152 pictures, 112 held poses, 17 people): MCP 14.3° (34% under 9°, reads 13° too straight), PIP 10.6° (44%), DIP 9.7° (47%).
- **Ring curled, little straight, little side** (76 pictures, 31 poses, 10 people): MCP 17.9° (18%), PIP 10.3° (41%), DIP 11.1° (42%).
- **Biggest single gain: a stricter side-on check for the curls** (knuckle spread at most 0.35 of the hand's length instead of 0.55). Pointing MCP 14.3° → 8.0°, PIP 10.6° → 8.8°. Ring curl MCP 17.9° → 11.8°, PIP 10.3° → 8.2°.
- **With both hand models' points averaged as well** (MediaPipe + RTMPose): pointing MCP 5.2°, PIP 5.5°. Ring curl PIP 4.9°. DIP stays 5–15° (the pointing DIP gets worse).
- **The hold's median doesn't help** (pointing MCP 13.5° held vs 15.1° single frames). The error stays the same from frame to frame for a given view, so it isn't jitter that a median can remove.
- **Thumb**: RTMPose reads thumb bends better than MediaPipe. The new flat-thumb check helps (IP 9.5° → 8.6°).

## 1. Datasets

| Dataset | Licence | Downloaded | Used for | Notes |
|---|---|---|---|---|
| InterHand2.6M v1.0, 5 fps (Moon et al. 2020) | CC BY-NC 4.0 (research, local testing only) | 5.2 GB on disk: 3D joints + camera files (64 MB; Google Drive, no sign-up), test pictures 0.9 GB, train pictures 4.2 GB | Everything below | Images are 334×512 from a dome of ~75 cameras, with dark, starry backgrounds. The full image tar is 80 GB, so I read only the wanted folders out of the public S3 tar with byte ranges (about 7 GB of network in all). Test split: 6 people, every one-hand gesture, 1 moment each. Train: 18 gestures (pointing, rock-on, shaka, OK, three, open hand) × 26 captures, about 5 moments each. 24 different people, both hands (half are left hands). |
| HanCo (Freiburg) | research only, no commercial use | nothing | – | Direct download, no form (RGB 14 GB). It is the same studio, 8 cameras and 224-px crops as FreiHAND, mostly free movement and grasps. Skipped for time. Next candidate for 5 Hz held sequences. |
| DexYCB | CC BY-NC 4.0 | nothing | – | 119 GB, a hand on an object in every frame: none of the test's poses. |
| HO-3D | – | nothing | – | Hand holding objects; skipped (not useful for these poses; I didn't check its access form). |
| InterHand2.6M 30 fps, ROM sequences | as above | nothing | – | 30 fps tar is 365 GB. ROM sequences are moving, 1+ GB per capture. Not needed for still poses. |
| CMU Panoptic, FreiHAND | (already local) | – | for comparison only | – |

Truth: InterHand's own triangulated 3D joints. For held poses they change under 1° from frame to frame (median, `ih_truth_noise.mjs`). Their absolute error is not known. The angle definitions are the same as for FreiHAND (`freihand_fingers.mjs`: MCP = flexion about the knuckle line only; left hands mirrored first). Which pictures stand for a step comes from the 3D truth (`ih_truth.mjs`). The step's pose has to be there: for the pointing hand, index within 20° of straight and middle, ring and little curled (3 joints ≥ 90° together, PIP ≥ 40°). The step's side has to face the camera: index side nearer the camera for the thumb-side steps, the other edge for the little-side steps, palm side for the thumb steps. The true view has to be within 50°, and the whole hand in the picture.

Caveat: many pictures of one moment come from neighbouring cameras, so the tables give pictures / moments (poses) / people.

## 2. The app as it is (handSteps.ts and readStep.ts as of 21:38)

How it was run (harness mode `interhand`):
- MediaPipe Hand Landmarker (the app's model), the hand framed as in a close-up: a square twice the hand's size around it.
- **Followed as in the app's video mode.** MediaPipe's hand finder misses most edge-on hands in these stills: it finds only 12–20% of views within 30° of edge-on in the full pictures. In the app the hand is found once and then followed. So each picture gets a "previous frame": the same moment from the nearest camera where the hand was found (median 12° away), turned and sized onto this hand. Then the picture itself runs 3 times. That finds 88% of these hands. Without following it finds 61% (framed) and 28% (whole picture); real 5-fps video mode finds 64%. On pictures found both ways the errors are about the same.
- The app's own `readStep` on the points: views, hand in picture, backwards-curl check, angles.

Median error, share under 9° (pictures read / moments / people), bias (+ = reads more bent than true):

| Step | Joint | Read | Error | Under 9° | Bias |
|---|---|---|---|---|---|
| Open hand, thumb side (palm turned a little) | index MCP | 96 / 79 / 13 | 11.5° | 36% | +3° |
| | index PIP | | 2.5° | 88% | 0° |
| | index DIP | | 6.1° | 77% | +6° |
| | middle MCP | | 4.5° | 80% | +2° |
| | middle PIP | | 4.3° | 93% | 0° |
| | middle DIP | | 4.8° | 92% | +5° |
| Curl index | MCP | 60 / 31 / 8 | 9.6° | 48% | −3° |
| | PIP | | 7.2° | 57% | −4° |
| | DIP | | 14.2° | 33% | −4° |
| **Pointing hand (middle)** | **MCP** | **152 / 112 / 17** | **14.3°** | **34%** | **−13°** |
| | **PIP** | | **10.6°** | **44%** | +2° |
| | **DIP** | | **9.7°** | **47%** | +3° |
| Palm to camera, thumb straight | thumb MP | 772 / 118 / 12 | 9.0° | 50% | −8° |
| | thumb IP | | 4.4° | 84% | 0° |
| Bend the thumb | thumb MP | 6244 / 860 / 24 | 15.0° | 27% | −10° |
| | thumb IP | | 14.3° | 34% | +4° |
| Open hand, little side (palm turned) | little MCP / PIP / DIP | 16 / 9 / 5 | 14.5° / 7.1° / 7.0° | 19 / 75 / 69% | too few |
| | ring MCP / PIP / DIP | | 4.3° / 3.5° / 4.1° | 63 / 81 / 100% | too few |
| Curl little | MCP / PIP / DIP | 6 / 3 / 1 | – | – | too few to judge |
| **Little out, curl the rest (ring)** | **MCP** | **76 / 31 / 10** | **17.9°** | **18%** | **+12°** |
| | **PIP** | | **10.3°** | **41%** | −5° |
| | **DIP** | | **11.1°** | **42%** | +9° |
| Same, index left up ("rock on") | ring MCP / PIP / DIP | 143 / 44 / 13 | 8.8° / 10.2° / 11.4° | 50 / 44 / 40% | |

- **Pointing hand by view**: within 15° of edge-on the middle MCP reads 6.7° (68%); at 15–30° it reads 17.5°. The app's check (spread ≤ 0.55) lets views up to about 45° through.
- **Left and right hands**: no systematic difference for straight fingers or the index curl. The pointing MCP read worse on left hands in this data (e.g. one person 28° left vs 7° right). Probably the camera layout for the left-hand poses, not the code.
- **How many views pass the check**: of pictures within 30° of the step's side, the app read 67% (pointing), 42% (ring curl), 21% (open hand, thumb side: often "Turn your palm a little"), 95–98% (thumb steps).
- **Little-finger side steps are barely covered**: InterHand's cameras almost never see the little side of these poses within 45°. Curl little and open little are not settled here.
- **Hold rule** (StillHold rules on 4–6 frames of one camera, 5 fps, train split; `hold_interhand.mjs`):

| Step, joint | Clips | Hold finished | Held reading | Single frames, same clips |
|---|---|---|---|---|
| Pointing, middle MCP / PIP / DIP | 109 | 12% | 13.5° / 12.2° / 9.5° (13 holds, 8 people) | 15.1° / 12.8° / 9.3° |
| Curl index, MCP / PIP / DIP | 36 | 22% | 8.7° / 3.0° / 6.8° (7) | 8.7° / 3.3° / 7.4° |
| Rock-on ring, MCP / PIP / DIP | 75 | 12% | 7.8° / 12.3° / 22.5° (9) | 9.4° / 11.3° / 22.9° |
| Thumb bend, MP / IP | 683 | 65% | 13.2° / 12.9° (407) | 13.6° / 13.8° |
| Palm, thumb MP / IP | 48 | 88% | 10.4° / 5.1° (42) | 10.3° / 5.0° |

  Few curl holds finish here: with only 4–6 frames, one or two refused frames already break the 80% rule. Real 5-fps video mode, no seed, gives the same picture: pointing MCP 15.8° held vs 15.8° single frames.

## 3. Changes tried

Same pictures and truth as section 2. Each cell: median error, share under 9° (pictures read). The joints are the ones that matter most; `tools/score_interhand.mjs` gives every joint.

| Change | Point MCP | Point PIP | Point DIP | Ring curl MCP | Ring curl PIP | Ring curl DIP | Index curl MCP | Index curl PIP | Index curl DIP | Open index MCP | Open middle MCP | Thumb bend MP | Thumb bend IP |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| As is (MediaPipe, followed, check 0.55) | 14.3°, 34% (152) | 10.6°, 44% (152) | 9.7°, 47% (152) | 17.9°, 18% (76) | 10.3°, 41% (76) | 11.1°, 42% (76) | 9.6°, 48% (60) | 7.2°, 57% (60) | 14.2°, 33% (60) | 11.5°, 36% (96) | 4.5°, 80% (96) | 15.0°, 27% (6244) | 14.3°, 34% (6244) |
| **Change 1**: stricter side-on check (0.35) for the curls | 8.0°, 54% (48) | 8.8°, 54% (48) | 10.5°, 40% (48) | 11.8°, 40% (25) | 8.2°, 60% (25) | 12.8°, 32% (25) | 8.3°, 55% (33) | 4.0°, 76% (33) | 13.9°, 36% (33) | 11.5°, 36% (96) | 4.5°, 80% (96) | 15.0°, 27% (6244) | 14.3°, 34% (6244) |
| RTMPose points (MediaPipe's checks) | 15.1°, 34% (152) | 10.9°, 42% (152) | 20.1°, 16% (152) | 17.3°, 33% (76) | 9.7°, 49% (76) | 4.3°, 76% (76) | 6.0°, 73% (56) | 9.3°, 48% (56) | 5.6°, 66% (56) | 11.9°, 40% (96) | 6.0°, 66% (96) | 12.1°, 38% (6226) | 12.0°, 40% (6226) |
| RTMPose points + check 0.35 | 6.6°, 65% (48) | 6.6°, 71% (48) | 22.0°, 6% (48) | 7.8°, 60% (25) | 5.7°, 72% (25) | 3.0°, 72% (25) | 6.0°, 81% (31) | 6.6°, 65% (31) | 5.5°, 68% (31) | 11.9°, 40% (96) | 6.0°, 66% (96) | 12.1°, 38% (6226) | 12.0°, 40% (6226) |
| Both models' points averaged | 14.2°, 37% (152) | 7.2°, 61% (152) | 12.9°, 36% (152) | 17.3°, 30% (76) | 9.9°, 49% (76) | 7.3°, 71% (76) | 7.9°, 57% (56) | 7.1°, 59% (56) | 5.2°, 64% (56) | 11.1°, 42% (96) | 5.4°, 80% (96) | 13.0°, 34% (6226) | 12.8°, 39% (6226) |
| Averaged + check 0.35 | 5.2°, 71% (48) | 5.5°, 69% (48) | 15.1°, 29% (48) | 8.7°, 56% (25) | 4.9°, 72% (25) | 7.1°, 68% (25) | 6.8°, 68% (31) | 3.9°, 87% (31) | 5.0°, 71% (31) | 11.1°, 42% (96) | 5.4°, 80% (96) | 13.0°, 34% (6226) | 12.8°, 39% (6226) |
| **Changes 1 + 2**: every edge step at spread ≤ 0.35, open hand without the palm turn | 8.0°, 54% (48) | 8.8°, 54% (48) | 10.5°, 40% (48) | 11.8°, 40% (25) | 8.2°, 60% (25) | 12.8°, 32% (25) | 8.3°, 55% (33) | 4.0°, 76% (33) | 13.9°, 36% (33) | 5.7°, 83% (102) | 4.7°, 78% (102) | same as as is | same as as is |
| **Changes 1 + 2 + 3**: the same, with both models' points averaged | 5.2°, 71% (48) | 5.5°, 69% (48) | 15.1°, 29% (48) | 8.7°, 56% (25) | 4.9°, 72% (25) | 7.1°, 68% (25) | 6.8°, 68% (31) | 3.9°, 87% (31) | 5.0°, 71% (31) | 4.3°, 87% (102) | 4.6°, 81% (102) | 13.0°, 34% (6226) | 12.8°, 39% (6226) |
| MediaPipe 3D world points | 15.4°, 23% (152) | 17.0°, 36% (152) | 29.8°, 20% (152) | 7.3°, 54% (76) | 17.5°, 18% (76) | 23.1°, 25% (76) | 38.7°, 18% (60) | 70.4°, 8% (60) | 57.0°, 8% (60) | 12.2°, 36% (96) | 9.6°, 47% (96) | 27.2°, 5% (6244) | 14.9°, 31% (6244) |
| Not followed (image mode, found by its own finder) | 14.4°, 33% (119) | 11.8°, 38% (119) | 9.1°, 50% (119) | 25.0°, 15% (20) | 17.7°, 20% (20) | 12.7°, 35% (20) | 6.5°, 73% (37) | 10.1°, 41% (37) | 11.2°, 35% (37) | 15.1°, 19% (85) | 7.2°, 69% (85) | 13.9°, 31% (4361) | 14.6°, 34% (4361) |
| Real 5-fps video mode (no seed) | 11.3°, 38% (114) | 9.4°, 49% (114) | 9.9°, 47% (114) | 25.0°, 4% (23) | 11.3°, 17% (23) | 12.5°, 39% (23) | 7.9°, 64% (39) | 6.8°, 56% (39) | 12.2°, 44% (39) | 13.3°, 27% (75) | 5.1°, 77% (75) | 14.7°, 28% (4605) | 14.5°, 33% (4605) |
| Whole 334×512 picture (small hand), image mode | 18.5°, 22% (103) | 11.3°, 39% (103) | 11.5°, 43% (103) | 22.0°, 50% (2) | 10.7°, 50% (2) | 21.3°, 0% (2) | 12.7°, 35% (37) | 9.3°, 49% (37) | 16.5°, 5% (37) | 14.7°, 20% (69) | 3.9°, 72% (69) | 18.5°, 22% (1542) | 17.3°, 28% (1542) |
| Tighter frame (1.5× hand), image mode | 12.1°, 24% (37) | 10.2°, 43% (37) | 9.7°, 46% (37) | 22.4°, 8% (12) | 16.2°, 17% (12) | 14.4°, 42% (12) | 8.9°, 53% (40) | 5.8°, 80% (40) | 18.6°, 28% (40) | 12.8°, 23% (39) | 5.8°, 56% (39) | 12.9°, 33% (3676) | 13.0°, 37% (3676) |
| Looser frame (3× hand), image mode | 14.1°, 31% (111) | 12.0°, 33% (111) | 13.5°, 39% (111) | 15.1°, 29% (14) | 10.3°, 43% (14) | 15.3°, 36% (14) | 14.9°, 37% (43) | 10.5°, 47% (43) | 18.6°, 19% (43) | 12.5°, 29% (69) | 5.2°, 68% (69) | 15.4°, 28% (3285) | 15.2°, 32% (3285) |
| RTMPose with its own finder and checks | 18.4°, 24% (72) | 14.4°, 32% (71) | 17.8°, 23% (70) | 24.2°, 17% (12) | 19.9°, 8% (12) | 6.3°, 85% (13) | 4.7°, 64% (33) | 8.6°, 52% (31) | 3.8°, 65% (31) | 12.1°, 40% (48) | 7.1°, 60% (47) | 11.7°, 40% (3239) | 11.6°, 40% (3299) |
| MediaPipe framed on the RTMDet finder's box, image mode | 13.7°, 35% (78) | 10.3°, 44% (78) | 11.7°, 38% (78) | 23.5°, 13% (8) | 14.7°, 25% (8) | 8.3°, 63% (8) | 9.5°, 47% (38) | 11.2°, 34% (38) | 25.0°, 24% (38) | 12.2°, 33% (33) | 4.3°, 70% (33) | 14.4°, 30% (2884) | 13.9°, 35% (2884) |
| Hold median (5-fps clips, section 2) | 13.5° (13 holds) vs 15.1° single | 12.2° vs 12.8° | 9.5° vs 9.3° | – | – | – | 8.7° vs 8.7° | 3.0° vs 3.3° | 6.8° vs 7.4° | – | – | 13.2° vs 13.6° | 12.9° vs 13.8° |

What the rows are:
- **Stricter side-on check**: the curl steps count a frame only when the knuckle spread is at most 0.35 of the hand's length (now 0.55). About a third of the views pass. In the app that means the person turns nearer edge-on: MediaPipe's spread is 0.24–0.27 edge-on and 0.37 at 20–30°.
- **RTMPose points**: RTMPose-m hand (the wrist's model) on a box around the hand. The view checks still come from MediaPipe's points.
- **Averaged**: the mean of MediaPipe's and RTMPose's 21 points, then the app's own angle.
- **Open hand edge-on**: the open steps read at a spread of 0.35 or less, with no palm turn.
- **3D world**: MediaPipe's metric 3D points. Much worse: straight PIPs read 15–25° off.
- **Not followed / real video / frame size**: how the hand is found and framed, all with MediaPipe. Real 5-fps video mode finds 64% of hands; following finds 88%; image mode finds 61% framed and 28% in the whole picture. The 2× frame is as good as any: 1.5× and 3× are no better, and the whole small picture is worse. RTMPose with its own finder finds and passes fewer views, and reads the pointing hand worse.
- **Hold median**: in section 2. No gain.
- **Flat-thumb check** (`ih_flat_thumb.mjs`; straight-thumb bones from the same person and camera, as the app learns them in the palm step). It refuses about a quarter of bent-thumb pictures:
  - MediaPipe: MP 12.5° → 11.6°, IP 9.5° → 8.6°.
  - RTMPose: MP 9.3° → 8.3°, IP 8.3° → 6.9°.
- **A fixed offset per joint** (the biases above): not tried. MediaPipe's straight index MCP is biased +3.5° on FreiHAND, −12° here with the palm turned and +3° followed. The bias depends on the view and on each dataset's labels, so no offset can be trusted.

## 4. Recommendation

1. **Stricter edge-on check for the curls.** It is the one change that cuts every curl's MCP and PIP error (DIP stays the same). Cost: the person has to turn nearer edge-on, so holds may take longer.
2. **Read the open hand's front finger edge-on, and the finger behind it with the palm turned.** Split each open step in two. Index MCP goes from 11.5° to 5.7°, the middle keeps 4–5°.
3. **Then try both models' points averaged, live, next to the current reading.** RTMPose-hand is already loaded for the wrist, and the compare page runs both. With change 1 it brings pointing MCP and PIP to about 5° and ring PIP to 4.9°. But the pointing DIP gets worse (15° vs 10°), so check DIP on its own.
4. **Thumb steps: RTMPose reads them better.** With the flat-thumb check: 8.3° / 6.9° against MediaPipe's 11.6° / 8.6°.
5. **No change** to video mode (following finds 88% of hands here, image mode 28–61%, same accuracy), the hold, or the 3D world points (worse).

Even with all of these, **DIP joints and the thumb MP stay at about 7–15°**. Mark DIP readings "(check)" or treat them as screening.

### Exact code changes (not applied; web/src is being edited by someone else)

(1) `web/src/features/handtest/readStep.ts`: one new bar, used by every edge step that isn't turned (the curls):

```ts
/**
 * Curls need the hand nearer edge-on than SIDE_ON_SPREAD. InterHand2.6M (24 people, true 3D,
 * tools/out-hand-accuracy.md): pointing hand middle MCP 14.3° → 8.0°, PIP 10.6° → 8.8°; little out,
 * ring curled: MCP 17.9° → 11.8°, PIP 10.3° → 8.2°. MediaPipe's spread is 0.24–0.27 edge-on, 0.37 at 20–30°.
 */
const EDGE_ON_SPREAD = 0.35

function viewFix(step: HandStep, image: Point3D[], aspect: number): string | null {
  if (step.view === 'palm') return handSquareOn(image, aspect, PALM_ON_SPREAD) ? null : VIEW_FIX.palm
  if (!handEdgeOn(image, aspect, step.turned ? SIDE_ON_SPREAD : EDGE_ON_SPREAD)) return VIEW_FIX[step.view]
  return step.turned && handEdgeOn(image, aspect, TURNED_SPREAD) ? TURN_FIX : null
}
```

(2) `web/src/features/handtest/handSteps.ts`: each open step becomes two holds. First edge-on for the front finger (it picks up the new 0.35 bar from change 1), then turned for the finger behind it:

```ts
  {
    id: 'open-thumb',
    kind: 'extension',
    view: 'thumb-edge',
    title: 'Open hand, thumb side to the camera',
    how: still('Forearm across in front of you, palm up, thumb side toward the camera. Fingers straight and together.'),
    spoken: 'Hold your forearm across in front of you, palm up, with your thumb side toward the camera. Fingers straight and together. Hold still.',
    // Edge-on: with the palm turned, wrist → knuckle and the first finger bone don't line up in the picture (index MCP 11.5° vs 5.7° edge-on).
    needs: fingerJoints('index'),
    alsoReads: [],
    figure: 'finger-open',
    finger: 'index',
    pose: 'start',
  },
  {
    id: 'open-thumb-turned',
    kind: 'extension',
    view: 'thumb-edge',
    turned: true,
    title: 'Turn your palm a little toward the camera',
    how: still('Same position. Turn your palm a little toward the camera so you see all four fingers. Fingers straight and a little apart.'),
    spoken: 'Same position. Turn your palm a little toward the camera, so all four fingers show. Fingers straight and a little apart. Hold still.',
    needs: fingerJoints('middle'),
    alsoReads: [],
    figure: 'finger-open',
    finger: 'middle',
    pose: 'start',
  },
```

`web/tests/handtest.test.mjs` lines 158–160 check the current two open steps and would need the new ids and needs. The same for the little side: `open-little` (edge-on, `needs: fingerJoints('little')`), then `open-little-turned` (turned, `needs: fingerJoints('ring')`). The little side is not measured here (too few pictures); this follows by analogy.

(3) Optional, after a live side-by-side test: a hand model that averages the two models. New file `web/src/vision/hand/AveragedHands.ts`, used for the hand test in place of `MediapipeVideoHands` in `useHandModel.ts`. The box for RTMPose is the tight box of MediaPipe's points, as in the test:

```ts
import type { Box } from '../rtm/rtmImage'
import type { HandFinder, HandModel, HandPoints } from './HandModel'

/** MediaPipe finds and follows the hand; RTMPose reads the same hand; the app gets the mean of both models' points. */
export class AveragedHands implements HandModel, HandFinder {
  constructor(
    private readonly mediapipe: HandModel & HandFinder,
    private readonly rtm: HandModel,
  ) {}

  findAll(source: CanvasImageSource, w: number, h: number): Promise<Box[]> {
    return this.mediapipe.findAll(source, w, h)
  }

  async find(source: CanvasImageSource, box: Box, timeMs?: number): Promise<HandPoints | null> {
    const mp = await this.mediapipe.find(source, box, timeMs)
    if (!mp) return null
    const xs = mp.map((p) => p.x)
    const ys = mp.map((p) => p.y)
    const rtm = await this.rtm.find(source, { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys), score: 1 })
    return rtm ? mp.map((p, i) => ({ x: (p.x + rtm[i].x) / 2, y: (p.y + rtm[i].y) / 2, score: p.score })) : mp
  }

  dispose(): void {
    this.mediapipe.dispose()
    this.rtm.dispose()
  }
}
```

The view checks then also run on the averaged points. I measured them on MediaPipe's own points; the difference should be small, but check it.

## 5. Files, how to rerun, limits

Files written (all new; only one line added to `web/harness/run.ts`; nothing under `web/src` or `PLAN.md`):

| File | What |
|---|---|
| `tools/ih_tar.mjs` | Reads chosen folders out of InterHand's split S3 tar with byte ranges (`map`, `sample`, `refine`, `get`). Rejects absolute and `..` paths, writes only `.jpg` |
| `tools/ih_manifest.mjs` | InterHand pictures → harness manifest (21 points, picture pixels and camera 3D, MediaPipe order) |
| `tools/ih_select.mjs` | Keeps pictures that stand for a hand-test step |
| `tools/ih_seed.mjs` | The "previous frame" for following the hand |
| `tools/ih_truth.mjs` | True bends, view, which steps a picture shows, people per capture |
| `tools/ih_read.mjs` | Readings: app, flat, 3D world, averaged |
| `tools/score_interhand.mjs` | Tables per step and joint, several methods, stricter-check option |
| `tools/ih_changes.mjs` | The change table above |
| `tools/hold_interhand.mjs` | StillHold rules on 5-fps clips |
| `tools/ih_flat_thumb.mjs` | The flat-thumb check |
| `tools/ih_why.mjs` | Why pictures weren't read |
| `tools/ih_truth_noise.mjs` | How steady the truth is |
| `web/harness/interHand.ts` | Harness mode `interhand`: engine `mp`, `mpcrop` (framed), `rtm`; `follow=1`, `video=1`, `pad=`, `box=label\|finder` |
| `web/harness/vite.interhand.config.ts` | Static harness build (`IH_OUT=<dir>`) |

Data: `~/development/rom-mvp/testdata/interhand/` (annotations, img5, img5train, manifests).
Results: `~/development/rom-mvp/tools/out/ihf-follow.json` (the app as is), `ihs-*.json`, `ihv-*.json`.

Rerun: build with `cd web && IH_OUT=/tmp/rom-harness-interhand npx vite build --config harness/vite.interhand.config.ts` and serve it on loopback. Then:
- `HARNESS_ORIGIN=http://127.0.0.1:5181 tools/run-harness.sh "mode=interhand&set=interhand&manifest=manifest-seeded.json&engine=mpcrop&box=label&pad=2&follow=1" ihf-follow 3000`
- `node tools/score_interhand.mjs <manifest-sel.json> as-is=<ihf-follow.json>:app`
- `node tools/ih_changes.mjs <manifest-sel.json> <tools/out>`

Couldn't check:
- **No goniometer and no real camera.** The app's live following is copied by seeding from a neighbouring camera. The seed is placed using the labels, so it is like perfect following and may be a little optimistic.
- **Little-finger side steps**: InterHand's cameras almost never see these poses from the little side. Open little has 16 pictures and curl little 6, so those are unsettled.
- **Full fists**: InterHand's curls are moderate. True median for the pointing middle finger: MCP 70°, PIP 98°, DIP 46°.
- **30 fps holds**: the 30 fps tar is 365 GB, not fetched. Holds were run on 5-fps clips of 4–6 frames.
- **The curl bar against each person's open-hand reading**: I used the fixed 60° bar (`CURL_ALONE`) instead.
- **Label accuracy**: InterHand's labels are steady (under 1° frame to frame), but their absolute error is not known. Knuckle points are placed differently in each dataset.
- **Who and where**: 24 people in one dome, with dark, starry backgrounds and small 334×512 pictures.
- **The app changed while I measured.** readStep.ts and handSteps.ts changed at 21:19, 21:30 and 21:38, and handSteps.ts again at 21:49 (text only; same steps, views and joints). I measured the 21:38 version. SHA-1 of what was built: readStep.ts `bf4c3027`, thumbFlat.ts `63542554`, StillHold.ts `746bccf5`, HandTestSession.ts `714f2215`, fingerAngle.ts `6f2b06a6`, wristPlanes.ts `465c5946`. handSteps.ts was `ba794418` at the build; it changed after that (text only).
