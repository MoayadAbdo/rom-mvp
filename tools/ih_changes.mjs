// One table for the report: each change (a row) against the joints that matter most (columns),
// from score_interhand.mjs runs on the same InterHand selection.
// Usage: node tools/ih_changes.mjs <manifest.json> <out dir with results>
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [M, O] = process.argv.slice(2)
const here = dirname(fileURLToPath(import.meta.url))
const r = (f) => join(O, `${f}.json`)
const FOLLOW = r('ihf-follow')
const RTM = r('ihs-engine_rtm_box_label')
const CHANGES = [
  ['As is (MediaPipe, followed, check 0.55)', `x=${FOLLOW}:app`],
  ['Stricter side-on check (0.35) for curls', `x=${FOLLOW}:app:own::0.35`],
  ['RTMPose points (MediaPipe\'s checks)', `x=${RTM}:flat:f`, `f=${FOLLOW}:app`],
  ['RTMPose points + check 0.35', `x=${RTM}:flat:f::0.35`, `f=${FOLLOW}:app`],
  ['Both models\' points averaged', `x=${FOLLOW}:avg:own:rtm`, `rtm=${RTM}:flat`],
  ['Averaged + check 0.35', `x=${FOLLOW}:avg:own:rtm:0.35`, `rtm=${RTM}:flat`],
  ['Open hand read edge-on (spread ≤ 0.35, no palm turn)', `x=${FOLLOW}:flat:none::0-0.35`],
  ['Open hand edge-on, both models averaged', `x=${FOLLOW}:avg:none:rtm:0-0.35`, `rtm=${RTM}:flat`],
  ['MediaPipe 3D world points', `x=${FOLLOW}:world:own`],
  ['Not followed (image mode, found by its own finder)', `x=${r('ihs-engine_mpcrop_box_label_pad_2')}:app`],
  ['Real 5-fps video mode (no seed)', `x=${r('ihv-engine_mpcrop_box_label_pad_2_video_1')}:app`],
  ['Whole 334×512 picture (small hand), image mode', `x=${r('ihs-engine_mp')}:app`],
  ['Tighter frame (1.5× hand), image mode', `x=${r('ihv-engine_mpcrop_box_label_pad_1_5')}:app`],
  ['Looser frame (3× hand), image mode', `x=${r('ihs-engine_mpcrop_box_label_pad_3')}:app`],
  ['RTMPose with its own finder and checks', `x=${r('ihs-engine_rtm_box_finder')}:app`],
  ['MediaPipe framed on the RTMDet finder\'s box, image mode', `x=${r('ihs-engine_mpcrop_box_finder_pad_2')}:app`],
]
const COLS = [
  ['curl-middle', 'middle-mp', 'Point MCP'], ['curl-middle', 'middle-pip', 'Point PIP'], ['curl-middle', 'middle-dip', 'Point DIP'],
  ['curl-ring', 'ring-mp', 'Ring curl MCP'], ['curl-ring', 'ring-pip', 'Ring curl PIP'], ['curl-ring', 'ring-dip', 'Ring curl DIP'],
  ['curl-index', 'index-mp', 'Index curl MCP'], ['curl-index', 'index-pip', 'Index curl PIP'], ['curl-index', 'index-dip', 'Index curl DIP'],
  ['open-thumb', 'index-mp', 'Open index MCP'], ['open-thumb', 'middle-mp', 'Open middle MCP'],
  ['thumb-bend', 'thumb-mp', 'Thumb bend MP'], ['thumb-bend', 'thumb-ip', 'Thumb bend IP'],
]
console.log(`| Change | ${COLS.map((c) => c[2]).join(' | ')} |`)
console.log(`|---|${COLS.map(() => '---').join('|')}|`)
for (const [label, ...specs] of CHANGES) {
  let out
  try {
    out = execFileSync('node', [join(here, 'score_interhand.mjs'), M, ...specs], { encoding: 'utf8', maxBuffer: 1 << 26 })
  } catch {
    console.log(`| ${label} | ${COLS.map(() => 'not run').join(' | ')} |`)
    continue
  }
  const cells = COLS.map(([step, key]) => {
    const line = out.split('\n').find((l) => l.startsWith(`| ${step} ${key} |`))
    const cell = line?.split(' | ')[3]
    const m = cell?.match(/^([\d.–]+)°, (\d+|NaN)% \((\d+)\//)
    return m ? (m[3] === '0' ? '–' : `${m[1]}°, ${m[2]}% (${m[3]})`) : '–'
  })
  console.log(`| ${label} | ${cells.join(' | ')} |`)
}
