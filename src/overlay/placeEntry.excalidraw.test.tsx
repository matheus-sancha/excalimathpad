import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { elementPayload, estimatedHeight, figureImage } from '../canvas/insertElements.ts'
import { FIGURES } from '../figures/figures.ts'
import { NEW_ANCHOR_SIZE } from '../canvas/addMath.ts'
import { createMathAnchorElements, isMathAnchor } from '../canvas/mathAnchor.ts'
import { startPlacing } from '../canvas/placing.ts'
import { planEntryInsert } from '../math/formulaInsert.ts'
import { FORMULA_ENTRIES } from '../math/formulas.ts'
import { en } from '../text/en.ts'
import { undoControls } from '../test/excalidraw.ts'
import { mountOverlay } from '../test/mount.tsx'
import { clickOnCanvas, interactiveCanvas } from '../test/gestures.ts'

/**
 * Place on sheet's block against the real Excalidraw 0.18.1 (docs/spec-v1.md section 8a,
 * Placing an entry; section 6): its ghost box, the click that writes it as one titled math
 * element with its selection in one step, and Esc. The line it opens, the panel and an open
 * line's own step are the app's (`App.test.tsx`). The scene is unscrolled at zoom 1, and jsdom
 * puts the stage at the page's origin, so client points equal scene points.
 */
const existing = createMathAnchorElements([
  { id: 'm1', x: 100, y: 50, width: 400, height: 72, source: 'R = 10 kohm\nI = 2 mA' },
])
const rectangle = FORMULA_ENTRIES.find((entry) => entry.id === 'rectangle')!
const plan = planEntryInsert(rectangle, en)
const element = { source: plan.lines.join('\n'), formats: '', title: plan.title }

const withFigure = { ...element, figure: figureImage(FIGURES.rectangle) }

async function mount() {
  const { handle } = await mountOverlay({ elements: existing })
  const { api } = handle
  const container = document.querySelector<HTMLElement>('.excalidraw')!
  const placed = vi.fn()
  return {
    api,
    placed,
    ...undoControls(document),
    blocks: () => api.getSceneElements().filter((each) => isMathAnchor(each) && each.id !== 'm1'),
    selected: () => Object.keys(api.getAppState().selectedElementIds),
    start: () => act(() => startPlacing(api, elementPayload(api, element, placed))),
    startWithFigure: () => act(() => startPlacing(api, elementPayload(api, withFigure, placed))),
    images: () => api.getSceneElements().filter((each) => each.type === 'image'),
    key: (key: string) =>
      act(() => {
        fireEvent.keyDown(container, { key })
      }),
  }
}

const ghost = () => screen.queryByTestId('placing-ghost')
const at = { clientX: 300, clientY: 400 }

describe('placing a planned block', () => {
  it('shows a ghost box of the block’s size, and lays the block out unseen to measure it', async () => {
    const { start } = await mount()
    start()
    act(() => {
      fireEvent.pointerMove(interactiveCanvas(), { ...at, pointerType: 'mouse' })
    })

    // jsdom lays nothing out, so the ghost keeps the payload's estimate; in a browser the
    // laid-out preview's size replaces it.
    expect(ghost()).toHaveStyle({
      width: `${NEW_ANCHOR_SIZE.width}px`,
      height: `${estimatedHeight(element)}px`,
      transform: 'translate(300px, 400px) scale(1)',
    })
    const preview = screen.getByTestId('placing-preview')
    expect(preview).toHaveAttribute('aria-hidden', 'true')
    expect(preview.querySelector('[data-title]')).toHaveTextContent('Rectangle')
    expect(preview.querySelectorAll('[data-line]')).toHaveLength(plan.lines.length)
  })

  it('the click writes one titled element, its top-left there, selected, as one undo step', async () => {
    const { start, blocks, selected, placed, undo, canUndo } = await mount()
    start()

    clickOnCanvas(at)

    expect(blocks()).toHaveLength(1)
    const [block] = blocks()
    expect(block).toMatchObject({ x: 300, y: 400, customData: { kind: 'math', title: 'Rectangle', source: element.source } })
    expect(selected()).toEqual([block.id])
    expect(placed).toHaveBeenCalledWith(block.id, element)
    expect(screen.queryByTestId('placing-preview')).toBeNull()

    undo()
    await waitFor(() => expect(blocks()).toHaveLength(0))
    expect(canUndo()).toBe(false)
  })

  it('Esc places nothing and adds no undo step', async () => {
    const { start, key, blocks, placed, canUndo } = await mount()
    start()

    key('Escape')
    clickOnCanvas(at)

    expect(blocks()).toHaveLength(0)
    expect(placed).not.toHaveBeenCalled()
    expect(canUndo()).toBe(false)
    expect(ghost()).toBeNull()
  })
  it('a press on a toolbar tool cancels it: that tool is active, nothing placed, no undo step', async () => {
    const { api, start, blocks, placed, canUndo } = await mount()
    start()

    const rectangle = document.querySelector<HTMLElement>('[data-testid="toolbar-rectangle"]')!
    act(() => {
      fireEvent.pointerDown(rectangle, { pointerType: 'touch' })
      fireEvent.click(rectangle)
    })
    clickOnCanvas(at)

    expect(api.getAppState().activeTool.type).toBe('rectangle')
    expect(blocks()).toHaveLength(0)
    expect(placed).not.toHaveBeenCalled()
    expect(canUndo()).toBe(false)
    expect(ghost()).toBeNull()
  })

  it('shows no ghost box for a touch, which has no hover', async () => {
    const { start } = await mount()
    start()
    act(() => {
      fireEvent.pointerMove(interactiveCanvas(), { ...at, pointerType: 'touch' })
    })
    expect(ghost()).toBeNull()
  })
  describe('with its figure (section 8a, Figures)', () => {
    it('the ghost box covers the block and its figure beside it', async () => {
      const { startWithFigure } = await mount()
      startWithFigure()
      act(() => {
        fireEvent.pointerMove(interactiveCanvas(), { ...at, pointerType: 'mouse' })
      })
      expect(withFigure.figure).toEqual({ svg: FIGURES.rectangle, width: 240, height: 206 })
      expect(ghost()).toHaveStyle({
        width: `${NEW_ANCHOR_SIZE.width + 24 + 240}px`,
        height: `${Math.max(estimatedHeight(element), 206)}px`,
      })
    })

    it('places the figure 240 px wide, 24 px to the right, top-aligned, grouped with the block, both selected in one step', async () => {
      const { api, startWithFigure, blocks, images, selected, undo, canUndo } = await mount()
      startWithFigure()

      clickOnCanvas(at)

      const [block] = blocks()
      const [image] = images()
      expect(image).toMatchObject({ x: 300 + block.width + 24, y: 400, width: 240, height: 206 })
      expect(block.groupIds).toHaveLength(1)
      expect(image.groupIds).toEqual(block.groupIds)
      expect(selected().sort()).toEqual([block.id, image.id].sort())
      const file = api.getFiles()[(image as { fileId: string }).fileId]
      expect(file.mimeType).toBe('image/svg+xml')
      expect(new TextDecoder().decode(Uint8Array.from(atob(file.dataURL.split(',')[1]), (c) => c.charCodeAt(0)))).toBe(FIGURES.rectangle)

      // One undo takes back both.
      undo()
      await waitFor(() => expect(blocks()).toHaveLength(0))
      expect(images()).toHaveLength(0)
      expect(canUndo()).toBe(false)
    })
  })
})

