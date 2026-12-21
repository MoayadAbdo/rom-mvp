import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HAND_STEPS } from '../build-tests/features/handtest/handSteps.js'
import { HandTestSession } from '../build-tests/features/handtest/HandTestSession.js'
import { grade, handScores } from '../build-tests/features/handtest/handScores.js'
import { StillHold } from '../build-tests/features/handtest/StillHold.js'

const frame = (angles, ok = true) => ({ ok, fix: ok ? null : 'turn', angles })

test('a hold finishes after 1.5 s of steady readings, with each joint the median', () => {
  const hold = new StillHold()
  const rule = { needs: ['index-mp', 'index-pip'], alsoReads: ['middle-mp'] }
  let out
  // 5 frames to start, then 1.5 s steady
  for (let t = 0; t <= 1800; t += 50) out = hold.update(frame({ 'index-mp': 10 + (t % 100 ? 1 : 0), 'index-pip': 5, 'middle-mp': 8 }), t, rule)
  assert.ok(out.readings, 'done')
  assert.ok(Math.abs(out.readings['index-mp'] - 10.5) <= 0.5)
  assert.equal(out.readings['middle-mp'], 8, 'seen well: kept')
})

test('a hold restarts when the hand turns away or a joint moves more than 8°', () => {
  const hold = new StillHold()
  const rule = { needs: ['index-mp'], alsoReads: [] }
  let out
  for (let t = 0; t <= 1000; t += 50) out = hold.update(frame({ 'index-mp': 10 }), t, rule)
  assert.ok(out.progress > 0.5)
  const before = out.progress
  out = hold.update(frame({ 'index-mp': 10 }, false), 1050, rule)
  assert.equal(out.progress, before, 'one wrong frame: the bar pauses')
  for (let t = 1100; t <= 1550; t += 50) out = hold.update(frame({ 'index-mp': 10 }, false), t, rule)
  assert.equal(out.progress, 0, 'wrong for over 0.5 s: it restarts')
  const moving = new StillHold()
  for (let t = 0; t <= 2000; t += 50) out = moving.update(frame({ 'index-mp': t / 20 }), t, rule)
  assert.equal(out.readings, null, 'a finger still moving never counts')
})

test('the session runs every step on each hand, then shows results; a curl needs a real bend', () => {
  const session = new HandTestSession()
  session.begin(['right'])
  let t = 0
  const hold = (angles) => {
    // the straight readings age out of the 1.5 s window first, then 1.5 s steady
    for (let i = 0; i < 80; i++) session.update(frame(angles), (t += 50))
    for (let i = 0; i < 25; i++) session.update(frame(angles), (t += 50)) // "well done", then the next step
  }
  for (const step of HAND_STEPS) {
    const value = step.kind === 'flexion' ? 80 : 3
    if (step.kind === 'flexion') {
      const before = session.current.stepIndex
      for (let i = 0; i < 40; i++) session.update(frame(Object.fromEntries(step.needs.map((k) => [k, 5]))), (t += 50))
      assert.equal(session.current.stepIndex, before, `${step.id}: a straight finger doesn't finish a curl`)
    }
    hold(Object.fromEntries([...step.needs, ...step.alsoReads].map((k) => [k, value])))
  }
  assert.equal(session.current.phase, 'results')
  const r = session.current.results.right
  assert.equal(r.flexion['ring-pip'], 80)
  assert.equal(r.extension['index-dip'], 3)
  assert.equal(r.extension['middle-mp'], 3, 'the middle read straight in the turned open hand')
  assert.equal(r.extension['ring-dip'], 3, 'the ring read straight in the turned open hand')
  assert.equal(r.flexion['middle-mp'], 80, 'and its own curl as flexion, not mixed up')
})

