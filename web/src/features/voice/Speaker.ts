export interface SpeechOutput {
  speak(text: string): void
  cancel(): void
}

/** Reads instructions aloud. Skips a phrase said again too soon, so warnings don't nag. */
export class Speaker {
  private lastSaid = new Map<string, number>()
  muted = false

  constructor(
    private readonly output: SpeechOutput | null,
    private readonly now: () => number = () => performance.now(),
  ) {}

  /**
   * @param interrupt stop anything still being said first (for new steps)
   * @param minGapMs don't repeat this exact phrase within this time (for warnings)
   */
  say(text: string, { interrupt = false, minGapMs = 0 } = {}): void {
    if (!this.output || this.muted) return
    const t = this.now()
    const before = this.lastSaid.get(text)
    if (before !== undefined && t - before < minGapMs) return
    this.lastSaid.set(text, t)
    if (interrupt) this.output.cancel()
    this.output.speak(text)
  }

  stop(): void {
    this.output?.cancel()
  }
}

/** The browser's built-in voice, or null where there is none. */
export function browserSpeech(): SpeechOutput | null {
  if (typeof speechSynthesis === 'undefined') return null
  return {
    speak(text) {
      const u = new SpeechSynthesisUtterance(text)
      u.rate = 0.95
      speechSynthesis.speak(u)
    },
    cancel: () => speechSynthesis.cancel(),
  }
}
