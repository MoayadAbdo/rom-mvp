import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { MEDIAPIPE_URLS, RTM_DETECTOR_URL, RTM_POSE_MODELS, WASM_PATH, type EngineName } from '../config'
import { TargetLock } from '../features/body/TargetLock'
import { MediapipeTracker } from './MediapipeTracker'
import type { PoseTracker } from './PoseTracker'
import { RtmVideoTracker } from './RtmVideoTracker'
import type { OnProgress } from './rtm/fetchModel'

async function createMediapipe(engine: keyof typeof MEDIAPIPE_URLS) {
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH)
  const create = (delegate: 'GPU' | 'CPU') =>
    PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MEDIAPIPE_URLS[engine], delegate },
      runningMode: 'VIDEO',
      // Several, so a person in the background can't hide the patient; the lock picks one.
      numPoses: 3,
    })
  return new MediapipeTracker(await create('GPU').catch(() => create('CPU')), new TargetLock())
}

async function createRtm(engine: keyof typeof RTM_POSE_MODELS, onProgress?: OnProgress) {
  // Loaded only when chosen, so the ONNX runtime isn't downloaded for MediaPipe users.
  const { createRtmPoseTracker } = await import('./rtm/createRtmPoseTracker')
  const { url, size } = RTM_POSE_MODELS[engine]
  return new RtmVideoTracker(await createRtmPoseTracker(RTM_DETECTOR_URL, url, 'gpu', onProgress, size))
}

export function createPoseTracker(engine: EngineName, onProgress?: OnProgress): Promise<PoseTracker> {
  return engine in RTM_POSE_MODELS
    ? createRtm(engine as keyof typeof RTM_POSE_MODELS, onProgress)
    : createMediapipe(engine as keyof typeof MEDIAPIPE_URLS)
}