test('scores: TAM is bending less what stays short of straight; grades by share of normal', () => {
  const flexion = { 'index-mp': 90, 'index-pip': 100, 'index-dip': 80, 'thumb-mp': 50, 'thumb-ip': 70 }
  const extension = { 'index-mp': 10, 'index-pip': -5, 'index-dip': 2, 'thumb-mp': 0, 'thumb-ip': 0 }
  const [index, middle, , , thumb] = handScores({ flexion, extension, skipped: [] })
  assert.equal(index.tam, 270 - 12, 'hyperextension is not added')
  assert.equal(index.grade, 'Excellent')
  assert.ok(Math.abs(index.extensionShare - (1 - 12 / 280)) < 1e-9)
  assert.equal(middle.tam, null)
  assert.deepEqual(middle.missing, ['MCP', 'PIP', 'DIP'])
  assert.equal(thumb.tam, 120)
  assert.equal(grade(0.69), 'Fair')
  assert.equal(grade(0.49), 'Poor')
})

test('readStep: says to use the other hand, to keep the hand in the picture, and catches a backwards curl', async () => {
  const { readStep, otherHandFix, IN_PICTURE_FIX, TURN_FIX } = await import('../build-tests/features/handtest/readStep.js')
  const p = (x, y, v = 0.9) => ({ x, y, z: 0, visibility: v })
  /** Body wrists, and a little-finger-side hand (knuckles nearly in line) with its wrist at (hx, hy), fingers up. */
  function image({ hx = 0.3, hy = 0.7, bend = 0, top = 0.15, turned = false } = {}) {
    const img = Array.from({ length: 54 }, () => p(0.5, 0.5, 0))
    img[15] = p(0.7, 0.72) // left wrist (picture right: camera frames aren't mirrored)
    img[16] = p(0.3, 0.72) // right wrist
    const H = 33
    img[H] = p(hx, hy)
    const length = (hy - top) / 2
    // turned: the palm a little toward the camera, knuckles spread 0.39 of the hand's length
    const spread = turned ? [[5, 0.03], [9, 0.01], [13, -0.01], [17, -0.03]] : [[5, 0.004], [9, 0.002], [13, 0], [17, -0.002]]
    for (const [k, dx] of spread) {
      const knuckle = p(hx + dx, hy - length)
      img[H + k] = knuckle
      // finger straight up, then bent at PIP by `bend` toward the palm (picture right for a right hand seen from the little side)
      const pip = p(knuckle.x, knuckle.y - length * 0.4)
      const r = (bend * Math.PI) / 180
      const dip = p(pip.x + Math.sin(r) * length * 0.3 / (16 / 9), pip.y - Math.cos(r) * length * 0.3)
      img[H + k + 1] = pip
      img[H + k + 2] = dip
      img[H + k + 3] = p(dip.x + Math.sin(r) * length * 0.2 / (16 / 9), dip.y - Math.cos(r) * length * 0.2)
    }
    for (let k = 1; k <= 4; k++) img[H + k] = p(hx - 0.01 * k, hy - 0.05 * k)
    return img
  }
  const open = HAND_STEPS.find((s) => s.id === 'open-little')
  const curl = HAND_STEPS.find((s) => s.id === 'curl-little')
  const openTurned = HAND_STEPS.find((s) => s.id === 'open-little-turned')
  assert.equal(readStep(open, image(), 'right', 16 / 9).fix, null, 'right hand, little side edge-on: fine')
  assert.match(readStep(open, image({ turned: true }), 'right', 16 / 9).fix ?? '', /little-finger side/, 'front finger: turned too far for edge-on')
  assert.equal(readStep(openTurned, image({ turned: true }), 'right', 16 / 9).fix, null, 'palm turned a little: the ring shows')
  assert.equal(readStep(openTurned, image(), 'right', 16 / 9).fix, TURN_FIX, 'exactly edge-on: the ring is hidden, turn the palm a little')
  assert.equal(readStep(curl, image(), 'right', 16 / 9).fix, null, 'a curl edge-on: fine')
  assert.equal(readStep(open, image({ hx: 0.7 }), 'right', 16 / 9).fix, otherHandFix('right'), 'the left hand held up')
  assert.equal(readStep(open, image({ top: -0.05 }), 'right', 16 / 9).fix, IN_PICTURE_FIX, 'fingertips above the picture')
  assert.ok(readStep(curl, image({ bend: 80 }), 'right', 16 / 9).angles['little-pip'] > 60, 'curl reads positive')
  assert.match(readStep(curl, image({ bend: 80 }), 'left', 16 / 9).fix ?? '', /Use your left hand/, 'read as the other hand, the curl runs backwards')
})

