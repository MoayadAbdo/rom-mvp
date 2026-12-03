/**
 * When a movement uses the hand, the hand model's 21 points follow the body's 33 in the same
 * picture-point list (0–1). HAND.wrist = the hand model's wrist, HAND.middleKnuckle = middle-finger MCP.
 */
export const HAND_BASE = 33
export const HAND_POINTS = 21

export const HAND = {
  wrist: HAND_BASE,
  thumbBase: HAND_BASE + 1,
  thumbKnuckle: HAND_BASE + 2,
  indexKnuckle: HAND_BASE + 5,
  middleKnuckle: HAND_BASE + 9,
  littleKnuckle: HAND_BASE + 17,
} as const

/**
 * Hand model scores run lower than body scores. On FreiHAND, hands scoring 0.3–0.4 still read the
 * middle-finger bone within 4.7° (median); real phone photos (HaGRID) score a median 0.34 at 59 px
 * and 0.43 from 80 px. So 0.3 here counts as the body's 0.5.
 */
export const HAND_MIN_SCORE = 0.3
