import { useState } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CaptureUpdateAction, convertToExcalidrawElements } from '@excalidraw/excalidraw'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { SheetCanvas, type SheetCanvasHandle } from '../canvas/SheetCanvas.tsx'
import { createMathAnchorElements } from '../canvas/mathAnchor.ts'
import { MATH_HINT } from '../canvas/mathSelection.ts'
import { AppShell } from '../shell/AppShell.tsx'
import { sceneLoaded, undoControls } from '../test/excalidraw.ts'
import { clickOnCanvas, doubleClickOnCanvas, dragAlong, dragOnCanvas, linePoint } from '../test/gestures.ts'
import { MathOverlay } from './MathOverlay.tsx'

/**
 * The canary's new tools with a math element (docs/spec-v1.md section 8, With
 * a math element; section 14, The Excalidraw upgrade: gestures taken before
 * Excalidraw), against the installed package. Each `without the overlay` case
 * is the control: what Excalidraw does by itself, which the app must change.
 * jsdom runs Excalidraw's own hit-testing and its bucket's region search, so
 * clicks and drags are real input on its interactive canvas. The scene is
 * unscrolled at zoom 1 at the page's origin, so client points equal scene
 * points. Chromium with real keys holds the same in the follow run.
 */
const anchors = (locked = false) =>
  createMathAnchorElements([
    { id: 'm1', x: 100, y: 50, width: 400, height: 72, source: 'R = 10 kohm\nI = 2 mA' },
    { id: 'm2', x: 100, y: 300, width: 400, height: 48, source: 'U = I * R', locked },
  ])

const box = (id: string, x: number, y: number, width = 100, height = 100) =>
  convertToExcalidrawElements(
    [{ type: 'rectangle', id, x, y, width, height, strokeColor: '#1e1e1e', backgroundColor: 'transparent' }],
    { regenerateIds: false },
  )

function Harness({
  elements,
  overlay,
  onReady,
}: {
  elements: readonly ExcalidrawElement[]
  overlay: boolean
  onReady: (handle: SheetCanvasHandle) => void
}) {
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

async function mount({ elements = anchors(), overlay = true }: { elements?: readonly ExcalidrawElement[]; overlay?: boolean } = {}) {
  let handle: SheetCanvasHandle | undefined
  render(<Harness elements={elements} overlay={overlay} onReady={(h) => (handle = h)} />)
  await waitFor(() => expect(handle).toBeDefined())
  const { api, root } = handle!
  await sceneLoaded(api)
  if (overlay) await screen.findAllByRole('list', { name: 'Lines' })
  const container = document.querySelector<HTMLElement>('.excalidraw')!
  const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)))
  return {
    api,
    root,
    settle,
    ...undoControls(document),
    element: (id: string) => api.getSceneElements().find((e) => e.id === id),
    count: () => api.getSceneElements().length,
    selected: () => Object.keys(api.getAppState().selectedElementIds).sort(),
    select: (...ids: string[]) =>
      act(() => {
        api.updateScene({
          appState: { selectedElementIds: Object.fromEntries(ids.map((id) => [id, true])) },
          captureUpdate: CaptureUpdateAction.NEVER,
        })
      }),
    tool: (type: 'lasso' | 'bucketfill' | 'selection') =>
      act(() => {
        api.setActiveTool({ type })
      }),
    activeTool: () => api.getAppState().activeTool.type,
    /** A key as Excalidraw hears it: on its focused container, where its handler is. */
    key: async (key: string, init: KeyboardEventInit = {}) => {
      container.focus()
      act(() => {
        fireEvent.keyDown(container, { key, ...init })
      })
      await settle()
    },
    /** Excalidraw's shape switch, open after a first Tab. */
    shapeSwitch: () => document.querySelector('.ConvertElementTypePopup'),
  }
}

const field = () => screen.queryByRole<HTMLTextAreaElement>('textbox', { name: 'Line source' })

