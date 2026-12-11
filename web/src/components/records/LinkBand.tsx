import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

interface Props {
  /** The element the band is drawn in (positioned); both ends must be inside it. */
  container: RefObject<HTMLElement>
  /** The joint's label on the body. */
  from: () => Element | null
  /** The joint's rows on the sheet. */
  to: () => Element | null
  /** The sheet's box: the band meets its edge and stays within its height. */
  edge: () => Element | null
}

/** The band's outline between a label and a block of rows, in the container's pixels; null if they don't sit side by side. */
function bandPath(box: DOMRect, label: DOMRect, rows: DOMRect, sheet: DOMRect): string | null {
  const top = Math.max(rows.top, sheet.top + 1)
  const bottom = Math.min(rows.bottom, sheet.bottom - 1)
  if (bottom - top < 4) return null
  const labelAfter = label.left >= sheet.right - 2
  const labelBefore = label.right <= sheet.left + 2
  if (!labelAfter && !labelBefore) return null
  const xa = labelAfter ? label.left : label.right
  const xb = labelAfter ? sheet.right : sheet.left
  const mx = (xa + xb) / 2
  const [ya1, ya2] = [label.top + 2, label.bottom - 2]
  const p = (x: number, y: number) => `${(x - box.left).toFixed(1)},${(y - box.top).toFixed(1)}`
  return `M${p(xa, ya1)} C${p(mx, ya1)} ${p(mx, top)} ${p(xb, top)} L${p(xb, bottom)} C${p(mx, bottom)} ${p(mx, ya2)} ${p(xa, ya2)} Z`
}

/** The saffron band joining a joint on the body to its rows on the sheet, redrawn whenever either moves. */
export function LinkBand({ container, from, to, edge }: Props) {
  const [d, setD] = useState<string | null>(null)
  const ends = useRef({ from, to, edge })
  ends.current = { from, to, edge }
  const measure = useRef(() => {})
  measure.current = () => {
    const box = container.current?.getBoundingClientRect()
    const { from: f, to: t, edge: e } = ends.current
    const [label, rows, sheet] = [f(), t(), e()].map((el) => el?.getBoundingClientRect())
    const next = box && label && rows && sheet ? bandPath(box, label, rows, sheet) : null
    setD((prev) => (prev === next ? prev : next))
  }

  useLayoutEffect(() => measure.current())

  useEffect(() => {
    const el = container.current
    if (!el) return
    const redraw = () => measure.current()
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(redraw)
    resize?.observe(el)
    // Labels on the body move after they are measured; follow them.
    const moves = new MutationObserver(redraw)
    moves.observe(el, { subtree: true, attributes: true, attributeFilter: ['style', 'class'] })
    window.addEventListener('resize', redraw)
    return () => {
      resize?.disconnect()
      moves.disconnect()
      window.removeEventListener('resize', redraw)
    }
  }, [container])

  if (!d) return null
  return (
    <svg className="pp-band" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}
