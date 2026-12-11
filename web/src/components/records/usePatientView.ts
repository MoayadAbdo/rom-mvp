import { useEffect, useState } from 'react'
import { BODY_JOINTS, type BodyJoint } from '../../features/records/bodyJoints'

/** True while the window is narrower than `px` (the phone layout). */
export function useNarrow(px: number): boolean {
  const query = `(max-width: ${px}px)`
  const [narrow, setNarrow] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(query).matches)
  useEffect(() => {
    if (typeof matchMedia === 'undefined') return
    const list = matchMedia(query)
    const onChange = () => setNarrow(list.matches)
    onChange()
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }, [query])
  return narrow
}

const jointInAddress = (): BodyJoint | null => {
  const value = new URLSearchParams(location.hash.split('?')[1] ?? '').get('joint')
  return BODY_JOINTS.find((j) => j === value) ?? null
}

/**
 * The joint opened on the phone, kept in the address (#/patients/id?joint=wrist) so Back closes it
 * and the page can be reloaded on it.
 */
export function useOpenJoint(): BodyJoint | null {
  const [joint, setJoint] = useState(jointInAddress)
  useEffect(() => {
    const onChange = () => setJoint(jointInAddress())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return joint
}

/** The address of a joint opened on the phone, for links. */
export function jointHref(patientHref: string, joint: BodyJoint): string {
  return `${patientHref}?joint=${joint}`
}
