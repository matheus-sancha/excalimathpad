import { describe, expect, it } from 'vitest'
import type { FormulaBreaks } from '../math/evaluate.ts'
import { brokenTex, lineStarts, termTex } from './formulaRow.ts'
import katex from 'katex'

// A formula's own row (docs/spec-v1.md section 9a, In the result cell and print; #404): how its
// terms are packed into lines and the TeX they make. The row itself is in `MathOverlay.test.tsx`.

const breaks: FormulaBreaks = {
  root: false,
  terms: [
    { minus: true, tex: 'a' },
    { minus: false, tex: 'b\\cdot c' },
    { minus: true, tex: '\\left(d+e\\right)' },
    { minus: false, tex: 'f' },
  ],
  denominator: '2\\cdot h',
}

describe('lineStarts', () => {
  it('fills each line up to the cap, in order', () => {
    expect(lineStarts([100, 100, 100, 100, 100], 320, 0)).toEqual([0, 3])
    expect(lineStarts([200, 120, 1, 319], 320, 0)).toEqual([0, 2])
  })

  it('counts the indent of every line after the first', () => {
    expect(lineStarts([160, 160, 160, 160], 320, 0)).toEqual([0, 2])
    expect(lineStarts([160, 160, 160, 160], 320, 18)).toEqual([0, 2, 3])
  })

  it('gives a term wider than a line a line to itself, and one line to a sum that fits', () => {
    expect(lineStarts([500, 10, 500, 500], 320, 0)).toEqual([0, 1, 2, 3])
    expect(lineStarts([100, 100], 320, 18)).toEqual([0])
    expect(lineStarts([], 320, 18)).toEqual([0])
  })
})

describe('brokenTex', () => {
  it('writes each term with its sign, but a first term that adds', () => {
    expect(breaks.terms.map((term, at) => termTex(term, at === 0))).toEqual(['-a', '{}+b\\cdot c', '{}-\\left(d+e\\right)', '{}+f'])
    expect(termTex({ minus: false, tex: 'a' }, true)).toBe('a')
  })

  it('puts the lines under one fraction bar, the later ones indented', () => {
    expect(brokenTex(breaks, [0, 2, 3])).toBe(
      '\\dfrac{\\begin{aligned}&-a{}+b\\cdot c\\\\&\\quad {}-\\left(d+e\\right)\\\\&\\quad {}+f\\end{aligned}}{2\\cdot h}',
    )
  })

  it('breaks a sum with no bar, and keeps one square root around it all', () => {
    expect(brokenTex({ ...breaks, denominator: null }, [0, 2])).toBe(
      '\\begin{aligned}&-a{}+b\\cdot c\\\\&\\quad {}-\\left(d+e\\right){}+f\\end{aligned}',
    )
    expect(brokenTex({ ...breaks, root: true }, [0, 3])).toMatch(/^\\sqrt\{\\dfrac\{.*\}\{2\\cdot h\}\}$/)
  })

  it('is TeX that KaTeX renders', () => {
    for (const root of [false, true]) {
      for (const denominator of [null, '2\\cdot h']) {
        const tex = `\\displaystyle ${brokenTex({ ...breaks, root, denominator }, [0, 2])}`
        expect(() => katex.renderToString(tex, { throwOnError: true, strict: 'ignore' })).not.toThrow()
      }
    }
  })
})
