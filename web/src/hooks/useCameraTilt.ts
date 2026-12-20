import { useCallback, useEffect, useState } from 'react'
import { cameraTilt } from '../features/setup/setupChecks'
import { sameTiltShown } from '../features/setup/tiltShown'

type MotionPermission = { requestPermission?: () => Promise<'granted' | 'denied'> }

/** Camera tilt from the phone's motion sensor. Null on laptops or until a reading arrives. */
export function useCameraTilt() {
  const [tilt, setTilt] = useState<number | null>(null)

  useEffect(() => {
    let shown: number | null = null
    const onMotion = (e: DeviceMotionEvent) => {
      const g = e.accelerationIncludingGravity
      if (g?.x == null || g.y == null || g.z == null) return
      // About 60 readings a second: only one that changes what the camera check shows re-renders.
      const next = cameraTilt({ x: g.x, y: g.y, z: g.z })
      if (sameTiltShown(shown, next)) return
      shown = next
      setTilt(next)
    }
    window.addEventListener('devicemotion', onMotion)
    return () => window.removeEventListener('devicemotion', onMotion)
  }, [])

  /** iPhones only send motion data after the user allows it, from a button press. */
  const requestPermission = useCallback(async () => {
    const motion = window.DeviceMotionEvent as unknown as MotionPermission | undefined
    if (motion?.requestPermission) await motion.requestPermission().catch(() => 'denied')
  }, [])

  return { tilt, requestPermission }
}
