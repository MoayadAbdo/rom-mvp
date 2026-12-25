import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HAND_UNSEEN_GAP_MS, RomSession, SESSION_DEFAULTS } from '../build-tests/features/rom/RomSession.js'

/** Seconds to get into the pose before a hold counts. */
const SETTLE = SESSION_DEFAULTS.settleMs / 1000

const ELBOW = { maxStart: 60, minChange: 30, minEndAlone: 60 }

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
  s.begin(['left'], ELBOW)
  assert.equal(run(s, 2, 5, false).phase, 'setup')
  assert.equal(run(s, 1.2, 5).phase, 'step')
})

test('one arm: start pose, well done, end pose, well done, results', () => {
  const s = new RomSession()
  s.begin(['right'], ELBOW)
  run(s, 1.1, 2) // setup
  let st = run(s, SETTLE + 3.1, 2) // settle + hold
  assert.equal(st.phase, 'celebrate')
  assert.equal(st.lastReading, 2)
  st = run(s, 1.6, 2)
  assert.equal(st.phase, 'step')
  assert.equal(st.steps[st.stepIndex].pose, 'end')
  st = run(s, SETTLE + 3.1, 135)
  assert.equal(st.phase, 'celebrate')
  st = run(s, 1.6, 135)
  assert.equal(st.phase, 'results')
  assert.deepEqual(st.results.right, { start: 2, end: 135 })
})

test('holds during the settling time do not count', () => {
  const s = new RomSession()
  s.begin(['left'], ELBOW)
  run(s, 1.1, 0)
  const st = run(s, SETTLE - 0.1, 0)
  assert.equal(st.settling, true)
  assert.equal(st.holdProgress, 0)
})

test('moving through angles never records them', () => {
  const s = new RomSession()
  s.begin(['left'], ELBOW)
  run(s, 1.1, 0)
  run(s, SETTLE + 3.1, 0)
  run(s, 1.6, 0)
  const st = run(s, 6, (t) => 70 * (1 - Math.cos(t * 2)))
  assert.equal(st.phase, 'step')
  assert.equal(st.results.left.end, null)
})

test('a small change does not count as the end pose', () => {
  const s = new RomSession()
  s.begin(['left'], ELBOW)
  run(s, 1.1, 5)
  run(s, SETTLE + 3.1, 5)
  run(s, 1.6, 5)
  const st = run(s, 5, 20)
  assert.equal(st.phase, 'step')
  assert.equal(st.holdProgress, 0)
})

test('both arms: a turn-around pause, then setup again for the second arm', () => {
  const s = new RomSession()
  s.begin(['left', 'right'], ELBOW)
  run(s, 1.1, 0)
  run(s, SETTLE + 3.1, 0)
  run(s, 1.6, 0)
  run(s, SETTLE + 3.1, 140)
  let st = run(s, 1.6, 140)
  assert.equal(st.phase, 'switch')
  assert.equal(st.arm, 'right')
  st = run(s, 3.1, 140)
  assert.equal(st.phase, 'setup')
  assert.equal(st.stepIndex, 2)
})

test('skip moves on without a reading', () => {
  const s = new RomSession()
  s.begin(['left'], ELBOW)
  run(s, 1.1, 0)
  s.skip()
  const st = run(s, 0.1, 0)
  assert.equal(st.steps[st.stepIndex].pose, 'end')
  assert.equal(st.results.left.start, null)
})

test('after a skipped start, the end still needs a clear change', () => {
  const s = new RomSession()
  s.begin(['left'], ELBOW)
  run(s, 1.1, 0)
  s.skip()
  assert.equal(run(s, 5, 40).holdProgress, 0)
  assert.equal(run(s, 3.2, 120).phase, 'celebrate')
})