test('each finger curls from the side where at most one finger is in front of it; the hand turns only twice', () => {
  const view = (id) => HAND_STEPS.find((s) => s.id === id).view
  assert.equal(view('curl-index'), 'thumb-edge')
  assert.equal(view('curl-middle'), 'thumb-edge', 'behind the index only (from the little side it is behind two)')
  assert.equal(view('curl-ring'), 'little-edge')
  assert.equal(view('curl-little'), 'little-edge')
  const turns = HAND_STEPS.slice(1).filter((s, i) => s.view !== HAND_STEPS[i].view).length
  assert.equal(turns, 2)
})

test('a hold finishes through jumpy frames when most agree, and marks the joint unsure', () => {
  const hold = new StillHold()
  const rule = { needs: ['ring-pip'], alsoReads: [] }
  let out
  // like the live ring curl: mostly ~95°, with every fourth frame a wild guess
  for (let t = 0, i = 0; t <= 2200; t += 50, i++) out = hold.update(frame({ 'ring-pip': i % 4 === 0 ? 40 : 95 + (i % 3) }), t, rule)
  assert.ok(out.readings, 'finished')
  assert.ok(Math.abs(out.readings['ring-pip'] - 96) <= 1)
  assert.deepEqual(out.unsure, ['ring-pip'], 'only 75% agree: kept, with a goniometer check')
})

test('hand model per movement: MediaPipe for finger and thumb joints, RTMPose for wrist and forearm; &hand= overrides', async () => {
  const { handEngine } = await import('../build-tests/handEngine.js')
  assert.equal(handEngine('', 'fingers'), 'mp')
  assert.equal(handEngine('', 'wrist'), 'rtm')
  assert.equal(handEngine('?hand=rtm', 'fingers'), 'rtm')
  assert.equal(handEngine('?hand=mp', 'wrist'), 'mp')
})

test('a curl must bend clearly more than the finger read straight: noise on a straight finger never finishes it', async () => {
  const { curled } = await import('../build-tests/features/handtest/HandTestSession.js')
  const needs = ['index-mp', 'index-pip', 'index-dip']
  const straight = { 'index-mp': 8, 'index-pip': 10, 'index-dip': 5 }
  assert.equal(curled(needs, { 'index-mp': 14, 'index-pip': 15, 'index-dip': 9 }, straight), false, '38° in all, straight with noise')
  assert.equal(curled(needs, { 'index-mp': 20, 'index-pip': 30, 'index-dip': 20 }, straight), true, '70° in all: 47° more than straight')
  assert.equal(curled(needs, { 'index-mp': 20, 'index-pip': 25, 'index-dip': 10 }, {}), false, 'no straight reading: needs 60° in all')
  assert.equal(curled(['thumb-mp', 'thumb-ip'], { 'thumb-mp': 20, 'thumb-ip': 30 }, { 'thumb-mp': 0, 'thumb-ip': 5 }), true)
})

test('no guessing: straightness from the turned open hand, where the fingers show side by side; each curl reads only its own finger', () => {
  const byId = Object.fromEntries(HAND_STEPS.map((s) => [s.id, s]))
  assert.ok(!byId['open-thumb'].turned && !byId['open-little'].turned, 'the front finger edge-on')
  assert.ok(byId['open-thumb-turned'].turned && byId['open-little-turned'].turned, 'the finger behind it with the palm turned')
  assert.deepEqual(byId['open-thumb'].needs, ['index-mp', 'index-pip', 'index-dip'])
  assert.deepEqual(byId['open-thumb-turned'].needs, ['middle-mp', 'middle-pip', 'middle-dip'])
  assert.deepEqual(byId['open-little'].needs, ['little-mp', 'little-pip', 'little-dip'])
  assert.deepEqual(byId['open-little-turned'].needs, ['ring-mp', 'ring-pip', 'ring-dip'])
  for (const step of HAND_STEPS.filter((s) => s.kind === 'flexion')) {
    assert.ok(!step.turned, `${step.id}: curls are read edge-on`)
    assert.deepEqual(step.alsoReads, [], `${step.id}: a neighbour pulled along by the curl is not read`)
  }
})

