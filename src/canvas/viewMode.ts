import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'

/**
 * Excalidraw's View mode (☰ → Preferences, Alt+R), read from its own state
 * (docs/spec-v1.md section 8, Preferences; section 14, The Excalidraw
 * upgrade). While it is on, nothing the app offers changes the sheet (section
 * 2, Invariants): every way the app writes the scene or the sheet's settings
 * asks this first. Excalidraw's own tools are already read-only there.
 */
export function inViewMode(api: Pick<ExcalidrawImperativeAPI, 'getAppState'>): boolean {
  // `?.`: a test's stand-in for Excalidraw may hold no state yet.
  return api.getAppState()?.viewModeEnabled === true
}

/**
 * Calls `change` with View mode as it is now, and again each time it turns on
 * or off. Returns the function that stops.
 */
export function watchViewMode(
  api: Pick<ExcalidrawImperativeAPI, 'getAppState' | 'onChange'>,
  change: (on: boolean) => void,
): () => void {
  let last = inViewMode(api)
  change(last)
  return api.onChange(() => {
    const on = inViewMode(api)
    if (on === last) return
    last = on
    change(on)
  })
}

/** The Sheet panel's top while View mode is on (spec section 13). */
export const VIEW_MODE_NOTICE = "View mode is on: the sheet can't be changed."
