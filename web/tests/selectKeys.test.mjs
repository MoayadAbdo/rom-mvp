import assert from 'node:assert/strict'
import { test } from 'node:test'
import { listAlign, listPlacement, scrollToShow } from '../build-tests/features/select/listPlacement.js'
import { matchIndex, moveTo, PAGE_ROWS, selectAction, typedSoFar } from '../build-tests/features/select/selectKeys.js'

const key = (k, more = {}) => ({ key: k, ...more })

test('closed: arrows, Enter and Space open the list; Home and End open it at the ends', () => {
  for (const k of ['ArrowDown', 'ArrowUp', 'Enter', ' ']) assert.equal(selectAction(key(k), false), 'open', k)
  assert.equal(selectAction(key('Home'), false), 'first')
  assert.equal(selectAction(key('End'), false), 'last')
})

test('closed: Tab, Escape and other keys are left alone', () => {
  for (const k of ['Tab', 'Escape', 'PageDown', 'Shift', 'F5']) assert.equal(selectAction(key(k), false), null, k)
})

test('open: each key does its job', () => {
  const open = (k, more) => selectAction(key(k, more), true)
  assert.equal(open('ArrowDown'), 'next')
  assert.equal(open('ArrowUp'), 'previous')
  assert.equal(open('ArrowUp', { altKey: true }), 'pick')
  assert.equal(open('Home'), 'first')
  assert.equal(open('End'), 'last')
  assert.equal(open('PageUp'), 'pageUp')
  assert.equal(open('PageDown'), 'pageDown')
  assert.equal(open('Enter'), 'pick')
  assert.equal(open(' '), 'pick')
  assert.equal(open('Escape'), 'close')
  assert.equal(open('Tab'), 'pickAndLeave')
})

test('letters and digits jump, open or closed; shortcuts with Ctrl, Cmd or Alt do not', () => {
  for (const open of [false, true]) {
    assert.equal(selectAction(key('w'), open), 'type')
    assert.equal(selectAction(key('3'), open), 'type')
  }
  assert.equal(selectAction(key('c', { metaKey: true }), true), null)
  assert.equal(selectAction(key('c', { ctrlKey: true }), false), null)
  assert.equal(selectAction(key('w', { altKey: true }), true), null)
})

test('moving stops at the ends and never wraps', () => {
  assert.equal(moveTo('next', 4, 5), 4)
  assert.equal(moveTo('previous', 0, 5), 0)
  assert.equal(moveTo('next', 1, 5), 2)
  assert.equal(moveTo('previous', 3, 5), 2)
  assert.equal(moveTo('first', 3, 5), 0)
  assert.equal(moveTo('last', 0, 5), 4)
})

test('Page Up and Page Down move a page of rows, stopping at the ends', () => {
  assert.equal(moveTo('pageDown', 0, 30), PAGE_ROWS)
  assert.equal(moveTo('pageDown', 25, 30), 29)
  assert.equal(moveTo('pageUp', 15, 30), 15 - PAGE_ROWS)
  assert.equal(moveTo('pageUp', 4, 30), 0)
})

test('with nothing active, Down goes to the first row; an empty list has no row', () => {
  assert.equal(moveTo('next', -1, 3), 0)
  assert.equal(moveTo('next', 0, 0), -1)
})

test('letters typed quickly add up; a pause starts again', () => {
  let typed = { text: '', at: 0 }
  typed = typedSoFar(typed, 'w', 1000)
  typed = typedSoFar(typed, 'r', 1300)
  assert.equal(typed.text, 'wr')
  typed = typedSoFar(typed, 'e', 2000)
  assert.equal(typed.text, 'e')
})

const MOVES = ['Elbow flexion', 'Wrist flexion', 'Wrist extension', 'Wrist ulnar deviation', 'Forearm supination']

test('a letter jumps to the next option starting with it, ignoring case', () => {
  assert.equal(matchIndex(MOVES, 'w', 0), 1)
  assert.equal(matchIndex(MOVES, 'F', 0), 4)
})

test('typing the same letter again steps through its options and wraps round', () => {
  assert.equal(matchIndex(MOVES, 'w', 1), 2)
  assert.equal(matchIndex(MOVES, 'w', 3), 1)
  assert.equal(matchIndex(MOVES, 'ww', 2), 3)
})

test('more letters stay on the active option while it still matches', () => {
  assert.equal(matchIndex(MOVES, 'wr', 2), 2)
  assert.equal(matchIndex(MOVES, 'wrist u', 1), 3)
})

test('no match, an empty search or an empty list give -1', () => {
  assert.equal(matchIndex(MOVES, 'z', 0), -1)
  assert.equal(matchIndex(MOVES, '', 0), -1)
  assert.equal(matchIndex([], 'w', -1), -1)
})

test('the list opens downward when it fits below the button', () => {
  assert.deepEqual(listPlacement(200, 100, 600), { up: false, maxHeight: 200 })
})

test('the list opens upward when there is more room above, and scrolls past the room it has', () => {
  assert.deepEqual(listPlacement(500, 700, 120), { up: true, maxHeight: 500 })
  assert.deepEqual(listPlacement(900, 400, 120), { up: true, maxHeight: 392 })
})

test('the list stays downward and scrolls when below has more room than above', () => {
  assert.deepEqual(listPlacement(900, 200, 300), { up: false, maxHeight: 292 })
})

test('the list lines up with the button end when the start side has no room', () => {
  assert.equal(listAlign(240, 500), 'start')
  assert.equal(listAlign(240, 200), 'end')
})

test('the list scrolls just enough to show the active row', () => {
  assert.equal(scrollToShow(40, 40, 0, 200), 0)
  assert.equal(scrollToShow(240, 40, 0, 200), 80)
  assert.equal(scrollToShow(40, 40, 100, 200), 40)
})
