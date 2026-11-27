import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { MEDIAPIPE_URLS, RTM_URLS, WASM_PATH, type EngineName } from '../config'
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
      numPoses: 1,
    })
  return new MediapipeTracker(await create('GPU').catch(() => create('CPU')))
}

async function createRtm(onProgress?: OnProgress) {
  // Loaded only when chosen, so the ONNX runtime isn't downloaded for MediaPipe users.
  const { createRtmPoseTracker } = await import('./rtm/createRtmPoseTracker')
  return new RtmVideoTracker(await createRtmPoseTracker(RTM_URLS.detector, RTM_URLS.pose, 'gpu', onProgress))
}

export function createPoseTracker(engine: EngineName, onProgress?: OnProgress): Promise<PoseTracker> {
  return engine === 'rtmpose' ? createRtm(onProgress) : createMediapipe(engine)
}