test('the middle finger is read in a pointing hand: only its own joints, from the thumb side', () => {
  const step = HAND_STEPS.find((s) => s.id === 'curl-middle')
  assert.equal(step.title, 'Point with your index finger')
  assert.equal(step.figure, 'finger-point')
  assert.equal(step.view, 'thumb-edge')
  assert.deepEqual(step.needs, ['middle-mp', 'middle-pip', 'middle-dip'])
  assert.deepEqual(step.alsoReads, [], 'the ring and little are curled behind it: not read')
})

test('curls ask for the knuckle too, and show it; the ring curls with the middle and index, little finger out', () => {
  for (const step of HAND_STEPS.filter((s) => s.kind === 'flexion' && s.finger !== undefined && !s.id.startsWith('thumb'))) {
    if (step.id !== 'curl-ring') assert.match(step.how, /knuckles? too/, `${step.id}: says to bend the knuckle`)
    assert.ok(['finger-curl', 'finger-point', 'finger-fist'].includes(step.figure), `${step.id}: demo shows a full curl`)
  }
  const ring = HAND_STEPS.find((s) => s.id === 'curl-ring')
  assert.equal(ring.figure, 'finger-point')
  assert.equal(ring.view, 'little-edge')
  assert.deepEqual(ring.needs, ['ring-mp', 'ring-pip', 'ring-dip'])
})

test('thumb: beside the index, bent flat across the palm; a thumb bone that looks short (pointing at the camera) is refused', async () => {
  const { thumbBones, thumbTowardCamera, medianBones } = await import('../build-tests/features/handtest/thumbFlat.js')
  const { readStep, FLAT_THUMB_FIX } = await import('../build-tests/features/handtest/readStep.js')
  const open = HAND_STEPS.find((s) => s.id === 'open-palm')
  const bend = HAND_STEPS.find((s) => s.id === 'thumb-bend')
  assert.match(open.how, /beside your index finger/)
  assert.match(bend.how, /flat on your palm/)
  assert.ok(bend.flatThumb && !open.flatThumb)
  assert.equal(bend.figure, 'thumb-bend')

  assert.equal(thumbTowardCamera([0.3, 0.25, 0.2], [0.3, 0.26, 0.22]), false, 'same lengths: flat')
  assert.equal(thumbTowardCamera([0.3, 0.25, 0.1], [0.3, 0.26, 0.22]), true, 'the tip bone at under half: toward the camera')
  assert.deepEqual(medianBones([[1, 2, 3], [2, 3, 4], [3, 4, 5]]), [2, 3, 4])
  assert.equal(medianBones([]), null)

  // a palm-on right hand, fingers up; the thumb out at the picture's left, its tip `tip` long
  const p = (x, y) => ({ x, y, z: 0, visibility: 0.9 })
  const image = (tip) => {
    const img = Array.from({ length: 54 }, () => p(0.5, 0.5))
    img[15] = p(0.75, 0.9)
    img[16] = p(0.5, 0.9)
    const H = 33
    img[H] = p(0.5, 0.8)
    const knuckles = { 5: 0.44, 9: 0.5, 13: 0.56, 17: 0.62 }
    for (const [k, x] of Object.entries(knuckles)) for (let j = 0; j < 4; j++) img[H + Number(k) + j] = p(x, 0.5 - 0.06 * j)
    for (const [j, [x, y]] of [[0.47, 0.75], [0.43, 0.68], [0.4, 0.61], [0.4 - tip, 0.56]].entries()) img[H + 1 + j] = p(x, y)
    return img
  }
  const straight = thumbBones(image(0.04), 16 / 9)
  assert.ok(straight.every((b) => b > 0), 'lengths read')
  assert.equal(readStep(bend, image(0.04), 'right', 16 / 9, straight).fix, null, 'thumb flat: fine')
  assert.equal(readStep(bend, image(0.01), 'right', 16 / 9, straight).fix, FLAT_THUMB_FIX, 'tip bone looks short: keep it flat')
  assert.equal(readStep(bend, image(0.01), 'right', 16 / 9, null).fix, null, 'no straight thumb measured yet: no check')
})

