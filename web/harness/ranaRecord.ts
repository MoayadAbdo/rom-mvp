// Rana's made-up record, shared by the review pages (records.html and patient.html) so they show the
// same patient with the same numbers: right wrist fracture, every visit 23 Oct to 9 Dec, the left side once.
/** [day, elbow [start, end], then the end of supination, pronation, wrist flexion, extension, ulnar and radial deviation]. */
export const RANA_ROWS: [string, [number, number], number, number, number, number, number, number][] = [
  ['2026-10-23', [22, 96], 30, 48, 30, 25, 8, 5],
  ['2026-11-06', [15, 111], 41, 57, 38, 34, 12, 8],
  ['2026-11-20', [10, 123], 54, 66, 45, 42, 15, 10],
  ['2026-12-01', [8, 131], 62, 70, 52, 48, 18, 12],
  ['2026-12-09', [6, 135], 66, 73, 57, 51, 20, 13],
]

/** The left side, measured once at the first visit to compare: [start, end] per movement. */
export const RANA_LEFT = {
  'elbow-flexion': [0, 146],
  'forearm-supination': [0, 85],
  'forearm-pronation': [0, 80],
  'wrist-flexion': [0, 78],
  'wrist-extension': [0, 70],
  'wrist-ulnar-deviation': [0, 31],
  'wrist-radial-deviation': [0, 21],
} as const satisfies Record<string, [number, number]>
