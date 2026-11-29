import { CaptureUpdateAction, newElementWith } from '@excalidraw/excalidraw'
import type { ExcalidrawElement, ExcalidrawRectangleElement } from '@excalidraw/excalidraw/element/types'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import { ANCHOR_STYLE, isAnchorKind } from './mathAnchor.ts'

/**
 * Keeps every anchor a rectangle in the fixed style (docs/spec-v1.md section
 * 4, Selected math element; section 8, With a math element). Paste styles, a
 * style change on a mixed selection, a hand-edited file, or Excalidraw's shape
 * switch (a file or a paste of a diamond) can change it; the app writes it back
 * with no undo step. Opacity isn't part of the fixed style, so it is never
 * restored. Anchors are found by their kind (`isAnchorKind`), so one that is no
 * longer a rectangle is found too.
 */

type StyleKey = keyof typeof ANCHOR_STYLE
const STYLE_KEYS = Object.keys(ANCHOR_STYLE) as StyleKey[]

/** The fixed style, and the rectangle an anchor always is. */
export function hasAnchorStyle(element: ExcalidrawElement): boolean {
  return element.type === 'rectangle' && STYLE_KEYS.every((key) => element[key] === ANCHOR_STYLE[key])
}

/** The slice of Excalidraw's API a style restore needs. */
export type StyleRestoreApi = Pick<
  ExcalidrawImperativeAPI,
  'getSceneElementsIncludingDeleted' | 'updateScene'
>

/**
 * True when some anchor has lost the fixed style or its rectangle. Cheap
 * enough for every `onChange`, so the caller sets up a write only when there
 * is one to make.
 */
export function anchorStylesChanged(api: Pick<StyleRestoreApi, 'getSceneElementsIncludingDeleted'>) {
  return api
    .getSceneElementsIncludingDeleted()
    .some((element) => isAnchorKind(element) && !hasAnchorStyle(element))
}

/**
 * Writes the fixed style and the rectangle back to every anchor that lost
 * them, in one update. Anchors that have them are left alone, so calling this
 * from `onChange` settles after one write. Returns whether it wrote.
 *
 * `newElementWith` + `CaptureUpdateAction.NEVER`, called from `onChange`: the
 * restore lands before Excalidraw records the change that broke the style, so
 * a paste styles on math alone adds no undo step at all, and one on a mixed
 * selection records only the drawings' change
 * (`anchorStyle.excalidraw.test.tsx`, with the control). A diamond or an
 * ellipse keeps its box, so it is the same rectangle it was before the switch.
 */
export function restoreAnchorStyles(api: StyleRestoreApi): boolean {
  let wrote = false
  const elements = api.getSceneElementsIncludingDeleted().map((element) => {
    if (!isAnchorKind(element) || hasAnchorStyle(element)) return element
    wrote = true
    // Excalidraw's own switch is the same spread with another `type`.
    return newElementWith(element as ExcalidrawRectangleElement, { ...ANCHOR_STYLE, type: 'rectangle' })
  })
  if (wrote) api.updateScene({ elements, captureUpdate: CaptureUpdateAction.NEVER })
  return wrote
}
