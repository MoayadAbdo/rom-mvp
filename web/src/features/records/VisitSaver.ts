import type { JointId } from '../movements/joints'
import type { RecordsStore } from './RecordsStore'
import type { ReadingInput, RomType, Session, VisitPlan } from './types'
import { visitToContinue } from './visits'

/** A joint's readings with the ROM type and visit they were measured in. */
interface JointSave {
  joint: JointId
  romType: RomType
  visit: VisitPlan
  readings: ReadingInput[]
}

const keyOf = (visit: VisitPlan, joint: JointId) => `${visit.id} ${joint}`

/**
 * Saves a visit joint by joint, each one as soon as it is done, so leaving the visit (a reload, Back,
 * a closed tab) loses nothing already finished. One saver lasts the whole New visit screen, across
 * Stop and Start, so a save that failed is kept and tried again. Saves run one after another.
 */
export class VisitSaver {
  private queue: Promise<void> = Promise.resolve()
  private readonly failed = new Map<string, JointSave>()
  private readonly saved = new Map<string, Session>()
  private current: { romType: RomType; visit: VisitPlan } | null = null

  constructor(
    private readonly store: RecordsStore,
    private readonly patientId: string,
    /** The patient's sessions saved before this screen opened. */
    private readonly earlier: Session[],
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  /**
   * Measuring starts, or starts again after Stop. With the same ROM type it is the same visit, now with
   * these joints; otherwise today's unfinished visit of that type is carried on, or a new one begins.
   */
  start(romType: RomType, joints: JointId[], today: string): VisitPlan {
    const id =
      this.current?.romType === romType
        ? this.current.visit.id
        : (visitToContinue([...this.earlier, ...this.sessions], romType, today) ?? this.newId())
    this.current = { romType, visit: { id, joints } }
    return this.current.visit
  }

  /** Saves this joint's readings in the visit being measured (after any save still running). */
  save(joint: JointId, readings: ReadingInput[]): Promise<void> {
    if (!this.current) throw new Error('Measuring has not started')
    const item = { joint, ...this.current, readings }
    this.queue = this.queue.then(() => this.write(item))
    return this.queue
  }

  /** The sessions saved so far. */
  get sessions(): Session[] {
    return [...this.saved.values()]
  }

  /** Waits for the saves and tries failed ones again. True once nothing is left unsaved. */
  async retry(): Promise<boolean> {
    this.queue = this.queue.then(async () => {
      for (const item of [...this.failed.values()]) await this.write(item)
    })
    await this.queue
    return this.failed.size === 0
  }

  /** Saves what is left; gives the last planned joint's session. Throws while a joint isn't saved. */
  async finish(): Promise<Session> {
    const all = await this.retry()
    const visit = this.current?.visit
    const last = visit && this.saved.get(keyOf(visit, visit.joints[visit.joints.length - 1]))
    if (!all || !last) throw new Error('Not every joint is saved yet')
    return last
  }

  private async write(item: JointSave) {
    const key = keyOf(item.visit, item.joint)
    try {
      const { session } = await this.store.saveSession(this.patientId, { romType: item.romType, joint: item.joint, notes: '', visit: item.visit }, item.readings)
      this.failed.delete(key)
      this.saved.set(key, session)
    } catch {
      this.failed.set(key, item)
    }
  }
}
