import type { Pose } from '../features/movements/types'

export interface Point {
  x: number
  y: number
}

/** How to draw one movement's demo figure (see MoveGuide). */
export interface FigureSpec {
  /** 'none' = just the forearm and hand (wrist and finger figures). */
  body: 'side' | 'front' | 'none'
  /** A table edge drawn under the forearm (path). */
  table?: string
  /**
   * Draw the still part (upperArm) as body, so only the moving part stands out: as thick as a
   * forearm, or as a finger.
   */
  stillAsBody?: 'forearm' | 'finger'
  /** A faint head and body beside the forearm, to show where the arm goes. */
  person?: boolean
  /** A faint outline behind the figure (path), e.g. the palm and the other fingers. */
  outline?: string
  /** Drawing area; shoulder figures get room above the head for a raised arm. */
  viewBox: string
  /** The joint the moving part turns around. */
  pivot: Point
  /** The still part, as a line through these points ending at the pivot. */
  upperArm?: Point[]
  /** Length of the moving part: forearm, the whole straight arm, or the rest of the finger. */
  length: number
  /** Joint dots along the moving part (the elbow on whole-arm figures, finger joints). */
  jointsAt?: number[]
  /** Upper arm pointing out of the picture at the viewer (rotation figures): drawn as a disc. */
  armTowardViewer?: boolean
  /** Forearm pointing at the viewer: the fist seen end-on, a disc of this size around the pivot. */
  fistRadius?: number
  /** The moving part is a line through the pivot, like the pencil held in the fist; the dot marks the thumb end. */
  pencil?: boolean
  /** Draw the range arcs over the body (they would hide behind the trunk). */
  arcsOnTop?: boolean
  /** Demo for each pose: [from, to] as readings in degrees. */
  demo: Record<Pose, [number, number]>
  radius: number
  /** Where a 0° reading is drawn: 0 = hanging straight down, 90 = pointing forward or out. */
  zero?: number
  /** -1 draws readings the other way: backward, or in across the body. */
  direction?: 1 | -1
}

/** A point `r` from `p` toward `deg` (0 = straight down, 90 = right, 180 = straight up). */
export const at = (p: Point, deg: number, r: number): Point => {
  const rad = (deg * Math.PI) / 180
  return { x: p.x + r * Math.sin(rad), y: p.y + r * Math.cos(rad) }
}
