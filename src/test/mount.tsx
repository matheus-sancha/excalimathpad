import { useState, type ReactElement } from 'react'
import { render, waitFor } from '@testing-library/react'
import { expect } from 'vitest'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { SheetCanvas, type SheetCanvasHandle } from '../canvas/SheetCanvas.tsx'
import { MathOverlay } from '../overlay/MathOverlay.tsx'
import { AppShell } from '../shell/AppShell.tsx'
import { sceneLoaded } from './excalidraw.ts'

/**
 * Renders a tree holding one `SheetCanvas` and waits for it: `ui` gets the
 * `onReady` to give that canvas. Resolves with the canvas's handle and the
 * render once Excalidraw has loaded the scene (`sceneLoaded`).
 */
export async function mountCanvas(ui: (onReady: (handle: SheetCanvasHandle) => void) => ReactElement) {
  let ready: SheetCanvasHandle | undefined
  const view = render(ui((handle) => (ready = handle)))
  await waitFor(() => expect(ready).toBeDefined())
  const handle = ready!
  await sceneLoaded(handle.api)
  return { handle, view }
}

/** `mountCanvas` for the overlay's tests: the app's shell with a canvas holding `elements`, and the math overlay over it unless `overlay` is false, as the app puts them together. */
export function mountOverlay({ elements, overlay = true }: { elements: readonly ExcalidrawElement[]; overlay?: boolean }) {
  function OverlayHarness({ onReady }: { onReady: (handle: SheetCanvasHandle) => void }) {
    const [canvas, setCanvas] = useState<SheetCanvasHandle | null>(null)
    return (
      <AppShell
        canvas={
          <SheetCanvas
            initialElements={elements}
            onReady={(handle) => {
              setCanvas(handle)
              onReady(handle)
            }}
          />
        }
        overlay={
          overlay &&
          canvas && (
            <MathOverlay
              api={canvas.api}
              canvasRoot={canvas.root}
              forwardWheel={canvas.forwardWheel}
              focusCanvas={canvas.focusCanvas}
            />
          )
        }
      />
    )
  }
  return mountCanvas((onReady) => <OverlayHarness onReady={onReady} />)
}