test('the session remembers how long the thumb looked straight, for the thumb bend', () => {
  const session = new HandTestSession()
  session.begin(['right'])
  let t = 0
  const steps = HAND_STEPS
  for (const step of steps.slice(0, steps.findIndex((s) => s.id === 'open-palm') + 1)) {
    const value = step.kind === 'flexion' ? 80 : 3
    const f = { ...frame(Object.fromEntries(step.needs.map((k) => [k, value]))), thumbBones: step.id === 'open-palm' ? [0.3, 0.25, 0.2] : undefined }
    for (let i = 0; i < 105; i++) session.update(f, (t += 50))
  }
  assert.equal(session.step.id, 'thumb-bend')
  assert.deepEqual(session.thumbStraight, [0.3, 0.25, 0.2])
})

test('the little finger is read in a fist from its own side, then opens for the ring', () => {
  const ids = HAND_STEPS.map((s) => s.id)
  const fist = HAND_STEPS.find((s) => s.id === 'curl-little')
  assert.equal(fist.title, 'Make a fist')
  assert.equal(fist.figure, 'finger-fist')
  assert.equal(fist.view, 'little-edge')
  assert.deepEqual(fist.needs, ['little-mp', 'little-pip', 'little-dip'], 'only the nearest finger is read')
  assert.ok(ids.indexOf('curl-little') + 1 === ids.indexOf('curl-ring'), 'then the little finger opens, the ring stays curled')
  assert.equal(HAND_STEPS.find((s) => s.id === 'curl-index').figure, 'finger-curl', 'the index curls alone: in a fist the thumb wraps over it')
})

test('curls and the front finger want the hand nearly edge-on; a hand turned ~35° is refused there but fine for the turned steps', async () => {
  const { readStep } = await import('../build-tests/features/handtest/readStep.js')
  const p = (x, y) => ({ x, y, z: 0, visibility: 0.9 })
  // little side, fingers up; knuckle spread `s` of the hand's length
  const image = (s) => {
    const img = Array.from({ length: 54 }, () => p(0.5, 0.5))
    img[15] = p(0.7, 0.72)
    img[16] = p(0.3, 0.72)
    const H = 33
    img[H] = p(0.3, 0.7)
    const half = (s * 0.275) / (16 / 9) / 2
    for (const [k, f] of [[5, 1], [9, 1 / 3], [13, -1 / 3], [17, -1]]) for (let j = 0; j < 4; j++) img[H + k + j] = p(0.3 + f * half, 0.425 - 0.06 * j)
    return img
  }
  const fist = HAND_STEPS.find((s) => s.id === 'curl-little')
  const turned = HAND_STEPS.find((s) => s.id === 'open-little-turned')
  assert.equal(readStep(fist, image(0.25), 'right', 16 / 9).fix, null, 'nearly edge-on: fine')
  assert.match(readStep(fist, image(0.45), 'right', 16 / 9).fix ?? '', /little-finger side/, 'turned ~35°: too far for a curl')
  assert.equal(readStep(turned, image(0.45), 'right', 16 / 9).fix, null, 'but right for the palm-turned step')
})

test('models are loaded once and shared by every assessment; another choice closes the old one; a failed load is tried again', async () => {
  const { ModelSlot } = await import('../build-tests/vision/ModelSlot.js')
  const slot = new ModelSlot()
  let loads = 0
  const closed = []
  const load = (name) => async () => {
    loads++
    return { name, dispose: () => closed.push(name) }
  }
  const a = await slot.get('m384', load('m384'))
  const again = await slot.get('m384', load('m384'))
  assert.equal(a, again, 'the same model for the next assessment')
  assert.equal(loads, 1)
  await slot.get('light', load('light'))
  await new Promise((r) => setTimeout(r, 0))
  assert.deepEqual(closed, ['m384'], 'a new choice closes the old model')
  const failing = new ModelSlot()
  await assert.rejects(failing.get('x', async () => { throw new Error('download failed') }))
  await new Promise((r) => setTimeout(r, 0))
  const ok = await failing.get('x', load('x'))
  assert.equal(ok.name, 'x', 'after a failure the next try loads again')
})

