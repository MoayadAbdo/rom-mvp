// Truth for the hand test on InterHand2.6M pictures: which hand-test steps each picture shows (pose
// and view from the 3D labels), and every joint's true bend as a goniometer reads it.
// Uses FreiHAND's definitions (freihand_fingers.mjs); left hands are mirrored into right ones first.
import { JOINTS, handView, trueBend } from './freihand_fingers.mjs'

/** App joint key ↔ the truth tool's joint name. */
export const KEY_NAME = {
  'thumb-mp': 'thumb MP', 'thumb-ip': 'thumb IP',
  ...Object.fromEntries(['index', 'middle', 'ring', 'little'].flatMap((f) => [[`${f}-mp`, `${f} MP`], [`${f}-pip`, `${f} PIP`], [`${f}-dip`, `${f} DIP`]])),
}
const mirror = (xyz) => xyz.map(([x, y, z]) => [-x, y, z])
export const asRight = (xyz, side) => (side === 'left' ? mirror(xyz) : xyz)

const sub = (a, b) => a.map((v, i) => v - b[i])
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)

/** All 14 true bends (+ = flexion), keyed by the app's joint keys. */
export function trueBends(xyz, side) {
  const r = asRight(xyz, side)
  return Object.fromEntries(Object.entries(KEY_NAME).map(([key, name]) => [key, trueBend(r, name, JOINTS[name])]))
}

/** How the camera sees the hand: finger tilt from side-on, palm tilt from square-on, which edge, palm or back. */
export function trueView(xyz, side) {
  const r = asRight(xyz, side)
  const v = handView(r)
  const palmar = cross(sub(r[5], r[17]), sub(r[9], r[0]))
  return { ...v, palmToCamera: dot(palmar, r[9]) < 0 }
}

const fingerKeys = (f) => [`${f}-mp`, `${f}-pip`, `${f}-dip`]
const sum = (t, keys) => keys.reduce((s, k) => s + t[k], 0)
/** Straight enough to stand for the open hand: every joint within 20° of straight. */
const straight = (t, f) => fingerKeys(f).every((k) => Math.abs(t[k]) <= 20)
/** Curled: its three joints bent 90°+ together, PIP 40°+ (the app's curl rule asks 45°+ in all). */
const curledFinger = (t, f) => sum(t, fingerKeys(f)) >= 90 && t[`${f}-pip`] >= 40

/**
 * The hand-test steps (handSteps.ts as of 2026-12-05 21:30) this picture's pose and view stand for,
 * and the joints each reads (its needs). Views from the labels: thumb edge = index side nearer the
 * camera, little edge = the other; palm = palm side toward the camera. `appStep` is the app's step
 * whose reading is used (a variant pose reads the same step).
 */
export function stepsShown(t, view) {
  const edge = view.fromIndexSide ? 'thumb-edge' : 'little-edge'
  const out = []
  const add = (id, stepView, own, appStep = id) => {
    const viewOk = stepView === 'palm' ? view.palmToCamera : edge === stepView
    if (viewOk) out.push({ id, appStep, own, straight: [] })
  }
  const all = (pred, fingers) => fingers.every((f) => pred(t, f))
  const openHand = all(straight, ['index', 'middle', 'ring', 'little'])
  if (openHand) add('open-thumb', 'thumb-edge', [...fingerKeys('index'), ...fingerKeys('middle')])
  if (curledFinger(t, 'index') && all(straight, ['middle', 'ring', 'little'])) add('curl-index', 'thumb-edge', fingerKeys('index'))
  if (straight(t, 'index') && all(curledFinger, ['middle', 'ring', 'little'])) add('curl-middle', 'thumb-edge', fingerKeys('middle'))
  if (Math.abs(t['thumb-mp']) <= 20 && Math.abs(t['thumb-ip']) <= 20) add('open-palm', 'palm', ['thumb-mp', 'thumb-ip'])
  if (t['thumb-mp'] + t['thumb-ip'] >= 40) add('thumb-bend', 'palm', ['thumb-mp', 'thumb-ip'])
  if (openHand) add('open-little', 'little-edge', [...fingerKeys('little'), ...fingerKeys('ring')])
  if (curledFinger(t, 'little') && all(straight, ['index', 'middle', 'ring'])) add('curl-little', 'little-edge', fingerKeys('little'))
  if (straight(t, 'little') && all(curledFinger, ['index', 'middle', 'ring'])) add('curl-ring', 'little-edge', fingerKeys('ring'))
  // The old ring step (index left up, as in "rock on"): same reading, a looser pose.
  if (straight(t, 'little') && straight(t, 'index') && all(curledFinger, ['middle', 'ring'])) add('curl-ring (index up)', 'little-edge', fingerKeys('ring'), 'curl-ring')
  return out
}

/** Captures → people (InterHand2.6M_subject.txt): some people were captured more than once. */
export const PERSON = {
  test: { 0: 10, 1: 11, 2: 1, 3: 12, 4: 0, 5: 24, 6: 25, 7: 26 },
  train: { 0: 0, 1: 1, 2: 2, 3: 3, 4: 0, 5: 4, 6: 5, 7: 6, 8: 7, 9: 8, 10: 12, 11: 13, 12: 14, 13: 15, 14: 16, 15: 17, 16: 18, 17: 0, 18: 7, 19: 15, 20: 19, 21: 4, 22: 20, 23: 21, 24: 22, 25: 23, 26: 5 },
}
