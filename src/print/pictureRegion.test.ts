import { describe, expect, it } from 'vitest'
import { PICTURE_MARGIN, PICTURE_MAX_AREA, pictureRegion, pictureScale, pictureSize, rotatedBox } from './pictureRegion.ts'

/**
 * A picture's region and scale (docs/spec-v1.md section 11a, What a picture holds; section 14,
 * 0.14.0: Export), without Excalidraw or a DOM. Which elements are pictured is
 * `src/canvas/pictureScene.test.ts`'s, against the pinned package.
 */
describe('a picture’s region (section 11a)', () => {
  it('is the drawings’ bounds with each math element’s laid-out box, and 16 units on every side', () => {
    const region = pictureRegion({
      drawings: { x: 100, y: 40, width: 200, height: 60 },
      math: [{ x: 40, y: 120, width: 300, height: 400, angle: 0 }],
    })
    expect(PICTURE_MARGIN).toBe(16)
    expect(region).toEqual({ x: 40 - 16, y: 40 - 16, width: 300 + 32, height: 480 + 32 })
  })

  it('is the margin round a lone drawing or a lone math element, for a selection and the whole sheet alike', () => {
    expect(pictureRegion({ drawings: { x: 0, y: 0, width: 10, height: 20 }, math: [] })).toEqual({ x: -16, y: -16, width: 42, height: 52 })
    expect(pictureRegion({ drawings: null, math: [{ x: 5, y: 7, width: 50, height: 30, angle: 0 }] })).toEqual({
      x: -11,
      y: -9,
      width: 82,
      height: 62,
    })
  })

  it('gives none for an empty sheet', () => {
    expect(pictureRegion({ drawings: null, math: [] })).toBeNull()
  })

  it('takes a rotated math element’s box as rotated about its centre', () => {
    // A quarter turn: 200 × 100 stands up as 100 × 200 about the same centre (150, 100).
    const quarter = rotatedBox({ x: 50, y: 50, width: 200, height: 100, angle: Math.PI / 2 })
    expect(quarter.x).toBeCloseTo(100)
    expect(quarter.y).toBeCloseTo(0)
    expect(quarter.width).toBeCloseTo(100)
    expect(quarter.height).toBeCloseTo(200)
    // The probe's 0.35 rad: wider and taller than the box itself.
    const tilted = rotatedBox({ x: 0, y: 0, width: 300, height: 100, angle: 0.35 })
    expect(tilted.width).toBeCloseTo(300 * Math.cos(0.35) + 100 * Math.sin(0.35))
    expect(tilted.height).toBeCloseTo(300 * Math.sin(0.35) + 100 * Math.cos(0.35))
    const region = pictureRegion({ drawings: null, math: [{ x: 50, y: 50, width: 200, height: 100, angle: Math.PI / 2 }] })!
    expect(region.x).toBeCloseTo(100 - 16)
    expect(region.y).toBeCloseTo(-16)
    expect(region.height).toBeCloseTo(232)
  })

  it('stays inside a pictured frame, which clips the math in it', () => {
    const frame = { x: 0, y: 0, width: 400, height: 300 }
    const region = pictureRegion({
      drawings: { x: -50, y: -50, width: 600, height: 500 },
      math: [
        { x: 300, y: 200, width: 300, height: 300, angle: 0 },
        // Wholly outside the frame: nothing of it is pictured.
        { x: 900, y: 900, width: 50, height: 50, angle: 0 },
      ],
      clip: frame,
    })
    expect(region).toEqual({ x: -16, y: -16, width: 432, height: 332 })
  })
})

describe('a picture’s scale (section 11a)', () => {
  it('is 2 for a region of up to 2048 × 2048 units', () => {
    expect(pictureScale(1061, 2354)).toBe(2)
    expect(pictureScale(2048, 2048)).toBe(2)
    expect(pictureScale(10, 10)).toBe(2)
  })

  it('is lowered to stay under 4096² px over 2048 × 2048 units: the probe’s 3,221 × 2,772 → 1.371', () => {
    const scale = pictureScale(3221, 2772)
    expect(scale).toBeCloseTo(1.371, 3)
    expect(scale * 3221 * scale * 2772).toBeCloseTo(PICTURE_MAX_AREA)
    expect(pictureScale(2792, 2717)).toBeCloseTo(1.487, 3)
  })

  it('is lowered to 8192 px a side for a long, thin region, with no floor', () => {
    expect(pictureScale(8000, 100)).toBeCloseTo(8192 / 8000)
    expect(pictureScale(100, 20000)).toBeCloseTo(8192 / 20000)
    expect(pictureScale(100_000, 100_000)).toBeCloseTo(0.04096)
  })

  it('gives the picture’s size in px, rounded as Excalidraw rounds its canvas', () => {
    const region = { x: 24, y: 24, width: 3221, height: 2772 }
    const size = pictureSize(region, pictureScale(region.width, region.height))
    expect(size).toEqual({ width: 4415, height: 3800 })
    expect(pictureSize({ x: 0, y: 0, width: 1061, height: 2354 }, 2)).toEqual({ width: 2122, height: 4708 })
  })
})
