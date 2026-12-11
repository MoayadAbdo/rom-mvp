import { useRef, useState } from 'react'
import type { Side } from '../features/body/side'
import type { MovementId } from '../features/movements/types'
import type { ReadingInput } from '../features/records/types'

/** A patient's session as chosen before measuring: these movements, these arms, in order. */
export interface MeasurePlan {
  movements: MovementId[]
  arms: Side[]
  /** Who and what, shown above the camera, e.g. "Rana Example, AROM". */
  title: string
  /** Whose visit and where this joint's movements sit in it, for the bar over the camera. */
  visit?: { patientName: string; fileNumber: string; offset: number; total: number }
  onFinish(readings: ReadingInput[]): void
  onStop(): void
}

/** Steps through the plan's movements, keeping each movement's readings until the end. */
export function usePlanSteps(plan: MeasurePlan | undefined) {
  const [index, setIndex] = useState(0)
  const kept = useRef(new Map<MovementId, ReadingInput[]>())
  if (!plan) return null
  const last = index === plan.movements.length - 1
  return {
    plan,
    movement: plan.movements[index],
    index,
    total: plan.movements.length,
    next: last ? null : plan.movements[index + 1],
    /** True once any movement's readings are kept, so stopping would lose them. */
    hasReadings: () => kept.current.size > 0,
    /** Keeps this movement's readings (a new try replaces them), then moves on or finishes. */
    keep(readings: ReadingInput[]) {
      kept.current.set(plan.movements[index], readings)
      if (last) plan.onFinish([...kept.current.values()].flat())
      else setIndex(index + 1)
    },
  }
}

export type PlanSteps = NonNullable<ReturnType<typeof usePlanSteps>>
