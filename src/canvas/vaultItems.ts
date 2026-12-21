/**
 * The class on the canvas's box in an Obsidian tab. `SheetCanvas.css` hides,
 * under it, what `VAULT_HIDDEN` names; `vaultItems.excalidraw.test.tsx` holds
 * the contract against the installed package.
 */
export const VAULT_CLASS = 'sheet-canvas--vault'

/**
 * Excalidraw's items hidden in the plugin (docs/spec-v1.md section 8, Inside
 * an Obsidian tab), by the selectors `SheetCanvas.css` hides under
 * `VAULT_CLASS`. Excalidraw has no prop for any of them (0.18.1, and the canary `0.18.0-9fbeaed`). Web Embed and
 * Mermaid to Excalidraw share one test id there, and the Generate heading over
 * them is a plain `div`, left empty once they go. Its command palette needs no
 * hiding: the package doesn't render it unless the host does.
 */
export const VAULT_HIDDEN = {
  /** Web Embed and Mermaid to Excalidraw, in More tools. */
  embedAndMermaid: '.App-toolbar__extra-tools-dropdown [data-testid="toolbar-embeddable"]',
  /** More tools' Generate heading. */
  generateHeading: '.App-toolbar__extra-tools-dropdown .dropdown-menu-container > div:not([class])',
  /** Browse libraries, in the library. */
  browseLibraries: '.library-menu-browse-button',
  /** Copy to clipboard as SVG, in the context menu. */
  copyAsSvg: '.context-menu [data-testid="copyAsSvg"]',
} as const

/**
 * The class on the canvas's box, in both homes, while Export's switch is on (section 11a, 0.14.0).
 * `SheetCanvas.css` hides, under it, what `EXPORT_HIDDEN` names: Excalidraw's Copy to clipboard as
 * PNG draws a math element as its empty dashed box, and Export…'s Copy is the only PNG route.
 */
export const EXPORT_CLASS = 'sheet-canvas--export'

/** Excalidraw's items hidden in both homes while Export's switch is on, by the selectors `SheetCanvas.css` hides. */
export const EXPORT_HIDDEN = {
  /** Copy to clipboard as PNG, in the context menu. */
  copyAsPng: '.context-menu [data-testid="copyAsPng"]',
} as const

/**
 * Copy to clipboard as PNG's key in the pinned package (its `keyTest`: the C key's code with
 * Shift and Alt, whatever else is held; Shift+Alt+C in its shortcut list).
 */
export function isCopyAsPngKey(event: KeyboardEvent): boolean {
  return event.code === 'KeyC' && event.altKey && event.shiftKey
}

/**
 * Swallows Copy to clipboard as PNG's key on the canvas's box, in the capture phase, before
 * Excalidraw's React handler hears it (section 11a, 0.14.0). Returns the function that stops.
 */
export function swallowCopyAsPngKey(root: HTMLElement): () => void {
  const onKeyDown = (event: KeyboardEvent) => {
    if (!isCopyAsPngKey(event)) return
    event.preventDefault()
    event.stopPropagation()
  }
  root.addEventListener('keydown', onKeyDown, true)
  return () => root.removeEventListener('keydown', onKeyDown, true)
}
