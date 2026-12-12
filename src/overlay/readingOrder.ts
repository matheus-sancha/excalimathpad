import type { MathAnchor } from '../canvas/mathAnchor.ts'
import type { SheetBlock } from '../math/evaluate.ts'

/** What reading order reads of an element: its id and its box. */
export type Placed = Pick<MathAnchor, 'id' | 'x' | 'y' | 'width' | 'height' | 'angle'>

/**
 * The sheet's reading order (ADR 0003): math elements sorted by the top of
 * their anchor's visual bounding box, then by its left, then by anchor id, so
 * ties are deterministic. Derived from positions every time, never stored.
 *
 * A rotated anchor is placed by its rotated bounds, i.e. where it is seen,
 * not by Excalidraw's unrotated `x`/`y`.
 *
 * Any placed element sorts by the same rule: the Math assistant's listing (0.7.0) puts the
 * scene's text elements in among the math elements with it.
 */
export function readingOrder(anchors: readonly Placed[]): string[] {
  return anchors
    .map((anchor) => ({ id: anchor.id, ...visualTopLeft(anchor) }))
    .sort((a, b) => a.top - b.top || a.left - b.left || compareIds(a.id, b.id))
    .map(({ id }) => id)
}

/**
 * Top-left of the axis-aligned box around the anchor as rotated about its
 * centre, quantised so floating-point noise never decides the order.
 *
 * Upright and upside-down anchors (the common case, and what Excalidraw's
 * "align top" produces) use `x`/`y` as they are: computing
 * `y + height / 2 - halfHeight` is not exactly `y` for many fractional sizes,
 * which ordered equal tops by rounding noise instead of by left (PR #6
 * review, B3). Other angles are rounded to a millionth of a scene unit.
 */
function visualTopLeft({ x, y, width, height, angle }: Placed) {
  const sin = Math.abs(Math.sin(angle))
  if (sin < 1e-9) return { top: quantise(y), left: quantise(x) }
  const cos = Math.abs(Math.cos(angle))
  const halfWidth = (width * cos + height * sin) / 2
  const halfHeight = (width * sin + height * cos) / 2
  return {
    top: quantise(y + height / 2 - halfHeight),
    left: quantise(x + width / 2 - halfWidth),
  }
}

function quantise(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

// Code-unit order, not locale order: the same on every machine.
function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/** An element as the sheet around a new one reads it: its box, its source and stored formats. */
export type AroundAnchor = Placed & Pick<MathAnchor, 'source' | 'formats'>

/**
 * The sheet around a block about to be placed with its top-left at `at` (section 8a, Names
 * already on the sheet): the elements before it and after it in reading order, as the sheet
 * would read them with the block there.
 */
export function sheetAround(
  anchors: readonly AroundAnchor[],
  at: { x: number; y: number },
  size: { width: number; height: number },
): { above: SheetBlock[]; below: SheetBlock[] } {
  const block = '\u0000placed'
  const order = readingOrder([...anchors, { id: block, ...at, ...size, angle: 0 }])
  const byId = new Map(anchors.map((anchor) => [anchor.id, anchor]))
  const at_ = order.indexOf(block)
  const blocks = (ids: string[]) =>
    ids.map((id): SheetBlock => {
      const { source, formats } = byId.get(id)!
      return { id, source, formats }
    })
  return { above: blocks(order.slice(0, at_)), below: blocks(order.slice(at_ + 1)) }
}
