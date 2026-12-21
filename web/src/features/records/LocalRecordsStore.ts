import { BODY_FIGURES, type BodyFigure } from './bodyArt'
import { JOINTS } from '../movements/joints'
import { MOVEMENT_ORDER } from '../movements/catalog'
import type { RecordsBackend } from './backend'
import { suggestedFlag } from './limitation'
import { InvalidInputError, NotFoundError, type RecordsStore } from './RecordsStore'
import {
  ROM_TYPES,
  type Measurement,
  type MeasurementChange,
  type Patient,
  type PatientInput,
  type ReadingInput,
  type SavedSession,
  type Session,
  type SessionInput,
  type Therapist,
  type VisitPlan,
} from './types'

export interface StoreDeps {
  now(): Date
  newId(): string
}

const LIMITS = { name: 120, fileNumber: 40, notes: 2000, note: 500 }
const SIDES = ['left', 'right', 'both', 'unknown']

function text(value: unknown, field: keyof typeof LIMITS, required = false): string {
  const clean = typeof value === 'string' ? value.trim() : ''
  if (required && !clean) throw new InvalidInputError(field, 'required')
  if (clean.length > LIMITS[field]) throw new InvalidInputError(field, 'tooLong')
  return clean
}

function cleanPatient(input: PatientInput): PatientInput {
  if (!SIDES.includes(input.affectedSide)) throw new InvalidInputError('affectedSide', 'notAllowed')
  return {
    name: text(input.name, 'name', true),
    fileNumber: text(input.fileNumber, 'fileNumber'),
    affectedSide: input.affectedSide,
    notes: text(input.notes, 'notes'),
    ...(input.figure === undefined ? {} : { figure: figureChoice(input.figure) }),
  }
}

function figureChoice(figure: unknown): BodyFigure {
  if (!BODY_FIGURES.includes(figure as BodyFigure)) throw new InvalidInputError('figure', 'notAllowed')
  return figure as BodyFigure
}

const finite = (v: number | null) => (v === null || Number.isFinite(v) ? v : null)

const VISIT_ID_MAX = 64

/** The visit a session belongs to: a short id and known joints, this session's among them. */
function cleanVisit(visit: VisitPlan, joint: Session['joint']): VisitPlan {
  const known = (j: unknown) => JOINTS.some((k) => k.id === j)
  const ok =
    !!visit && typeof visit === 'object' &&
    typeof visit.id === 'string' && visit.id.length > 0 && visit.id.length <= VISIT_ID_MAX &&
    Array.isArray(visit.joints) && visit.joints.every(known) && visit.joints.includes(joint)
  if (!ok) throw new InvalidInputError('visit', 'notAllowed')
  return { id: visit.id, joints: [...new Set(visit.joints)] }
}

/**
 * The records rules, on top of any backend: every row carries the therapist's id, every read and
 * change compares it with the signed-in therapist (given by the sign-in, not by the screens).
 */
export class LocalRecordsStore implements RecordsStore {
  constructor(
    private readonly backend: RecordsBackend,
    readonly therapist: Therapist,
    private readonly deps: StoreDeps = { now: () => new Date(), newId: () => crypto.randomUUID() },
  ) {}

  private mine<T extends { ownerId: string }>(row: T | undefined): T | null {
    return row && row.ownerId === this.therapist.id ? row : null
  }

  private async ownPatient(id: string): Promise<Patient> {
    const patient = this.mine(await this.backend.get('patients', id))
    if (!patient) throw new NotFoundError('Patient')
    return patient
  }

  async listPatients(): Promise<Patient[]> {
    const rows = await this.backend.find('patients', 'ownerId', this.therapist.id)
    return rows.sort((a, b) => a.name.localeCompare(b.name))
  }

  async getPatient(id: string): Promise<Patient | null> {
    return this.mine(await this.backend.get('patients', id))
  }

  async addPatient(input: PatientInput): Promise<Patient> {
    const at = this.deps.now().toISOString()
    const patient: Patient = {
      ...cleanPatient(input),
      id: this.deps.newId(),
      ownerId: this.therapist.id,
      createdAt: at,
      updatedAt: at,
      lastSessionAt: null,
    }
    await this.backend.write([{ put: 'patients', row: patient }])
    return patient
  }

  async updatePatient(id: string, input: PatientInput): Promise<Patient> {
    const patient = { ...(await this.ownPatient(id)), ...cleanPatient(input), updatedAt: this.deps.now().toISOString() }
    await this.backend.write([{ put: 'patients', row: patient }])
    return patient
  }

  async deletePatient(id: string): Promise<void> {
    await this.ownPatient(id)
    const sessions = await this.listSessions(id)
    const measurements = await this.listMeasurements(id)
    await this.backend.write([
      ...measurements.map((m) => ({ delete: 'measurements' as const, id: m.id })),
      ...sessions.map((s) => ({ delete: 'sessions' as const, id: s.id })),
      { delete: 'patients', id },
    ])
  }

