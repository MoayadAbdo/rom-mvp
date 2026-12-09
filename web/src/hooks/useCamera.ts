import { useCallback, useEffect, useRef, useState } from 'react'
import { cameraConstraints, startZoom, zoomRange, type Facing, type ZoomRange } from '../features/camera/cameraSettings'

export type { Facing }

const CAMERA_KEY = 'rom-camera'
const ZOOM_KEY = 'rom-camera-zoom'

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

/** The camera: front or back, or one picked from the list; zoom where the device allows it. The choices are remembered. */
export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [facing, setFacing] = useState<Facing>('user')
  const [deviceId, setDeviceId] = useState<string | null>(() => saved(CAMERA_KEY))
  const [cameras, setCameras] = useState<CameraChoice[]>([])
  const [zoom, setZoomState] = useState<{ range: ZoomRange; value: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const track = useRef<MediaStreamTrack | null>(null)

  useEffect(() => {
    let stream: MediaStream | null = null
    let cancelled = false
    const stop = (s: MediaStream | null) => s?.getTracks().forEach((t) => t.stop())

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
          setZoomState({ range, value })
        } else setZoomState(null)
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        setError(null)
        // Names only show once the camera is allowed.
        const devices = await navigator.mediaDevices.enumerateDevices()
        if (!cancelled)
          setCameras(devices.filter((d) => d.kind === 'videoinput').map((d, i) => ({ id: d.deviceId, label: d.label || `Camera ${i + 1}` })))
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Camera not available')
      }
    }

    start()
    return () => {
      cancelled = true
      track.current = null
      stop(stream)
    }
  }, [facing, deviceId])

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
  return { videoRef, facing, toggleFacing, error, cameras, cameraId: current, chooseCamera, zoom, setZoom }
}
