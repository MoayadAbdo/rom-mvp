const BASE = import.meta.env.BASE_URL
const MEDIAPIPE_MODELS = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker'

export type EngineName = 'rtmpose' | 'rtmpose-light' | 'mediapipe-heavy' | 'mediapipe-full'

// Tested on 200 hand-labeled arms (median error / within 10°):
// RTMPose-m 4.0° / 88%, MediaPipe heavy 5.1° / 79%, MediaPipe full 5.6° / 66%.
// RTMPose-m at 384×288 beat 256×192 on shoulder photos (−1.1°) and side videos (−0.5 to −1.3°).
export const ENGINES: Record<EngineName, { label: string }> = {
  rtmpose: { label: 'RTMPose (most accurate)' },
  'rtmpose-light': { label: 'RTMPose light (earlier default)' },
  'mediapipe-heavy': { label: 'MediaPipe heavy' },
  'mediapipe-full': { label: 'MediaPipe full (fastest)' },
}

export const MEDIAPIPE_URLS = {
  'mediapipe-heavy': `${MEDIAPIPE_MODELS}/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task`,
  'mediapipe-full': `${MEDIAPIPE_MODELS}/pose_landmarker_full/float16/1/pose_landmarker_full.task`,
} as const

export const RTM_DETECTOR_URL = `${BASE}models/rtmdet-nano.onnx`

/** The same RTMPose-m joints model, made for two input sizes (width × height in pixels). */
export const RTM_POSE_MODELS = {
  rtmpose: { url: `${BASE}models/rtmpose-m-384.onnx`, size: { width: 288, height: 384 } },
  'rtmpose-light': { url: `${BASE}models/rtmpose-m.onnx`, size: { width: 192, height: 256 } },
} as const

/** RTMPose-m hand (256×256), loaded only for wrist movements. */
export const RTM_HAND_URL = `${BASE}models/rtmpose-hand.onnx`
/** Google's MediaPipe Hand Landmarker: the hand model for finger and thumb joints since 2026-12-05. */
export const MEDIAPIPE_HAND_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
export { handEngine, type HandEngine } from './handEngine'
/** RTMDet-nano hand: finds hands anywhere in the picture (RTMPose's own hand finder). */
export const RTM_HAND_FINDER_URL = `${BASE}models/rtmdet-hand.onnx`

export const WASM_PATH = `${BASE}wasm`

export { MIN_VISIBILITY } from './thresholds'
export const ANGLE_UI_INTERVAL_MS = 100

/** RTMPose: chosen after testing (most accurate on the labeled photos). MediaPipe stays in the menu. */
export const DEFAULT_ENGINE: EngineName = 'rtmpose'

export type HoldRule = 'new' | 'old'

/**
 * Test switches in the address, for comparing live:
 * ?readings=smoothed takes readings from the stabilized angle (the earlier way), ?holds=old the old hold rule.
 */
export function testSettings(search: string): { smoothReadings: boolean; holds: HoldRule; check: boolean; overlay: boolean } {
  const q = new URLSearchParams(search)
  return {
    smoothReadings: q.get('readings') === 'smoothed',
    holds: q.get('holds') === 'old' ? 'old' : 'new',
    // ?check=1: type a goniometer reading after each measurement and see the app's accuracy.
    check: q.get('check') === '1',
    // ?overlay=0: no skeleton or demo over the video, so a screen recording shows only the person
    // (recordings with the skeleton drawn over the fingers can't be run through the models again).
    overlay: q.get('overlay') !== '0',
  }
}

/** Starting model: ?engine=rtmpose in the address picks one, so the two are easy to compare. */
export function initialEngine(search: string): EngineName {
  const wanted = new URLSearchParams(search).get('engine')
  return wanted && wanted in ENGINES ? (wanted as EngineName) : DEFAULT_ENGINE
}
