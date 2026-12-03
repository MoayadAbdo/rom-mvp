/**
 * Screens of the records app, kept in the address after # so Back works and a page can be
 * reloaded (also on static hosting, which can't route other paths).
 */
export type Route =
  | { screen: 'patients' }
  | { screen: 'new-patient' }
  | { screen: 'patient'; patientId: string }
  | { screen: 'edit-patient'; patientId: string }
  | { screen: 'start-session'; patientId: string; repeat: boolean }
  | { screen: 'session'; patientId: string; sessionId: string; justSaved: boolean }
  | { screen: 'report'; patientId: string }
  | { screen: 'quick-measure' }

const enc = encodeURIComponent

export function parseRoute(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?')
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent)
  const [first, id, sub, subId] = parts
  if (first === 'measure' && parts.length === 1) return { screen: 'quick-measure' }
  if (first !== 'patients') return { screen: 'patients' }
  if (!id) return { screen: 'patients' }
  if (id === 'new' && !sub) return { screen: 'new-patient' }
  if (!sub) return { screen: 'patient', patientId: id }
  if (sub === 'edit') return { screen: 'edit-patient', patientId: id }
  if (sub === 'report') return { screen: 'report', patientId: id }
  if (sub === 'session' && !subId) return { screen: 'start-session', patientId: id, repeat: new URLSearchParams(query).has('repeat') }
  if (sub === 'sessions' && subId) return { screen: 'session', patientId: id, sessionId: subId, justSaved: new URLSearchParams(query).has('saved') }
  return { screen: 'patient', patientId: id }
}

export function href(route: Route): string {
  switch (route.screen) {
    case 'patients':
      return '#/patients'
    case 'new-patient':
      return '#/patients/new'
    case 'patient':
      return `#/patients/${enc(route.patientId)}`
    case 'edit-patient':
      return `#/patients/${enc(route.patientId)}/edit`
    case 'start-session':
      return `#/patients/${enc(route.patientId)}/session${route.repeat ? '?repeat' : ''}`
    case 'session':
      return `#/patients/${enc(route.patientId)}/sessions/${enc(route.sessionId)}${route.justSaved ? '?saved' : ''}`
    case 'report':
      return `#/patients/${enc(route.patientId)}/report`
    case 'quick-measure':
      return '#/measure'
  }
}
