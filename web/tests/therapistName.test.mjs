import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bareName, firstName, signedName } from '../build-tests/features/records/therapistName.js'

test('a therapist signs with OT after the name', () => {
  assert.equal(signedName('Lina Haddad'), 'Lina Haddad, OT')
  assert.equal(signedName('  Lina Haddad  '), 'Lina Haddad, OT')
})

test('a title typed in front is moved, not doubled', () => {
  assert.equal(signedName('OT Lina Haddad'), 'Lina Haddad, OT')
  assert.equal(signedName('Dr. Lina Haddad'), 'Lina Haddad, OT')
})

test('letters the therapist already wrote are kept', () => {
  assert.equal(signedName('Lina Haddad, OTR/L'), 'Lina Haddad, OTR/L')
  assert.equal(signedName('Lina Haddad OT'), 'Lina Haddad OT')
})

test('greetings use the first name alone', () => {
  assert.equal(firstName('Lina Haddad'), 'Lina')
  assert.equal(firstName('OT Lina Haddad'), 'Lina')
  assert.equal(firstName('Lina, OTR'), 'Lina')
  assert.equal(bareName('Dr Lina Haddad, OT'), 'Lina Haddad')
})
