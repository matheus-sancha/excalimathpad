import type { AppState, ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import type { NewElement } from './insertElements.ts'
import { inViewMode } from './viewMode.ts'

/**
 * Placing (docs/spec-v1.md section 8, Add math; section 8a, Placing an entry): the
 * mode between a start (Add math, and later Place on sheet) and the click that
 * puts something down. It is a public Excalidraw custom tool, per ADR 0001, and
 * what it places is a **payload** kept beside it, per editor: never in the
 * scene, and no undo step until the click. Excalidraw draws nothing for a
 * custom tool, and a click with it neither selects nor moves what lies under
 * the pointer, so a payload can be placed on top of an element
 * (`addMath.excalidraw.test.tsx`).
 *
 * There is one placing tool, whatever the payload; its name is Add math's,
 * which came first.
 */
export const PLACING_TOOL = 'add-math'

/** A box's size in scene units. */
export interface PlacingSize {
  width: number
  height: number
}

/** What placing puts down. */
export interface PlacingPayload {
  /** The ghost box's size, in scene units: the box the click puts down. */
  size: PlacingSize
  /**
   * What the click puts down, when it is a math element the overlay can lay out before it
   * exists (Place on sheet's block): the ghost box then takes its laid-out size, and `size`
   * only until it is measured.
   */
  preview?: NewElement
  /**
   * The click: writes what is placed, its top-left at `at`, the press's scene
   * point, then does whatever follows (Add math opens the element's first
   * line). Called once, after the tool has returned to selection.
   */
  place: (at: { x: number; y: number }) => void
}

type PlacingApi = Pick<ExcalidrawImperativeAPI, 'getAppState' | 'onPointerUp' | 'setActiveTool' | 'setCursor'>

// The payload under way in each editor, read only while its tool is active.
const payloads = new WeakMap<object, PlacingPayload>()

export function isPlacing({ activeTool }: Pick<AppState, 'activeTool'>): boolean {
  return activeTool.type === 'custom' && activeTool.customType === PLACING_TOOL
}

/** The payload being placed in this editor, or null when it isn't placing. */
export function placingPayload(api: Pick<ExcalidrawImperativeAPI, 'getAppState'>): PlacingPayload | null {
  return isPlacing(api.getAppState()) ? (payloads.get(api) ?? null) : null
}

/**
 * Excalidraw 0.18's typings take `setCursor` from a private member of its
 * `App`, which resolves to `any`. This is its shape in the package: a CSS
 * cursor for the canvas.
 */
interface CursorApi {
  setCursor(cursor: string): void
}

/** Sets the canvas's cursor through Excalidraw's own `setCursor`. */
export function setCanvasCursor(api: Pick<ExcalidrawImperativeAPI, 'setCursor'>, cursor: string) {
  ;(api as unknown as CursorApi).setCursor(cursor)
}

/**
 * Starts placing `payload`. Started while placing, it replaces the payload
 * under way, so only the last one started is placed (the same payload again
 * keeps placing). Every way to place comes here (M, the More tools item, the
 * Obsidian command, and later Place on sheet), so this is where View mode stops it
 * (section 8, Preferences): placing would write the scene.
 */
export function startPlacing(
  api: Pick<PlacingApi, 'getAppState' | 'setActiveTool' | 'setCursor'>,
  payload: PlacingPayload,
) {
  if (inViewMode(api)) return
  // Set before the tool, so the change Excalidraw reports reads the new payload.
  payloads.set(api, payload)
  api.setActiveTool({ type: 'custom', customType: PLACING_TOOL })
  setCanvasCursor(api, 'crosshair')
}

/** Leaves placing with nothing placed: the payload is never called, and no undo step. */
export function cancelPlacing(api: Pick<PlacingApi, 'getAppState' | 'setActiveTool'>) {
  if (!isPlacing(api.getAppState())) return
  payloads.delete(api)
  api.setActiveTool({ type: 'selection' })
}

/**
 * While placing, turns the next click on the canvas into the payload's `place`
 * at the press's scene point, and holds the crosshair. Returns the function
 * that stops.
 *
 * - The tool returns to selection first, so each start places once.
 * - A tap that places cancels its own compatibility mouse events, so the line it opens keeps
 *   the focus (by touch, section 8a).
 * - Excalidraw resets the cursor on every pointer move, so the crosshair is set
 *   again two animation frames after each one (spec section 14).
 */
export function watchPlacing(api: PlacingApi, root: HTMLElement): () => void {
  // A tap's compatibility mouse events come after its touchend, so after the line the click
  // opened: their mousedown would move the focus off it, on Android (section 8a, by touch).
  // The tap that places cancels them at its touchend, which is still to come.
  let touch = false
  const onPointerDown = (event: PointerEvent) => {
    touch = event.pointerType === 'touch'
  }
  root.addEventListener('pointerdown', onPointerDown, true)
  const doc = root.ownerDocument
  let endTap = () => {}
  const cancelCompatibility = () => {
    endTap()
    const onTouchEnd = (event: TouchEvent) => {
      if (event.cancelable) event.preventDefault()
      endTap()
    }
    const timer = window.setTimeout(() => endTap(), 1000)
    doc.addEventListener('touchend', onTouchEnd, { capture: true, passive: false })
    endTap = () => {
      window.clearTimeout(timer)
      doc.removeEventListener('touchend', onTouchEnd, true)
      endTap = () => {}
    }
  }

  const offPointerUp = api.onPointerUp((tool, pointerDownState) => {
    if (tool.type !== 'custom' || tool.customType !== PLACING_TOOL) return
    const payload = payloads.get(api)
    payloads.delete(api)
    api.setActiveTool({ type: 'selection' })
    if (touch) cancelCompatibility()
    payload?.place({ x: pointerDownState.origin.x, y: pointerDownState.origin.y })
  })

  let frame = 0
  const onPointerMove = () => {
    if (!isPlacing(api.getAppState())) return
    window.cancelAnimationFrame(frame)
    frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(() => {
        if (isPlacing(api.getAppState())) setCanvasCursor(api, 'crosshair')
      })
    })
  }
  root.addEventListener('pointermove', onPointerMove, true)

  return () => {
    offPointerUp()
    endTap()
    root.removeEventListener('pointerdown', onPointerDown, true)
    window.cancelAnimationFrame(frame)
    root.removeEventListener('pointermove', onPointerMove, true)
  }
}
