import { TargetLock } from '../../features/body/TargetLock'
import { fetchModels, type OnProgress } from './fetchModel'
import { openSession as open, ortTensor as tensor, type Device } from './onnx'
import { PersonFinder } from './PersonFinder'
import { RtmPoseTracker, SMALL_INPUT } from './RtmPoseTracker'
import type { InputSize } from './rtmImage'
import { Rtmw3dTracker } from './Rtmw3dTracker'

export type { Device }

async function load(detectorUrl: string, poseUrl: string, device: Device, onProgress?: OnProgress) {
  const [detector, pose] = await fetchModels([detectorUrl, poseUrl], onProgress)
  return { finder: new PersonFinder(await open(detector, device), tensor), pose: await open(pose, device) }
}

export async function createRtmPoseTracker(
  detectorUrl: string,
  poseUrl: string,
  device: Device = 'gpu',
  onProgress?: OnProgress,
  size: InputSize = SMALL_INPUT,
) {
  const { finder, pose } = await load(detectorUrl, poseUrl, device, onProgress)
  return new RtmPoseTracker(finder, pose, tensor, new TargetLock(), size)
}

/** Just the person finder, for testing how people are picked. */
export async function createPersonFinder(detectorUrl: string, device: Device = 'gpu') {
  const [model] = await fetchModels([detectorUrl])
  return new PersonFinder(await open(model, device), tensor)
}

export async function createRtmw3dTracker(detectorUrl: string, poseUrl: string, device: Device = 'gpu') {
  const { finder, pose } = await load(detectorUrl, poseUrl, device)
  return new Rtmw3dTracker(finder, pose, tensor)
}
