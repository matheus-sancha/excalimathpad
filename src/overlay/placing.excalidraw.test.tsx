import { useState } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SheetCanvas, type SheetCanvasHandle } from '../canvas/SheetCanvas.tsx'
import { createMathAnchorElements, isMathAnchor } from '../canvas/mathAnchor.ts'
import { cancelPlacing, startPlacing, type PlacingPayload } from '../canvas/placing.ts'
import { AppShell } from '../shell/AppShell.tsx'
import { sceneLoaded, undoControls } from '../test/excalidraw.ts'
import { clickOnCanvas, interactiveCanvas, type ClientPoint } from '../test/gestures.ts'
import { MathOverlay } from './MathOverlay.tsx'

/**
 * Placing carries what it places (docs/spec-v1.md section 8, Add math, and
 * section 8a, Placing an entry): a payload's ghost box and its click, against the
 * real Excalidraw 0.18.1. Add math is one payload (`addMath.excalidraw.test.tsx`);
 * these place another. The scene is scrolled, so the press's scene point is
 * not its client point: jsdom puts the stage at the page's origin, and at zoom
 * 1 the scene point is the client point less the scroll.
 */
const existing = createMathAnchorElements([
  { id: 'm1', x: 100, y: 50, width: 400, height: 72, source: 'R = 10 kohm\nI = 2 mA' },
])
const scroll = { scrollX: -100, scrollY: -50 }

function Harness({ onReady }: { onReady: (handle: SheetCanvasHandle) => void }) {
  const [canvas, setCanvas] = useState<SheetCanvasHandle | null>(null)
  return (
    <AppShell
      canvas={
        <SheetCanvas
          initialElements={existing}
          onReady={(handle) => {
            setCanvas(handle)
            onReady(handle)
          }}
        />
      }
      overlay={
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

async function mount() {
  let handle: SheetCanvasHandle | undefined
  render(<Harness onReady={(h) => (handle = h)} />)
  await waitFor(() => expect(handle).toBeDefined())
  const { api } = handle!
  await sceneLoaded(api)
  act(() => api.updateScene({ appState: scroll }))
  const container = document.querySelector<HTMLElement>('.excalidraw')!
  return {
    api,
    ...undoControls(document),
    anchors: () => api.getSceneElements().filter(isMathAnchor),
    tool: () => api.getAppState().activeTool,
    start: (payload: PlacingPayload) => act(() => startPlacing(api, payload)),
    key: (key: string) =>
      act(() => {
        fireEvent.keyDown(container, { key })
      }),
  }
}

/** A payload that isn't Add math's: a box of its own size, and a creator that writes nothing. */
const payload = (width: number, height: number) => ({ size: { width, height }, place: vi.fn() })
const ghost = () => screen.queryByTestId('placing-ghost')
const moveOverCanvas = (point: ClientPoint) =>
  act(() => {
    fireEvent.pointerMove(interactiveCanvas(), { ...point, pointerType: 'mouse' })
  })
const at = { clientX: 300, clientY: 400 }
const sceneAt = { x: 400, y: 450 }

describe('placing a payload', () => {
  it('shows a ghost box of the payload’s size, and the click calls its creator once at the scene point', async () => {
    const { start, tool, anchors, canUndo } = await mount()
    const block = payload(520, 180)

    start(block)
    moveOverCanvas(at)
    expect(ghost()).toHaveStyle({ width: '520px', height: '180px', transform: 'translate(300px, 400px) scale(1)' })
    expect(block.place).not.toHaveBeenCalled()

    clickOnCanvas(at)

    expect(block.place).toHaveBeenCalledOnce()
    expect(block.place).toHaveBeenCalledWith(sceneAt)
    expect(tool().type).toBe('selection')
    expect(ghost()).toBeNull()
    // The creator wrote nothing, so neither did placing.
    expect(anchors()).toHaveLength(1)
    expect(canUndo()).toBe(false)
  })

  it('places once: the next click calls nothing', async () => {
    const { start } = await mount()
    const block = payload(520, 180)
    start(block)
    clickOnCanvas(at)

    clickOnCanvas({ clientX: 600, clientY: 600 })

    expect(block.place).toHaveBeenCalledOnce()
  })

  it('Esc cancels it: the creator is never called, and there is no undo step', async () => {
    const { start, key, tool, anchors, canUndo } = await mount()
    const block = payload(520, 180)
    start(block)

    key('Escape')
    clickOnCanvas(at)

    expect(block.place).not.toHaveBeenCalled()
    expect(tool().type).toBe('selection')
    expect(anchors()).toHaveLength(1)
    expect(canUndo()).toBe(false)
  })

  it('cancelling from code is the same as Esc', async () => {
    const { api, start, canUndo } = await mount()
    const block = payload(520, 180)
    start(block)

    act(() => cancelPlacing(api))
    clickOnCanvas(at)

    expect(block.place).not.toHaveBeenCalled()
    expect(canUndo()).toBe(false)
  })
})

describe('a second placing while one is under way', () => {
  it('replaces the first: its ghost box shows, and the click calls only its creator', async () => {
    const { start } = await mount()
    const first = payload(520, 180)
    const second = payload(200, 90)
    start(first)
    moveOverCanvas(at)
    expect(ghost()).toHaveStyle({ width: '520px', height: '180px' })

    start(second)
    expect(ghost()).toHaveStyle({ width: '200px', height: '90px' })
    clickOnCanvas(at)

    expect(first.place).not.toHaveBeenCalled()
    expect(second.place).toHaveBeenCalledWith(sceneAt)
  })

  it('M while another payload is placing starts Add math in its place', async () => {
    const { start, key, anchors } = await mount()
    const block = payload(520, 180)
    start(block)
    moveOverCanvas(at)

    key('m')
    expect(ghost()).toHaveStyle({ width: '305px', height: '48px' })
    clickOnCanvas(at)

    expect(block.place).not.toHaveBeenCalled()
    const placed = anchors().filter(({ id }) => id !== 'm1')
    expect(placed).toHaveLength(1)
    expect(placed[0]).toMatchObject({ ...sceneAt, customData: { kind: 'math', source: '' } })
  })
})
