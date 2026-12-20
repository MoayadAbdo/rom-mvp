import { ASKED_SIZE } from './cameraSettings'

/** What the camera really gives, as opposed to what was asked for. */
export interface VideoActual {
  width: number
  height: number
  /** The frame rate the browser reports for the track, if any. */
  reportedRate: number | null
  /** Frames actually shown per second, counted on the video element, if the browser allows it. */
  measuredRate: number | null
}

/** Fewer lines than this and the finger and wrist size rules (set for 480p and up) no longer hold. */
export const MIN_LINES = 480
/** Under this frame rate a 3 s hold has too few frames for its votes and medians. */
export const MIN_RATE = 15

/** The real size and rate, e.g. "Camera gives 612×612, 30 fps (camera says 30); asked for 1280×720". */
export function videoNote(v: VideoActual): string {
  const rate = v.measuredRate ?? v.reportedRate
  const fps = rate === null ? 'frame rate unknown' : `${Math.round(rate)} fps`
  const reported = v.reportedRate !== null && v.measuredRate !== null ? ` (camera says ${Math.round(v.reportedRate)})` : ''
  return `Camera gives ${v.width}×${v.height}, ${fps}${reported}; asked for ${ASKED_SIZE.width}×${ASKED_SIZE.height}`
}

/** What is wrong with the picture for measuring, if anything. */
export function videoIssues(v: VideoActual): string[] {
  const issues: string[] = []
  if (v.width === 0 || v.height === 0) return ['No picture from the camera yet']
  if (Math.min(v.width, v.height) < MIN_LINES) issues.push(`Camera picture is only ${v.width}×${v.height}`)
  const rate = v.measuredRate ?? v.reportedRate
  if (rate !== null && rate < MIN_RATE) issues.push(`Camera runs at only ${Math.round(rate)} frames a second`)
  return issues
}

/** The one line shown under Advanced. */
export const videoLine = (v: VideoActual) => [videoNote(v), ...videoIssues(v)].join(' · ')
