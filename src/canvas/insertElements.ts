import { CaptureUpdateAction, convertToExcalidrawElements, getCommonBounds } from '@excalidraw/excalidraw'
import type { BinaryFileData, DataURL, ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import type { FileId } from '@excalidraw/excalidraw/element/types'
import { NEW_ANCHOR_SIZE } from './addMath.ts'
import { createMathAnchorElements, isMathAnchor } from './mathAnchor.ts'
import { drawingsBox, placedDrawings, type OwnDrawing } from './ownDrawings.ts'
import { BESIDE_GAP, ghostBox, type PlacingPayload } from './placing.ts'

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
  /** The title's format as `customData.titleFormat` stores it; an own entry keeps its own (section 8a). */
  titleFormat?: string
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

/** A figure to place beside a block (section 8a, Figures): its SVG and its size in scene px. */
export interface FigureImage {
  svg: string
  width: number
  height: number
}

/** An element Place on sheet puts down: a new element, and the figure that goes beside it, if any. */
export interface PlacedElement extends NewElement {
  figure?: FigureImage
  /** An own entry's grouped drawings, relative to the element's top-left (section 8a, My formulas). */
  drawings?: readonly OwnDrawing[]
}

/** A figure's size from its SVG's own `width` and `height` (240 px wide, section 8a). */
export function figureImage(svg: string): FigureImage {
  const size = (name: string) => Number(new RegExp(`<svg[^>]*\\s${name}="([\\d.]+)"`).exec(svg)?.[1] ?? 0)
  return { svg, width: size('width'), height: size('height') }
}

type PlaceApi = Pick<ExcalidrawImperativeAPI, 'getSceneElementsIncludingDeleted' | 'updateScene' | 'addFiles'>

/**
 * Place on sheet's creator (section 8a, Placing an entry): `element` as one new math element
 * with its top-left at `at`, written with its title, source and stored formats and selected, in
 * one captured write, one undo step, as Add math's is. With a figure, the figure goes in the same
 * write as an image (`image/svg+xml`, its file added first), `BESIDE_GAP` to the right of the
 * element's `width` and top-aligned, in one Excalidraw group with it, both selected: so one undo
 * takes both back. Returns the anchor's id.
 */
export function placeMathElement(
  api: PlaceApi,
  element: PlacedElement,
  at: { x: number; y: number },
  width: number = NEW_ANCHOR_SIZE.width,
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
      ...(element.title && element.titleFormat ? { titleFormat: element.titleFormat } : {}),
    },
  ])
  const { figure } = element
  if (element.drawings && element.drawings.length > 0) {
    // The drawings go back at their saved offsets, in one new group with the block: one write.
    const group = `formula-${crypto.randomUUID()}`
    const { elements, anchorBound } = placedDrawings(element.drawings, anchor.id, at, group)
    const block = { ...anchor, groupIds: [group], boundElements: anchorBound.length > 0 ? anchorBound : null }
    api.updateScene({
      elements: [...api.getSceneElementsIncludingDeleted(), block, ...elements],
      appState: {
        selectedElementIds: Object.fromEntries([block, ...elements].map(({ id }) => [id, true])),
        selectedGroupIds: { [group]: true },
        editingGroupId: null,
      },
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    })
    return anchor.id
  }
  if (!figure) {
    api.updateScene({
      elements: [...api.getSceneElementsIncludingDeleted(), anchor],
      appState: { selectedElementIds: { [anchor.id]: true }, selectedGroupIds: {}, editingGroupId: null },
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    })
    return anchor.id
  }
  const group = `formula-${crypto.randomUUID()}`
  const fileId = figureFileId(figure.svg)
  const now = Date.now()
  const file: BinaryFileData = { id: fileId, mimeType: 'image/svg+xml', dataURL: svgDataUrl(figure.svg), created: now, lastRetrieved: now }
  api.addFiles([file])
  const [image] = convertToExcalidrawElements([
    { type: 'image', fileId, status: 'saved', x: at.x + width + BESIDE_GAP, y: at.y, width: figure.width, height: figure.height },
  ])
  const grouped = [anchor, image].map((each) => ({ ...each, groupIds: [group] }))
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), ...grouped],
    appState: {
      selectedElementIds: { [anchor.id]: true, [image.id]: true },
      selectedGroupIds: { [group]: true },
      editingGroupId: null,
    },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  })
  return anchor.id
}

/** A figure's file id: its own hash, so the same figure placed twice is one file, as Excalidraw keeps an image. */
function figureFileId(svg: string): FileId {
  let hash = 0x811c9dc5
  for (let i = 0; i < svg.length; i++) {
    hash ^= svg.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return `figure-${hash.toString(16).padStart(8, '0')}-${svg.length}` as FileId
}

/** An SVG as a data URL, its text UTF-8 (a label can be Greek). */
function svgDataUrl(svg: string): DataURL {
  const bytes = new TextEncoder().encode(svg)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return `data:image/svg+xml;base64,${btoa(binary)}` as DataURL
}

/**
 * The placing payload of one new element (section 8a, Placing an entry): its ghost box is the
 * element as the overlay lays it out (`preview`), its estimated box until then, with its figure
 * beside it (`beside`); the click writes it with `placeMathElement` and hands its id to `placed`.
 * With `atClick`, the element written is the one it gives for the clicked point ("use yours"
 * reads the sheet around it, and relabels the figure), and `element` is only the ghost's. The
 * figure goes beside the element as the overlay measured it, else its first width.
 */
export function elementPayload<T extends PlacedElement>(
  api: PlaceApi,
  element: T,
  placed: (anchorId: string, written: T) => void,
  atClick: (at: { x: number; y: number }) => T = () => element,
): PlacingPayload {
  const around = element.drawings ? drawingsBox(element.drawings) : null
  const payload: PlacingPayload = {
    size: { width: NEW_ANCHOR_SIZE.width, height: estimatedHeight(element) },
    preview: element,
    ...(element.figure ? { beside: { width: element.figure.width, height: element.figure.height } } : {}),
    ...(around ? { around } : {}),
    place: (at) => {
      const written = atClick(at)
      // The ghost's top-left is at the click; the element goes where it sits in the ghost.
      const { element: offset } = ghostBox(payload.measured ?? payload.size, payload.beside, around ?? undefined)
      placed(placeMathElement(api, written, { x: at.x + offset.x, y: at.y + offset.y }, payload.measured?.width), written)
    },
  }
  return payload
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