/** A hand from its edge, fingers up, wrist on the right arm's wrist; the knuckle line `across` and `along` the hand, as shares of its length. */
function edgeHand(across, along = 0) {
  const p = (x, y) => ({ x, y, z: 0, visibility: 0.9 })
  const img = Array.from({ length: 54 }, () => p(0.5, 0.5))
  img[15] = p(0.7, 0.72)
  img[16] = p(0.3, 0.72)
  const H = 33
  const L = 0.275
  img[H] = p(0.3, 0.7)
  for (const [k, f] of [[5, 1], [9, 1 / 3], [13, -1 / 3], [17, -1]]) {
    const x = 0.3 + (f * across * L) / (16 / 9) / 2
    const y = 0.7 - L + (f * along * L) / 2
    for (let j = 0; j < 4; j++) img[H + k + j] = p(x, y - 0.06 * j)
  }
  return img
}

test('step 2 (thumb side, palm turned): lower the hand, palm up; step 8 keeps its words', async () => {
  const { readStep, TURN_FIX } = await import('../build-tests/features/handtest/readStep.js')
  const [step2, step8] = [HAND_STEPS[1], HAND_STEPS[7]]
  assert.deepEqual([step2.id, step8.id], ['open-thumb-turned', 'open-little-turned'])
  assert.equal(step2.how, 'Same position. Keep your palm up and lower your hand a little, so the camera looks down into your palm and you see all four fingers. Fingers straight and a little apart. Hold still.')
  assert.equal(step2.spoken, 'Now keep your palm up and lower your hand a little, so the camera looks down into your palm and you see all four fingers. Fingers straight and a little apart. Hold still.')
  assert.equal(readStep(step2, edgeHand(0.1), 'right', 16 / 9).fix, 'Lower your hand a little, palm up, so all four fingers show.', 'still edge-on')
  assert.equal(readStep(step2, edgeHand(0.45), 'right', 16 / 9).fix, null, 'all four fingers show')
  assert.equal(readStep(step8, edgeHand(0.1), 'right', 16 / 9).fix, TURN_FIX)
  assert.equal(TURN_FIX, 'Turn your palm a little toward the camera, so all four fingers show')
  assert.equal(step8.how, 'Same position. Turn your palm a little toward the camera so you see all four fingers. Fingers straight and a little apart. Hold still.')
  assert.equal(step8.spoken, 'Now turn your palm a little toward the camera, so all four fingers show. Fingers straight and a little apart. Hold still.')
})

test('knuckle only: the middle and end joints under 12° past their straight readings', async () => {
  const { knuckleOnly, BEND_MIDDLE_TOO } = await import('../build-tests/features/handtest/knuckleOnly.js')
  const needs = ['index-mp', 'index-pip', 'index-dip']
  const straight = { 'index-mp': -3, 'index-pip': 3, 'index-dip': -2 }
  const r = (mp, pip, dip) => ({ 'index-mp': mp, 'index-pip': pip, 'index-dip': dip })
  assert.equal(knuckleOnly(needs, r(50, 9, -4), straight), true, "the owner's right index, step 3")
  assert.equal(knuckleOnly(needs, r(48, 11, -2), straight), true, 'as the screen showed it')
  assert.equal(knuckleOnly(needs, r(57, 104, 53), straight), false, 'a full curl')
  assert.equal(knuckleOnly(needs, r(80, 10, 4), straight), true, '11° past straight')
  assert.equal(knuckleOnly(needs, r(80, 12, 5), straight), false, '14° past straight')
  assert.equal(knuckleOnly(needs, r(80, 6, 4), {}), true, 'no straight reading: counted from 0')
  assert.equal(knuckleOnly(['thumb-mp', 'thumb-ip'], { 'thumb-mp': 40, 'thumb-ip': 0 }, {}), false, 'not for the thumb')
  assert.equal(BEND_MIDDLE_TOO, 'Bend the middle of your finger too, if you can.')
})

