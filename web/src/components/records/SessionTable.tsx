import { JOINTS } from '../../features/movements/joints'
import { earlierTries } from '../../features/records/earlierTries'
import type { Measurement, Session } from '../../features/records/types'
import { inUnfinishedVisit, unfinishedVisits } from '../../features/records/visits'
import { formatDate, text } from '../../text'
import { WordBadge } from './Flag'

const T = text.profile
const jointName = (id: Session['joint']) => JOINTS.find((j) => j.id === id)?.name ?? id

/** The patient's sessions, newest first, each opening its summary; `measurements`: every reading, earlier tries too. */
export function SessionTable({ sessions, measurements }: { sessions: Session[]; measurements: Measurement[] }) {
  const unfinished = unfinishedVisits(sessions)
  const earlier = earlierTries(sessions)
  return (
    <table className="ledger sessions">
      <thead>
        <tr>
          <th scope="col">{T.date}</th>
          <th scope="col">{T.type}</th>
          <th scope="col">{T.joint}</th>
          <th scope="col">{T.readings}</th>
        </tr>
      </thead>
      <tbody>
        {sessions.map((s) => {
          const own = measurements.filter((m) => m.sessionId === s.id)
          const limited = own.filter((m) => m.limited).length
          return (
            <tr key={s.id}>
              <td>
                <a className="row-link" href={`#/patients/${encodeURIComponent(s.patientId)}/sessions/${encodeURIComponent(s.id)}`}>
                  {formatDate(s.takenAt)}
                </a>
              </td>
              <td data-label={T.type}>
                {text.romTypes[s.romType].name} {inUnfinishedVisit(s, unfinished) && <WordBadge tone="none">{T.notFinished}</WordBadge>}
              </td>
              <td data-label={T.joint}>
                {jointName(s.joint)} {earlier.has(s.id) && <WordBadge tone="none">{T.earlierTry}</WordBadge>}
              </td>
              <td data-label={T.readings}>
                {T.readingsCount(own.length)} {limited > 0 && <WordBadge tone="limit">{text.patients.limited(limited)}</WordBadge>}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
