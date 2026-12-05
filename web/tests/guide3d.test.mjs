import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MOVEMENTS } from '../build-tests/features/movements/catalog.js'
import { WRIST_MOVEMENTS } from '../build-tests/features/movements/wristMovements.js'
import { armPose, blendAngles, DOWN, FORWARD, UP, BACK, lateral, medial } from '../build-tests/features/guide3d/armPose.js'
import { clampReading, demoKeyframes, FIGURE_MOTION } from '../build-tests/features/guide3d/figureMotion.js'
import { angleBetween, cross, dot, normalize } from '../build-tests/features/guide3d/vec.js'
import { SETUPS, cameraDirection, viewDirection } from '../build-tests/features/guide3d/setups.js'
import { fitPoints } from '../build-tests/features/guide3d/fit.js'
import { shrugFor } from '../build-tests/features/guide3d/posture.js'

const pose = (figure, reading, side = 'right') => armPose(FIGURE_MOTION[figure].angles(reading, side), side)
const near = (a, b, tol = 2, msg) => assert.ok(angleBetween(a, b) <= tol, `${msg ?? ''} ${a.map((x) => x.toFixed(2))} vs ${b.map((x) => x.toFixed(2))}`)

test('forward raise: arm forward at 90, straight up at 180, palm toward the body throughout', () => {
  near(pose('shoulder-side', 0).upperArm.dir, DOWN)
  near(pose('shoulder-side', 90).upperArm.dir, FORWARD)
  near(pose('shoulder-side', 180).upperArm.dir, UP)
  for (const r of [0, 90, 180]) near(pose('shoulder-side', r).hand.front, medial('right'), 2, `palm at ${r}`)
  near(pose('shoulder-side', 90).thumb, UP, 2, 'thumb up with the arm forward')
})

test('backward raise goes behind the body by the reading', () => {
  const arm = pose('shoulder-back', 60).upperArm.dir
  assert.ok(Math.abs(angleBetween(arm, DOWN) - 60) < 0.5)
  assert.ok(dot(arm, BACK) > 0.8)
})

test('side raise: palm forward from start to end (frontal plane), thumb toward the head at the top', () => {
  for (const side of ['left', 'right']) {
    for (const r of [0, 90, 180]) near(pose('shoulder-front', r, side).hand.front, FORWARD, 2, `${side} palm at ${r}`)
    near(pose('shoulder-front', 90, side).upperArm.dir, lateral(side))
    near(pose('shoulder-front', 180, side).upperArm.dir, UP)
    near(pose('shoulder-front', 180, side).thumb, medial(side), 2, 'thumb toward the head')
  }
  // anatomical position: the other palm faces forward too
  const other = FIGURE_MOTION['shoulder-front'].otherArm('left', 'index')
  near(armPose(other, 'left').hand.front, FORWARD, 12, 'other palm forward')
})

test('rotation at 90/90: forearm forward and palm down at 0; up when turned out, down when turned in', () => {
  const start = pose('shoulder-turn-up', 0)
  near(start.upperArm.dir, lateral('right'), 1, 'arm out toward the camera')
  near(start.forearm.dir, FORWARD)
  near(start.hand.front, DOWN, 2, 'palm down')
  near(pose('shoulder-turn-up', 90).forearm.dir, UP)
  const down = pose('shoulder-turn-down', 70).forearm.dir
  assert.ok(down[1] < 0 && down[2] > 0, 'forward and down')
  assert.ok(Math.abs(angleBetween(down, FORWARD) - 70) < 0.5)
  near(pose('shoulder-turn-down', 70).upperArm.dir, lateral('right'), 1, 'elbow stays put')
})

test('elbow: palm forward when straight, forearm 150° from the upper arm at the end, hand toward the shoulder', () => {
  near(pose('elbow', 0).hand.front, FORWARD)
  const end = pose('elbow', 150)
  assert.ok(Math.abs(angleBetween(end.forearm.dir, end.upperArm.dir) - 150) < 0.5)
  assert.ok(end.forearm.dir[1] > 0.8, 'forearm points up')
})

test('wrist upright, flexion: forearm up, little finger toward the camera, bending toward the palm', () => {
  for (const side of ['left', 'right']) {
    const p = pose('wrist-up-flex', 0, side)
    assert.ok(angleBetween(p.forearm.dir, UP) <= 15, 'forearm upright')
    assert.ok(dot(p.thumb, FORWARD) < -0.9, 'thumb away from the camera, little finger toward it')
    near(p.hand.front, medial(side), 2, 'palm across the body')
    const bent = pose('wrist-up-flex', 80, side)
    assert.ok(Math.abs(angleBetween(bent.hand.dir, bent.forearm.dir) - 80) < 0.5)
    assert.ok(dot(bent.hand.dir, medial(side)) > 0.9, 'bends toward the palm')
    assert.ok(dot(pose('wrist-up-ext', 70, side).hand.dir, lateral(side)) > 0.85, 'extension bends back')
  }
})

