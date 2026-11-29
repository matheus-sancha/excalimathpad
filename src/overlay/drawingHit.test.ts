import { describe, expect, it } from 'vitest'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { insideDrawing } from './drawingHit.ts'

const shape = (props: Record<string, unknown>) =>
  ({ id: 'd1', x: 0, y: 0, width: 100, height: 60, angle: 0, isDeleted: false, ...props }) as unknown as ExcalidrawElement

describe('insideDrawing (section 8: a bucket click inside a drawing is Excalidraw’s)', () => {
  it('reads a rectangle, a sticky note and an image by their box', () => {
    for (const type of ['rectangle', 'stickynote', 'image']) {
      expect(insideDrawing(shape({ type }), { x: 95, y: 55 })).toBe(true)
      expect(insideDrawing(shape({ type }), { x: 105, y: 30 })).toBe(false)
    }
  })

  it('reads a diamond and an ellipse by their outline, not their box', () => {
    expect(insideDrawing(shape({ type: 'diamond' }), { x: 50, y: 30 })).toBe(true)
    expect(insideDrawing(shape({ type: 'diamond' }), { x: 5, y: 5 })).toBe(false)
    expect(insideDrawing(shape({ type: 'ellipse' }), { x: 50, y: 5 })).toBe(true)
    expect(insideDrawing(shape({ type: 'ellipse' }), { x: 5, y: 5 })).toBe(false)
  })

  it('undoes the rotation about the centre', () => {
    // A 100 × 20 bar turned a quarter: it now stands upright through (50, 10).
    const bar = shape({ type: 'rectangle', height: 20, angle: Math.PI / 2 })
    expect(insideDrawing(bar, { x: 50, y: 50 })).toBe(true)
    expect(insideDrawing(bar, { x: 90, y: 10 })).toBe(false)
  })

  it('reads a closed line, a fill or a loop drawn by hand, by its points', () => {
    const points = [[0, 0], [100, 0], [100, 60], [0, 60]]
    expect(insideDrawing(shape({ type: 'line', points, polygon: true }), { x: 50, y: 30 })).toBe(true)
    expect(insideDrawing(shape({ type: 'freedraw', points: [...points, [2, 2]] }), { x: 50, y: 30 })).toBe(true)
    expect(insideDrawing(shape({ type: 'line', points, polygon: false }), { x: 50, y: 30 })).toBe(false)
  })

  it('finds nothing inside text, an arrow or a deleted drawing', () => {
    expect(insideDrawing(shape({ type: 'text' }), { x: 50, y: 30 })).toBe(false)
    expect(insideDrawing(shape({ type: 'arrow', points: [[0, 0], [100, 60]] }), { x: 50, y: 30 })).toBe(false)
    expect(insideDrawing(shape({ type: 'rectangle', isDeleted: true }), { x: 50, y: 30 })).toBe(false)
  })
})
