import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import type { Point } from './viewport.ts'

/**
 * Whether a point is inside a drawing, from geometry alone (docs/spec-v1.md
 * section 8, With a math element: the bucket). A drawing on top of a math
 * element keeps a bucket click inside it, as it keeps a double-click; this says
 * what "inside" is for the shapes that enclose a region the bucket can fill.
 * Excalidraw's own hit-testing isn't public, and it reads a transparent shape
 * by its stroke alone, where the bucket fills its inside.
 */

/** Shapes drawn as their box. */
const BOXES: ReadonlySet<string> = new Set([
  'rectangle',
  'stickynote',
  'image',
  'embeddable',
  'iframe',
  'frame',
  'magicframe',
])

/** How near a line's two ends are for it to be a closed loop, in scene units. */
const LOOP_GAP = 8

interface Frame {
  cx: number
  cy: number
  angle: number
}

/** The point with the element's rotation about its centre undone (Excalidraw's rule). */
function unrotate(point: Point, { cx, cy, angle }: Frame): Point {
  const cos = Math.cos(-angle)
  const sin = Math.sin(-angle)
  const dx = point.x - cx
  const dy = point.y - cy
  return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos }
}

export function insideDrawing(element: ExcalidrawElement, point: Point): boolean {
  if (element.isDeleted) return false
  const { x, y, width, height, angle } = element
  if (element.type === 'line' || element.type === 'freedraw') {
    const points = element.points
    if (points.length < 3) return false
    const [first, last] = [points[0], points[points.length - 1]]
    const closed =
      (element.type === 'line' && 'polygon' in element && element.polygon === true) ||
      Math.hypot(last[0] - first[0], last[1] - first[1]) <= LOOP_GAP
    if (!closed) return false
    const xs = points.map(([px]) => px)
    const ys = points.map(([, py]) => py)
    const frame = {
      cx: x + (Math.min(...xs) + Math.max(...xs)) / 2,
      cy: y + (Math.min(...ys) + Math.max(...ys)) / 2,
      angle,
    }
    const p = unrotate(point, frame)
    return inPolygon(
      { x: p.x - x, y: p.y - y },
      points.map(([px, py]) => ({ x: px, y: py })),
    )
  }
  const p = unrotate(point, { cx: x + width / 2, cy: y + height / 2, angle })
  // From the centre, in halves of the box: 1 is its edge.
  const u = width === 0 ? Infinity : Math.abs(p.x - (x + width / 2)) / Math.abs(width / 2)
  const v = height === 0 ? Infinity : Math.abs(p.y - (y + height / 2)) / Math.abs(height / 2)
  if (BOXES.has(element.type)) return u <= 1 && v <= 1
  if (element.type === 'diamond') return u + v <= 1
  if (element.type === 'ellipse') return u * u + v * v <= 1
  // Text, arrows and the rest enclose nothing the bucket fills.
  return false
}

/** Even-odd rule. */
function inPolygon(point: Point, polygon: readonly Point[]): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]
    const b = polygon[j]
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside
    }
  }
  return inside
}
