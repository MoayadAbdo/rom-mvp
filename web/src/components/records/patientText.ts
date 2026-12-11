import type { Side } from '../../features/body/side'
import type { BodyJoint } from '../../features/records/bodyJoints'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const signed = (deg: number) => `${deg > 0 ? '+' : deg < 0 ? '−' : '±'}${Math.abs(deg)}°`
const JOINTS_PLURAL: Record<BodyJoint, string> = { shoulder: 'shoulders', elbow: 'elbows', forearm: 'forearms', wrist: 'wrists', hand: 'hands' }
const list = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : (words[0] ?? ''))
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/**
 * Words on the patient page (body, sheet, chart and phone cards). Kept apart from text/en.ts while
 * other screens change; same shape for an Arabic version later.
 */
export const patientText = {
  joint: { shoulder: 'Shoulder', elbow: 'Elbow', forearm: 'Forearm', wrist: 'Wrist', hand: 'Hand' } satisfies Record<BodyJoint, string>,
  side: { left: 'left', right: 'right' } satisfies Record<Side, string>,
  sideTitle: { left: 'Left', right: 'Right' } satisfies Record<Side, string>,
  file: (n: string) => `File ${n}.`,
  affected: (side: string) => `Affected side: ${side.toLowerCase()}.`,
  summary: (limited: number, measured: number, side: string) =>
    limited === 0
      ? `All ${plural(measured, 'movement', 'movements')} on the ${side} side are within normal.`
      : `${limited} of ${plural(measured, 'movement', 'movements')} on the ${side} side ${limited === 1 ? 'is' : 'are'} limited.`,
  better: (better: number, compared: number) =>
    better === compared
      ? compared === 1
        ? 'It is better than at the first visit.'
        : compared === 2
          ? 'Both are better than at the first visit.'
          : `All ${compared} are better than at the first visit.`
      : `${better} of ${compared} are better than at the first visit.`,
  edit: 'Edit',
  report: 'Report',
  start: 'Start a visit',
  repeat: 'Repeat last visit',
  romType: 'Type of range',
  noReadingsOfType: (type: string) => `No ${type} readings yet.`,
  sideSwitch: 'Visits shown for',
  // The sheet
  sheetCaption: (type: string, side: Side) => `Record sheet, ${type}: ${side} side at each visit`,
  movement: 'Movement',
  otherSide: (side: Side) => `${side === 'left' ? 'Left' : 'Right'} side`,
  eachVisit: (side: Side) => `${side === 'left' ? 'Left' : 'Right'} side, each visit`,
  status: 'Status',
  latestOf: 'Latest',
  normal: (start: number, end: number) => `Normal ${start}–${end}°`,
  noNormal: 'No normal value',
  notTested: 'Not tested',
  notThisVisit: 'Not measured at this visit',
  inChart: 'In the chart',
  change: (deg: number) => signed(deg),
  changeLong: (deg: number) => (deg === 0 ? 'same as the visit before' : `${signed(deg)} since the visit before`),
  olderOnly: (range: string, date: string) => `Not measured at these visits. Last: ${range} on ${date}.`,
  showAll: (n: number) => `Show all ${n} visits`,
  showFewer: (n: number) => `Show the last ${n} visits`,
  sheetFoot: 'Each bar is the range against normal; the tick marks the end of normal.',
  sheetFootOther: (side: Side, once: boolean) =>
    `The ${side} side ${once ? 'was measured once, to compare' : 'shows its latest reading, to compare'}.`,
  status_limited: 'Limited',
  status_normal: 'Normal',
  status_unknown: 'No flag',
  // The body
  bodyHint: 'Tap a joint to open its rows',
  notMeasured: (joints: BodyJoint[]) => `${capital(list(joints.map((j) => JOINTS_PLURAL[j])))} not measured yet`,
  limitedCount: (limited: number, measured: number) =>
    measured === 1 ? (limited ? 'Limited' : 'Normal') : limited === 0 ? 'All normal' : `${limited} of ${measured} limited`,
  movementsLimited: (limited: number, measured: number) =>
    measured === 1 ? (limited ? 'Limited' : 'Within normal') : `${limited} of ${measured} movements limited`,
  // The chart
  chartTitle: (name: string, side: string) => `${name}, ${side}`,
  since: (deg: number) => signed(deg),
  sinceDate: (date: string) => `since ${date}`,
  toNormal: (deg: number) => `${deg}°`,
  toNormalWords: 'to normal',
  atNormal: 'At the normal end',
  pastNormal: (deg: number) => `${deg}° past the normal end`,
  oneVisit: (date: string) => `One visit so far (${date}). The line starts at the next one.`,
  normalEnd: (deg: number) => `Normal end ${deg}°`,
  otherLine: (side: Side, deg: number) => `${side === 'left' ? 'Left' : 'Right'} side ${deg}°`,
  bothLines: (side: Side, deg: number) => `Normal end, ${side} side ${deg}°`,
  chartLabel: (title: string, values: string) => `${title}: ${values}`,
  // The phone
  backTo: (name: string) => name,
  ref: (normal: string, other: string | null) => (other ? `${normal}. ${other}.` : `${normal}.`),
  refOther: (side: Side, range: string) => `${side === 'left' ? 'Left' : 'Right'} side ${range}`,
  refLong: (side: Side, joint: string, range: string, date: string) => `${side === 'left' ? 'Left' : 'Right'} ${joint.toLowerCase()}: ${range}, measured ${date}.`,
  openJoint: (joint: string) => `Open ${joint.toLowerCase()}`,
  pickMovement: 'Movement',
  date: 'Date',
  range: 'Range',
  changeWord: 'Change since the visit before',
  visitsTitle: 'Visits and notes',
  visitsHelp: 'Open a visit to change its flags or note, or to delete it.',
  // The simple page (?view=simple)
  simpleBetter: (better: number, compared: number) =>
    compared === 0
      ? ''
      : better === compared
        ? compared === 1
          ? 'It is better than last visit.'
          : 'All are better than last visit.'
        : `${better} of ${compared} are better than last visit.`,
  sinceLast: (deg: number) => (deg === 0 ? 'Same as last visit' : `${signed(deg)} since last visit`),
  firstVisit: 'First visit',
  notMeasuredYet: 'Not measured yet',
  seeAllVisits: 'See all visits',
  progressTitle: 'Progress over time',
  chartPick: 'Show on the chart',
  openChart: (name: string) => `Show ${name.toLowerCase()} on the chart`,
  bodyFind: 'Tap a joint to find its card',
  cardsTitle: 'Latest readings, by joint',
}
