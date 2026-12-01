import type { FileLike } from './attachments.ts'

/**
 * The Math assistant tab keeps every drop off the canvas (docs/spec-v1.md section 8,
 * Attachments: Three ways in; section 14, 0.10.0). A plain listener on the tab's body prevents
 * and stops `dragover` and `drop`, with or without a setup: Excalidraw's own drop handler is a
 * React prop on its container, above the tab, so a drop stopped here never reaches it, and a
 * picture never lands on the sheet nor a PDF opens Excalidraw's error. The app's file routes
 * listen higher, in capture (`fileRoutes.ts`), and take a sheet file first, so one dropped here
 * never arrives. `attachDrop.excalidraw.test.tsx` holds both against the installed Excalidraw,
 * with the control.
 *
 * It stops `dragenter` and `dragleave` too: the pinned Excalidraw's `FileDropOverlay` counts them
 * on its container, and a PDF dragged over the tab would otherwise show its "replace the scene"
 * overlay over the editor while the file is aimed at the tab (the contract test's third control).
 */
export interface TabDrop {
  /** Whether a file is being dragged over the tab now. */
  over: (dragging: boolean) => void
  /** The files dropped, as the drop's own window made them. */
  drop: (files: readonly FileLike[]) => void
}

/** Listens on `tab` until the returned function is called. */
export function keepDrops(tab: HTMLElement, on: TabDrop): () => void {
  // Enters and leaves come in pairs through the tab's children: the tab is left at zero.
  let depth = 0
  const carriesFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files')
  const enter = (event: DragEvent) => {
    event.stopPropagation()
    if (!carriesFiles(event)) return
    depth++
    on.over(true)
  }
  const leave = (event: DragEvent) => {
    event.stopPropagation()
    if (!carriesFiles(event)) return
    depth = Math.max(0, depth - 1)
    if (depth === 0) on.over(false)
  }
  const over = (event: DragEvent) => {
    event.preventDefault()
    event.stopPropagation()
  }
  const drop = (event: DragEvent) => {
    event.preventDefault()
    event.stopPropagation()
    depth = 0
    on.over(false)
    // Read as a list, never tested against this window's `File`.
    on.drop(Array.from(event.dataTransfer?.files ?? []))
  }
  tab.addEventListener('dragenter', enter)
  tab.addEventListener('dragleave', leave)
  tab.addEventListener('dragover', over)
  tab.addEventListener('drop', drop)
  return () => {
    tab.removeEventListener('dragenter', enter)
    tab.removeEventListener('dragleave', leave)
    tab.removeEventListener('dragover', over)
    tab.removeEventListener('drop', drop)
  }
}
