# The app (web/)

React 18, TypeScript and Vite. What the app does, and how to run it, is in the [main README](../README.md).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Local server at http://localhost:5173 (copies the wasm files and fetches the models first) |
| `npm test` | Builds `src/features` and friends into `build-tests/` and runs `tests/*.test.mjs` |
| `npm run lint` | ESLint |
| `npm run build -- --base=/rom-mvp/` | The build GitHub Pages serves |

## Where things are

| Folder | What's in it |
|---|---|
| `src/features/` | The logic, with no React: angles, holds, movements, records (`records/`), sign-in (`auth/`), the address switches (`display/`), and the dropdown's keys (`select/`). Everything here has tests. |
| `src/screens/` | One file per screen: sign-in, patients, add or edit a patient, patient page, new visit, saved visit, report |
| `src/components/` | Pieces of screens. `records/` is the patient pages, `panel/` the measuring panel, `handtest/` the hand test |
| `src/app/` | Wiring: which store and sign-in the app uses (`deps.ts`), routes, records state |
| `src/text/en.ts` | The words the records screens show, in one place, ready for an Arabic table beside it |
| `src/vision/` | The models: RTMPose and MediaPipe trackers, the person lock, `ModelSlot` (one model per page, reused; one hand model at a time) and `RunQueue` (one model run at a time) |
| `src/guide3d/`, `src/features/guide3d/` | The 3D guide figure |
| `tests/` | Node tests, one file per area |
| `harness/` | Test pages at `/harness/*.html`: made-up records (`records.html`), ten measurements in a row (`repeat.html`), and live and recorded runs |
| `public/bodies/`, `public/guide3d/` | Body pictures, silhouettes and the 3D guide, each with its CREDITS.md |

## Styles

- `src/tokens.css`: the base palette (sage) and sizes.
- `src/palette-*.css`: the other palettes. Deep is the default.
- `src/golden.css`: golden-ratio spacing.
- `src/body-silhouette.css`: the silhouette bodies.

Which ones are on is decided in `src/features/display/displaySwitches.ts`, from the address, and shown as classes on `<html>`.
