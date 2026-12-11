import type { BodyPoints } from './bodyJoints'

/** Which body picture a patient's map shows; chosen on the patient form. */
export type BodyFigure = 'woman' | 'man'
export const BODY_FIGURES: BodyFigure[] = ['woman', 'man']

interface FigureArt {
  src: string
  small: string
  aspect: number
  points: BodyPoints
}

/**
 * Realistic front-view pictures (Microsoft Rocketbox avatars, MIT; posed in the anatomical position
 * and rendered for this app; public/bodies/CREDITS.md). Joint points come from the avatar's
 * skeleton, as fractions of the picture; the person's right side is on the viewer's left.
 */
const FIGURES: Record<BodyFigure, FigureArt> = {
  woman: {
    src: 'bodies/woman-cardigan-front.png',
    small: 'bodies/woman-cardigan-front-160.png',
    aspect: 387 / 900,
    points: {
      'right.shoulder': [0.2815, 0.2171],
      'right.elbow': [0.2307, 0.3549],
      'right.forearm': [0.1855, 0.4181],
      'right.wrist': [0.1402, 0.4814],
      'right.hand': [0.115, 0.5245],
      'left.shoulder': [0.7185, 0.2171],
      'left.elbow': [0.7693, 0.3549],
      'left.forearm': [0.8145, 0.4181],
      'left.wrist': [0.8598, 0.4814],
      'left.hand': [0.885, 0.5245],
    },
  },
  man: {
    src: 'bodies/man-shirt-front.png',
    small: 'bodies/man-shirt-front-160.png',
    aspect: 420 / 900,
    points: {
      'right.shoulder': [0.265, 0.2298],
      'right.elbow': [0.2144, 0.3787],
      'right.forearm': [0.1695, 0.4468],
      'right.wrist': [0.1244, 0.5151],
      'right.hand': [0.1003, 0.5548],
      'left.shoulder': [0.735, 0.2298],
      'left.elbow': [0.7856, 0.3787],
      'left.forearm': [0.8305, 0.4468],
      'left.wrist': [0.8756, 0.5151],
      'left.hand': [0.8997, 0.5548],
    },
  },
}

/** A smooth silhouette of the same picture: the same outline and joint points, filled with a colour fade. */
export type BodySilhouette = 'sage' | 'navy' | 'slate' | 'deep' | 'sky' | 'teal'

/** The picture to draw: the small one for list marks, or its silhouette. Paths are under the app's base address. */
export function figureArt(figure: BodyFigure, small: boolean, base: string, silhouette: BodySilhouette | null = null) {
  const f = FIGURES[figure]
  const file = small ? f.small : f.src
  const src = silhouette ? file.replace('bodies/', 'bodies/silhouettes/').replace('-front', `-${silhouette}`) : file
  return { src: `${base}${src}`, points: f.points, aspect: f.aspect }
}

/** Old records have no choice yet: the woman in the long cardigan, the most modest of the pictures. */
export const figureOf = (patient: { figure?: BodyFigure } | null | undefined): BodyFigure => patient?.figure ?? 'woman'