test('wrist upright, deviation: palm toward the camera; ulnar tilts toward the little finger, outward', () => {
  for (const side of ['left', 'right']) {
    const p = pose('wrist-up-ulnar', 0, side)
    assert.ok(dot(p.hand.front, FORWARD) > 0.97, 'palm toward the camera')
    near(p.thumb, medial(side), 15, 'palm away from the person: thumb toward the other side')
    const ulnar = pose('wrist-up-ulnar', 30, side)
    assert.ok(dot(ulnar.hand.dir, lateral(side)) > 0.4, 'toward the little finger')
    assert.ok(dot(pose('wrist-up-radial', 20, side).hand.dir, medial(side)) > 0.3, 'toward the thumb')
    assert.ok(Math.abs(angleBetween(ulnar.hand.dir, ulnar.forearm.dir) - 30) < 0.5)
  }
})

test('wrist on the table: forearm flat and forward, palm down; flexion bends down, ulnar tilts outward', () => {
  for (const side of ['left', 'right']) {
    const p = pose('wrist-table-flex', 0, side)
    near(p.forearm.dir, FORWARD, 3, 'forearm along the table')
    near(p.hand.front, DOWN, 3, 'palm down')
    assert.ok(pose('wrist-table-flex', 80, side).hand.dir[1] < -0.9, 'flexion bends down')
    assert.ok(pose('wrist-table-ext', 70, side).hand.dir[1] > 0.85, 'extension bends up')
    assert.ok(dot(pose('wrist-table-ulnar', 30, side).hand.dir, lateral(side)) > 0.4, 'ulnar = toward the little finger, outward')
    assert.ok(dot(pose('wrist-table-radial', 20, side).hand.dir, medial(side)) > 0.3, 'radial = toward the thumb, inward')
  }
})

test('left and right arms mirror each other', () => {
  for (const figure of Object.keys(FIGURE_MOTION)) {
    const r = pose(figure, FIGURE_MOTION[figure].end, 'right')
    const l = pose(figure, FIGURE_MOTION[figure].end, 'left')
    for (const part of ['upperArm', 'forearm', 'hand']) {
      const mirrored = [-r[part].dir[0], r[part].dir[1], r[part].dir[2]]
      near(l[part].dir, mirrored, 0.5, `${figure} ${part}`)
    }
  }
})

test('the 3D demo ends at the textbook normal end of each movement', () => {
  const specs = [...Object.values(MOVEMENTS), ...Object.values(WRIST_MOVEMENTS.table)]
  for (const spec of specs) {
    // Forearm and finger figures stay flat (no 3D yet).
    if (spec.normal && FIGURE_MOTION[spec.figure]) assert.equal(FIGURE_MOTION[spec.figure].end, spec.normal.end, spec.id)
  }
})

test('readings beyond what the joint can do are held at its limit', () => {
  assert.equal(clampReading('elbow', 170), 155)
  assert.equal(clampReading('wrist-up-ulnar', 60), 40)
  assert.equal(clampReading('shoulder-side', 120), 120)
})

test('rotation start demo shows getting into position: arm out, then the elbow bent', () => {
  const keys = demoKeyframes('shoulder-turn-up', 'start', 'right').map((a) => armPose(a, 'right'))
  assert.equal(keys.length, 3)
  near(keys[0].upperArm.dir, DOWN)
  near(keys[1].forearm.dir, lateral('right'))
  near(keys[2].forearm.dir, FORWARD)
  const mid = armPose(blendAngles(demoKeyframes('elbow', 'end', 'right')[0], demoKeyframes('elbow', 'end', 'right')[1], 0.5), 'right')
  assert.ok(Math.abs(angleBetween(mid.forearm.dir, mid.upperArm.dir) - 75) < 0.5, 'blending is linear in the angles')
})

test('the phone stands beside the measured arm for side views, in front for front views, above for the table tilt', () => {
  for (const side of ['left', 'right']) {
    near(cameraDirection(SETUPS['shoulder-side'], side), lateral(side), 0.1)
    near(cameraDirection(SETUPS.elbow, side), lateral(side), 0.1)
    near(cameraDirection(SETUPS['shoulder-front'], side), FORWARD, 0.1)
    near(cameraDirection(SETUPS['wrist-up-flex'], side), FORWARD, 0.1)
    near(cameraDirection(SETUPS['wrist-table-flex'], side), lateral(side), 0.1)
    near(cameraDirection(SETUPS['wrist-table-ulnar'], side), UP, 0.1)
  }
  assert.equal(SETUPS['shoulder-side'].distanceLabel, 'about 2 m, chest height')
  assert.equal(SETUPS['wrist-table-flex'].distanceLabel, '60–90 cm')
  assert.equal(SETUPS['wrist-up-ulnar'].posture, 'sit-upright')
  assert.equal(SETUPS['wrist-table-radial'].posture, 'sit-table')
})

