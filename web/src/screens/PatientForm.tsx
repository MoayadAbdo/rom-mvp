import { BODY_FIGURES } from '../features/records/bodyArt'
import { useState, type FormEvent } from 'react'
import { go } from '../app/navigation'
import { useRecords } from '../app/RecordsContext'
import { useLoad } from '../app/useLoad'
import { ConfirmInline } from '../components/records/ConfirmInline'
import { FieldChoice } from '../components/records/FieldChoice'
import { href } from '../features/navigation/route'
import { InvalidInputError } from '../features/records/RecordsStore'
import type { AffectedSide, PatientInput } from '../features/records/types'
import { text } from '../text'
import './patientForm.css'

const T = text.patientForm
const SIDES: AffectedSide[] = ['right', 'left', 'both', 'unknown']
const EMPTY: PatientInput = { name: '', fileNumber: '', affectedSide: 'unknown', notes: '', figure: 'woman' }

function Form({ initial, patientId }: { initial: PatientInput; patientId?: string }) {
  const { store } = useRecords()
  const [form, setForm] = useState(initial)
  const [problem, setProblem] = useState<{ field: string; message: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [deleteProblem, setDeleteProblem] = useState<string | null>(null)
  const set = <K extends keyof PatientInput>(key: K, value: PatientInput[K]) => setForm((f) => ({ ...f, [key]: value }))
  const back = () => go(patientId ? { screen: 'patient', patientId } : { screen: 'patients' })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const saved = patientId ? await store.updatePatient(patientId, form) : await store.addPatient(form)
      go({ screen: 'patient', patientId: saved.id })
    } catch (err) {
      setProblem(
        err instanceof InvalidInputError
          ? { field: err.field, message: T.errors[err.problem] }
          : { field: 'form', message: T.errors.failed },
      )
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!patientId) return
    setBusy(true)
    try {
      await store.deletePatient(patientId)
      go({ screen: 'patients' })
    } catch {
      setDeleteProblem(T.deleteFailed)
      setBusy(false)
    }
  }

  const error = (field: string) =>
    problem?.field === field ? (
      <span className="field-error" id={`${field}-error`}>
        {problem.message}
      </span>
    ) : null

  return (
    <main className="page narrow patient-form">
      <a className="back-link no-print" href={patientId ? href({ screen: 'patient', patientId }) : href({ screen: 'patients' })}>
        {patientId ? initial.name : text.app.backToPatients}
      </a>
      <h1 className="title">{patientId ? T.editTitle : T.addTitle}</h1>
      <p className="lead">{T.lead}</p>
      <form className="sheet form" onSubmit={submit} noValidate>
        <label className="field">
          <span className="field-label">{T.name}</span>
          <input
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            maxLength={120}
            required
            aria-invalid={problem?.field === 'name'}
            aria-describedby="name-help name-error"
            autoFocus
          />
          <span className="field-help" id="name-help">
            {T.nameHelp}
          </span>
          {error('name')}
        </label>
        <label className="field">
          <span className="field-label">
            {T.fileNumber} <span className="muted">({T.optional})</span>
          </span>
          <input value={form.fileNumber} onChange={(e) => set('fileNumber', e.target.value)} maxLength={40} className="short" />
          {error('fileNumber')}
        </label>
        <FieldChoice
          legend={T.affectedSide}
          name="side"
          value={form.affectedSide}
          onChange={(side) => set('affectedSide', side)}
          options={SIDES.map((side) => ({ value: side, label: text.sides[side] }))}
          help={error('affectedSide')}
        />
        <FieldChoice
          legend={T.figure}
          name="figure"
          value={form.figure ?? 'woman'}
          onChange={(figure) => set('figure', figure)}
          options={BODY_FIGURES.map((figure) => ({ value: figure, label: T.figures[figure] }))}
        />
        <label className="field">
          <span className="field-label">
            {T.notes} <span className="muted">({T.optional})</span>
          </span>
          <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} maxLength={2000} rows={4} aria-describedby="notes-help" />
          <span className="field-help" id="notes-help">
            {T.notesHelp}
          </span>
          {error('notes')}
        </label>
        {error('form')}
        <div className="actions">
          <button className="button primary" disabled={busy}>
            {T.save}
          </button>
          <button type="button" className="button" onClick={back}>
            {T.cancel}
          </button>
          {patientId && !asking && (
            <button type="button" className="button quiet danger-text push-end" onClick={() => setAsking(true)}>
              {T.delete}
            </button>
          )}
        </div>
        {patientId && asking && (
          <ConfirmInline
            title={T.deleteAsk(initial.name)}
            what={T.deleteWhat}
            keepLabel={T.keep}
            confirmLabel={T.delete}
            onKeep={() => {
              setAsking(false)
              setDeleteProblem(null)
            }}
            onConfirm={remove}
            busy={busy}
            problem={deleteProblem}
          />
        )}
      </form>
    </main>
  )
}

export function NewPatient() {
  return <Form initial={EMPTY} />
}

export function EditPatient({ patientId }: { patientId: string }) {
  const { store } = useRecords()
  const { data, error } = useLoad(() => store.getPatient(patientId), patientId)
  if (error) return <p className="page error">{text.app.loadFailed}</p>
  if (data === undefined) return <p className="page muted">{text.app.loading}</p>
  if (data === null) return <p className="page">{text.app.notFound}</p>
  const { name, fileNumber, affectedSide, notes, figure } = data
  return <Form initial={{ name, fileNumber, affectedSide, notes, figure: figure ?? 'woman' }} patientId={patientId} />
}
