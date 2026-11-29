import { useState } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CaptureUpdateAction, newElementWith } from '@excalidraw/excalidraw'
import type { NormalizedZoomValue } from '@excalidraw/excalidraw/types'
import { SheetCanvas, type SheetCanvasHandle } from '../canvas/SheetCanvas.tsx'
import { createMathAnchorElements } from '../canvas/mathAnchor.ts'
import { AppShell } from '../shell/AppShell.tsx'
import { sceneLoaded, undoControls } from '../test/excalidraw.ts'
import { doubleClickLine, doubleClickOnCanvas } from '../test/gestures.ts'
import { MathOverlay } from './MathOverlay.tsx'
import { resultsOf as sheetResults } from '../test/sheetView.ts'

/**
 * The overlay against the real Excalidraw (not the fake in
 * MathOverlay.test.tsx): proves Excalidraw fires onChange / onScrollChange the
 * way the overlay relies on, and that its undo stack takes the steps in
 * docs/spec-v1.md section 6. Same composition as App, with the handle exposed
 * to the test.
 */
const initialElements = createMathAnchorElements([
  { id: 'm1', x: 100, y: 50, width: 400, height: 72, source: 'R = 10 kohm\nI = 2 mA' },
  { id: 'm2', x: 100, y: 200, width: 400, height: 48, source: 'U = I * R' },
])

