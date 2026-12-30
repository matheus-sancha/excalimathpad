import { convertToExcalidrawElements } from '@excalidraw/excalidraw'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { describe, expect, it } from 'vitest'
import { ownFormulasOf } from '../file/formulaStore.ts'
import { createMathAnchorElements } from './mathAnchor.ts'
import { BLOCK, drawingsBox, groupedDrawings, placedDrawings } from './ownDrawings.ts'
import { ghostBox } from './placing.ts'

/** A titled block at (100, 200) grouped with a rectangle to its right and an arrow from it to the rectangle. */
function sheet(group = 'g1') {
  const [anchor] = createMathAnchorElements([{ id: 'math-a', x: 100, y: 200, width: 300, height: 80, source: 'a = 1', title: 'Bolt' }])
  const [box, arrow, outside, image] = convertToExcalidrawElements(
    [
      { type: 'rectangle', id: 'box', x: 450, y: 180, width: 100, height: 60 },
      { type: 'arrow', id: 'arrow', x: 400, y: 240, width: 50, height: 0, points: [[0, 0], [50, 0]] as never },
      { type: 'ellipse', id: 'outside', x: 900, y: 900, width: 20, height: 20 },
      { type: 'image', id: 'image', x: 0, y: 0, width: 10, height: 10, fileId: null as never, status: 'saved' },
    ],
    { regenerateIds: false },
  )
  const grouped = (element: ExcalidrawElement, extra: Partial<Record<string, unknown>> = {}) =>
    ({ ...element, groupIds: [group], ...extra }) as unknown as ExcalidrawElement
  return {
    anchor: grouped(anchor),
    box: grouped(box, { boundElements: [{ id: 'arrow', type: 'arrow' }] }),
    arrow: grouped(arrow, {
      startBinding: { elementId: 'math-a', focus: 0, gap: 4 },
      endBinding: { elementId: 'box', focus: 0, gap: 4 },
    }),
    outside,
    image: grouped(image),
  }
}

describe('grouped drawings (section 8a, My formulas, #388)', () => {
  it('saves every drawing in the block’s group relative to its top-left, a binding to the block as BLOCK', () => {
    const { anchor, box, arrow, outside } = sheet()
    const drawings = groupedDrawings(anchor, [anchor, box, arrow, outside])
    expect(drawings).not.toBe('image')
    const [savedBox, savedArrow] = drawings as Exclude<typeof drawings, 'image'>
    expect(savedBox).toMatchObject({ id: 'box', type: 'rectangle', x: 350, y: -20, groupIds: [], boundElements: [{ id: 'arrow', type: 'arrow' }] })
    expect(savedArrow).toMatchObject({ x: 300, y: 40, startBinding: { elementId: BLOCK }, endBinding: { elementId: 'box' } })
    // Through the store and back, as JSON.
    const [kept] = ownFormulasOf(JSON.parse(JSON.stringify([{ title: 'Bolt', titleFormat: '', source: 'a = 1', formats: '', drawings }])))!
    expect(kept.drawings).toHaveLength(2)
  })

  it('drops a binding to an element not saved; a block in no group has no drawings', () => {
    const { anchor, box, arrow } = sheet()
    const away = { ...arrow, endBinding: { elementId: 'elsewhere', focus: 0, gap: 4 } } as unknown as ExcalidrawElement
    const [, saved] = groupedDrawings(anchor, [anchor, box, away]) as Exclude<ReturnType<typeof groupedDrawings>, 'image'>
    expect(saved.endBinding).toBeNull()
    expect(groupedDrawings({ ...anchor, groupIds: [] }, [anchor, box])).toEqual([])
  })

  it('places only what a sheet keeps, and binds nothing to what is left out', () => {
    const box = { id: 'box', type: 'rectangle', x: 0, y: 100, boundElements: [{ id: 'page', type: 'arrow' }] }
    const page = { id: 'page', type: 'iframe', x: 0, y: 200, startBinding: { elementId: BLOCK } }
    const { elements, anchorBound } = placedDrawings([box, page], 'math-b', { x: 0, y: 0 }, 'g2')
    expect(elements).toMatchObject([{ type: 'rectangle', boundElements: [] }])
    expect(anchorBound).toEqual([])
  })

  it('refuses a group that holds an image', () => {
    const { anchor, box, image } = sheet()
    expect(groupedDrawings(anchor, [anchor, box, image])).toBe('image')
  })

  it('places them at their offsets from the new block, new ids, in the one new group, the bindings kept', () => {
    const { anchor, box, arrow } = sheet()
    const drawings = groupedDrawings(anchor, [anchor, box, arrow]) as Exclude<ReturnType<typeof groupedDrawings>, 'image'>
    const { elements, anchorBound } = placedDrawings(drawings, 'math-new', { x: 1000, y: 1000 }, 'g-new')
    const [placedBox, placedArrow] = elements as unknown as Record<string, unknown>[]
    expect(placedBox).toMatchObject({ x: 1350, y: 980, groupIds: ['g-new'] })
    expect(placedBox.id).not.toBe('box')
    expect(placedArrow).toMatchObject({ x: 1300, y: 1040, startBinding: { elementId: 'math-new' }, endBinding: { elementId: placedBox.id } })
    expect(placedBox.boundElements).toEqual([{ id: placedArrow.id, type: 'arrow' }])
    expect(anchorBound).toEqual([{ id: placedArrow.id, type: 'arrow' }])
  })

  it('the ghost box covers the block and drawings above or left of it, the block placed inside', () => {
    const { anchor, box, arrow } = sheet()
    const drawings = groupedDrawings(anchor, [anchor, box, arrow]) as Exclude<ReturnType<typeof groupedDrawings>, 'image'>
    const around = drawingsBox(drawings)!
    // The arrow's own bounds reach a hair past its points.
    expect(around).toMatchObject({ left: 300, top: -20, right: 450 })
    expect(around.bottom).toBeGreaterThanOrEqual(40)
    expect(around.bottom).toBeLessThan(42)
    expect(ghostBox({ width: 300, height: 80 }, undefined, around)).toEqual({ width: 450, height: 100, element: { x: 0, y: 20 } })
    expect(drawingsBox([])).toBeNull()
  })
})
