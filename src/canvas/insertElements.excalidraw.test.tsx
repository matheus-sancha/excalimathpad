import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { convertToExcalidrawElements } from '@excalidraw/excalidraw'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { describe, expect, it } from 'vitest'
import { sceneLoaded, undoControls } from '../test/excalidraw.ts'
import { writeAnchorSizes } from './anchorSize.ts'
import { COLUMN_GAP, hasColumn, insertMathElements, type NewElement } from './insertElements.ts'
import { createMathAnchorElements, isMathAnchor, toMathAnchor } from './mathAnchor.ts'
import { SheetCanvas, type SheetCanvasHandle } from './SheetCanvas.tsx'

/**
 * A proposal's Insert against the installed Excalidraw (docs/spec-v1.md section 8, Proposals,
 * Insert; section 6, a proposal's Insert; section 14, 0.9.0, the column). jsdom lays nothing out,
 * so the overlay's size write is made here by hand, with the heights Chromium would measure;
 * the Chromium run holds the rest.
 */
const sheet = createMathAnchorElements([{ id: 'm1', x: 100, y: 50, width: 400, height: 72, source: 'Q = 30 L/s\nD = 100 mm' }])
const drawing = convertToExcalidrawElements([{ type: 'rectangle', id: 'd1', x: 20, y: 300, width: 80, height: 40 }])

const three: NewElement[] = [
  { title: 'Inputs', source: 'rho = 998 kg/m^3 # check at its source', formats: '@yellow' },
  { title: null, source: 'a = 2 m\nb = a * 3', formats: '' },
  { title: 'Check', source: 'ok = b > 1 m', formats: '' },
]

async function mount(elements: readonly ExcalidrawElement[] = sheet) {
  let handle: SheetCanvasHandle | undefined
  render(<SheetCanvas initialElements={elements} onReady={(h) => (handle = h)} />)
  await waitFor(() => expect(handle).toBeDefined())
  const { api, root } = handle!
  await sceneLoaded(api)
  const anchors = () => api.getSceneElements().filter(isMathAnchor).map(toMathAnchor)
  const insert = (elements: readonly NewElement[]) => {
    let ids: string[] = []
    act(() => {
      ids = insertMathElements(api, elements, root)
    })
    return ids
  }
  return { api, root, anchors, insert, ...undoControls(document) }
}

describe('Insert: one write, one undo step', () => {
  it('writes every element with its source, stored formats and title, all selected, and one Ctrl+Z removes them all', async () => {
    const { api, anchors, insert, undo, redo } = await mount()
    const ids = insert(three)
    expect(ids).toHaveLength(3)
    const placed = anchors().filter(({ id }) => ids.includes(id))
    expect(placed.map(({ title, source, formats }) => ({ title, source, formats }))).toEqual([
      { title: 'Inputs', source: 'rho = 998 kg/m^3 # check at its source', formats: '@yellow' },
      { title: '', source: 'a = 2 m\nb = a * 3', formats: '' },
      { title: 'Check', source: 'ok = b > 1 m', formats: '' },
    ])
    expect(Object.keys(api.getAppState().selectedElementIds).sort()).toEqual([...ids].sort())

    act(() => undo())
    expect(anchors().map(({ id }) => id)).toEqual(['m1'])
    act(() => redo())
    expect(anchors().map(({ id }) => id).sort()).toEqual(['m1', ...ids].sort())
  })

  it('writes nothing, and adds no step, for no elements', async () => {
    const { anchors, insert, canUndo } = await mount()
    expect(insert([])).toEqual([])
    expect(anchors()).toHaveLength(1)
    expect(canUndo()).toBe(false)
  })
})

describe('Insert: where (section 8, Insert)', () => {
  it('in the order written, left edge on the sheet’s leftmost element, below the lowest thing on the canvas, 24 apart', async () => {
    const { anchors, insert } = await mount([...sheet, ...drawing])
    const ids = insert(three)
    const placed = ids.map((id) => anchors().find((anchor) => anchor.id === id)!)
    // The drawing (to y 340) is lower than the math element, and further left.
    expect(placed.map(({ x }) => x)).toEqual([100, 100, 100])
    expect(placed[0].y).toBe(340 + COLUMN_GAP)
    for (let i = 1; i < placed.length; i++) expect(placed[i].y).toBe(placed[i - 1].y + placed[i - 1].height + COLUMN_GAP)
  })

  it('on an empty sheet, at the middle-top of the view', async () => {
    const { api, anchors, insert } = await mount([])
    const { width, zoom, scrollX, scrollY } = api.getAppState()
    const [id] = insert(three.slice(0, 1))
    const anchor = anchors().find((candidate) => candidate.id === id)!
    expect(anchor.x + anchor.width / 2).toBe(width / zoom.value / 2 - scrollX)
    expect(anchor.y).toBe(COLUMN_GAP - scrollY)
  })
})

describe('the column (section 14, 0.9.0)', () => {
  const heights = (ids: readonly string[], ...values: number[]) =>
    new Map(ids.map((id, i) => [id, { width: 200, height: values[i] }]))

  it('puts each element below the one above it in the size write, with no undo step, and a redo brings them back stacked', async () => {
    const { api, anchors, insert, undo, redo } = await mount()
    const ids = insert(three)
    expect(hasColumn(api)).toBe(true)
    const top = anchors().find(({ id }) => id === ids[0])!.y
    act(() => {
      writeAnchorSizes(api, heights(ids, 90, 140, 60))
    })
    const tops = () => ids.map((id) => anchors().find((anchor) => anchor.id === id)?.y)
    expect(tops()).toEqual([top, top + 90 + COLUMN_GAP, top + 90 + 140 + 2 * COLUMN_GAP])

    // Still one step: one undo removes them all; a redo brings them back where they were stacked.
    act(() => undo())
    expect(anchors().map(({ id }) => id)).toEqual(['m1'])
    act(() => redo())
    expect(tops()).toEqual([top, top + 90 + COLUMN_GAP, top + 90 + 140 + 2 * COLUMN_GAP])
    act(() => undo())
    expect(anchors().map(({ id }) => id)).toEqual(['m1'])
  })

  it('restacks a late change of height, until the next key or press', async () => {
    const { api, root, anchors, insert } = await mount()
    const ids = insert(three)
    act(() => {
      writeAnchorSizes(api, heights(ids, 90, 140, 60))
    })
    // A face arriving late: the first element is shorter, and the two below follow it.
    act(() => {
      writeAnchorSizes(api, heights(ids.slice(0, 1), 80))
    })
    const tops = () => ids.map((id) => anchors().find((anchor) => anchor.id === id)!.y)
    const top = tops()[0]
    expect(tops()).toEqual([top, top + 80 + COLUMN_GAP, top + 80 + 140 + 2 * COLUMN_GAP])

    fireEvent.keyDown(root, { key: 'a' })
    expect(hasColumn(api)).toBe(false)
    act(() => {
      writeAnchorSizes(api, heights(ids.slice(0, 1), 200))
    })
    // From then on an element grows as any does: the ones below stay.
    expect(tops()).toEqual([top, top + 80 + COLUMN_GAP, top + 80 + 140 + 2 * COLUMN_GAP])
  })
})
