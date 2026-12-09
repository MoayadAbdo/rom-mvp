/**
 * Shoulder adduction/abduction seen from the front: the arm hanging at the side reads about 6°,
 * not 0°, because the upper arm's line (shoulder point → elbow point) leans out from the spine's
 * (COCO, 91 arms hanging straight by the side: median 6°, 10–90% −0.4° to 12°; testers saw 7–11°).
 * It varies from person to person, so each person's own resting reading (the start step) becomes
 * 0°, and the correction fades to nothing at 90°, where the raised arm is level and already read right.
 */
export const REST_MAX = 15

/** The angle against this person's resting arm. Unchanged without a resting reading, or past 90°. */
export function fromRest(angle: number, rest: number | null): number {
  if (rest === null || !(rest > 0) || rest > REST_MAX || angle >= 90) return angle
  return Math.max(0, ((angle - rest) * 90) / (90 - rest))
}

/** Is this start reading the resting arm's lean (made 0°), rather than an arm that can't come down? */
export const isRestLean = (start: number) => start > 0 && start <= REST_MAX
