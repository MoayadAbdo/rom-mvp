const MODEL_BASE = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker'

export type ModelName = 'heavy' | 'full'

// Tested on 200 hand-labeled arms: heavy = 79% within 10°, full = 66%.
export const POSE_MODELS: Record<ModelName, string> = {
  heavy: `${MODEL_BASE}/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task`,
  full: `${MODEL_BASE}/pose_landmarker_full/float16/1/pose_landmarker_full.task`,
}
export const WASM_PATH = `${import.meta.env.BASE_URL}wasm`

export const SMOOTHING_WINDOW = 15
/** Frames to keep the last value when the arm is briefly lost (~0.5 s). */
export const HOLD_FRAMES = 15
export const MIN_VISIBILITY = 0.5
export const ANGLE_UI_INTERVAL_MS = 100
