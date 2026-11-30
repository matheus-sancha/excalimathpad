import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createMathAnchorElements, isMathAnchor, toMathAnchor, writeAnchorSources } from '../canvas/mathAnchor.ts'
import { SheetCanvas, type SheetCanvasHandle } from '../canvas/SheetCanvas.tsx'
import { sceneLoaded, undoControls } from '../test/excalidraw.ts'
import { applyChanges } from './check.ts'
import type { ProposedChange } from './proposal.ts'

/**
 * Apply and Apply all against the installed Excalidraw (docs/spec-v1.md section 8, Proposals,
 * Apply; section 6, Apply; section 14, 0.9.0: through `writeAnchorSources`). App's `apply` is this
 * composition, after leaving the open line: `applyChanges` from one reading of the scene, then one
 * `writeAnchorSources`. `conversation.app.test.tsx` holds the open line left first, in the app.
 */
const PIPE = 'Q = 30 L/s\nD = 100 mm\nv = Q / (pi D^2 / 4) in m/s'
const CHECK = 'ok = v < 3 m/s'

const change = (anchorId: string, line: number, sent: string, ...lines: string[]): ProposedChange => ({
  label: `${anchorId}:${line + 1}`,
  anchorId,
  line,
  sent,
  lines,
})

async function mount() {
  let handle: SheetCanvasHandle | undefined
  const elements = createMathAnchorElements([
    { id: 'm1', x: 100, y: 100, width: 300, height: 80, source: PIPE, formats: '@yellow\n\n@bold' },
    { id: 'm2', x: 100, y: 300, width: 300, height: 40, source: CHECK },
  ])
  const view = render(<SheetCanvas initialElements={elements} onReady={(h) => (handle = h)} />)
  await waitFor(() => expect(handle).toBeDefined())
  const { api, focusCanvas } = handle!
  await sceneLoaded(api)
  const container = view.container.querySelector<HTMLElement>('.excalidraw')!
  const of = (id: string) => api.getSceneElements().filter(isMathAnchor).map(toMathAnchor).find((anchor) => anchor.id === id)!
  return {
    ...undoControls(view.container),
    of,
    apply: (changes: readonly ProposedChange[]) => {
      let applied: ReturnType<typeof applyChanges>['applied'] = []
      act(() => {
        const read = applyChanges(api.getSceneElements().filter(isMathAnchor).map(toMathAnchor), changes)
        writeAnchorSources(api, read.writes)
        applied = read.applied
      })
      return applied
    },
    nudge: (id: string) => {
      act(() => {
        api.updateScene({ appState: { selectedElementIds: { [id]: true } } })
      })
      focusCanvas()
      fireEvent.keyDown(container, { key: 'ArrowRight', code: 'ArrowRight' })
      fireEvent.keyUp(container, { key: 'ArrowRight', code: 'ArrowRight' })
    },
  }
}

describe('Apply: one change, one undo step', () => {
  it('writes the change with the stored formats beside it, and one Ctrl+Z takes it back', async () => {
    const { of, apply, undo, redo, canUndo } = await mount()
    apply([change('m1', 0, 'Q = 30 L/s @yellow', 'Q_0 = 25 L/s @green # confirmed', 'Q = Q_0')])
    expect([of('m1').source, of('m1').formats]).toEqual(['Q_0 = 25 L/s # confirmed\nQ = Q_0\nD = 100 mm\nv = Q / (pi D^2 / 4) in m/s', '@green\n\n\n@bold'])

    undo()
    await waitFor(() => expect(of('m1').source).toBe(PIPE))
    expect(of('m1').formats).toBe('@yellow\n\n@bold')
    expect(canUndo()).toBe(false)
    redo()
    await waitFor(() => expect(of('m1').source).toMatch(/^Q_0 = 25 L\/s/))
  })
})

describe('Apply all: every change that fits, one undo step', () => {
  it('lands two changes in one element where each fits, from one reading, and a third in another element', async () => {
    const { of, apply, undo, canUndo } = await mount()
    const applied = apply([
      change('m1', 2, 'v = Q / (pi D^2 / 4) in m/s @bold', 'A = pi D^2 / 4', 'v = Q / A in m/s'),
      change('m1', 0, 'Q = 30 L/s @yellow', 'Q = 25 L/s'),
      change('m2', 0, CHECK, 'ok = v < 2 m/s'),
    ])
    expect(of('m1').source).toBe('Q = 25 L/s\nD = 100 mm\nA = pi D^2 / 4\nv = Q / A in m/s')
    expect(of('m1').formats).toBe('')
    expect(of('m2').source).toBe('ok = v < 2 m/s')
    expect(applied.map((record) => record && [record.anchorId, record.at])).toEqual([['m1', 2], ['m1', 0], ['m2', 0]])

    undo()
    await waitFor(() => expect(of('m1').source).toBe(PIPE))
    expect(of('m2').source).toBe(CHECK)
    expect(canUndo()).toBe(false)
  })

  it('records a nudge pending on a changed anchor first, as its own step, as a rename does', async () => {
    const { of, apply, undo, canUndo, nudge } = await mount()
    nudge('m2')
    expect(of('m2').x).toBe(101)

    apply([change('m2', 0, CHECK, 'ok = v < 2 m/s')])

    undo()
    await waitFor(() => expect(of('m2').source).toBe(CHECK))
    expect(of('m2').x).toBe(101)
    undo()
    await waitFor(() => expect(of('m2').x).toBe(100))
    expect(canUndo()).toBe(false)
  })
})