  async listSessions(patientId: string): Promise<Session[]> {
    await this.ownPatient(patientId)
    const rows = await this.backend.find('sessions', 'patientId', patientId)
    return rows.filter((s) => s.ownerId === this.therapist.id).sort((a, b) => b.takenAt.localeCompare(a.takenAt))
  }

  async listMeasurements(patientId: string): Promise<Measurement[]> {
    await this.ownPatient(patientId)
    const rows = await this.backend.find('measurements', 'patientId', patientId)
    const order = (m: Measurement) => MOVEMENT_ORDER.indexOf(m.movement)
    return rows
      .filter((m) => m.ownerId === this.therapist.id)
      .sort((a, b) => a.takenAt.localeCompare(b.takenAt) || order(a) - order(b) || a.side.localeCompare(b.side))
  }

  async saveSession(patientId: string, input: SessionInput, readings: ReadingInput[]): Promise<SavedSession> {
    const patient = await this.ownPatient(patientId)
    if (!ROM_TYPES.includes(input.romType)) throw new InvalidInputError('romType', 'notAllowed')
    const joint = JOINTS.find((j) => j.id === input.joint)
    if (!joint) throw new InvalidInputError('joint', 'notAllowed')
    if (readings.some((r) => !joint.movements.includes(r.movement))) throw new InvalidInputError('movement', 'notAllowed')
    const visit = input.visit === undefined ? undefined : await this.visitAsSaved(patientId, cleanVisit(input.visit, input.joint), input.joint)
    const takenAt = this.deps.now().toISOString()
    const session: Session = {
      id: this.deps.newId(),
      ownerId: this.therapist.id,
      patientId,
      romType: input.romType,
      joint: input.joint,
      takenAt,
      notes: text(input.notes, 'notes'),
      ...(visit ? { visit: visit.plan } : {}),
    }
    const measurements = readings
      .map((r) => ({ ...r, start: finite(r.start), end: finite(r.end) }))
      .filter((r) => r.start !== null || r.end !== null)
      .map<Measurement>((r) => ({
        ...r,
        id: this.deps.newId(),
        ownerId: this.therapist.id,
        patientId,
        sessionId: session.id,
        takenAt,
        romType: input.romType,
        limited: suggestedFlag(r, r.normal),
        limitSetBy: 'app',
        note: '',
      }))
    await this.backend.write([
      { put: 'sessions', row: session },
      ...(visit?.earlier ?? []).map((row) => ({ put: 'sessions' as const, row })),
      ...measurements.map((row) => ({ put: 'measurements' as const, row })),
      { put: 'patients', row: { ...patient, lastSessionAt: takenAt } },
    ])
    return { session, measurements }
  }

  /**
   * The visit as the new session keeps it: finished once this joint completes the plan. Then the
   * visit's earlier sessions are marked finished too, so deleting any one joint later changes nothing.
   */
  private async visitAsSaved(patientId: string, plan: VisitPlan, joint: Session['joint']) {
    const own = (await this.listSessions(patientId)).filter((s) => s.visit?.id === plan.id)
    const done = new Set([joint, ...own.map((s) => s.joint)])
    const finished = plan.joints.every((j) => done.has(j))
    const earlier = finished ? own.filter((s) => !s.visit!.finished).map((s) => ({ ...s, visit: { ...s.visit!, finished } })) : []
    return { plan: { ...plan, finished }, earlier }
  }

  async updateMeasurement(id: string, change: MeasurementChange): Promise<Measurement> {
    const current = this.mine(await this.backend.get('measurements', id))
    if (!current) throw new NotFoundError('Measurement')
    const next: Measurement = { ...current }
    if ('limited' in change) {
      next.limited = change.limited ?? null
      next.limitSetBy = 'therapist'
    }
    if ('note' in change) next.note = text(change.note, 'note')
    await this.backend.write([{ put: 'measurements', row: next }])
    return next
  }

  async updateSessionNotes(id: string, notes: string): Promise<Session> {
    const session = this.mine(await this.backend.get('sessions', id))
    if (!session) throw new NotFoundError('Session')
    const next = { ...session, notes: text(notes, 'notes') }
    await this.backend.write([{ put: 'sessions', row: next }])
    return next
  }

  async deleteSession(id: string): Promise<void> {
    const session = this.mine(await this.backend.get('sessions', id))
    if (!session) throw new NotFoundError('Session')
    const measurements = await this.backend.find('measurements', 'sessionId', id)
    const rest = (await this.listSessions(session.patientId)).filter((s) => s.id !== id)
    const patient = await this.ownPatient(session.patientId)
    await this.backend.write([
      ...measurements.map((m) => ({ delete: 'measurements' as const, id: m.id })),
      { delete: 'sessions', id },
      { put: 'patients', row: { ...patient, lastSessionAt: rest[0]?.takenAt ?? null } },
    ])
  }
}
