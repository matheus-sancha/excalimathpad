import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'

/**
 * Excalidraw draws its trails (the laser pointer, the lasso, draw to shape,
 * the eraser) on `.SVGLayer`, `position: fixed` at the window's top-left, in
 * window coordinates (`sceneCoordsToViewportCoords`, which adds the canvas's
 * `offsetLeft` and `offsetTop`). A box around the canvas with `contain` or a
 * `transform`, as an Obsidian tab has, becomes the fixed layer's containing
 * block instead of the window, so every trail is drawn that box's distance
 * from the pointer (spec section 12a, found in the upgrade's hand check).
 *
 * So the app places the layer itself, with `data-math-view` on `root`:
 * `SheetCanvas.css` makes it `absolute` inside `.excalidraw` and moves it back
 * by the canvas's own offsets, kept in `--math-view-left` and `--math-view-top`
 * from Excalidraw's app state. Its top-left is then the window's whatever is
 * around the view, and on the web, where the canvas fills the window, it sits
 * where it did. Not public API: the follow run holds it in Chromium, with the
 * view offset inside a contained box. Returns the function that stops.
 */
export function placeSvgLayer(
  api: Pick<ExcalidrawImperativeAPI, 'getAppState' | 'onChange'>,
  root: HTMLElement,
): () => void {
  root.dataset.mathView = ''
  const place = () => {
    const { offsetLeft, offsetTop } = api.getAppState()
    root.style.setProperty('--math-view-left', `${offsetLeft}px`)
    root.style.setProperty('--math-view-top', `${offsetTop}px`)
  }
  place()
  const stop = api.onChange(place)
  return () => {
    stop()
    delete root.dataset.mathView
    root.style.removeProperty('--math-view-left')
    root.style.removeProperty('--math-view-top')
  }
}