test('losing the position pauses the hold; lost for over 0.5 s it restarts', () => {
  const s = new RomSession()
  s.begin(['left'], ELBOW)
  run(s, 1.1, 0)
  const before = run(s, SETTLE + 2, 0).holdProgress
  // The first two bad frames still count (most of the last 5 were fine), as before; then it pauses.
  const paused = run(s, 0.2, 0, false)
  assert.ok(paused.holdProgress >= before, 'not back to 0')
  assert.equal(run(s, 0.2, 0, false).holdProgress, paused.holdProgress, 'the bar stays where it was')
  assert.equal(paused.phase, 'step')
  const lost = run(s, 0.3, 0, false)
  assert.equal(lost.holdProgress, 0)
})

test('a short stretch of bad frames: the hold carries on and finishes with the same reading', () => {
  const s = new RomSession()
  s.begin(['left'], ELBOW)
  run(s, 1.2, 0)
  run(s, SETTLE + 3.1, 0)
  run(s, 1.6, 0)
  run(s, SETTLE + 1.5, 120)
  const paused = run(s, 0.4, 120, false)
  assert.ok(paused.holdProgress > 0.4, `${paused.holdProgress}`)
  run(s, 1.6, 120)
  assert.equal(s.state().results.left.end, 120)
})

test('shoulder limits: the raise must be at least 60° past arm-down', () => {
  const s = new RomSession()
  s.begin(['left'], { maxStart: 45, minChange: 60, minEndAlone: 90 })
  run(s, 1.1, 10)
  run(s, SETTLE + 3.1, 10)
  run(s, 1.6, 10)
  assert.equal(run(s, 5, 50).holdProgress, 0)
  assert.equal(run(s, 3.2, 165).phase, 'celebrate')
  assert.equal(s.state().results.left.end, 165)
})

test('a half-raised arm is not taken as the start pose', () => {
  const s = new RomSession()
  s.begin(['left'], { maxStart: 45, minChange: 60, minEndAlone: 90 })
  run(s, 1.1, 100)
  const st = run(s, 5, 100)
  assert.equal(st.phase, 'step')
  assert.equal(st.holdProgress, 0)
  assert.equal(st.results.left.start, null)
})

// ---- DIGITS-style hold rule (elbow v2) ----

test('a single bad position frame does not restart the hold', () => {
  const s = new RomSession()
  s.begin(['left'], ELBOW)
  run(s, 1.2, 0)
  run(s, SETTLE + 1.5, 0)
  run(s, 1 / 30, 0, false)
  assert.equal(run(s, 1.6, 0).phase, 'celebrate')
})

test('small wobble (±5°) while holding completes the hold', () => {
  const s = new RomSession()
  s.begin(['left'], ELBOW)
  run(s, 1.2, 3)
  run(s, SETTLE + 3.1, 3)
  run(s, 1.6, 3)
  run(s, SETTLE + 3.2, (t) => 130 + 5 * Math.sin(t * 9))
  assert.ok(Math.abs(s.state().results.left.end - 130) <= 5, `${s.state().results.left.end}`)
})

test('raw readings: short gaps with the arm unseen do not stop the hold', () => {
  const s = new RomSession()
  s.begin(['left'], ELBOW)
  run(s, 1.2, 0)
  run(s, SETTLE + 3.1, 0)
  run(s, 1.6, 0)
  run(s, SETTLE + 4, (t) => (Math.round(t * 30) % 12 < 7 ? 160 : null))
  assert.ok(Math.abs(s.state().results.left.end - 160) < 1)
})

test('the arm unseen for over half a second restarts the hold', () => {
  const s = new RomSession()
  s.begin(['left'], ELBOW)
  run(s, 1.2, 0)
  run(s, SETTLE + 2, 0)
  assert.equal(run(s, 0.7, null).holdProgress, 0)
})

