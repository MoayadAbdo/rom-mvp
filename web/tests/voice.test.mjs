import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Speaker } from '../build-tests/features/voice/Speaker.js'
import { forSpeech, pickEnglishVoice } from '../build-tests/features/voice/voicePick.js'

function fake() {
  const said = []
  return { said, output: { speak: (t) => said.push(t), cancel: () => said.push('<cancel>') } }
}

test('says each instruction', () => {
  const f = fake()
  const s = new Speaker(f.output, () => 0)
  s.say('Straighten your arm')
  s.say('Bend your elbow', { interrupt: true })
  assert.deepEqual(f.said, ['Straighten your arm', '<cancel>', 'Bend your elbow'])
})

test('a warning is not repeated within its gap', () => {
  const f = fake()
  let now = 0
  const s = new Speaker(f.output, () => now)
  s.say('Move closer', { minGapMs: 6000 })
  now = 3000
  s.say('Move closer', { minGapMs: 6000 })
  now = 7000
  s.say('Move closer', { minGapMs: 6000 })
  assert.deepEqual(f.said, ['Move closer', 'Move closer'])
})

test('muted says nothing; no voice available is fine', () => {
  const f = fake()
  const s = new Speaker(f.output)
  s.muted = true
  s.say('Hello')
  new Speaker(null).say('Hello')
  assert.deepEqual(f.said, [])
})

const v = (name, lang, localService = true) => ({ name, lang, localService })

test('an iPad set to Arabic: the English voice is used, not the Arabic default', () => {
  const ipad = [v('Maged', 'ar-SA'), v('Majed', 'ar-001'), v('Daniel', 'en-GB'), v('Samantha', 'en-US'), v('Karen', 'en-AU')]
  assert.equal(pickEnglishVoice(ipad).name, 'Samantha')
})

test('the same voice on every Apple device that has it; Google US English on Android and Chrome', () => {
  assert.equal(pickEnglishVoice([v('Albert', 'en-US'), v('Samantha (Enhanced)', 'en-US'), v('Fred', 'en-US')]).name, 'Samantha (Enhanced)')
  assert.equal(pickEnglishVoice([v('Google Deutsch', 'de-DE', false), v('Google US English', 'en-US', false), v('Google UK English Male', 'en-GB', false)]).name, 'Google US English')
  assert.equal(pickEnglishVoice([v('Microsoft Hoda', 'ar-EG'), v('Microsoft Aria Online (Natural)', 'en-US', false)]).name, 'Microsoft Aria Online (Natural)')
})

test('falls back: US English, then UK, then any English; never joke voices; none = null (the browser picks for en-US)', () => {
  assert.equal(pickEnglishVoice([v('Moira', 'en-IE'), v('Unknown UK', 'en_GB')]).name, 'Moira', 'a known clear voice first')
  assert.equal(pickEnglishVoice([v('Some Voice', 'en-IN'), v('Other', 'en-GB')]).name, 'Other')
  assert.equal(pickEnglishVoice([v('Bubbles', 'en-US'), v('Zarvox', 'en-US')]), null)
  assert.equal(pickEnglishVoice([v('Eddy', 'en-US'), v('Some Voice', 'en-GB')]).name, 'Some Voice', 'robotic voices only if nothing else')
  assert.equal(pickEnglishVoice([v('Maged', 'ar-SA')]), null)
  assert.equal(pickEnglishVoice([]), null)
})

test('abbreviations and degree signs are said the same way by every voice', () => {
  assert.equal(forSpeech('Bend the MCP to 90°'), 'Bend the M C P to 90 degrees')
  assert.equal(forSpeech('Turn your hand so its thumb side faces the camera'), 'Turn your hand so its thumb side faces the camera')
})
