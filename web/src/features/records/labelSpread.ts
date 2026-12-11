/** A label that wants to sit at height `y` (its centre) and is `h` tall. */
export interface LabelSpot {
  y: number
  h: number
}

/**
 * Centres for labels in one column so none overlap: labels that would touch are stacked
 * `gap` apart and the stack is centred on the points they belong to, kept below `top`.
 * Returns the centres in the order given.
 */
export function spreadLabels(spots: LabelSpot[], gap: number, top = 0): number[] {
  const order = spots.map((_, i) => i).sort((a, b) => spots[a].y - spots[b].y)
  type Stack = { members: number[]; start: number; height: number }
  const place = (members: number[]): Stack => {
    const height = members.reduce((sum, i) => sum + spots[i].h, 0) + gap * (members.length - 1)
    const centre = members.reduce((sum, i) => sum + spots[i].y, 0) / members.length
    return { members, height, start: Math.max(top, centre - height / 2) }
  }
  let stacks = order.map((i) => place([i]))
  for (let merged = true; merged; ) {
    merged = false
    const next: Stack[] = []
    for (const stack of stacks) {
      const prev = next[next.length - 1]
      if (prev && prev.start + prev.height + gap > stack.start) {
        next[next.length - 1] = place([...prev.members, ...stack.members])
        merged = true
      } else next.push(stack)
    }
    stacks = next
  }
  const centres: number[] = spots.map(() => 0)
  for (const { members, start } of stacks) {
    let at = start
    for (const i of members) {
      centres[i] = at + spots[i].h / 2
      at += spots[i].h + gap
    }
  }
  return centres
}