test('the unseen gap is timed: 0.4 s is bridged and 0.6 s restarts the hold, at 15, 30 and 60 fps', () => {
  assert.equal(SESSION_DEFAULTS.unseenGapMs, 500)
  for (const fps of [15, 30, 60]) {
    for (const [gap, bridged] of [[0.4, true], [0.6, false]]) {
      let t = 0
      const play = (session, seconds, angle) => {
        let state = session.state()
        for (let i = 0; i < Math.round(seconds * fps); i++) {
          t += 1000 / fps
          state = session.update(angle, true, t)
        }
        return state
      }
      const s = new RomSession()
      s.begin(['left'], ELBOW)
      play(s, 1.2, 0)
      assert.ok(play(s, SETTLE + 1.5, 0).holdProgress > 0.3)
      assert.equal(play(s, gap, null).holdProgress > 0, bridged, `${fps} fps, ${gap} s unseen`)
    }
  }
})

/** Frames at a steady rate for one session; returns the last state. */
function player(fps) {
  let t = 0
  return (session, seconds, angle, ok = true) => {
    let state = session.state()
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      t += 1000 / fps
      state = session.update(angle, ok, t)
    }
    return state
  }
}

test('hand movements: the hand may go unseen for 1.5 s, at 15 and 30 fps', () => {
  assert.equal(HAND_UNSEEN_GAP_MS, 1500)
  for (const fps of [15, 30]) {
    for (const [gap, bridged] of [[1.2, true], [1.7, false]]) {
      const play = player(fps)
      const s = new RomSession({ unseenGapMs: HAND_UNSEEN_GAP_MS })
      s.begin(['left'], ELBOW)
      play(s, 1.2, 0)
      assert.ok(play(s, SETTLE + 1.5, 0).holdProgress > 0.3)
      assert.equal(play(s, gap, null).holdProgress > 0, bridged, `${fps} fps, ${gap} s unseen`)
    }
  }
})

test('hand movements: a wrong position still restarts the hold after 0.5 s', () => {
  assert.equal(SESSION_DEFAULTS.badGapMs, 500)
  const play = player(15)
  const s = new RomSession({ unseenGapMs: HAND_UNSEEN_GAP_MS })
  s.begin(['left'], ELBOW)
  play(s, 1.2, 0)
  assert.ok(play(s, SETTLE + 1.5, 0).holdProgress > 0.3)
  assert.equal(play(s, 0.8, 0, false).holdProgress, 0)
})

test('hand movements: the hand back after 1.2 s finishes the hold with its reading', () => {
  const play = player(15)
  const s = new RomSession({ unseenGapMs: HAND_UNSEEN_GAP_MS })
  s.begin(['left'], ELBOW)
  play(s, 1.2, 0)
  play(s, SETTLE + 2.5, 0)
  play(s, 1.2, null)
  assert.equal(play(s, 1, 0).phase, 'celebrate')
  assert.equal(s.state().results.left.start, 0)
})

test('hand movements: Start with no hand in view stays in "Get into position"', () => {
  for (const fps of [15, 30]) {
    const play = player(fps)
    const s = new RomSession({ unseenGapMs: HAND_UNSEEN_GAP_MS })
    s.begin(['left'], ELBOW)
    const st = play(s, 1.4, null, false)
    assert.equal(st.phase, 'setup', `${fps} fps`)
    assert.equal(st.holdProgress, 0, `${fps} fps`)
  }
})

test('setup: frames without the hand wait, and only seen time counts toward the 1 s', () => {
  const play = player(15)
  const s = new RomSession({ unseenGapMs: HAND_UNSEEN_GAP_MS })
  s.begin(['left'], ELBOW)
  const before = play(s, 0.6, 0).holdProgress
  const during = play(s, 1, null, false)
  assert.equal(during.phase, 'setup', 'seen 0.6 s, unseen 1 s: not yet')
  assert.ok(Math.abs(during.holdProgress - before) < 0.08, `kept ${before} → ${during.holdProgress}`)
  assert.equal(play(s, 0.3, 0).phase, 'setup', 'seen 0.9 s in all: not yet')
  assert.equal(play(s, 0.2, 0).phase, 'step', 'seen over 1 s: done')
})

