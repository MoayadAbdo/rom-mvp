import type { FingerName, Figure, Pose } from '../movements/types'

/** One finger or thumb joint, as on the recording form. */
export type JointKey = `${FingerName}-${'mp' | 'pip' | 'dip'}` | 'thumb-mp' | 'thumb-ip'
/** Which way the hand faces the camera. Seen from an edge, a finger bends across the picture. */
export type HandView = 'thumb-edge' | 'little-edge' | 'palm'

export interface HandStep {
  id: string
  /** Open-hand steps read how straight the joints get; curls read how far they bend. */
  kind: 'extension' | 'flexion'
  view: HandView
  title: string
  how: string
  spoken: string
  /** Joints that must be read for the hold to finish. */
  needs: JointKey[]
  /** Also kept when seen well, as this step's kind. */
  alsoReads: JointKey[]
  /**
   * The palm turned a little toward the camera from the edge (about 20–45°), so the fingers show side
   * by side: for the open hand only. A straight finger reads straight from any side, and a joint
   * that stays bent reads nearly right (20° short reads 17–19°).
   */
  turned?: boolean
  /** What to say when a turned step's hand is still edge-on (else readStep's TURN_FIX). */
  turnFix?: string
  /** What to say when the hand leans toward the camera rather than turning (else the step's view fix). */
  leanFix?: string
  /** The thumb must stay flat on the palm: a thumb bone that looks much shorter than when straight points at the camera. */
  flatThumb?: boolean
  /** The demo: figure, finger and pose. */
  figure: Figure
  finger?: FingerName
  pose: Pose
}

export const FINGERS: FingerName[] = ['index', 'middle', 'ring', 'little']
export const fingerJoints = (finger: FingerName): JointKey[] => [`${finger}-mp`, `${finger}-pip`, `${finger}-dip`]
export const THUMB_JOINTS: JointKey[] = ['thumb-mp', 'thumb-ip']

const still = (text: string) => `${text} Hold still.`

/** Knuckle too: shown and asked bending at the middle joint only, the knuckle stayed straight. */
const ALL_THE_WAY = 'bending at the knuckle too, so the fingertip comes to your palm.'

function curl(finger: FingerName, view: HandView, keepStraight: string): HandStep {
  const how = `${keepStraight}Curl your ${finger} finger all the way, ${ALL_THE_WAY}`
  return {
    id: `curl-${finger}`,
    kind: 'flexion',
    view,
    title: `Curl your ${finger} finger`,
    how: still(how),
    spoken: `${how} Hold.`,
    needs: fingerJoints(finger),
    alsoReads: [],
    figure: 'finger-curl',
    finger,
    pose: 'end',
  }
}

/** The demo's hand edge for a step's view (palm steps have none). */
export const edgeOfView = (view: HandView) => (view === 'thumb-edge' ? 'thumb' : view === 'little-edge' ? 'little' : undefined)

/**
 * The hand test, grouped so the hand turns only twice: thumb side, palm, little-finger side. A closed
 * fist hides the middle and ring fingers from every side (CMU Panoptic, 5 angles: 83–99% of hands),
 * so each finger curls on its own, seen from the side where at most one finger is in front of it.
 * Each joint is read separately, as the textbook does from the side (Pedretti: PIP and DIP "can be
 * measured from the lateral aspect"; thumb MP "across the palm in the frontal plane").
 */
