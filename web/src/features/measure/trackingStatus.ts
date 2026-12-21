/** The one plain line under the camera, and why Start waits, from what the camera screen already knows. */
export interface TrackingInput {
  /** The camera's own error, if it could not start. */
  cameraError: string | null
  /** The camera stopped and could not be opened again. */
  cameraStopped?: boolean
  /** True once the picture is playing. */
  cameraOn: boolean
  /** The tracker's load error, if any. */
  trackerError: string | null
  trackerReady: boolean
  /** Download progress of the tracker, 0 to 1, or null when unknown. */
  progress: number | null
  /** The first position check that fails, as its fix in plain words ("Move closer"), or null. */
  fix: string | null
  /** False until a first frame was checked. */
  checked: boolean
}

export type TrackingTone = 'wait' | 'fix' | 'good' | 'error'

export const STATUS = {
  cameraError: 'The camera could not start. Check that this page may use the camera, then reload.',
  cameraStopped: 'The camera stopped.',
  starting: 'Starting the camera…',
  trackerError: 'Couldn’t load. Check the connection, then press Try again.',
  gettingReady: (progress: number | null) => (progress !== null && progress > 0 && progress < 1 ? `Getting ready… ${Math.round(progress * 100)}%` : 'Getting ready…'),
  stepIn: 'Step into view of the camera',
  good: 'Tracking well',
} as const

export function trackingStatus(i: TrackingInput): { text: string; tone: TrackingTone } {
  if (i.cameraError) return { text: STATUS.cameraError, tone: 'error' }
  if (i.cameraStopped) return { text: STATUS.cameraStopped, tone: 'error' }
  if (!i.cameraOn) return { text: STATUS.starting, tone: 'wait' }
  if (i.trackerError) return { text: STATUS.trackerError, tone: 'error' }
  if (!i.trackerReady) return { text: STATUS.gettingReady(i.progress), tone: 'wait' }
  if (!i.checked) return { text: STATUS.stepIn, tone: 'fix' }
  if (i.fix) return { text: i.fix, tone: 'fix' }
  return { text: STATUS.good, tone: 'good' }
}

/** Why Start waits, in a short line, or null when it may start. Position is not a reason: the steps guide it. */
export function startBlocker(i: Pick<TrackingInput, 'cameraError' | 'cameraStopped' | 'cameraOn' | 'trackerError' | 'trackerReady'>): string | null {
  if (i.cameraError) return 'The camera is not available.'
  if (i.cameraStopped) return STATUS.cameraStopped
  if (!i.cameraOn) return 'Waiting for the camera to start.'
  if (i.trackerError) return 'The tracker did not load.'
  if (!i.trackerReady) return 'Getting ready, a few seconds.'
  return null
}
