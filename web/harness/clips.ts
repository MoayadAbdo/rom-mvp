// Real exercise videos with hand-labeled joints on every frame (Penn Action).
// Plays each clip frame by frame through a pose model and records both arms' elbow angles.
import { armPoints, armVisibility, elbowFlexion2D, type Side } from '../src/features/elbow/elbowAngle'
import { shoulderPoints, shoulderRaise2D } from '../src/features/shoulder/shoulderAngle'
import type { Point3D } from '../src/geometry/types'
import type { Source } from './sources'

const DATA = 'http://127.0.0.1:5199/data'
const FPS = 30 // the clips use a nominal 30 fps

interface Clip {
  clip: string
  frames: number
  width: number
  height: number
}

/** Seeks to a time. Returns false past the end of the video (some clips are a frame or two short). */
function seek(video: HTMLVideoElement, time: number) {
  return new Promise<boolean>((resolve) => {
    if (time >= video.duration) return resolve(false)
    const timer = setTimeout(() => resolve(false), 3000) // never wait forever on one frame
    video.onseeked = () => {
      clearTimeout(timer)
      resolve(true)
    }
    video.currentTime = time
  })
}

async function openVideo(url: string) {
  // A blob URL makes frame-accurate seeking reliable.
  const blob = await (await fetch(url)).blob()
  const video = document.createElement('video')
  video.muted = true
  video.src = URL.createObjectURL(blob)
  await new Promise((resolve) => (video.onloadeddata = resolve))
  return video
}

function arm(image: Point3D[], side: Side, w: number, h: number) {
  const elbow = armPoints(image, side)[1]
  const sh = shoulderPoints(image, side)
  return {
    angle: elbowFlexion2D(image, side, w / h),
    visibility: armVisibility(image, side),
    elbow: [elbow.x * w, elbow.y * h],
    shoulderAngle: shoulderRaise2D(image, side, w / h),
    shoulderVisibility: Math.min(...sh.map((p) => p.visibility)),
    shoulder: [sh[1].x * w, sh[1].y * h],
  }
}

export async function runClips(set: string, makeSource: () => Promise<Source>) {
  const clips: Clip[] = await (await fetch(`${DATA}/${set}/clips.json`)).json()
  const out = []
  for (const clip of clips) {
    const source = await makeSource()
    const video = await openVideo(`${DATA}/${set}/${clip.clip}.mp4`)
    const canvas = document.createElement('canvas')
    canvas.width = clip.width
    canvas.height = clip.height
    const ctx = canvas.getContext('2d')!
    const frames = []
    for (let i = 0; i < clip.frames; i++) {
      if (!(await seek(video, (i + 0.5) / FPS))) {
        frames.push(null)
        continue
      }
      ctx.drawImage(video, 0, 0) // odd-sized clips carry one extra edge row/column; the canvas crops it
      const r = await source.detect(canvas, (i * 1000) / FPS)
      frames.push(r ? { left: arm(r.image, 'left', clip.width, clip.height), right: arm(r.image, 'right', clip.width, clip.height) } : null)
    }
    source.close()
    URL.revokeObjectURL(video.src)
    console.log(`[harness] clip ${clip.clip} done`)
    out.push({ clip: clip.clip, frames })
  }
  return out
}
