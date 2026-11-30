import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RomSession } from '../build-tests/features/rom/RomSession.js'

const FPS = 30
/** Plays frames of [angle, positionOk] for some seconds; returns the last state. */
function run(session, seconds, angle, ok = true) {
  run.t ??= 0
  let s = session.state()
  for (let i = 0; i < Math.round(seconds * FPS); i++) {
    run.t += 1000 / FPS
    s = session.update(typeof angle === 'function' ? angle(i / FPS) : angle, ok, run.t)
  }
  return s
}

test('starts in the intro and does nothing until begin', () => {
  const s = new RomSession()
  assert.equal(run(s, 2, 5).phase, 'intro')
})

test('setup waits for a good position held 1 s', () => {
  const s = new RomSession()
  s.begin(['left'])
  assert.equal(run(s, 2, 5, false).phase, 'setup')
  // 0.1 s for the quality vote to agree the position is good, then the 1 s lock-in
  assert.equal(run(s, 1.2, 5).phase, 'step')
})

test('one arm: straighten, well done, bend, well done, results', () => {
  const s = new RomSession()
  s.begin(['right'])
  run(s, 1.1, 2) // setup
  let st = run(s, 1.5 + 3.1, 2) // settle + hold
  assert.equal(st.phase, 'celebrate')
  assert.equal(st.lastReading, 2)
  st = run(s, 1.6, 2)
  assert.equal(st.phase, 'step')
  assert.equal(st.steps[st.stepIndex].movement, 'bend')
  st = run(s, 1.5 + 3.1, 135)
  assert.equal(st.phase, 'celebrate')
  st = run(s, 1.6, 135)
  assert.equal(st.phase, 'results')
  assert.deepEqual(st.results.right, { extension: 2, flexion: 135 })
})

test('holds during the settling time do not count', () => {
  const s = new RomSession()
  s.begin(['left'])
  run(s, 1.1, 0)
  const st = run(s, 1.4, 0)
  assert.equal(st.settling, true)
  assert.equal(st.holdProgress, 0)
})

test('moving through angles never records them', () => {
  const s = new RomSession()
  s.begin(['left'])
  run(s, 1.1, 0)
  run(s, 1.5 + 3.1, 0)
  run(s, 1.6, 0)
  const st = run(s, 6, (t) => 70 * (1 - Math.cos(t * 2)))
  assert.equal(st.phase, 'step')
  assert.equal(st.results.left.flexion, null)
})

test('a barely bent hold does not count as the bend', () => {
  const s = new RomSession()
  s.begin(['left'])
  run(s, 1.1, 5)
  run(s, 4.6, 5)
  run(s, 1.6, 5)
  const st = run(s, 5, 20)
  assert.equal(st.phase, 'step')
  assert.equal(st.holdProgress, 0)
})

test('both arms: a turn-around pause, then setup again for the second arm', () => {
  const s = new RomSession()
  s.begin(['left', 'right'])
  run(s, 1.1, 0)
  run(s, 4.6, 0)
  run(s, 1.6, 0)
  run(s, 4.6, 140)
  let st = run(s, 1.6, 140)
  assert.equal(st.phase, 'switch')
  assert.equal(st.arm, 'right')
  st = run(s, 3.1, 140)
  assert.equal(st.phase, 'setup')
  assert.equal(st.stepIndex, 2)
})

test('skip moves on without a reading', () => {
  const s = new RomSession()
  s.begin(['left'])
  run(s, 1.1, 0)
  s.skip()
  const st = run(s, 0.1, 0)
  assert.equal(st.steps[st.stepIndex].movement, 'bend')
  assert.equal(st.results.left.extension, null)
})

test('after a skipped straighten, the bend still needs a clear bend', () => {
  const s = new RomSession()
  s.begin(['left'])
  run(s, 1.1, 0)
  s.skip()
  assert.equal(run(s, 5, 40).holdProgress, 0)
  assert.equal(run(s, 3.2, 120).phase, 'celebrate')
})

