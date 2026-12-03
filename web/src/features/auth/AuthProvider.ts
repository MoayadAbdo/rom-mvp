import type { Therapist } from '../records/types'

/**
 * Who is using the app. The demo keeps a name on this device; a real provider (hosted sign-in
 * with OpenID Connect) gives a verified user id from its token. The records store is opened for
 * that id, so the screens never choose whose records they see.
 */
export interface AuthProvider {
  /** True for the on-device demo: no password, anyone on this browser can open it. */
  readonly isDemo: boolean
  current(): Promise<Therapist | null>
  signOut(): Promise<void>
}
