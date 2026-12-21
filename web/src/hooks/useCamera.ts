import { useCallback, useEffect, useRef, useState } from 'react'
import { cameraConstraints, startZoom, zoomRange, type Facing, type ZoomRange } from '../features/camera/cameraSettings'

export type { Facing }

const CAMERA_KEY = 'rom-camera'
const ZOOM_KEY = 'rom-camera-zoom'
/** How often the camera is checked for a track that ended without telling (stop() fires no event). */
const CHECK_MS = 1000

export interface CameraChoice {
  id: string
  label: string
}

const saved = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const save = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // private mode: the choice just isn't remembered
  }
}

/**
 * The camera: front or back, or one picked from the list; zoom where the device allows it. The choices
 * are remembered. A camera that stops (another app takes it, the tab was in the background) is opened
 * again; if that fails, `stopped` is set and `restart` tries again.
 */
export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [facing, setFacing] = useState<Facing>('user')
  const [deviceId, setDeviceId] = useState<string | null>(() => saved(CAMERA_KEY))
  const [cameras, setCameras] = useState<CameraChoice[]>([])
  const [zoom, setZoomState] = useState<{ range: ZoomRange; value: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [stopped, setStopped] = useState(false)
  const [opening, setOpening] = useState(0)
  const reopening = useRef(false)
  const track = useRef<MediaStreamTrack | null>(null)
  const restart = useCallback(() => {
    reopening.current = true
    setOpening((n) => n + 1)
  }, [])

  useEffect(() => {
    let stream: MediaStream | null = null
    let cancelled = false
    let timer = 0
    const stop = (s: MediaStream | null) => s?.getTracks().forEach((t) => t.stop())
    const again = reopening.current
    reopening.current = false

    async function open(id: string | null) {
      try {
        return await navigator.mediaDevices.getUserMedia(cameraConstraints(facing, id))
      } catch (e) {
        // A remembered camera that is gone: forget it and use the front/back one.
        if (id) {
          save(CAMERA_KEY, null)
          return navigator.mediaDevices.getUserMedia(cameraConstraints(facing, null))
        }
        throw e
      }
    }

    async function start() {
      try {
        const opened = await open(deviceId)
        // The page may have moved on while the camera was opening.
        if (cancelled || !videoRef.current) return stop(opened)
        stream = opened
        const video = opened.getVideoTracks()[0] ?? null
        track.current = video
        const range = zoomRange(video?.getCapabilities?.())
        if (range && video) {
          const value = startZoom(range, Number(saved(ZOOM_KEY) ?? NaN) || null)
          await video.applyConstraints({ advanced: [{ zoom: value } as MediaTrackConstraintSet] }).catch(() => {})
          // Reopened or left while waiting: this run's camera is already stopped.
          if (cancelled || !videoRef.current) return
          setZoomState({ range, value })
        } else setZoomState(null)
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        if (cancelled) return
        setError(null)
        setStopped(false)
        // The track ended: open the camera again.
        video?.addEventListener('ended', restart)
        timer = window.setInterval(() => {
          if (video?.readyState === 'ended') restart()
        }, CHECK_MS)
        // Names only show once the camera is allowed.
        const devices = await navigator.mediaDevices.enumerateDevices()
        if (!cancelled)
          setCameras(devices.filter((d) => d.kind === 'videoinput').map((d, i) => ({ id: d.deviceId, label: d.label || `Camera ${i + 1}` })))
      } catch (e) {
        if (cancelled) return
        if (again) setStopped(true)
        else setError(e instanceof Error ? e.message : 'Camera not available')
      }
    }

    start()
    return () => {
      cancelled = true
      window.clearInterval(timer)
      track.current?.removeEventListener('ended', restart)
      track.current = null
      stop(stream)
    }
  }, [facing, deviceId, opening, restart])

  // Back from the background (a phone's camera often stops or freezes there): open it again.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') restart()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [restart])

  const toggleFacing = useCallback(() => {
    save(CAMERA_KEY, null)
    setDeviceId(null)
    setFacing((f) => (f === 'user' ? 'environment' : 'user'))
  }, [])

  const chooseCamera = useCallback((id: string) => {
    save(CAMERA_KEY, id)
    setDeviceId(id)
  }, [])

  const setZoom = useCallback((value: number) => {
    save(ZOOM_KEY, String(value))
    setZoomState((z) => (z ? { ...z, value } : z))
    void track.current?.applyConstraints({ advanced: [{ zoom: value } as MediaTrackConstraintSet] }).catch(() => {})
  }, [])

  const current = track.current?.getSettings?.().deviceId ?? deviceId
  return { videoRef, facing, toggleFacing, error, stopped, restart, cameras, cameraId: current, chooseCamera, zoom, setZoom }
}
