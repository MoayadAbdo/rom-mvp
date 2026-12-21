import { ModelSlot } from '../ModelSlot'
import type { HandFinder, HandModel } from './HandModel'

export type HandModels = { hand: HandModel; finder: HandFinder; dispose(): void }

/** The page's hand model, one at a time: going from wrist (RTMPose) to fingers (MediaPipe) closes the other. */
export const handModel = new ModelSlot<HandModels>()
/** The side-by-side screen runs both hand models at once: its second one has a slot of its own. */
export const secondHandModel = new ModelSlot<HandModels>()