test('setup: the hand unseen for longer than its gap starts the 1 s again', () => {
  const play = player(15)
  const s = new RomSession({ unseenGapMs: HAND_UNSEEN_GAP_MS })
  s.begin(['left'], ELBOW)
  play(s, 0.6, 0)
  assert.equal(play(s, 1.7, null, false).holdProgress, 0)
  assert.equal(play(s, 0.6, 0).phase, 'setup', 'counting from 0 again')
})

test('a frame or two just outside the zone does not restart; really leaving it does', () => {
  const s = new RomSession()
  s.begin(['left'], ELBOW)
  run(s, 1.2, 0)
  run(s, SETTLE + 3.1, 0)
  run(s, 1.6, 0)
  run(s, SETTLE + 1.5, 120)
  run(s, 2 / 30, 25)
  run(s, 1.6, 120)
  assert.equal(s.state().results.left.end, 120)
  const t = new RomSession()
  t.begin(['left'], ELBOW)
  run(t, 1.2, 0)
  run(t, SETTLE + 3.1, 0)
  run(t, 1.6, 0)
  run(t, SETTLE + 2, 120)
  assert.ok(run(t, 0.3, 10).holdProgress > 0, 'paused first')
  assert.equal(run(t, 0.4, 10).holdProgress, 0, 'out of the zone for over 0.5 s')
})

test('shoulder: a raise held with sway is read as the best 1.5 s', () => {
  const s = new RomSession()
  s.begin(['right'], { maxStart: 45, minChange: 60, minEndAlone: 90 })
  run(s, 1.2, 8)
  run(s, SETTLE + 3.1, 8)
  run(s, 1.6, 8)
  run(s, SETTLE + 3.2, (t) => 165 + 3 * Math.sin(t * 3))
  const end = s.state().results.right.end
  assert.ok(end >= 163 && end <= 168.5, `${end}`)
})

test('test switch: the old hold rule still restarts on one bad frame', () => {
  const s = new RomSession({ holds: 'old' })
  s.begin(['left'], ELBOW)
  run(s, 1.2, 0)
  run(s, SETTLE + 2, 0)
  assert.equal(run(s, 1 / 30, 0, false).holdProgress, 0)
})

test('signed movements: a start pose a little the other way counts; far the other way does not', () => {
  const EXTENSION = { maxStart: 30, minChange: 20, minEndAlone: 25 }
  const s = new RomSession()
  s.begin(['right'], EXTENSION)
  run(s, 1.1, -6) // setup
  let st = run(s, SETTLE + 3.1, -6)
  assert.equal(st.phase, 'celebrate')
  assert.equal(st.lastReading, -6)
  st = run(s, 1.6, -6)
  // Arm raised forward 90°: the wrong way for this movement, so never the end pose.
  st = run(s, SETTLE + 4, -90)
  assert.equal(st.phase, 'step')
  assert.equal(st.holdProgress, 0)
  st = run(s, 3.2, 45)
  assert.equal(st.phase, 'celebrate')
  assert.equal(st.lastReading, 45)
})

test('a start pose far the other way never records', () => {
  const s = new RomSession()
  s.begin(['right'], { maxStart: 30, minChange: 20, minEndAlone: 25 })
  run(s, 1.1, -90)
  const st = run(s, SETTLE + 4, -90)
  assert.equal(st.phase, 'step')
  assert.equal(st.holdProgress, 0)
})

test('brief dropouts where the arm is not seen (and so the checks fail) do not restart the hold', () => {
  const s = new RomSession()
  s.begin(['right'], ELBOW)
  run(s, 1.1, 2) // setup
  run(s, SETTLE, 2) // settle
  run(s, 1, 2)
  // 0.3 s where the hand isn't seen: no angle, position checks fail with it.
  run(s, 0.3, null, false)
  const st = run(s, 2.2, 2)
  assert.equal(st.phase, 'celebrate')
})

