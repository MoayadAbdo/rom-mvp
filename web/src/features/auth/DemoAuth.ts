import type { Therapist } from '../records/types'
import type { AuthProvider } from './AuthProvider'

const KEY = 'rom-demo-therapist'

type KeyValue = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * Demo sign-in for the prototype: remembers a name on this device, with no password.
 * Not a security boundary; replace with a hosted sign-in before real patients.
 */
export class DemoAuth implements AuthProvider {
  readonly isDemo = true

  constructor(
    private readonly storage: KeyValue,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  /** A saved value, or null when it's missing or unreadable. */
  private read<T>(key: string): T | null {
    try {
      return JSON.parse(this.storage.getItem(key) ?? 'null') as T | null
    } catch {
      return null
    }
  }

  async current(): Promise<Therapist | null> {
    const saved = this.read<Therapist>(KEY)
    return saved && typeof saved.id === 'string' && typeof saved.name === 'string' ? saved : null
  }

  /** Same name on this device = same demo account, so its records come back. */
  async signIn(name: string): Promise<Therapist> {
    const clean = name.trim().slice(0, 80)
    if (!clean) throw new Error('A name is needed')
    const known = this.read<string>(`${KEY}:${clean.toLowerCase()}`)
    const therapist = { id: known ?? `demo-${this.newId()}`, name: clean }
    this.storage.setItem(`${KEY}:${clean.toLowerCase()}`, JSON.stringify(therapist.id))
    this.storage.setItem(KEY, JSON.stringify(therapist))
    return therapist
  }

  async signOut(): Promise<void> {
    this.storage.removeItem(KEY)
  }
}
