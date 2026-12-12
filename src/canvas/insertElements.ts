import { CaptureUpdateAction, getCommonBounds } from '@excalidraw/excalidraw'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import { NEW_ANCHOR_SIZE } from './addMath.ts'
import { createMathAnchorElements, isMathAnchor } from './mathAnchor.ts'
import type { PlacingPayload } from './placing.ts'

/**
 * A proposal's Insert (docs/spec-v1.md section 8, Proposals, Insert; section 6, a proposal's
 * Insert; section 14, 0.9.0: new elements are created by one function in `src/canvas/`, and the
 * column). Several math elements in one write, one undo step, selected in the same write, one
 * under another in the order given.
 *
 * **The column.** An anchor's height is its content's, known only once the overlay has laid it
 * out, so Insert writes each anchor at an estimated height and leaves a column behind it. The
 * overlay's size write (`writeAnchorSizes`) then puts each element of the column `COLUMN_GAP`
 * below the one above it, in the same write as the sizes: `NEVER`, so no undo step, and that
 * write also updates Excalidraw's captured copy, so a redo brings the elements back stacked.
 * The overlay measures a column's elements before the browser paints (`hasColumn`), so no frame
 * shows them overlapping. A column lasts until the next press or key, so a typeset arriving late
 * (KaTeX, fonts) still restacks it, and anything the user does after that is the sheet's own.
 */

/** Between the lowest thing on the canvas and the first element, and between each two. */
export const COLUMN_GAP = 24

/** One element to insert: its lines' text with the typed clauses moved out, their stored formats and its title. */
export interface NewElement {
  source: string
  formats: string
  title: string | null
}

type InsertApi = Pick<ExcalidrawImperativeAPI, 'getSceneElements' | 'getSceneElementsIncludingDeleted' | 'getAppState' | 'updateScene' | 'setViewport'>

/** A column waiting to be stacked: its anchors' ids in order, and its top. */
interface Column {
  ids: string[]
  top: number
}

// Per editor, never in the scene.
const columns = new WeakMap<object, Column>()

/** A first height for an element before it is measured: its header and lines, roughly. */
export function estimatedHeight({ source, title }: NewElement): number {
  return (title ? 30 : 0) + 8 + 28 * source.split('\n').length
}

/**
 * Where the column goes (section 8, Insert): its left edge on the sheet's leftmost math element,
 * below the lowest thing on the canvas, drawings included, `COLUMN_GAP` under it. With no math
 * element, on the leftmost thing; on an empty canvas, at the middle-top of the view.
 */
export function columnPlace(api: Pick<ExcalidrawImperativeAPI, 'getSceneElements' | 'getAppState'>): { x: number; y: number } {
  const live = api.getSceneElements().filter((element) => !element.isDeleted)
  if (live.length === 0) {
    const { scrollX, scrollY, width, zoom } = api.getAppState()
    return { x: width / zoom.value / 2 - scrollX - NEW_ANCHOR_SIZE.width / 2, y: COLUMN_GAP - scrollY }
  }
  const math = live.filter(isMathAnchor)
  const [, , , bottom] = getCommonBounds(live)
  const [left] = getCommonBounds(math.length > 0 ? math : live)
  return { x: left, y: bottom + COLUMN_GAP }
}

/**
 * Writes `elements` as new math elements, one under another, in one captured write with their
 * selection, and scrolls the view to them. Returns their anchors' ids, in order.
 */
export function insertMathElements(api: InsertApi, elements: readonly NewElement[], root: HTMLElement): string[] {
  if (elements.length === 0) return []
  const { x, y } = columnPlace(api)
  let top = y
  const anchors = createMathAnchorElements(
    elements.map((element) => {
      const height = estimatedHeight(element)
      const anchor = {
        id: `math-${crypto.randomUUID()}`,
        x,
        y: top,
        width: NEW_ANCHOR_SIZE.width,
        height,
        source: element.source,
        formats: element.formats,
        ...(element.title ? { title: element.title } : {}),
      }
      top += height + COLUMN_GAP
      return anchor
    }),
  )
  const ids = anchors.map(({ id }) => id)
  columns.set(api, { ids, top: y })
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), ...anchors],
    appState: { selectedElementIds: Object.fromEntries(ids.map((id) => [id, true])), selectedGroupIds: {}, editingGroupId: null },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  })
  api.setViewport({ target: anchors, fit: 'none', animation: false })
  // The next press or key ends the column: from then on the elements are the sheet's own.
  const doc = root.ownerDocument
  const end = () => {
    if (columns.get(api)?.ids === ids) columns.delete(api)
    doc.removeEventListener('pointerdown', end, true)
    doc.removeEventListener('keydown', end, true)
  }
  doc.addEventListener('pointerdown', end, true)
  doc.addEventListener('keydown', end, true)
  return ids
}

/**
 * Place on sheet's creator (section 8a, Placing an entry): `element` as one new math element
 * with its top-left at `at`, written with its title, source and stored formats and selected, in
 * one captured write, one undo step, as Add math's is. Returns its anchor's id.
 */
export function placeMathElement(
  api: Pick<ExcalidrawImperativeAPI, 'getSceneElementsIncludingDeleted' | 'updateScene'>,
  element: NewElement,
  at: { x: number; y: number },
): string {
  const [anchor] = createMathAnchorElements([
    {
      id: `math-${crypto.randomUUID()}`,
      ...at,
      width: NEW_ANCHOR_SIZE.width,
      height: estimatedHeight(element),
      source: element.source,
      formats: element.formats,
      ...(element.title ? { title: element.title } : {}),
    },
  ])
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), anchor],
    appState: { selectedElementIds: { [anchor.id]: true }, selectedGroupIds: {}, editingGroupId: null },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  })
  return anchor.id
}

/**
 * The placing payload of one new element (section 8a, Placing an entry): its ghost box is the
 * element as the overlay lays it out (`preview`), its estimated box until then; the click writes
 * it with `placeMathElement` and hands its id to `placed`. With `atClick`, the element written
 * is the one it gives for the clicked point ("use yours" reads the sheet around it), and
 * `element` is only the ghost's.
 */
export function elementPayload<T extends NewElement>(
  api: Pick<ExcalidrawImperativeAPI, 'getSceneElementsIncludingDeleted' | 'updateScene'>,
  element: T,
  placed: (anchorId: string, written: T) => void,
  atClick: (at: { x: number; y: number }) => T = () => element,
): PlacingPayload {
  return {
    size: { width: NEW_ANCHOR_SIZE.width, height: estimatedHeight(element) },
    preview: element,
    place: (at) => {
      const written = atClick(at)
      placed(placeMathElement(api, written, at), written)
    },
  }
}

/** Whether this editor has a column waiting to be stacked: the overlay then measures before the browser paints. */
export function hasColumn(api: object): boolean {
  return columns.has(api)
}

/**
 * The column's anchors moved one under another, given each one's height (its new size where
 * `heights` has one, else its own): the tops to write, by id. Empty with no column, or once
 * none of its anchors is live.
 */
export function stackColumn(
  api: object,
  anchors: ReadonlyMap<string, { y: number; height: number }>,
  heights: ReadonlyMap<string, number>,
): Map<string, number> {
  const column = columns.get(api)
  const tops = new Map<string, number>()
  if (!column) return tops
  let top = column.top
  for (const id of column.ids) {
    const anchor = anchors.get(id)
    if (!anchor) continue
    tops.set(id, top)
    top += (heights.get(id) ?? anchor.height) + COLUMN_GAP
  }
  if (tops.size === 0) columns.delete(api)
  return tops
}
