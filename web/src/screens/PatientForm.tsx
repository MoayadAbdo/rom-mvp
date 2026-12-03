import { useState, type FormEvent } from 'react'
import { go } from '../app/navigation'
import { useRecords } from '../app/RecordsContext'
import { useLoad } from '../app/useLoad'
import { InvalidInputError } from '../features/records/RecordsStore'
import type { AffectedSide, PatientInput } from '../features/records/types'
import { text } from '../text'

const T = text.patientForm
const SIDES: AffectedSide[] = ['left', 'right', 'both', 'unknown']
const EMPTY: PatientInput = { name: '', fileNumber: '', affectedSide: 'unknown', notes: '' }

function Form({ initial, patientId }: { initial: PatientInput; patientId?: string }) {
  const { store } = useRecords()
  const [form, setForm] = useState(initial)
  const [problem, setProblem] = useState<{ field: string; message: string } | null>(null)
  const [busy, setBusy] = useState(false)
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
    if (!patientId || !confirm(T.deleteConfirm(form.name))) return
    await store.deletePatient(patientId)
    go({ screen: 'patients' })
  }

  const error = (field: string) =>
    problem?.field === field ? (
      <span className="field-error" id={`${field}-error`}>
        {problem.message}
      </span>
    ) : null

  return (
    <main className="page narrow">
      <a className="back-link no-print" href={patientId ? `#/patients/${encodeURIComponent(patientId)}` : '#/patients'}>
        {patientId ? initial.name : text.app.backToPatients}
      </a>
      <h1 className="title">{patientId ? T.editTitle : T.addTitle}</h1>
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
        <fieldset className="field">
          <legend className="field-label">{T.affectedSide}</legend>
          <div className="segmented">
            {SIDES.map((side) => (
              <label key={side}>
                <input type="radio" name="side" checked={form.affectedSide === side} onChange={() => set('affectedSide', side)} />
                <span>{text.sides[side]}</span>
              </label>
            ))}
          </div>
        </fieldset>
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
          {patientId && (
            <button type="button" className="button danger push-end" onClick={remove}>
              {T.delete}
            </button>
          )}
        </div>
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
  const { name, fileNumber, affectedSide, notes } = data
  return <Form initial={{ name, fileNumber, affectedSide, notes }} patientId={patientId} />
}
