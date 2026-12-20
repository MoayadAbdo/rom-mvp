import type { JointId } from '../movements/joints'
import type { RecordsStore } from './RecordsStore'
import type { ReadingInput, RomType, Session, VisitPlan } from './types'

/**
 * Saves a visit joint by joint, each one as soon as it is done, so leaving the visit (a reload, Back,
 * a closed tab) loses nothing already finished. Saves run one after another; one that fails is tried
 * again when the visit ends.
 */
export class VisitSaver {
  private queue: Promise<void> = Promise.resolve()
  private readonly failed = new Map<JointId, ReadingInput[]>()
  private readonly saved = new Map<JointId, Session>()

  constructor(
    private readonly store: RecordsStore,
    private readonly patientId: string,
    private readonly romType: RomType,
    readonly visit: VisitPlan,
  ) {}

  /** Saves this joint's readings (after any save still running). */
  save(joint: JointId, readings: ReadingInput[]): Promise<void> {
    this.queue = this.queue.then(() => this.write(joint, readings))
    return this.queue
  }

  /** The sessions saved so far. */
  get sessions(): Session[] {
    return [...this.saved.values()]
  }

  /** Waits for the saves and tries failed ones again; gives the last planned joint's session. Throws while a joint isn't saved. */
  async finish(): Promise<Session> {
    await this.queue
    for (const [joint, readings] of [...this.failed]) await this.save(joint, readings)
    const last = this.saved.get(this.visit.joints[this.visit.joints.length - 1])
    if (this.failed.size > 0 || !last) throw new Error('Not every joint is saved yet')
    return last
  }

  private async write(joint: JointId, readings: ReadingInput[]) {
    try {
      const { session } = await this.store.saveSession(this.patientId, { romType: this.romType, joint, notes: '', visit: this.visit }, readings)
      this.failed.delete(joint)
      this.saved.set(joint, session)
    } catch {
      this.failed.set(joint, readings)
    }
  }
}
