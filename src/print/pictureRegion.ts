import type { Box } from './pages.ts'

/**
 * A picture's region and scale (docs/spec-v1.md section 11a, What a picture holds; section 14,
 * 0.14.0: Export): two pure functions, with no Excalidraw and no DOM. Which elements are
 * pictured is Excalidraw's own rule, read in `src/canvas/pictureScene.ts`; this file only
 * takes their boxes. Everything is in scene units.
 */

/** The margin round a picture's content, on every side, for a selection and the whole sheet alike. */
export const PICTURE_MARGIN = 16

/** The cap on a picture: 4096 × 4096 px in area and 8192 px a side (iOS caps one canvas). */
export const PICTURE_MAX_AREA = 4096 * 4096
export const PICTURE_MAX_SIDE = 8192

/** The most a picture is enlarged: 2 px a scene unit. */
const SCALE = 2

/** A pictured math element's laid-out box: the overlay's body at its anchor's place and angle. */
export interface PlacedBox extends Box {
  /** Radians, as the anchor is rotated, about the box's centre. */
  angle: number
}

/** What a picture holds, as boxes. */
export interface PictureContent {
  /** The pictured drawings' bounds (Excalidraw's `getCommonBounds`, rotation included); null with none. */
  drawings: Box | null
  /** Each pictured math element's laid-out box. */
  math: readonly PlacedBox[]
  /**
   * A single pictured frame's bounds, which clip everything in it (section 11a: "a selected frame
   * brings everything inside it, clipped to the frame"); null otherwise.
   */
  clip?: Box | null
}

/** A box rotated about its centre, as the axis-aligned box that holds it. */
export function rotatedBox({ x, y, width, height, angle }: PlacedBox): Box {
  if (!angle) return { x, y, width, height }
  const cos = Math.abs(Math.cos(angle))
  const sin = Math.abs(Math.sin(angle))
  const w = width * cos + height * sin
  const h = width * sin + height * cos
  return { x: x + width / 2 - w / 2, y: y + height / 2 - h / 2, width: w, height: h }
}

/** Where two boxes overlap; null when they don't. */
function overlap(a: Box, b: Box): Box | null {
  const x = Math.max(a.x, b.x)
  const y = Math.max(a.y, b.y)
  const right = Math.min(a.x + a.width, b.x + b.width)
  const bottom = Math.min(a.y + a.height, b.y + b.height)
  return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null
}

/**
 * The picture's region: the drawings' bounds together with each math element's laid-out box,
 * rotated as its anchor is, inside the frame that clips them if there is one, then
 * `PICTURE_MARGIN` on every side. Null when nothing is pictured: an empty sheet gives none.
 */
export function pictureRegion({ drawings, math, clip = null }: PictureContent): Box | null {
  const boxes: Box[] = []
  if (drawings) boxes.push(clip ?? drawings)
  for (const element of math) {
    const box = clip ? overlap(rotatedBox(element), clip) : rotatedBox(element)
    if (box) boxes.push(box)
  }
  if (boxes.length === 0) return null
  const left = Math.min(...boxes.map((box) => box.x))
  const top = Math.min(...boxes.map((box) => box.y))
  const right = Math.max(...boxes.map((box) => box.x + box.width))
  const bottom = Math.max(...boxes.map((box) => box.y + box.height))
  return {
    x: left - PICTURE_MARGIN,
    y: top - PICTURE_MARGIN,
    width: right - left + 2 * PICTURE_MARGIN,
    height: bottom - top + 2 * PICTURE_MARGIN,
  }
}

/**
 * The picture's scale, px per scene unit, for a region `width` × `height`: 2, lowered just enough
 * to stay under the cap, `min(2, √(4096² / (w·h)), 8192 / w, 8192 / h)`. The same on every
 * device, and no floor: a very large sheet just gets small.
 */
export function pictureScale(width: number, height: number): number {
  return Math.min(SCALE, Math.sqrt(PICTURE_MAX_AREA / (width * height)), PICTURE_MAX_SIDE / width, PICTURE_MAX_SIDE / height)
}

/** The picture's size in px: the region at the scale, rounded as Excalidraw rounds its canvas. */
export function pictureSize(region: Box, scale: number): { width: number; height: number } {
  return { width: Math.max(1, Math.round(region.width * scale)), height: Math.max(1, Math.round(region.height * scale)) }
}
