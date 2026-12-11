import { createContext } from 'react'
import type { BodyFigure } from '../../features/records/bodyArt'

/** The body picture for the patient on screen, so every map on a patient's page shows the same person. */
export const BodyFigureContext = createContext<BodyFigure>('woman')