test('default views look from the front half, on the measured side, from above', () => {
  for (const figure of Object.keys(SETUPS)) {
    for (const side of ['left', 'right']) {
      for (const framing of ['setup', 'move']) {
        const v = viewDirection(SETUPS[figure], side, framing)
        assert.ok(v[2] >= 0, `${figure} ${framing}: in front`)
        assert.ok(dot(v, lateral(side)) >= 0, `${figure} ${framing}: on the measured side`)
        assert.ok(v[1] > 0, `${figure} ${framing}: from above`)
        if (framing === 'move' && SETUPS[figure].camera !== 'above') {
          assert.ok(angleBetween(v, cameraDirection(SETUPS[figure], side)) < 50, `${figure}: close to the phone's own view`)
        }
      }
    }
  }
})

test('the fitted view holds every point inside the picture', () => {
  const points = [[0, 0, 0], [0.4, 1.8, 0.1], [-0.3, 1.2, 0.5], [2, 1.2, 0.3], [0.1, 0.9, -0.4]]
  for (const view of [normalize([1, 0.3, 0.6]), normalize([0, 0.2, 1]), normalize([0.3, 1.5, 0.4])]) {
    for (const aspect of [0.8, 1.33]) {
      const fov = 30
      const { target, distance } = fitPoints(points, view, fov, aspect, 0)
      const eye = [target[0] + view[0] * distance, target[1] + view[1] * distance, target[2] + view[2] * distance]
      const x = normalize(cross([0, 1, 0], view))
      const y = cross(view, x)
      const tanV = Math.tan((fov * Math.PI) / 360)
      for (const p of points) {
        const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]]
        const depth = -dot(d, view)
        assert.ok(depth > 0, 'in front of the viewer')
        assert.ok(Math.abs(dot(d, x)) / depth <= tanV * aspect + 1e-9, 'within the width')
        assert.ok(Math.abs(dot(d, y)) / depth <= tanV + 1e-9, 'within the height')
      }
    }
  }
})

test('the shoulder girdle lifts only above shoulder height', () => {
  assert.equal(shrugFor(pose('shoulder-side', 0)), 0)
  assert.equal(shrugFor(pose('shoulder-side', 90)), 0)
  assert.ok(Math.abs(shrugFor(pose('shoulder-side', 180)) - 18) < 1e-6)
  assert.ok(shrugFor(pose('shoulder-front', 135)) > 5)
})

const fingerPose = (figure, reading, finger, side = 'right') => armPose(FIGURE_MOTION[figure].angles(reading, side, finger), side)
const bendAt = (bones, k) => angleBetween(bones[k - 1].dir, bones[k].dir)

test('forearm turning: fist pointing at the phone, thumb up at 0; palm up when supinated, down when pronated', () => {
  for (const side of ['left', 'right']) {
    const start = pose('forearm-sup', 0, side)
    near(start.forearm.dir, FORWARD, 8, 'forearm toward the phone')
    near(start.thumb, UP, 8, 'thumb up')
    near(pose('forearm-sup', 90, side).hand.front, UP, 8, 'palm up')
    near(pose('forearm-pron', 90, side).hand.front, DOWN, 8, 'palm down')
    assert.ok(start.fingers.index[0] && bendAt(start.fingers.index, 1) > 80, 'fist closed')
  }
})

test('finger joints: the drawn bend equals the reading, one joint at a time', () => {
  for (const finger of ['index', 'middle', 'ring', 'little']) {
    const mp = fingerPose('finger-mp', 70, finger)
    assert.ok(Math.abs(angleBetween(mp.hand.dir, mp.fingers[finger][0].dir) - 70) < 4, `${finger} MP`)
    assert.ok(bendAt(mp.fingers[finger], 1) < 1, `${finger} PIP stays straight`)
    const pip = fingerPose('finger-pip', 80, finger)
    assert.ok(Math.abs(bendAt(pip.fingers[finger], 1) - 80) < 0.5, `${finger} PIP`)
    const dip = fingerPose('finger-dip', 60, finger)
    assert.ok(Math.abs(bendAt(dip.fingers[finger], 2) - 60) < 0.5, `${finger} DIP`)
    // the other fingers stay straight
    const other = finger === 'index' ? 'little' : 'index'
    assert.ok(bendAt(pip.fingers[other], 1) < 3, `${other} straight while ${finger} bends`)
  }
})