describe('Tab on a math element (section 8: no shape switch)', () => {
  it('without the overlay, Tab opens the shape switch and a second turns the anchor into a diamond', async () => {
    const { key, select, shapeSwitch, element } = await mount({ overlay: false })
    select('m1')

    await key('Tab')
    expect(shapeSwitch()).not.toBeNull()
    await key('Tab')

    expect(element('m1')?.type).toBe('diamond')
  })

  it('with it, Tab twice opens no switch and changes nothing, alone or with a drawing', async () => {
    const { key, select, shapeSwitch, element, canUndo } = await mount({
      elements: [...anchors(), ...box('d1', 600, 50)],
    })
    for (const selection of [['m1'], ['m1', 'd1']]) {
      select(...selection)
      const before = { m1: element('m1')?.version, d1: element('d1')?.version }

      await key('Tab')
      await key('Tab')
      await key('Tab', { shiftKey: true })

      expect(shapeSwitch()).toBeNull()
      expect(element('m1')?.type).toBe('rectangle')
      expect(element('d1')?.type).toBe('rectangle')
      expect({ m1: element('m1')?.version, d1: element('d1')?.version }).toEqual(before)
    }
    expect(canUndo()).toBe(false)
  })

  it('with only drawings selected, Tab is still Excalidraw’s switch', async () => {
    const { key, select, shapeSwitch, element } = await mount({ elements: [...anchors(), ...box('d1', 600, 50)] })
    select('d1')

    await key('Tab')
    expect(shapeSwitch()).not.toBeNull()
    await key('Tab')

    expect(element('d1')?.type).toBe('diamond')
    expect(element('m1')?.type).toBe('rectangle')
  })

  it('a line open in its field keeps Tab', async () => {
    const { select, key } = await mount()
    select('m1')
    await key('Enter')
    expect(field()).not.toBeNull()

    act(() => {
      fireEvent.keyDown(field()!, { key: 'Tab' })
    })

    expect(field()).not.toBeNull()
  })
})

describe('an anchor is always a rectangle (section 2, Invariants)', () => {
  const asShape = (type: 'diamond' | 'ellipse') =>
    anchors().map((element) => (element.id === 'm1' ? ({ ...element, type } as ExcalidrawElement) : element))

  it.each(['diamond', 'ellipse'] as const)('one loaded as a %s is a rectangle again, its math drawn, with no undo step', async (type) => {
    const { element, canUndo } = await mount({ elements: asShape(type) })

    await waitFor(() => expect(element('m1')?.type).toBe('rectangle'))
    expect(element('m1')?.customData?.source).toBe('R = 10 kohm\nI = 2 mA')
    expect(document.querySelector('[data-anchor-id="m1"]')).not.toBeNull()
    expect(canUndo()).toBe(false)
  })

  it('one pasted in as a diamond is put back with no step of its own', async () => {
    const { api, element, undo, settle } = await mount()
    const pasted = { ...element('m1')!, id: 'p1', y: 500, type: 'diamond' } as ExcalidrawElement

    act(() => {
      api.updateScene({
        elements: [...api.getSceneElementsIncludingDeleted(), pasted],
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      })
    })
    await settle()
    expect(element('p1')?.type).toBe('rectangle')

    // The paste's one step takes it away whole: the restore left none of its own.
    undo()
    await settle()
    expect(element('p1')).toBeUndefined()
  })
})

describe('the bucket (section 8: it fills nothing inside a math element)', () => {
  const fills = (api: SheetCanvasHandle['api']) =>
    api.getSceneElements().filter((e) => e.type === 'line' && 'polygon' in e && e.polygon)

  it('without the overlay, a click inside a math element fills the whole element', async () => {
    const { api, tool } = await mount({ overlay: false })
    tool('bucketfill')

    clickOnCanvas({ clientX: 300, clientY: 80 })

    const [fill] = fills(api)
    expect(fill).toBeDefined()
    expect([Math.round(fill.width), Math.round(fill.height)]).toEqual([400, 72])
  })

  it('with it, a click inside a math element adds nothing, and the tool stays the bucket', async () => {
    const { count, tool, activeTool, canUndo } = await mount()
    const before = count()
    tool('bucketfill')

    clickOnCanvas({ clientX: 300, clientY: 80 })
    clickOnCanvas(linePoint('m2', 1, 200))

    expect(count()).toBe(before)
    expect(activeTool()).toBe('bucketfill')
    expect(canUndo()).toBe(false)
  })

  it('a locked math element is the same', async () => {
    const { count, tool } = await mount({ elements: anchors(true) })
    const before = count()
    tool('bucketfill')

    clickOnCanvas(linePoint('m2', 1, 200))

    expect(count()).toBe(before)
  })

  it('a click inside a drawing fills it, a drawing on top of a math element included', async () => {
    const { api, tool, activeTool } = await mount({
      elements: [...anchors(), ...box('beside', 600, 50), ...box('onTop', 250, 60, 60, 50)],
    })
    tool('bucketfill')

    clickOnCanvas({ clientX: 650, clientY: 100 })
    clickOnCanvas({ clientX: 280, clientY: 85 })

    const sizes = fills(api).map((fill) => [Math.round(fill.width), Math.round(fill.height)])
    expect(sizes).toContainEqual([100, 100])
    expect(sizes).toContainEqual([60, 50])
    expect(sizes).not.toContainEqual([400, 72])
    expect(activeTool()).toBe('bucketfill')
  })
})

