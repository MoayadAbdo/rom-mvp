import { isIpad, type ZoomRange } from '../features/camera/cameraSettings'
import type { CameraChoice } from '../hooks/useCamera'

interface Props {
  cameras: CameraChoice[]
  cameraId: string | null
  onCamera: (id: string) => void
  zoom: { range: ZoomRange; value: number } | null
  onZoom: (value: number) => void
}

const IPAD = typeof navigator !== 'undefined' && isIpad(navigator.userAgent, navigator.platform, navigator.maxTouchPoints)

/** Pick the camera when there are several, zoom out where the device allows it, and an iPad tip. */
export function CameraControls({ cameras, cameraId, onCamera, zoom, onZoom }: Props) {
  return (
    <>
      {cameras.length > 1 && (
        <select value={cameraId ?? ''} onChange={(e) => onCamera(e.target.value)} aria-label="Camera">
          {!cameraId && <option value="">Camera</option>}
          {cameras.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
      )}
      {zoom && (
        <label className="zoom">
          Zoom
          <input
            type="range"
            min={zoom.range.min}
            max={zoom.range.max}
            step={zoom.range.step}
            value={zoom.value}
            onChange={(e) => onZoom(Number(e.target.value))}
          />
        </label>
      )}
      {IPAD && <p className="camera-tip">For the widest view on an iPad, turn off Center Stage in Control Center.</p>}
    </>
  )
}
