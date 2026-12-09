# Shoulder flexion: app against goniometer (test plan)

Goal: find how far the app is from the goniometer for shoulder flexion, and whether the difference is steady enough to correct.

## Before you start
- **Link:** https://moayadabdo.github.io/rom-mvp/?joint=shoulder&movement=shoulder-flexion&check=1
  - `check=1` adds a box after each measurement for the goniometer reading.
- **Device:** a tablet on a stand at chest height, 2–3 m away. The person stands side-on, with the whole arm and hip in view.
  - On an iPad, turn off Center Stage in Control Center.
  - Where the app shows a zoom slider, zoom fully out.
- **Who:** at least 10 people (15–20 is better), both arms. One therapist reads the goniometer every time.
- **No peeking:** the person reading the goniometer should not see the app's number.

## For each arm
1. **Arm down by the side.**
   - Hold still and let the app take its reading.
   - Read the goniometer in the same position, and type it into the box.
   - This checks that the app's 0° is right.
2. **Arm raised forward as high as it goes.**
   - The app waits until the arm stops rising.
   - When the bar finishes, read the goniometer at that same position and type it in.
3. **Do the whole thing 3 times per arm.** That gives the agreement between repeats (ICC).
4. **Optional:** hold the arm at about 45°, 90° and 135° with the goniometer and note both numbers. This shows whether the difference changes across the range.

## Afterwards
- Press "Accuracy so far", then "Download CSV", and send the file. Readings stay on the tablet until then.
- From it we get:
  - the average difference (a steady offset can be corrected);
  - the share of readings under 9°;
  - the agreement between repeats (ICC, target above 0.75);
  - whether the error grows at the top of the range.

## Notes
- Adduction/abduction now takes each person's arm-down reading as 0°. Test it again after this flexion session.
- Forearm, wrist and fingers come after the shoulder results.
