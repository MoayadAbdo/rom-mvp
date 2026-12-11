import type { MovementId } from '../../features/movements/types'
import { dayOf, type Sheet } from '../../features/records/patientSheet'
import { chartRow } from '../../features/records/simpleView'
import { Select } from '../Select'
import { fullName } from './names'
import { patientText as T } from './patientText'
import { ProgressChart } from './ProgressChart'

interface Props {
  sheet: Sheet
  movement: MovementId | null
  onPick: (movement: MovementId) => void
}

/** The simple page's one chart, always open and wide: one movement's end reading at each visit, picked from a list. */
export function SimpleProgress({ sheet, movement, onPick }: Props) {
  const row = chartRow(sheet, movement)
  if (!row) return null
  const options = sheet.groups
    .flatMap((g) => g.rows)
    .filter((r) => r.history.length > 0)
    .map((r) => ({ value: r.movement, label: fullName(r.movement) }))
  return (
    <section className="sp-progress" id="sp-progress" aria-label={T.progressTitle} tabIndex={-1}>
      {options.length > 1 && (
        <div className="sp-progress-pick">
          <Select label={T.chartPick} options={options} value={row.movement} onChange={onPick} />
        </div>
      )}
      <ProgressChart
        title={T.chartTitle(fullName(row.movement), T.side[sheet.side])}
        points={row.history.map((c) => ({ day: dayOf(c.reading.takenAt), end: c.reading.end ?? 0 }))}
        normal={row.normal}
        reference={row.reference?.end != null ? { side: sheet.other, end: row.reference.end } : null}
      />
    </section>
  )
}
