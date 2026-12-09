/** What the app needs to know about a system voice (SpeechSynthesisVoice has these). */
export interface VoiceInfo {
  name: string
  lang: string
  localService?: boolean
}

/** Language every instruction is spoken in, so the voice never depends on the device's own language. */
export const SPEECH_LANG = 'en-US'

/**
 * Clear, standard English voices, best first: Apple (iPad, iPhone, Mac), Google (Android, Chrome),
 * Microsoft (Edge, Windows). On an iPad set to Arabic the default voice is Arabic, and it read the
 * English instructions with an Arabic accent.
 */
const PREFERRED = [
  'Samantha',
  'Ava',
  'Allison',
  'Susan',
  'Zoe',
  'Evan',
  'Tom',
  'Daniel',
  'Serena',
  'Kate',
  'Karen',
  'Moira',
  'Google US English',
  'Google UK English Female',
  'Google UK English Male',
  'Microsoft Aria',
  'Microsoft Jenny',
  'Microsoft Guy',
  'Microsoft Zira',
]
/** Joke and sound-effect voices that Apple systems also list as English: never used. */
const NOVELTY = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Junior|Ralph|Fred|Kathy)\b/i
/** Robotic-sounding voices (Apple's "Eloquence" set): only if nothing else is there. */
const ROBOTIC = /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/i

function score(v: VoiceInfo): number {
  const lang = v.lang.replace('_', '-').toLowerCase()
  if (!lang.startsWith('en') || NOVELTY.test(v.name)) return -Infinity
  let s = lang === 'en-us' ? 30 : lang === 'en-gb' ? 20 : 10
  const preferred = PREFERRED.findIndex((p) => v.name.toLowerCase().startsWith(p.toLowerCase()))
  if (preferred >= 0) s += 40 - preferred
  if (/\((enhanced|premium)\)/i.test(v.name)) s += 5
  if (ROBOTIC.test(v.name)) s -= 25
  if (v.localService) s += 1
  return s
}

/** The English voice to use on this device, or null when it has none (then the browser picks one for SPEECH_LANG). */
export function pickEnglishVoice<V extends VoiceInfo>(voices: readonly V[]): V | null {
  let best: V | null = null
  let bestScore = -Infinity
  for (const v of voices) {
    const s = score(v)
    if (s > bestScore) {
      best = v
      bestScore = s
    }
  }
  return bestScore === -Infinity ? null : best
}

/** Abbreviations and signs said as words, so every voice reads them the same way. */
export function forSpeech(text: string): string {
  return text
    .replace(/(\d)\s*°/g, '$1 degrees')
    .replace(/\b(MCP|PIP|DIP|MP|IP|AROM|PROM|AAROM)\b/g, (m) => m.split('').join(' '))
}
