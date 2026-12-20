import { BodyFigureContext } from '../components/records/bodyFigureContext'
import { figureOf } from '../features/records/bodyArt'
import { useState } from 'react'
import { BodyMap } from '../components/records/BodyMap'
import { FieldChoice } from '../components/records/FieldChoice'
import { MovementPicker, type PickGroup } from '../components/records/MovementPicker'
import type { Side } from '../features/body/side'
import { JOINTS, jointById, offered, type JointId } from '../features/movements/joints'
import type { MovementId } from '../features/movements/types'
import { pickedAt } from '../features/records/bodyStatus'
import { BODY_JOINTS, JOINTS_AT, type BodyJoint, type BodyPoint, type JointStatus } from '../features/records/bodyJoints'
import { armOrder, type SidesChoice } from '../features/records/sessionPlan'
import { ROM_TYPES, type Measurement, type Patient, type Session } from '../features/records/types'
import { inFormOrder, jointsOf, lastVisit, repeatVisit, type VisitChoice } from '../features/records/visits'
import { formatDate, formatShortDate, text } from '../text'
import './newVisit.css'

const T = text.sessionStart
const SIDE_CHOICES: SidesChoice[] = ['right', 'left', 'both']

interface Props {
  patient: Patient
  sessions: Session[]
  measurements: Measurement[]
  therapist: string
  initial: VisitChoice
  onStart: (choice: VisitChoice) => void
  onSignOut: () => void
}

/** Every joint with movements to measure, in the recording form's order; the hand test has its own entry. */
const GROUPS: PickGroup[] = JOINTS.filter((j) => !j.screen)
  .map((joint) => ({ joint, movements: offered(joint, location.search) }))
  .filter((g) => g.movements.length > 0)

const groupsAt = (point: BodyJoint) => GROUPS.filter((g) => JOINTS_AT[point].includes(g.joint.id))
const sidesOf = (sides: SidesChoice): Side[] => (sides === 'both' ? ['right', 'left'] : [sides])

/** "Started without a joint" links (?joint=hand) open the hand test on its own screen (on the same page), then come back here. */
function handTestHref() {
  const q = new URLSearchParams(location.search)
  q.set('joint', 'hand')
  return `${location.pathname}?${q}${location.hash}`
}

/**
 * Before measuring: tap joints on the body or tick movements in the list, then type and side. The
 * date and the therapist fill themselves in. The camera is still off.
 */