export const HAND_STEPS: HandStep[] = [
  // Thumb side: the index is in front, and only the index hides the middle finger (as the little
  // finger hides the ring from the other side). From the little-finger side a curled middle finger
  // is behind two straight fingers: the model can't see it and reads it straight (live test, 4–7°
  // while curled).
  // How straight the fingers get: the front finger edge-on, then the palm turned a little so the one
  // behind it shows. Not read during a neighbour's curl: curling the little finger pulls the ring
  // with it (live: ring 25° "short of straight"). InterHand2.6M: the index knuckle read turned 11.5°
  // off, edge-on 5.7°; the middle turned 4.5°.
  {
    id: 'open-thumb',
    kind: 'extension',
    view: 'thumb-edge',
    title: 'Open hand, thumb side to the camera',
    how: still('Forearm across in front of you, palm up, thumb side straight toward the camera. Fingers straight and together.'),
    spoken: 'Hold your forearm across in front of you, palm up, with your thumb side straight toward the camera. Fingers straight and together. Hold still.',
    needs: fingerJoints('index'),
    alsoReads: [],
    figure: 'finger-mp',
    finger: 'index',
    pose: 'start',
  },
  {
    id: 'open-thumb-turned',
    kind: 'extension',
    view: 'thumb-edge',
    turned: true,
    title: 'Lower your hand a little',
    how: still('Same position. Keep your palm up and lower your hand a little, so the camera looks down into your palm and you see all four fingers. Fingers straight and a little apart.'),
    spoken: 'Now keep your palm up and lower your hand a little, so the camera looks down into your palm and you see all four fingers. Fingers straight and a little apart. Hold still.',
    turnFix: 'Lower your hand a little, palm up, so all four fingers show.',
    needs: fingerJoints('middle'),
    alsoReads: [],
    figure: 'finger-open',
    finger: 'middle',
    pose: 'start',
  },
  curl('index', 'thumb-edge', 'Turn your thumb side straight to the camera again. Keep the other fingers straight. '),
  // A pointing hand, not the middle finger curling alone: alone behind a straight index the model
  // lost its knuckle (live: MP 5° → 18° → −2° while bent about 90°; FreiHAND 24° off, 4 pictures),
  // while with the other two curled too it is the nearest curled finger and reads like the rest
  // (FreiHAND 12.7°, 14 pictures). Only the middle is read: the ring and little are behind it.
  {
    ...curl('middle', 'thumb-edge', ''),
    title: 'Point with your index finger',
    how: still(`Same position. Keep your index finger straight and curl the other three fingers all the way, ${ALL_THE_WAY}`),
    spoken: `Same position. Point with your index finger: keep it straight, and curl the other three fingers all the way, ${ALL_THE_WAY} Hold.`,
    figure: 'finger-point',
  },
  // Palm to the camera, thumb beside the index: it bends across the palm, sideways in the picture.
  // FreiHAND, the app's thumb reading: bend sideways in the picture 7–8° off, toward the camera 16–17°
  // (live, out to the side, the tip folded toward the camera: IP 129°).
  {
    id: 'open-palm',
    kind: 'extension',
    view: 'palm',
    title: 'Palm to the camera',
    how: still('Hand up, palm toward the camera, fingers up. Thumb straight, resting beside your index finger.'),
    spoken: 'Now hold your hand up with your palm toward the camera, and your thumb straight, resting beside your index finger. Hold still.',
    needs: THUMB_JOINTS,
    alsoReads: [],
    figure: 'thumb-bend',
    pose: 'start',
  },
  {
    id: 'thumb-bend',
    kind: 'flexion',
    view: 'palm',
    flatThumb: true,
    title: 'Bend your thumb',
    how: still('Same position. Slide your thumb across your palm toward your little finger as far as you can, bending at its knuckle and its tip. Keep it flat on your palm.'),
    spoken: 'Slide your thumb across your palm toward your little finger as far as you can, bending at its knuckle and its tip. Keep it flat on your palm. Hold.',
    needs: THUMB_JOINTS,
    alsoReads: [],
    figure: 'thumb-bend',
    pose: 'end',
  },
  // Little-finger side, hand upright: the little finger in front, the ring behind only it.
  {
    id: 'open-little',
    kind: 'extension',
    view: 'little-edge',
    title: 'Little-finger side to the camera',
    how: still('Hand up, little-finger side straight toward the camera. Fingers straight and together.'),
    spoken: 'Turn your hand so your little-finger side faces the camera straight on. Fingers straight and together. Hold still.',
    needs: fingerJoints('little'),
    alsoReads: [],
    figure: 'finger-mp',
    finger: 'little',
    pose: 'start',
  },
  {
    id: 'open-little-turned',
    kind: 'extension',
    view: 'little-edge',
    turned: true,
    title: 'Turn your palm a little',
    how: still('Same position. Turn your palm a little toward the camera so you see all four fingers. Fingers straight and a little apart.'),
    spoken: 'Now turn your palm a little toward the camera, so all four fingers show. Fingers straight and a little apart. Hold still.',
    needs: fingerJoints('ring'),
    alsoReads: [],
    figure: 'finger-open',
    finger: 'ring',
    pose: 'start',
  },
  // A fist: curled on its own the little finger held back (knuckle 35°: the ring wants to follow);
  // from this side it is the nearest finger, so it shows in a fist. (Not for the index: from the thumb
  // side the thumb wraps over it in a fist.)
  {
    ...curl('little', 'little-edge', ''),
    title: 'Make a fist',
    how: still('Turn your little-finger side straight to the camera again. Make a fist: curl all four fingers all the way, bending at the knuckles too, so the fingertips come to your palm.'),
    spoken: 'Turn your little-finger side straight to the camera again. Make a fist: curl all four fingers all the way, bending at the knuckles too, so the fingertips come to your palm. Hold.',
    leanFix: 'Hold your fist upright, not leaning toward the camera',
    figure: 'finger-fist',
  },
  // The same idea from the little side: the ring curls with the middle and index (they move together),
  // the little finger stays straight in front, and the ring is the nearest curled finger.
  {
    ...curl('ring', 'little-edge', ''),
    title: 'Little finger out, curl the rest',
    how: still('Same position. Straighten just your little finger, and keep the other three curled all the way into your palm.'),
    spoken: 'Same position. Straighten just your little finger, and keep the other three curled all the way into your palm. Hold.',
    figure: 'finger-point',
  },
]
