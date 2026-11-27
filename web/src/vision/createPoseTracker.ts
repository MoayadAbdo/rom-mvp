import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { POSE_MODELS, WASM_PATH, type ModelName } from '../config'
import { PoseTracker } from './PoseTracker'

export async function createPoseTracker(model: ModelName): Promise<PoseTracker> {
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH)
  const create = (delegate: 'GPU' | 'CPU') =>
    PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: POSE_MODELS[model], delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
    })
  const landmarker = await create('GPU').catch(() => create('CPU'))
  return new PoseTracker(landmarker)
}
