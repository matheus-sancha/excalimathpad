import { CaptureUpdateAction } from '@excalidraw/excalidraw'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import { createMathAnchorElements } from './mathAnchor.ts'
import { startPlacing, type PlacingPayload } from './placing.ts'

/**
 * Add math (docs/spec-v1.md section 8): one placing payload (`placing.ts`), the
 * empty element. The click puts it down with its top-left at the press,
 * selected, and its first line opens.
 */

/**
 * A new element's box until its first size write, which follows at once: the
 * empty element as it lays out, its field at the minimum width
 * (`MathOverlay.css`). Add math's ghost box shows the same size.
 */
export const NEW_ANCHOR_SIZE = { width: 305, height: 48 }

type AddMathApi = Pick<
  ExcalidrawImperativeAPI,
  'getAppState' | 'getSceneElementsIncludingDeleted' | 'setActiveTool' | 'setCursor' | 'updateScene'
>

// What follows Add math's click in each editor: the overlay opens the first line.
const openers = new WeakMap<object, (anchorId: string) => void>()

/**
 * Add math's payload: the empty element at the click.
 *
 * - Add math is exactly one undo step. The element and its selection go in one
 *   `updateScene`: starting the tool cleared the selection, and Excalidraw
 *   records selection changes, so a separate select would make undo take two
 *   steps whenever something was selected before (spec section 14).
 * - Then the element goes to what `watchAddMath` was given, if anything.
 */
export function addMathPayload(api: AddMathApi): PlacingPayload {
  return {
    size: NEW_ANCHOR_SIZE,
    place: ({ x, y }) => {
      const [anchor] = createMathAnchorElements([
        { id: `math-${crypto.randomUUID()}`, x, y, ...NEW_ANCHOR_SIZE },
      ])
      api.updateScene({
        elements: [...api.getSceneElementsIncludingDeleted(), anchor],
        appState: { selectedElementIds: { [anchor.id]: true } },
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      })
      openers.get(api)?.(anchor.id)
    },
  }
}

/** Starts placing Add math's payload: M, the More tools item, the vault's command. */
export function startAddMath(api: AddMathApi) {
  startPlacing(api, addMathPayload(api))
}

/**
 * Hands each element Add math places in this editor to `opened`, after its
 * write. Returns the function that stops.
 */
export function watchAddMath(api: AddMathApi, opened: (anchorId: string) => void): () => void {
  openers.set(api, opened)
  return () => {
    if (openers.get(api) === opened) openers.delete(api)
  }
}