test('losing the position resets the hold', () => {
  const s = new RomSession()
  s.begin(['left'])
  run(s, 1.1, 0)
  run(s, 1.5 + 2, 0)
  const st = run(s, 0.1, 0, false)
  assert.equal(st.holdProgress, 0)
  assert.equal(st.phase, 'step')
})

test('a single bad position frame does not restart the hold', () => {
  const s = new RomSession()
  s.begin(['left'])
  run(s, 1.1, 0)
  run(s, 1.5 + 1.5, 0)
  run(s, 1 / 30, 0, false)
  const st = run(s, 1.6, 0)
  assert.equal(st.phase, 'celebrate')
})

test('small wobble (±5°) while holding still completes the hold', () => {
  const s = new RomSession()
  s.begin(['left'])
  run(s, 1.1, 3)
  run(s, 4.6, 3)
  run(s, 1.6, 3)
  const st = run(s, 1.5 + 3.2, (t) => 130 + 5 * Math.sin(t * 9))
  assert.ok(st.phase === 'celebrate' || st.phase === 'step' && st.results.left.flexion !== null, st.phase)
  assert.ok(Math.abs(s.state().results.left.flexion - 130) <= 5, `${s.state().results.left.flexion}`)
})

test('a bent arm is not taken as the straight reading', () => {
  const s = new RomSession()
  s.begin(['left'])
  run(s, 1.1, 85)
  const st = run(s, 5, 85)
  assert.equal(st.phase, 'step')
  assert.equal(st.holdProgress, 0)
})

test('test switch: the old hold rule still restarts on one bad frame', () => {
  const s = new RomSession({ holds: 'old' })
  s.begin(['left'])
  run(s, 1.1, 0)
  run(s, 1.5 + 2, 0)
  const st = run(s, 1 / 30, 0, false)
  assert.equal(st.holdProgress, 0)
})

test('raw readings: a single frame with the arm unseen does not restart the hold', () => {
  const s = new RomSession()
  s.begin(['left'])
  run(s, 1.1, 0)
  run(s, 1.5 + 1.5, 0)
  run(s, 1 / 30, null)
  assert.equal(run(s, 1.6, 0).phase, 'celebrate')
})

test('a frame or two just outside the zone does not restart the hold', () => {
  const s = new RomSession()
  s.begin(['left'])
  run(s, 1.1, 0)
  run(s, 4.6, 0)
  run(s, 1.6, 0)
  run(s, 1.5 + 1.5, 120)
  run(s, 2 / 30, 25) // jitter dips below the 30° zone for two frames
  const st = run(s, 1.6, 120)
  assert.equal(st.phase, 'celebrate')
  assert.equal(s.state().results.left.flexion, 120)
})

test('really leaving the zone does restart the hold', () => {
  const s = new RomSession()
  s.begin(['left'])
  run(s, 1.1, 0)
  run(s, 4.6, 0)
  run(s, 1.6, 0)
  run(s, 1.5 + 2, 120)
  const st = run(s, 0.5, 10)
  assert.equal(st.holdProgress, 0)
})

test('short gaps where the arm is not seen (up to 5 frames, often) do not stop the hold', () => {
  const s = new RomSession()
  s.begin(['left'])
  run(s, 1.1, 0)
  run(s, 4.6, 0)
  run(s, 1.6, 0)
  // seen 7 frames, unseen 5, repeatedly: about 40% of frames missing
  const st = run(s, 1.5 + 4, (t) => (Math.round(t * 30) % 12 < 7 ? 160 : null))
  assert.ok(s.state().results.left.flexion !== null, st.phase)
  assert.ok(Math.abs(s.state().results.left.flexion - 160) < 1)
})

test('the arm unseen for over half a second restarts the hold', () => {
  const s = new RomSession()
  s.begin(['left'])
  run(s, 1.1, 0)
  run(s, 1.5 + 2, 0)
  const st = run(s, 0.7, null)
  assert.equal(st.holdProgress, 0)
})
