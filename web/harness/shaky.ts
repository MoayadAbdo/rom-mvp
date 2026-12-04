// Shaky, noisy "videos" made from still pictures: the arm doesn't move, so its true angle stays put.

/**
 * How far frame n is turned, degrees clockwise on screen. Angles between body parts don't change,
 * but a line's angle from straight up (forearm rotation) does, by this much.
 */
export const shakyTurn = (n: number) => (0.05 * Math.sin(n / 17) * 180) / Math.PI

/** Frame n of a shaky, noisy "video" of a still picture. Shifts, zoom and tilt keep angles the same. */
export function shakyFrame(canvas: HTMLCanvasElement, img: HTMLImageElement, n: number, { move = true, noise = true } = {}) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const { width: w, height: h } = canvas
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, w, h)
  if (move) {
    ctx.translate(w / 2 + 0.06 * w * Math.sin(n / 9), h / 2 + 0.06 * h * Math.cos(n / 13))
    ctx.rotate((shakyTurn(n) * Math.PI) / 180)
    const zoom = 1.1 + 0.05 * Math.sin(n / 23)
    ctx.scale(zoom, zoom)
  } else {
    ctx.translate(w / 2, h / 2)
  }
  ctx.drawImage(img, -w / 2, -h / 2)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  if (!noise) return
  const pixels = ctx.getImageData(0, 0, w, h)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 20
    pixels.data[i] += noise
    pixels.data[i + 1] += noise
    pixels.data[i + 2] += noise
  }
  ctx.putImageData(pixels, 0, 0)
}
