import type { Box, Keypoint } from '../rtm/rtmImage'

/** 21 hand points (MediaPipe / COCO-WholeBody order), in source pixels. */
export type HandPoints = Keypoint[]

export const HAND = { wrist: 0, thumbCmc: 1, indexMcp: 5, middleMcp: 9, ringMcp: 13, littleMcp: 17 } as const

/** Finds the hand's points inside a box around it (the box comes from the body model's arm). */
export interface HandModel {
  find(source: CanvasImageSource, box: Box, timeMs?: number): Promise<HandPoints | null>
  dispose(): void
}

/** Finds hands anywhere in the picture: boxes in source pixels. */
export interface HandFinder {
  findAll(source: CanvasImageSource, w: number, h: number): Promise<Box[]>
  dispose(): void
}
