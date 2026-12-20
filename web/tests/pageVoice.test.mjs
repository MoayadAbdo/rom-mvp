import assert from 'node:assert/strict'
import { test } from 'node:test'

test('one voice for the page: one voice-list listener however many screens and renders', async () => {
  const listeners = []
  const spoken = []
  globalThis.speechSynthesis = {
    getVoices: () => [],
    addEventListener: (type) => listeners.push(type),
    speak: (u) => spoken.push(u.text),
    cancel: () => {},
  }
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text
    }
  }
  try {
    const { pageVoice, Speaker } = await import('../build-tests/features/voice/Speaker.js')
    const first = new Speaker(pageVoice())
    for (let render = 0; render < 60; render++) pageVoice()
    const next = new Speaker(pageVoice())
    assert.deepEqual(listeners, ['voiceschanged'])

    // Each screen still keeps its own mute, as before.
    first.muted = true
    first.say('Hold')
    next.say('Bend your elbow')
    assert.deepEqual(spoken, ['Bend your elbow'])
  } finally {
    delete globalThis.speechSynthesis
    delete globalThis.SpeechSynthesisUtterance
  }
})
