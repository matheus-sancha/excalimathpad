import { describe, expect, it } from 'vitest'
import { pictureScale } from '../src/print/pictureRegion.ts'
import { pngSize, ruleScale } from './picture-measure.mjs'

// The print run's own reading of a picture (section 14, 0.14.0: Export, Tests): the scale rule it
// writes again, and a PNG's size from its header.
describe('the print run’s picture measure', () => {
  it('writes the scale rule as the app does', () => {
    for (const [w, h] of [
      [10, 10],
      [1061, 2354],
      [2792, 2717],
      [3221, 2772],
      [9000, 50],
      [50, 20000],
    ]) {
      expect(ruleScale(w, h)).toBeCloseTo(pictureScale(w, h), 12)
    }
  })

  it('reads a PNG’s size from its header, and nothing from what isn’t one', () => {
    // A 2 × 3 PNG's signature and header.
    const png = Buffer.from('89504e470d0a1a0a0000000d494844520000000200000003080200000000000000', 'hex')
    expect(pngSize(png)).toEqual({ width: 2, height: 3 })
    expect(pngSize(Buffer.from('GIF89a and more bytes to read', 'utf8'))).toBeNull()
  })
})