function Harness({ onReady }: { onReady: (handle: SheetCanvasHandle) => void }) {
  const [canvas, setCanvas] = useState<SheetCanvasHandle | null>(null)
  return (
    <AppShell
      canvas={
        <SheetCanvas
          initialElements={initialElements}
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

const elementOf = (id: string) =>
  document.querySelector<HTMLElement>(`[data-anchor-id="${id}"]`)
const transformOf = (id: string) => elementOf(id)?.style.transform
const resultsOf = (id: string) => sheetResults(elementOf(id))

let api: SheetCanvasHandle['api']

async function mount() {
  let handle: SheetCanvasHandle | undefined
  render(<Harness onReady={(h) => (handle = h)} />)
  await screen.findAllByRole('list', { name: 'Lines' })
  api = handle!.api
  await sceneLoaded(api)
  return {
    api,
    ...undoControls(document),
    sourceOf: (id = 'm1') =>
      api.getSceneElements().find((e) => e.id === id)?.customData?.source as string,
    /** `customData.formats`: each line's stored format (M4e), undefined when no line has one. */
    formatsOf: (id = 'm1') =>
      api.getSceneElements().find((e) => e.id === id)?.customData?.formats as string | undefined,
    sceneCount: () => api.getSceneElements().length,
  }
}

/**
 * A person's double-click on line `n`. Selecting is Excalidraw's own undo step
 * (docs/spec-v1.md section 6), so the element is selected first without one:
 * these tests count line steps. `gestures.excalidraw.test.tsx` covers how the
 * selection steps sit among them.
 */
function openLine(n: number, id = 'm1') {
  act(() => {
    api.updateScene({
      appState: { selectedElementIds: { [id]: true } },
      captureUpdate: CaptureUpdateAction.NEVER,
    })
  })
  doubleClickLine(id, n)
  return field()
}

const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Line source' })
const type = (text: string) => fireEvent.input(field(), { target: { value: text } })
const press = (key: string, more = {}) => fireEvent.keyDown(field(), { key, ...more })
const atStart = () => field().setSelectionRange(0, 0)

describe('MathOverlay on real Excalidraw', () => {
  it('follows pan, zoom and a moved anchor via updateScene', async () => {
    const { api } = await mount()

    act(() => {
      api.updateScene({
        appState: {
          scrollX: -40,
          scrollY: 25,
          zoom: { value: 2 as NormalizedZoomValue },
        },
      })
    })
    // (100 - 40) * 2, (50 + 25) * 2
    await waitFor(() =>
      expect(transformOf('m1')).toBe('translate(120px, 150px) scale(2)'),
    )

    act(() => {
      api.updateScene({
        elements: api
          .getSceneElements()
          .map((e) => (e.id === 'm1' ? { ...e, x: 300, y: 220 } : e)),
      })
    })
    // (300 - 40) * 2, (220 + 25) * 2
    await waitFor(() =>
      expect(transformOf('m1')).toBe('translate(520px, 490px) scale(2)'),
    )
  })

  // Milestone M2 (#3) on the real editor: edit I, U updates; drag the U
  // element above the inputs, and it loses them.
  it('recalculates across elements on edit and when an anchor moves', async () => {
    const { api } = await mount()
    expect(resultsOf('m2')).toBe('20 V')

    openLine(2)
    type('I = 4 mA')
    expect(resultsOf('m2')).toBe('40 V')

    act(() => {
      api.updateScene({
        elements: api
          .getSceneElements()
          .map((e) => (e.id === 'm2' ? { ...e, y: 0 } : e)),
      })
    })
    await waitFor(() =>
      expect(resultsOf('m2')).toBe('I is defined below'),
    )
  })

  describe('undo steps', () => {
    it('keystrokes change the results but not the scene, and add no step', async () => {
      const { canUndo, sourceOf } = await mount()

      openLine(2)
      type('I = 3 mA')
      type('I = 4 mA')
      type('I = 5 mA')

      expect(resultsOf('m2')).toBe('50 V')
      expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA')
      expect(canUndo()).toBe(false)
    })

    it('takes one step per changed line, undoes newest first, and redo mirrors it', async () => {
      const { canUndo, undo, redo, sourceOf } = await mount()

      openLine(1)
      type('R = 20 kohm')
      press('ArrowDown') // Commits line 1.
      type('I = 4 mA')
      press('Escape') // Commits line 2.
      openLine(1, 'm2')
      type('U = I * R * 2')
      press('Escape') // Commits a line in another element.
      expect(sourceOf()).toBe('R = 20 kohm\nI = 4 mA')
      expect(resultsOf('m2')).toBe('160 V')

      undo()
      await waitFor(() => expect(sourceOf('m2')).toBe('U = I * R'))
      await waitFor(() => expect(resultsOf('m2')).toBe('80 V'))
      expect(sourceOf()).toBe('R = 20 kohm\nI = 4 mA')

      undo()
      await waitFor(() => expect(sourceOf()).toBe('R = 20 kohm\nI = 2 mA'))
      await waitFor(() => expect(resultsOf('m2')).toBe('40 V'))

      undo()
      await waitFor(() => expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA'))
      await waitFor(() => expect(resultsOf('m2')).toBe('20 V'))
      expect(canUndo()).toBe(false)

      redo()
      await waitFor(() => expect(sourceOf()).toBe('R = 20 kohm\nI = 2 mA'))
      redo()
      await waitFor(() => expect(sourceOf()).toBe('R = 20 kohm\nI = 4 mA'))
      await waitFor(() => expect(resultsOf('m2')).toBe('80 V'))
      redo()
      await waitFor(() => expect(sourceOf('m2')).toBe('U = I * R * 2'))
    })

    it('a line left unchanged adds no step', async () => {
      const { canUndo } = await mount()

      openLine(1)
      press('ArrowDown')
      press('Escape')

      expect(canUndo()).toBe(false)
    })

    it('a split is one step, and the line edited next is its own', async () => {
      const { canUndo, undo, sourceOf } = await mount()

      openLine(2)
      press('Enter') // At the end: opens an empty line.
      expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA\n')
      type('V_x = 3 V')
      press('Escape')
      expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA\nV_x = 3 V')

      undo()
      await waitFor(() => expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA\n'))
      undo()
      await waitFor(() => expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA'))
      expect(canUndo()).toBe(false)
    })

    // section 4, A paste of several lines becomes lines (0.7.0).
    const paste = (text: string) => fireEvent.paste(field(), { clipboardData: { getData: () => text } })

    it('a paste of several lines is one step, and undo takes all of them back at once', async () => {
      const { canUndo, undo, redo, sourceOf } = await mount()

      openLine(2)
      paste('V = I * R\r\nP = V * I\n')
      expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA\nV = I * R\nP = V * I')
      expect(field().value).toBe('P = V * I')
      expect(resultsOf('m1')).toBe('20 V 40 mW')
      press('Escape')

      undo()
      await waitFor(() => expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA'))
      expect(canUndo()).toBe(false)
      redo()
      await waitFor(() => expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA\nV = I * R\nP = V * I'))
    })

    it('a nudge before a paste is its own step', async () => {
      const { canUndo, undo, sourceOf } = await mount()
      const x = () => api.getSceneElements().find((e) => e.id === 'm1')!.x
      const before = x()
      act(() => {
        api.updateScene({ appState: { selectedElementIds: { m1: true } }, captureUpdate: CaptureUpdateAction.NEVER })
      })
      const container = document.querySelector<HTMLElement>('.excalidraw')!
      container.focus()
      fireEvent.keyDown(container, { key: 'ArrowRight', code: 'ArrowRight' })
      fireEvent.keyUp(container, { key: 'ArrowRight', code: 'ArrowRight' })
      expect(x()).toBe(before + 1)

      openLine(2)
      paste('V = I * R\nP = V * I')
      press('Escape')

      undo()
      await waitFor(() => expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA'))
      expect(x()).toBe(before + 1)
      undo()
      await waitFor(() => expect(x()).toBe(before))
      expect(canUndo()).toBe(false)
    })

    it('a join is one step', async () => {
      const { canUndo, undo, sourceOf } = await mount()

      openLine(2)
      atStart()
      press('Backspace')
      expect(sourceOf()).toBe('R = 10 kohmI = 2 mA')
      press('Escape')

      undo()
      await waitFor(() => expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA'))
      expect(canUndo()).toBe(false)
    })

    // Excalidraw only hears keys inside its own container, and the field is
    // outside it. The browser's text undo itself can't run in jsdom.
    it('Ctrl+Z in the field never reaches the sheet’s undo', async () => {
      const { sourceOf } = await mount()
      openLine(1)
      type('R = 20 kohm')
      press('ArrowDown') // A step that a sheet undo would take back.
      type('I = 4 mA')

      press('z', { ctrlKey: true, code: 'KeyZ' })

      expect(sourceOf()).toBe('R = 20 kohm\nI = 2 mA')
      expect(field().value).toBe('I = 4 mA')
    })

    it('after Esc, Ctrl+Z goes to the sheet’s undo', async () => {
      const { sourceOf } = await mount()
      openLine(2)
      type('I = 4 mA')
      press('Escape')

      const focused = document.activeElement!
      expect(focused).toHaveClass('excalidraw')
      fireEvent.keyDown(focused, { key: 'z', code: 'KeyZ', ctrlKey: true })

      await waitFor(() => expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA'))
    })

    it('a line and a move are separate steps', async () => {
      const { api, undo, sourceOf } = await mount()
      openLine(2)
      type('I = 4 mA')
      press('Escape')
      act(() => {
        api.updateScene({
          elements: api
            .getSceneElementsIncludingDeleted()
            .map((e) => (e.id === 'm1' ? newElementWith(e, { x: 300 }) : e)),
          captureUpdate: CaptureUpdateAction.IMMEDIATELY,
        })
      })

      undo()
      await waitFor(() => expect(transformOf('m1')).toBe('translate(100px, 50px) scale(1)'))
      expect(sourceOf()).toBe('R = 10 kohm\nI = 4 mA')

      undo()
      await waitFor(() => expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA'))
    })
  })

  it('brings back a deleted element with its source after a later line edit', async () => {
    const { api, undo, sourceOf, sceneCount } = await mount()
    act(() => {
      api.updateScene({
        elements: api
          .getSceneElementsIncludingDeleted()
          .map((e) => (e.id === 'm1' ? newElementWith(e, { isDeleted: true }) : e)),
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      })
    })
    await waitFor(() => expect(sceneCount()).toBe(1))

    openLine(1, 'm2')
    type('U = 5')
    press('Escape')
    // The write leaves the deleted element in the scene's list.
    expect(api.getSceneElementsIncludingDeleted().map((e) => e.id)).toContain('m1')

    undo()
    await waitFor(() => expect(sourceOf('m2')).toBe('U = I * R'))
    undo()
    await waitFor(() => expect(sceneCount()).toBe(2))
    expect(sourceOf('m1')).toBe('R = 10 kohm\nI = 2 mA')
  })

  it('shows a duplicated anchor’s source, and each then edits alone', async () => {
    const { api, sceneCount, sourceOf } = await mount()
    act(() => {
      api.updateScene({ appState: { selectedElementIds: { m2: true } } })
    })
    const container = document.querySelector<HTMLElement>('.excalidraw')!
    container.focus()

    fireEvent.keyDown(container, { key: 'd', code: 'KeyD', ctrlKey: true })
    await waitFor(() => expect(sceneCount()).toBe(3))

    const copyId = api.getSceneElements().find((e) => !['m1', 'm2'].includes(e.id))!.id
    await waitFor(() => expect(resultsOf(copyId)).toBe('20 V'))

    openLine(1, copyId)
    type('U = I * R * 2')
    press('Escape')

    expect(sourceOf(copyId)).toBe('U = I * R * 2')
    expect(sourceOf('m2')).toBe('U = I * R')
  })
})

// docs/spec-v1.md section 6: a format from the bar or its shortcuts is one line commit.
describe('a line format on real Excalidraw', () => {
  it('each format change is one undo step, and typing after it is the next', async () => {
    const { sourceOf, formatsOf, undo, canUndo } = await mount()
    openLine(2)

    // From M4e the format is stored beside the line (section 7): its text stays the math.
    press('b', { ctrlKey: true })
    expect(formatsOf()).toBe('\n@bold')
    press('u', { ctrlKey: true })
    expect(formatsOf()).toBe('\n@bold @underline')
    expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA')
    type('I = 4 mA')
    press('Escape')
    expect(sourceOf()).toBe('R = 10 kohm\nI = 4 mA')
    expect(formatsOf()).toBe('\n@bold @underline')

    undo()
    await waitFor(() => expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA'))
    expect(formatsOf()).toBe('\n@bold @underline')
    undo()
    await waitFor(() => expect(formatsOf()).toBe('\n@bold'))
    undo()
    await waitFor(() => expect(formatsOf()).toBeUndefined())
    expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA')
    expect(canUndo()).toBe(false)
  })

  // Section 3, Where a line's format lives: the text and the format are one write.
  it('a typed clause moves out of the text when the line is committed, as one undo step', async () => {
    const { sourceOf, formatsOf, undo, redo, canUndo } = await mount()
    openLine(2)

    type('I = 4 mA @bold @text-red if I > 3 mA # load')
    expect(elementOf('m1')!.querySelector('[data-line="1"]')).toHaveClass('is-bold')
    press('Escape')
    expect(sourceOf()).toBe('R = 10 kohm\nI = 4 mA # load')
    expect(formatsOf()).toBe('\n@bold @text-red if I > 3 mA')
    expect(elementOf('m1')!.querySelector('[data-line="1"]')).toHaveClass('is-bold', 'is-text-red')
    // The line opens on the math alone.
    expect(openLine(2)).toHaveValue('I = 4 mA # load')
    press('Escape')

    undo()
    await waitFor(() => expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA'))
    expect(formatsOf()).toBeUndefined()
    expect(canUndo()).toBe(false)
    redo()
    await waitFor(() => expect(formatsOf()).toBe('\n@bold @text-red if I > 3 mA'))
    expect(sourceOf()).toBe('R = 10 kohm\nI = 4 mA # load')
  })

  it('Enter keeps the format on the first half, and a join keeps the upper line’s, each one undo step', async () => {
    const { sourceOf, formatsOf, undo, canUndo } = await mount()
    openLine(1)
    press('b', { ctrlKey: true })
    // One entry per line.
    expect(formatsOf()).toBe('@bold\n')

    field().setSelectionRange(1, 1)
    press('Enter')
    expect(sourceOf()).toBe('R\n = 10 kohm\nI = 2 mA')
    expect(formatsOf()).toBe('@bold\n\n')

    atStart()
    press('Backspace')
    expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA')
    expect(formatsOf()).toBe('@bold\n')
    press('Escape')

    undo()
    await waitFor(() => expect(sourceOf()).toBe('R\n = 10 kohm\nI = 2 mA'))
    expect(formatsOf()).toBe('@bold\n\n')
    undo()
    await waitFor(() => expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA'))
    expect(formatsOf()).toBe('@bold\n')
    undo()
    await waitFor(() => expect(formatsOf()).toBeUndefined())
    expect(canUndo()).toBe(false)
  })

  it('a format never changes what the sheet computes', async () => {
    await mount()
    openLine(1)

    press('u', { ctrlKey: true })
    press('Escape')

    const [, result] = screen.getAllByRole('list', { name: 'Lines' })
    expect(result.querySelector('.math-element__result')).toHaveAttribute('data-text', '20 V')
  })
})

// docs/spec-v1.md section 6: a title change is one undo step.
describe('a title on real Excalidraw', () => {
  const titleField = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Title' })
  const titleOf = (id = 'm1') =>
    api.getSceneElements().find((e) => e.id === id)?.customData?.title as string | undefined

  it('adding a title is one step, and so is changing it', async () => {
    const { sourceOf, undo, canUndo } = await mount()
    openLine(1)
    press('ArrowUp')
    fireEvent.input(titleField(), { target: { value: 'Inputs' } })
    fireEvent.keyDown(titleField(), { key: 'Enter' })
    expect(titleOf()).toBe('Inputs')

    press('ArrowUp')
    fireEvent.input(titleField(), { target: { value: 'Circuit inputs' } })
    fireEvent.keyDown(titleField(), { key: 'Escape' })
    expect(titleOf()).toBe('Circuit inputs')

    undo()
    await waitFor(() => expect(titleOf()).toBe('Inputs'))
    undo()
    await waitFor(() => expect(titleOf()).toBeUndefined())
    expect(canUndo()).toBe(false)
    expect(sourceOf()).toBe('R = 10 kohm\nI = 2 mA')
  })

  it('a double-click on the header edits the title', async () => {
    await mount()
    openLine(1)
    press('ArrowUp')
    fireEvent.input(titleField(), { target: { value: 'Inputs' } })
    fireEvent.keyDown(titleField(), { key: 'Escape' })
    // jsdom lays nothing out: give the header its box above the first row.
    const header = document.querySelector<HTMLElement>('[data-anchor-id="m1"] [data-title]')!
    Object.defineProperty(header, 'offsetTop', { value: 0, configurable: true })
    Object.defineProperty(header, 'offsetHeight', { value: 10, configurable: true })

    doubleClickOnCanvas({ clientX: 300, clientY: 55 })

    expect(titleField()).toHaveFocus()
    expect(titleField().value).toBe('Inputs')
  })
})

