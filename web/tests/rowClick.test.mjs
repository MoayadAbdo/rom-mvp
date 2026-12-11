import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rowClickOpens } from '../build-tests/features/navigation/rowClick.js'

const plain = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }
/** A fake element: inside a control when one of its ancestors matches. */
const on = (control) => ({ closest: (sel) => (control && sel.split(', ').some((s) => s === control) ? {} : null) })

test('a click on the row itself opens the patient', () => {
  assert.equal(rowClickOpens(on(null), '', plain), true)
})

test('clicks on the name link, the More menu and its items keep their own action', () => {
  assert.equal(rowClickOpens(on('a'), '', plain), false)
  assert.equal(rowClickOpens(on('button'), '', plain), false)
  assert.equal(rowClickOpens(on('[role="menu"]'), '', plain), false)
  assert.equal(rowClickOpens(on('[role="menuitem"]'), '', plain), false)
})

test('selecting text or a modified click does not open the patient', () => {
  assert.equal(rowClickOpens(on(null), 'Rana', plain), false)
  assert.equal(rowClickOpens(on(null), '', { ...plain, metaKey: true }), false)
  assert.equal(rowClickOpens(on(null), '', { ...plain, button: 1 }), false)
})