export function ChooseSession({ patient, sessions, measurements, therapist, initial, onStart, onSignOut }: Props) {
  const [choice, setChoice] = useState(initial)
  const [open, setOpen] = useState<Set<JointId>>(() => new Set(jointsOf(initial.movements).map((g) => g.joint)))
  const [lit, setLit] = useState<Set<JointId>>(new Set())
  const [selected, setSelected] = useState<BodyPoint | null>(null)
  const [changing, setChanging] = useState(false)
  const [repeated, setRepeated] = useState<string | null>(null)
  const set = (change: Partial<VisitChoice>) => setChoice((c) => ({ ...c, ...change }))

  const picked = inFormOrder(choice.movements.filter((m) => GROUPS.some((g) => g.movements.includes(m))))
  const sides = sidesOf(choice.sides)
  const plan = jointsOf(picked)
  const counts = pickedAt(picked, sides)
  const status: Partial<Record<BodyPoint, JointStatus>> = {}
  const notes: Partial<Record<BodyPoint, string>> = {}
  for (const side of sides) {
    for (const joint of BODY_JOINTS) {
      const point: BodyPoint = `${side}.${joint}`
      status[point] = counts[point] ? 'picked' : 'add'
      if (counts[point]) notes[point] = T.picked(counts[point]!)
    }
  }
  const last = lastVisit(sessions)
  const repeat = repeatVisit(sessions, measurements)
  const order = armOrder('both', patient.affectedSide)
  const now = new Date().toISOString()

  const toggle = (m: MovementId, on: boolean) => {
    setLit(new Set())
    set({ movements: on ? inFormOrder([...picked, m]) : picked.filter((p) => p !== m) })
  }
  const openGroup = (joint: JointId) =>
    setOpen((o) => {
      const next = new Set(o)
      if (next.has(joint)) next.delete(joint)
      else next.add(joint)
      return next
    })

  /** Tapping a joint adds all its movements (tapping again takes them off); the hand opens its choices. */
  const pickPoint = (point: BodyPoint) => {
    const joint = point.split('.')[1] as BodyJoint
    const here = groupsAt(joint)
    const ids = here.map((g) => g.joint.id)
    const movements = here.flatMap((g) => g.movements)
    const showGroups = (list: JointId[]) => {
      setOpen((o) => new Set([...o, ...list]))
      setLit(new Set(list))
      requestAnimationFrame(() => document.getElementById(`pick-${list[0]}`)?.scrollIntoView({ block: 'nearest' }))
    }
    if (joint === 'hand') {
      setSelected(point)
      showGroups([...ids, 'hand'])
    } else if (movements.some((m) => picked.includes(m))) {
      set({ movements: picked.filter((m) => !movements.includes(m)) })
      setSelected(null)
      setLit(new Set())
    } else {
      set({ movements: inFormOrder([...picked, ...movements]) })
      setSelected(point)
      showGroups(ids)
    }
  }

  const repeatLast = () => {
    if (!repeat) return
    setChoice(repeat)
    setOpen(new Set(jointsOf(repeat.movements).map((g) => g.joint)))
    setLit(new Set())
    setSelected(null)
    setRepeated(T.repeated(formatShortDate(last[0].takenAt)))
  }

  const typeHelp = (
    <>
      {text.romTypes[choice.romType].help}
      {choice.romType !== 'AROM' && ` ${T.handsNote}`}
    </>
  )
  const sideHelp =
    choice.sides === 'both' && (patient.affectedSide === 'left' || patient.affectedSide === 'right') ? T.bothOrder(text.sides[order[0]]) : undefined

  return (
    <BodyFigureContext.Provider value={figureOf(patient)}>
    <main className="page visit">
      <a className="back-link" href={`#/patients/${encodeURIComponent(patient.id)}`}>
        {patient.name}
      </a>
      <h1 className="title">{T.title(patient.name)}</h1>
      <p className="visit-filled">
        {T.filledIn(formatDate(now), therapist)}{' '}
        <button type="button" className="link-button" aria-expanded={changing} aria-controls="visit-change" onClick={() => setChanging((c) => !c)}>
          {changing ? T.changeDone : T.change}
        </button>
      </p>
      {changing && (
        <div className="note-box visit-change" id="visit-change">
          <p>{T.changeDate}</p>
          <p>{T.changeTherapist(therapist)}</p>
          <button type="button" className="button small" onClick={onSignOut}>
            {text.app.signOut}
          </button>
        </div>
      )}

      <div className="visit-main">
        <section className="visit-list" aria-labelledby="visit-what">
          <h2 id="visit-what" className="visually-hidden">
            {T.movements}
          </h2>
          <p className="field-help visit-help">{T.pickHelp}</p>
          <MovementPicker
            groups={GROUPS}
            picked={picked}
            open={open}
            lit={lit}
            sides={sides}
            sidesWord={T.sideWords[choice.sides]}
            romType={choice.romType}
            measurements={measurements}
            today={formatShortDate(now)}
            onToggle={toggle}
            onOpen={openGroup}
            handTestHref={handTestHref()}
          />
        </section>

        <aside className="visit-side">
          <div className="visit-body" role="group" aria-label={T.body}>
            <BodyMap status={status} notes={notes} selected={selected} onPick={pickPoint} view="upper" />
          </div>
          <div className="visit-options">
            <FieldChoice
              legend={T.romType}
              name="rom-type"
              value={choice.romType}
              onChange={(romType) => set({ romType })}
              options={ROM_TYPES.map((t) => ({ value: t, label: text.romTypes[t].long }))}
              help={typeHelp}
            />
            <FieldChoice
              legend={T.sides}
              name="sides"
              value={choice.sides}
              onChange={(s) => set({ sides: s })}
              options={SIDE_CHOICES.map((s) => ({ value: s, label: text.sides[s] }))}
              help={sideHelp}
            />
          </div>
          <div className="visit-go">
            <p className="visit-plan" aria-live="polite">
              {picked.length > 0 ? (
                <>
                  <b>{T.plan(picked.length, T.sideWords[choice.sides])}</b>{' '}
                  {plan.length > 1 && <span className="muted">{T.planJoints(plan.map((g) => jointById(g.joint)?.name).join(', '))}</span>}
                </>
              ) : (
                <span className="muted">{T.pickMovement}</span>
              )}
            </p>
            {repeated && (
              <p className="saved" role="status">
                {repeated}
              </p>
            )}
            <div className="actions">
              {repeat && (
                <button type="button" className="button" onClick={repeatLast}>
                  {T.repeat}
                </button>
              )}
              <button
                type="button"
                className="button primary"
                disabled={picked.length === 0}
                onClick={() => onStart({ ...choice, movements: picked })}
              >
                {T.begin}
              </button>
            </div>
            <p className="field-help">{T.cameraNote}</p>
          </div>
        </aside>
      </div>
    </main>
    </BodyFigureContext.Provider>
  )
}