test('pointing hand: the index stays straight, the other three curl together, thumb side to the phone', () => {
  const open = fingerPose('finger-point', 0, 'middle')
  const end = fingerPose('finger-point', 100, 'middle')
  for (const f of ['middle', 'ring', 'little']) {
    assert.ok(bendAt(open.fingers[f], 1) < 3, `${f} straight at the start`)
    assert.ok(bendAt(end.fingers[f], 1) > 80, `${f} curled at the end`)
  }
  assert.ok(bendAt(end.fingers.index, 1) < 3, 'index straight')
  near(end.thumb, FORWARD, 20, 'thumb side toward the phone')
})

test('fingers side-on to the phone: thumb edge for index and middle, little-finger edge for ring and little', () => {
  for (const side of ['left', 'right']) {
    for (const finger of ['index', 'middle']) near(fingerPose('finger-pip', 0, finger, side).thumb, FORWARD, 20, `${side} ${finger}: thumb toward the phone`)
    for (const finger of ['ring', 'little']) near(fingerPose('finger-pip', 0, finger, side).thumb, BACK, 20, `${side} ${finger}: little finger toward the phone`)
  }
})

test('thumb: palm toward the phone, thumb out to the side, the bent joint equals the reading', () => {
  for (const side of ['left', 'right']) {
    near(pose('thumb-mp', 0, side).hand.front, FORWARD, 20, 'palm toward the phone')
    const mp = pose('thumb-mp', 50, side).thumbBones
    assert.ok(Math.abs(bendAt(mp, 1) - 50) < 0.5, 'MP')
    const ip = pose('thumb-ip', 70, side).thumbBones
    assert.ok(Math.abs(bendAt(ip, 2) - 70) < 0.5 && bendAt(ip, 1) < 0.5, 'IP alone')
  }
})

test('a finger can be shown from either edge: the hand test curls the middle and index upright, little-finger side to the phone', () => {
  const pose = (finger, edge) => armPose(FIGURE_MOTION['finger-pip'].angles(0, 'right', finger, edge), 'right')
  near(pose('middle').thumb, FORWARD, 20, 'single-joint test: thumb side')
  near(pose('middle', 'little').thumb, BACK, 20, 'hand test: little-finger side')
  near(pose('middle', 'little').hand.dir, UP, 25, 'upright')
})

test('open hand: every finger straight, the palm turned a little toward the phone from either edge', () => {
  const edgeOn = (finger) => fingerPose('finger-mp', 0, finger)
  for (const finger of ['index', 'little']) {
    const open = fingerPose('finger-open', 0, finger)
    for (const f of ['index', 'middle', 'ring', 'little']) assert.ok(bendAt(open.fingers[f], 1) < 3, `${f} straight`)
    const turn = angleBetween(open.hand.front, edgeOn(finger).hand.front)
    assert.ok(turn > 15 && turn < 35, `${finger} side: palm turned ${turn.toFixed(0)}°`)
    assert.ok(angleBetween(open.hand.front, FORWARD) < angleBetween(edgeOn(finger).hand.front, FORWARD), `${finger} side: turned toward the phone`)
  }
})

test('curl demos bend the knuckle too, all the way into the palm; the little-finger side keeps the little finger out', () => {
  const curl = fingerPose('finger-curl', 100, 'index')
  assert.ok(angleBetween(curl.hand.dir, curl.fingers.index[0].dir) > 70, 'index knuckle bent')
  assert.ok(bendAt(curl.fingers.index, 1) > 80, 'index middle joint bent')
  for (const f of ['middle', 'ring', 'little']) assert.ok(bendAt(curl.fingers[f], 1) < 3, `${f} straight`)
  const ring = armPose(FIGURE_MOTION['finger-point'].angles(100, 'right', 'ring', 'little'), 'right')
  assert.ok(bendAt(ring.fingers.little, 1) < 3, 'little finger straight')
  for (const f of ['index', 'middle', 'ring']) assert.ok(bendAt(ring.fingers[f], 1) > 80, `${f} curled`)
})

test('hand-test thumb demo: beside the index, then the knuckle and tip bend together across the palm', () => {
  const start = pose('thumb-bend', 0, 'right')
  near(start.hand.front, FORWARD, 20, 'palm toward the phone')
  const end = pose('thumb-bend', 130, 'right').thumbBones
  assert.ok(bendAt(end, 1) > 40 && bendAt(end, 2) > 70, 'MP and IP both bent')
})

test('fist demo: all four fingers curled all the way', () => {
  const fist = fingerPose('finger-fist', 100, 'little')
  for (const f of ['index', 'middle', 'ring', 'little']) assert.ok(bendAt(fist.fingers[f], 1) > 80, `${f} curled`)
})