describe('placing an own entry with its grouped drawings (section 8a, My formulas, #388)', () => {
  // A box 350 px right of the block and 20 px above it, and an arrow from the block to the box.
  const drawings = [
    { id: 'box', type: 'rectangle', x: 350, y: -20, width: 100, height: 60, angle: 0, strokeColor: '#1e1e1e', backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 2, strokeStyle: 'solid', roughness: 1, opacity: 100, groupIds: [], frameId: null, roundness: null, seed: 1, version: 1, versionNonce: 1, isDeleted: false, boundElements: [{ id: 'arrow', type: 'arrow' }], updated: 1, link: null, locked: false, index: null },
    { id: 'arrow', type: 'arrow', x: 300, y: 40, width: 50, height: 0, angle: 0, strokeColor: '#1e1e1e', backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 2, strokeStyle: 'solid', roughness: 1, opacity: 100, groupIds: [], frameId: null, roundness: null, seed: 2, version: 1, versionNonce: 2, isDeleted: false, boundElements: [], updated: 1, link: null, locked: false, index: null, points: [[0, 0], [50, 0]], lastCommittedPoint: null, startBinding: { elementId: '@block', focus: 0, gap: 4 }, endBinding: { elementId: 'box', focus: 0, gap: 4 }, startArrowhead: null, endArrowhead: 'arrow', elbowed: false },
  ]
  const own = { source: 'L_p = 120 mm\nF_p = 2 kN', formats: '', title: 'Bolt preload', drawings }

  it('the ghost box covers the block and its drawings; the click puts the drawings at their offsets, in one new group, as one undo step', async () => {
    const { api, placed, undo, canUndo, blocks, selected } = await mount()
    act(() => startPlacing(api, elementPayload(api, own, placed)))
    act(() => {
      fireEvent.pointerMove(interactiveCanvas(), { ...at, pointerType: 'mouse' })
    })
    // The box reaches 20 px above the block, and 450 px right of its left edge.
    expect(ghost()).toHaveStyle({ width: `${Math.max(NEW_ANCHOR_SIZE.width, 450)}px`, height: `${estimatedHeight(own) + 20}px` })

    clickOnCanvas(at)

    const [block] = blocks()
    // The pointer is the ghost's top-left, so the block goes 20 px below it.
    expect(block).toMatchObject({ x: 300, y: 420 })
    const drawn = api.getSceneElements().filter((each) => !isMathAnchor(each))
    expect(drawn.map(({ type, x, y }) => ({ type, x, y }))).toEqual([
      { type: 'rectangle', x: 650, y: 400 },
      { type: 'arrow', x: 600, y: 460 },
    ])
    const [group] = block.groupIds
    expect(drawn.every((each) => each.groupIds.at(-1) === group)).toBe(true)
    expect(drawn.map(({ id }) => id)).not.toContain('box')
    const [box, arrow] = drawn as unknown as { id: string; startBinding?: { elementId: string }; endBinding?: { elementId: string }; boundElements: unknown }[]
    expect(arrow.startBinding?.elementId).toBe(block.id)
    expect(arrow.endBinding?.elementId).toBe(box.id)
    expect(block.boundElements).toEqual([{ id: arrow.id, type: 'arrow' }])
    expect(selected().sort()).toEqual([block.id, box.id, arrow.id].sort())

    undo()
    await waitFor(() => expect(api.getSceneElements().filter((each) => each.id !== 'm1')).toHaveLength(0))
    expect(canUndo()).toBe(false)
  })
})
