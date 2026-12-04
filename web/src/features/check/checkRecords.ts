import type { Side } from '../body/side'
import type { Pose } from '../movements/types'
import { agreement, icc21, type Agreement } from './agreement'

/** One app reading with the reference (goniometer) reading taken at the same moment. */
export interface CheckRecord {
  id: string
  /** ISO date and time. */
  time: string
  /** Who was measured: initials or a code, never a full name (it stays on this device). */
  person: string
  movement: string
  movementName: string
  /** Wrist setup, when the movement has one. */
  setup?: string
  arm: Side
  pose: Pose
  model: string
  app: number
  reference: number
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const KEY = 'rom-check-v1'

export function loadRecords(store: Store): CheckRecord[] {
  try {
    const parsed = JSON.parse(store.getItem(KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export const saveRecords = (store: Store, records: CheckRecord[]) => store.setItem(KEY, JSON.stringify(records))
export const clearRecords = (store: Store) => store.removeItem(KEY)

export interface MovementAccuracy {
  movement: string
  movementName: string
  /** App vs reference, every reading. */
  all: Agreement
  /** App vs reference, end poses only (the range a therapist reports). */
  end: Agreement | null
  /** Same person, arm and pose measured twice: ICC of the app's two readings, and of the reference's. */
  repeats: { pairs: number; app: number | null; reference: number | null }
}

/** Accuracy per movement, in the order movements first appear. */
export function accuracyByMovement(records: CheckRecord[]): MovementAccuracy[] {
  const byMovement = new Map<string, CheckRecord[]>()
  for (const r of records) byMovement.set(r.movement, [...(byMovement.get(r.movement) ?? []), r])
  return [...byMovement.entries()].map(([movement, list]) => {
    const ends = list.filter((r) => r.pose === 'end')
    return {
      movement,
      movementName: list[0].movementName,
      all: agreement(list)!,
      end: agreement(ends),
      repeats: repeatability(list),
    }
  })
}

/** First two readings of each person + arm + pose, in time order. */
function repeatability(list: CheckRecord[]) {
  const groups = new Map<string, CheckRecord[]>()
  for (const r of [...list].sort((a, b) => a.time.localeCompare(b.time))) {
    const key = `${r.person.trim().toLowerCase()}|${r.arm}|${r.pose}`
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  const twice = [...groups.values()].filter((g) => g.length >= 2).map((g) => g.slice(0, 2))
  return {
    pairs: twice.length,
    app: icc21(twice.map((g) => g.map((r) => r.app))),
    reference: icc21(twice.map((g) => g.map((r) => r.reference))),
  }
}

const HEADER = ['time', 'person', 'movement', 'setup', 'arm', 'pose', 'model', 'app_angle', 'reference_angle', 'error']

/** One row per reading pair; error = app − reference. */
export function toCsv(records: CheckRecord[]): string {
  const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  const rows = records.map((r) =>
    [r.time, r.person, r.movement, r.setup ?? '', r.arm, r.pose, r.model, r.app.toFixed(1), r.reference.toFixed(1), (r.app - r.reference).toFixed(1)]
      .map(cell)
      .join(','),
  )
  return [HEADER.join(','), ...rows].join('\n') + '\n'
}