test('the long hold: 4.5 s instead of 1.5 s, then the reading is taken anyway', () => {
  const hold = new StillHold()
  const rule = { needs: ['index-mp'], alsoReads: [], longHold: (r) => r['index-mp'] < 60 }
  const doneAt = (angle) => {
    hold.reset()
    for (let t = 0; t <= 8000; t += 50) {
      const out = hold.update(frame({ 'index-mp': angle }), t, rule)
      if (out.readings) return { t, out }
      if (t === 2000) assert.equal(out.long, angle < 60, `steady at ${angle}°`)
    }
    return null
  }
  const short = doneAt(80)
  const long = doneAt(50)
  assert.equal(short.out.long, false)
  assert.equal(long.out.long, true)
  assert.equal(long.out.readings['index-mp'], 50, 'still read: a stiff finger is measured')
  assert.equal(long.t - short.t, 3000, 'three seconds longer')
})

test('a curl bent only at the knuckle waits 4.5 s and says to bend the middle too; a full curl does not', () => {
  const session = new HandTestSession()
  session.begin(['right'])
  let t = 0
  /** Holds these readings until the step is done (or 10 s); returns how long it took. */
  const finish = (angles, most = 10000) => {
    const start = t
    while (session.current.phase === 'step' && t - start < most) session.update(frame(angles), (t += 50))
    return t - start
  }
  const next = () => {
    while (session.current.phase === 'done-step') session.update(frame({}), (t += 50))
  }
  finish({ 'index-mp': -3, 'index-pip': 3, 'index-dip': -2 })
  next()
  finish({ 'middle-mp': 3, 'middle-pip': 3, 'middle-dip': 3 })
  next()
  assert.equal(session.step.id, 'curl-index')
  const knuckle = { 'index-mp': 50, 'index-pip': 9, 'index-dip': -4 }
  finish(knuckle, 3000)
  assert.equal(session.current.phase, 'step', 'not taken after 1.5 s steady')
  assert.equal(session.current.hint, 'Bend the middle of your finger too, if you can.')
  assert.ok(session.current.progress > 0.5 && session.current.progress < 0.7, `${session.current.progress}`)
  const took = 3000 + finish(knuckle)
  assert.equal(session.current.phase, 'done-step')
  assert.equal(session.current.hint, null)
  assert.deepEqual(session.current.results.right.flexion, knuckle, 'the stiff finger is still measured')
  next()
  assert.equal(session.step.id, 'curl-middle')
  const quick = finish({ 'middle-mp': 80, 'middle-pip': 85, 'middle-dip': 50 })
  assert.equal(session.current.phase, 'done-step')
  assert.equal(took - quick, 3000, 'a full curl: the usual 1.5 s, three seconds sooner')
})

test('fist step: leaning toward the camera says so; turning keeps the turn banner; the 0.35 limit stays', async () => {
  const { readStep } = await import('../build-tests/features/handtest/readStep.js')
  const { knuckleAcross } = await import('../build-tests/features/wrist/wristPlanes.js')
  const fist = HAND_STEPS.find((s) => s.id === 'curl-little')
  const ring = HAND_STEPS.find((s) => s.id === 'curl-ring')
  const TURN = 'Turn your hand so its little-finger side faces the camera'
  const LEAN = 'Hold your fist upright, not leaning toward the camera'
  const fix = (step, across, along) => readStep(step, edgeHand(across, along), 'right', 16 / 9).fix
  assert.ok(Math.abs(knuckleAcross(edgeHand(0.3, 0), 16 / 9) - 0.3) < 0.01)
  assert.ok(knuckleAcross(edgeHand(0.1, 0.45), 16 / 9) < 0.12)
  assert.equal(fix(fist, 0.1, 0.45), LEAN, 'knuckle line along the hand: leaning')
  assert.equal(fix(fist, 0.45, 0), TURN, 'knuckle line across the hand: turned')
  assert.equal(fix(fist, 0.32, 0.3), TURN, 'turned and leaning: turn first')
  assert.equal(fix(fist, 0.05, 0.3), null, 'leaning a little, under the limit: fine')
  assert.equal(fix(fist, 0.05, 0.4), LEAN, 'past the limit: refused, as before')
  assert.equal(fix(fist, 0.3, 0), null, 'turned under the limit: fine')
  assert.equal(fix(ring, 0.1, 0.45), TURN, 'only the fist step')
})