test('a long dropout still restarts the hold', () => {
  const s = new RomSession()
  s.begin(['right'], ELBOW)
  run(s, 1.1, 2)
  run(s, SETTLE, 2)
  run(s, 2, 2)
  run(s, 1, null, false)
  const st = run(s, 1.5, 2)
  assert.equal(st.phase, 'step', 'had to start the 3 s again')
})

test('get-ready time: 2.5 s before a hold can start', () => {
  assert.equal(SESSION_DEFAULTS.settleMs, 2500)
})

test('a slow raise does not finish the hold before the arm stops; it reads where the arm stopped', () => {
  const s = new RomSession()
  s.begin(['left'], ELBOW)
  run(s, 1.2, 0)
  run(s, SETTLE + 3.1, 0)
  run(s, 1.6, 0)
  run(s, SETTLE, 0)
  // raising 20° a second from 0° to 150°, then holding there
  let st = run(s, 6, (t) => Math.min(150, 20 * t))
  assert.equal(st.phase, 'step', 'still rising past the zone start: not finished')
  st = run(s, 3.5, 150)
  assert.equal(st.results.left.end, 150, 'finished once still, at the limit reached')
})

const ABDUCTION = { maxStart: 60, minChange: 30, minEndAlone: 60, zeroAtRest: true }

test('adduction/abduction: the resting arm reads 8°, is taken as 0°, and the high end is unchanged', () => {
  const s = new RomSession()
  s.begin(['right'], ABDUCTION)
  run(s, 1.1, 8)
  let st = run(s, SETTLE + 3.1, 8)
  assert.equal(st.results.right.start, 0, 'arm at the side = 0°')
  assert.equal(st.rest.right, 8)
  run(s, 1.6, 8)
  run(s, SETTLE, 8)
  st = run(s, 3.6, 170)
  assert.equal(st.results.right.end, 170, 'past 90° nothing changes')
})

test('adduction/abduction: a limited raise below 90° counts from the resting arm', () => {
  const s = new RomSession()
  s.begin(['right'], ABDUCTION)
  run(s, 1.1, 9)
  run(s, SETTLE + 3.1, 9)
  run(s, 1.6, 9)
  run(s, SETTLE, 9)
  const st = run(s, 3.6, 60)
  assert.ok(Math.abs(st.results.right.end - ((60 - 9) * 90) / 81) < 0.5, `${st.results.right.end}`)
})

test('an arm that stays well out (25°) is a real limitation, not the resting lean: kept as read', () => {
  const s = new RomSession()
  s.begin(['right'], ABDUCTION)
  run(s, 1.1, 25)
  const st = run(s, SETTLE + 3.1, 25)
  assert.equal(st.results.right.start, 25)
  assert.equal(st.rest.right, null)
})

test('other movements keep their start reading as it is', () => {
  const s = new RomSession()
  s.begin(['right'], ELBOW)
  run(s, 1.1, 8)
  const st = run(s, SETTLE + 3.1, 8)
  assert.equal(st.results.right.start, 8)
})

test('Skip shows only where it works: in setup and while a step runs, not during "Well done" or the arm switch', async () => {
  const { canSkip } = await import('../build-tests/features/rom/RomSession.js')
  assert.deepEqual(['intro', 'setup', 'step', 'celebrate', 'switch', 'results'].filter(canSkip), ['setup', 'step'])
  const s = new RomSession()
  s.begin(['left', 'right'], ELBOW)
  assert.equal(s.state().phase, 'setup')
  s.skip()
  assert.deepEqual([s.state().phase, s.state().stepIndex], ['step', 1], 'from setup: on to the next step')
  s.skip()
  assert.equal(s.state().phase, 'switch')
  s.skip()
  assert.deepEqual([s.state().phase, s.state().stepIndex], ['switch', 2], 'the switch: nothing to skip')
})
