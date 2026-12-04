import { accuracyByMovement, toCsv, type CheckRecord } from '../../features/check/checkRecords'
import type { Agreement } from '../../features/check/agreement'

interface Props {
  records: CheckRecord[]
  onRemove: (id: string) => void
  onClear: () => void
  onClose: () => void
}

const deg = (v: number) => `${v.toFixed(1)}°`
const signed = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`
const pct = (v: number) => `${Math.round(100 * v)}%`
const icc = (v: number | null) => (v === null ? '–' : v.toFixed(2))

function download(records: CheckRecord[]) {
  const url = URL.createObjectURL(new Blob([toCsv(records)], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `rom-check-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function Row({ title, a }: { title: string; a: Agreement }) {
  return (
    <tr>
      <th>{title}</th>
      <td>{a.count}</td>
      <td>{deg(a.meanError)}</td>
      <td className={a.within9 >= 0.95 ? 'pass' : ''}>{pct(a.within9)}</td>
      <td>{signed(a.bias)}</td>
      <td>{a.limits ? `${signed(a.limits[0])} to ${signed(a.limits[1])}` : '–'}</td>
      <td className={a.icc !== null && a.icc > 0.75 ? 'pass' : ''}>{icc(a.icc)}</td>
    </tr>
  )
}

/**
 * Check mode results: how close the app is to the goniometer (target: under 9°) and how well
 * repeated measurements agree (target: ICC above 0.75), per movement.
 */
export function AccuracyPanel({ records, onRemove, onClear, onClose }: Props) {
  const rows = accuracyByMovement(records)
  return (
    <section className="accuracy">
      <h2>Accuracy so far</h2>
      <p className="hint">
        App against the goniometer, from the reference readings saved on this device. Targets: under 9° and ICC above 0.75.
      </p>
      {rows.length === 0 ? (
        <p>No reference readings yet. Measure, then type the goniometer reading under the results.</p>
      ) : (
        <>
          <table className="accuracy-table">
            <thead>
              <tr><th></th><th>Readings</th><th>Average error</th><th>Within 9°</th><th>App reads</th><th>95% of errors</th><th>ICC</th></tr>
            </thead>
            <tbody>
              {rows.flatMap((m) => [
                <Row key={`${m.movement}-all`} title={`${m.movementName}, all`} a={m.all} />,
                ...(m.end && m.end.count !== m.all.count ? [<Row key={`${m.movement}-end`} title={`${m.movementName}, end poses`} a={m.end} />] : []),
              ])}
            </tbody>
          </table>
          <h3>Repeated measurements</h3>
          <table className="accuracy-table">
            <thead>
              <tr><th></th><th>People measured twice</th><th>ICC, app</th><th>ICC, goniometer</th></tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.movement}>
                  <th>{m.movementName}</th>
                  <td>{m.repeats.pairs}</td>
                  <td className={m.repeats.app !== null && m.repeats.app > 0.75 ? 'pass' : ''}>{icc(m.repeats.app)}</td>
                  <td>{icc(m.repeats.reference)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint">ICC needs at least 2 people (the more, the better: about 15 or more for a trustworthy number).</p>
          <div className="accuracy-actions">
            <button className="quiet" onClick={() => download(records)}>Download CSV</button>
            <button
              className="quiet"
              onClick={() => {
                if (confirm(`Delete all ${records.length} reference readings on this device?`)) onClear()
              }}
            >
              Delete all
            </button>
          </div>
          <details>
            <summary>All {records.length} readings</summary>
            <ul className="reading-list">
              {[...records].reverse().map((r) => (
                <li key={r.id}>
                  {r.time.slice(0, 16).replace('T', ' ')}, {r.person}, {r.movementName}, {r.arm} arm {r.pose}: app {r.app.toFixed(0)}°, goniometer{' '}
                  {r.reference.toFixed(0)}°
                  <button className="link" onClick={() => onRemove(r.id)} aria-label="Delete this reading">Delete</button>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
      <button className="primary" onClick={onClose}>Back to measuring</button>
    </section>
  )
}
