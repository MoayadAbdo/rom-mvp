import { useState } from 'react'
import type { Side } from '../../features/body/side'
import { handScores, type Digit, type DigitScore } from '../../features/handtest/handScores'
import type { HandReadings } from '../../features/handtest/HandTestSession'
import { HandDiagram, type Callout } from './HandDiagram'

type Tab = 'tam' | 'flexion' | 'extension'

const TABS: { id: Tab; name: string; about: string }[] = [
  {
    id: 'tam',
    name: 'TAM',
    about: 'Total active motion: how far each finger bends in all, less how far it stays short of straight.',
  },
  { id: 'flexion', name: 'Flexion', about: 'Share of the normal bending range each finger reached.' },
  { id: 'extension', name: 'Extension', about: 'How fully each finger straightened. 100% means every joint reached straight.' },
]

const NAME: Record<Digit, string> = { index: 'Index', middle: 'Middle', ring: 'Ring', little: 'Little', thumb: 'Thumb' }
const deg = (v: number | null) => (v === null ? '–' : `${Math.round(v)}°`)
const pct = (v: number | null) => (v === null ? '–' : `${Math.round(v * 100)}%`)

function callout(tab: Tab, s: DigitScore): Callout {
  const title = NAME[s.digit]
  if (tab === 'tam') {
    const check = s.joints.filter((j) => j.unsureFlexion || j.unsureExtension).map((j) => j.label)
    return {
      title,
      grade: s.grade,
      lines: [`TAM ${deg(s.tam)}`, ...(s.missing.length ? [`Not measured: ${s.missing.join(', ')}`] : []), ...(check.length ? [`Check: ${check.join(', ')}`] : [])],
    }
  }
  const flexion = tab === 'flexion'
  const value = (j: DigitScore['joints'][number]) => (flexion ? j.flexion : j.extension)
  const unsure = (j: DigitScore['joints'][number]) => (flexion ? j.unsureFlexion : j.unsureExtension)
  return {
    title,
    share: flexion ? s.flexionShare : s.extensionShare,
    lines: [pct(flexion ? s.flexionShare : s.extensionShare), ...s.joints.map((j) => `${j.label} ${deg(value(j))}${unsure(j) ? ' (check)' : ''}`)],
  }
}

interface Props {
  results: Partial<Record<Side, HandReadings>>
  onRestart: () => void
}

/** The hand test's results: TAM, flexion and extension for each finger and the thumb, on a hand. */
export function HandResults({ results, onRestart }: Props) {
  const hands = (['right', 'left'] as Side[]).filter((h) => results[h])
  const [tab, setTab] = useState<Tab>('tam')
  const [hand, setHand] = useState<Side>(hands[0] ?? 'right')
  const readings = results[hand]
  const scores = readings ? handScores(readings) : []
  const callouts = Object.fromEntries(scores.map((s) => [s.digit, callout(tab, s)])) as Record<Digit, Callout>
  const about = TABS.find((t) => t.id === tab)!.about

  return (
    <section className="hand-results">
      {hands.length > 1 && (
        <div className="hand-switch" role="group" aria-label="Hand">
          {hands.map((h) => (
            <button key={h} className={h === hand ? 'on' : ''} aria-pressed={h === hand} onClick={() => setHand(h)}>
              {h === 'left' ? 'Left hand' : 'Right hand'}
            </button>
          ))}
        </div>
      )}
      <div className="hand-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={t.id === tab} className={t.id === tab ? 'on' : ''} onClick={() => setTab(t.id)}>
            {t.name}
          </button>
        ))}
      </div>
      <p className="hand-about">{about}</p>
      {readings && <HandDiagram side={hand} callouts={callouts} />}
      <p className="norm">
        Normal bending: finger MCP 90°, PIP 100°, DIP 90°; thumb MP 50°, IP 80° (Pedretti, AAOS). Grades by share of normal TAM (Strickland): excellent
        85%+, good 70%+, fair 50%+. Extension values are degrees short of straight; below 0 is past straight. – = not measured; (check) = the
        camera's readings only just settled, confirm with a goniometer.
      </p>
      <button className="button primary" onClick={onRestart}>
        Measure again
      </button>
    </section>
  )
}