describe('the lasso (section 8: it counts as selecting)', () => {
  it('without the overlay, Enter and a double-click open no line under the lasso', async () => {
    const { tool, select, key, element } = await mount({ overlay: false })
    tool('lasso')
    select('m1')

    await key('Enter')
    doubleClickOnCanvas({ clientX: 300, clientY: 74 })

    expect(element('m1')?.customData?.source).toBe('R = 10 kohm\nI = 2 mA')
    expect(field()).toBeNull()
  })

  it('with one math element lassoed, Enter opens its last line and the lasso stays', async () => {
    const { tool, select, key, activeTool } = await mount()
    tool('lasso')
    select('m1')

    await key('Enter')

    expect(field()?.value).toBe('I = 2 mA')
    expect(activeTool()).toBe('lasso')
  })

  it('a double-click opens the line clicked', async () => {
    const { tool, select } = await mount()
    tool('lasso')
    select('m1')

    doubleClickOnCanvas(linePoint('m1', 1, 200))

    expect(field()?.value).toBe('R = 10 kohm')
  })

  it('the hint for a selected math element shows, where Excalidraw draws none', async () => {
    const { root, tool, select, settle } = await mount()
    tool('lasso')
    select('m1')
    await settle()

    expect(document.querySelector('.HintViewer')).toBeNull()
    expect(root.dataset.mathLasso).toBe('')
    expect(root.style.getPropertyValue('--math-hint')).toBe(JSON.stringify(MATH_HINT))

    select('m1', 'm2')
    await settle()
    expect(root.dataset.mathLasso).toBeUndefined()
  })

  it('a loop selects math elements and drawings and skips a locked one, as the marquee does', async () => {
    const { api, tool, selected, activeTool } = await mount({ elements: [...anchors(true), ...box('d1', 600, 50)] })
    tool('lasso')
    // jsdom lays nothing out, so Excalidraw sees a canvas of no size and no
    // element as visible, which is what a lasso selects from.
    act(() => {
      api.updateScene({ appState: { width: 1024, height: 768 }, captureUpdate: CaptureUpdateAction.NEVER })
    })

    await dragAlong([
      { clientX: 50, clientY: 20 },
      { clientX: 800, clientY: 20 },
      { clientX: 800, clientY: 400 },
      { clientX: 50, clientY: 400 },
      { clientX: 50, clientY: 25 },
    ])

    expect(selected()).toEqual(['d1', 'm1'])
    expect(activeTool()).toBe('lasso')
  })

  it('a drag begun inside a math element draws the lasso and moves nothing', async () => {
    const { tool, element } = await mount()
    tool('lasso')

    await dragOnCanvas({ clientX: 300, clientY: 80 }, { clientX: 340, clientY: 160 })

    expect({ x: element('m1')?.x, y: element('m1')?.y }).toEqual({ x: 100, y: 50 })
  })
})

describe('a sticky note (section 8: a drawing)', () => {
  const note = () =>
    convertToExcalidrawElements(
      [{ type: 'stickynote', id: 'n1', x: 150, y: 40, width: 250, height: 250 } as never],
      { regenerateIds: false },
    )

  it('placed on a math element, it lies under the math', async () => {
    await mount({ elements: [...anchors(), ...note()] })
    const canvas = document.querySelector('canvas.interactive')!
    const math = document.querySelector('[data-anchor-id="m1"]')!

    // The overlay comes later in the stage than Excalidraw's canvases, at the same layer.
    expect(canvas.compareDocumentPosition(math) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('a double-click on the note over math is the note’s', async () => {
    const { api } = await mount({ elements: [...anchors(), ...note()] })

    doubleClickOnCanvas(linePoint('m1', 1, 200))

    expect(field()).toBeNull()
    expect(api.getAppState().editingTextElement).not.toBeNull()
    const editor = document.querySelector('textarea.excalidraw-wysiwyg')!
    fireEvent.keyDown(editor, { key: 'Escape' })
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
  })
})
