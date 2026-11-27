import { useCallback, useEffect, useRef, useState } from 'react'

export type Facing = 'user' | 'environment'

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [facing, setFacing] = useState<Facing>('user')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let stream: MediaStream | null = null
    let cancelled = false
    const stop = (s: MediaStream | null) => s?.getTracks().forEach((t) => t.stop())

    async function start() {
      try {
        const opened = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
        // The page may have moved on while the camera was opening.
        if (cancelled || !videoRef.current) return stop(opened)
        stream = opened
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        setError(null)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Camera not available')
      }
    }

    start()
    return () => {
      cancelled = true
      stop(stream)
    }
  }, [facing])

  const toggleFacing = useCallback(
    () => setFacing((f) => (f === 'user' ? 'environment' : 'user')),
    [],
  )

  return { videoRef, facing, toggleFacing, error }
}
