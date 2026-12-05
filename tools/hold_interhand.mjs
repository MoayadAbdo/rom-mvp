// The app's hold on InterHand2.6M clips: one camera's frames of one held pose (5 fps, about 1 s; the
// train split has ~5 frames per pose). The StillHold rule (StillHold.ts, 2026-12-05) on the app's
// per-frame readings: 80% with the view check passed, every needed joint seen in
// 70% and 70% of its readings within 8° of the median; the reading is that median. Curls must also
// reach the app's curl bar (CURL_ALONE: 60° in all for a finger, 40° for the thumb; the straight
// reading of the same person and camera isn't paired here). Against the truth's median over the clip.
// The hold here needs 4+ frames that show the pose (the app's 5-frame minimum is met at 30 fps).
// Usage: node tools/hold_interhand.mjs <manifest.json> <result.json>[,<more>] [reading: app|world]
import { readFileSync } from 'node:fs'
import { readingOf } from './ih_read.mjs'
import { PERSON, stepsShown, trueBends, trueView } from './ih_truth.mjs'

const [manifestPath, files, reading = 'app'] = process.argv.slice(2)
const truthOf = new Map(JSON.parse(readFileSync(manifestPath, 'utf8')).map((m) => [m.file, m]))
const rows = files.split(',').flatMap((p) => JSON.parse(readFileSync(p, 'utf8')).data)

const NEAR = 8
const AGREE = 0.7
const SEEN_SHARE = 0.7
const OK_SHARE = 0.8
const CURL_ALONE = { finger: 60, thumb: 40 }
const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1]
const mid = (xs) => (xs.length ? median(xs) : NaN)
const share = (xs, f) => (xs.length ? Math.round((100 * xs.filter(f).length) / xs.length) : NaN)
const fmt = (x) => (Number.isFinite(x) ? x.toFixed(1) : '–')

const clips = new Map()
for (const row of rows) {
  const m = truthOf.get(row.file)
  if (!m) continue
  const id = `${m.split}/${m.capture}/${m.seq}/${m.cam}`
  if (!clips.has(id)) clips.set(id, [])
  clips.get(id).push({ row, m, truth: trueBends(m.xyz, m.side), view: trueView(m.xyz, m.side) })
}

const out = []
for (const [id, frames] of clips) {
  frames.sort((a, b) => a.m.frame - b.m.frame)
  const stepIds = new Set(frames.flatMap((f) => stepsShown(f.truth, f.view).map((s) => s.id)))
  for (const stepId of stepIds) {
    // The pose held: at least 4 frames (0.6 s+ at 5 fps) that show the step's pose and side.
    const shownAll = frames.map((f) => stepsShown(f.truth, f.view).find((s) => s.id === stepId))
    const frames_ = frames.filter((_, i) => shownAll[i])
    if (frames_.length < 4) continue
    const { appStep, own } = shownAll.find(Boolean)
    const n = frames_.length
    const okShare = frames_.filter((f) => f.row.steps?.[appStep]?.ok).length / n
    const readings = {}
    let held = okShare >= OK_SHARE && frames_[n - 1].row.steps?.[appStep]?.ok === true
    for (const key of own) {
      const xs = frames_.map((f) => (f.row.pts ? readingOf(f.row, appStep, key, reading) : undefined)).filter((v) => Number.isFinite(v))
      if (xs.length < SEEN_SHARE * n) { held = false; continue }
      const m = median(xs)
      if (xs.filter((x) => Math.abs(x - m) <= NEAR).length / xs.length < AGREE) held = false
      readings[key] = m
    }
    const kind = own[0].startsWith('thumb') ? 'thumb' : 'finger'
    const isCurl = ['curl', 'thumb-bend'].some((p) => stepId.startsWith(p))
    const total = own.reduce((s, k) => s + (readings[k] ?? 0), 0)
    const accepted = held && (!isCurl || total >= CURL_ALONE[kind])
    for (const key of own) {
      const truth = median(frames_.map((f) => f.truth[key]))
      const single = frames_.filter((f) => f.row.steps?.[appStep]?.ok).map((f) => readingOf(f.row, appStep, key, reading)).filter((v) => Number.isFinite(v)).map((v) => Math.abs(v - truth))
      out.push({ step: stepId, key, id, person: PERSON[frames_[0].m.split][frames_[0].m.capture], held, accepted, hold: readings[key], truth, single, tilt: key.startsWith('thumb') ? frames_[0].view.palm : frames_[0].view.fingers })
    }
  }
}

console.log(`Holds (${reading} reading): clips = one camera's 5-fps frames of one held pose`)
console.log('| Step, joint | Clips with the pose held | Hold finished | Curl bar met | Held reading: error, under 9° | Single frames, same clips: error, under 9° | People |')
console.log('|---|---|---|---|---|---|---|')
for (const step of [...new Set(out.map((r) => r.step))]) {
  for (const key of [...new Set(out.filter((r) => r.step === step).map((r) => r.key))]) {
    const rs = out.filter((r) => r.step === step && r.key === key)
    const acc = rs.filter((r) => r.accepted)
    const err = acc.map((r) => Math.abs(r.hold - r.truth))
    const single = acc.flatMap((r) => r.single)
    console.log(`| ${step} ${key} | ${rs.length} | ${share(rs, (r) => r.held)}% | ${share(rs, (r) => r.accepted)}% | ${fmt(mid(err))}°, ${share(err, (e) => e < 9)}% (${acc.length}) | ${fmt(mid(single))}°, ${share(single, (e) => e < 9)}% (${single.length}) | ${new Set(acc.map((r) => r.person)).size} |`)
  }
}