test('wrong hand: with both body wrists on the hand, only MediaPipe\'s label (0.8+) says it is the other one', async () => {
  const { readStep, otherHandFix } = await import('../build-tests/features/handtest/readStep.js')
  const step = HAND_STEPS.find((s) => s.id === 'open-little')
  const p = (x, y, visibility) => ({ x, y, z: 0, visibility })
  // The body model put both wrists on the shown hand (its wrist at 0.3, 0.7), the right one just unseen.
  const collapsed = edgeHand(0.1)
  collapsed[15] = p(0.31, 0.71, 0.9)
  collapsed[16] = p(0.3, 0.72, 0.3)
  const read = (image, identity) => readStep(step, image, 'right', 16 / 9, null, identity)
  assert.equal(read(collapsed).fix, null, 'no label: the body wrists alone no longer say "other hand"')
  assert.equal(read(collapsed, { side: 'right', score: 0.95 }).ok, true)
  assert.equal(read(collapsed, { side: 'left', score: 0.7 }).ok, true, 'label not sure enough')
  const wrong = read(collapsed, { side: 'left', score: 0.85 })
  assert.deepEqual([wrong.ok, wrong.fix, wrong.wrongHand], [false, otherHandFix('right'), true])
  // Wrists apart: the body model's match as before, whatever the label.
  const apart = edgeHand(0.1)
  apart[15] = p(0.31, 0.7, 0.9)
  apart[16] = p(0.8, 0.72, 0.9)
  assert.equal(read(apart, { side: 'right', score: 0.99 }).fix, otherHandFix('right'))
  assert.equal(read(edgeHand(0.1), { side: 'left', score: 0.99 }).fix, null, 'the right wrist on this hand, the left far away')
})

test('wrong hand: the frame is refused at once, the banner shows once it has lasted 0.5 s', async () => {
  const { WrongHandBanner } = await import('../build-tests/features/handtest/wrongHandBanner.js')
  const banner = new WrongHandBanner()
  const wrong = { ok: false, fix: 'Use your right hand', angles: {}, wrongHand: true }
  const turn = { ok: false, fix: 'Turn your palm toward the camera', angles: {} }
  assert.equal(banner.show(turn, 0), turn.fix, 'other banners at once')
  assert.equal(banner.show(wrong, 100), null)
  assert.equal(banner.show(wrong, 500), null)
  assert.equal(banner.show(wrong, 600), 'Use your right hand')
  assert.equal(banner.show({ ok: true, fix: null, angles: {} }, 700), null)
  assert.equal(banner.show(wrong, 800), null, 'a break starts the wait again')
  // The hold can't use those frames meanwhile.
  const hold = new StillHold()
  let out
  for (let t = 0; t <= 3000; t += 50) out = hold.update({ ...wrong, angles: { 'little-mp': 5 } }, t, { needs: ['little-mp'], alsoReads: [] })
  assert.equal(out.readings, null)
  assert.equal(out.progress, 0)
})

test('step 2 is titled "Lower your hand a little"; step 8 keeps "Turn your palm a little"', () => {
  assert.equal(HAND_STEPS[1].id, 'open-thumb-turned')
  assert.equal(HAND_STEPS[1].title, 'Lower your hand a little')
  assert.equal(HAND_STEPS[7].id, 'open-little-turned')
  assert.equal(HAND_STEPS[7].title, 'Turn your palm a little')
  assert.ok(!HAND_STEPS[1].spoken.includes('Turn your palm'), 'nothing spoken still says to turn the palm')
})

test('a single wrong frame no longer restarts a hand-test hold; it finishes as it would have', () => {
  const hold = new StillHold()
  const rule = { needs: ['index-mp'], alsoReads: [] }
  let out
  for (let t = 0; t <= 2000; t += 50) {
    out = hold.update(frame({ 'index-mp': 10 }, t !== 1000), t, rule)
    if (out.readings) break
  }
  assert.ok(out.readings, 'done')
  assert.equal(out.readings['index-mp'], 10)
})
