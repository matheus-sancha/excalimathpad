import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../file/sheetFormat.ts'
import { parse } from './engine.ts'
import { evaluateSheet } from './evaluate.ts'
import { formulaSource } from './formulaText.ts'

/**
 * A formula as one row of source for the Math assistant's listing (spec section 9a, Everywhere
 * else, Math assistant): the short form, where it keeps `*`, and that it always reads back as
 * the formula.
 */

/** A text as math.js computes it: every product explicit, every bracket written. */
function shape(text: string): string {
  return parse(text).toString({ parenthesis: 'all', implicit: 'show' })
}

/** The engine's own text of the last line's formula, on the real engine: its Variables row's, so an empty cell's too. */
function formulaOf(source: string): string {
  const lines = evaluateSheet([{ id: 'a', source }], DEFAULT_SETTINGS).get('a') ?? []
  const formula = lines[lines.length - 1].variables.find((variable) => variable.kind === 'formula')
  if (!formula) throw new Error('no formula')
  return formula.text
}

describe('a formula as a row of source', () => {
  it('writes section 9a’s examples with a space for a product and a tight power', () => {
    expect(formulaSource('4 * F / (pi * d ^ 2)')).toBe('4 F / (pi d^2)')
    expect(formulaSource('6 * M / (b * h ^ 2)')).toBe('6 M / (b h^2)')
    expect(formulaSource('(6 * M + F * h) / (b * h ^ 2)')).toBe('(6 M + F h) / (b h^2)')
    expect(formulaSource('pi ^ 3 * E * d ^ 4 / (64 * K ^ 2 * L ^ 2)')).toBe('pi^3 E d^4 / (64 K^2 L^2)')
    expect(formulaSource('sin(pi * x / L) / L')).toBe('sin(pi x / L) / L')
    expect(formulaSource('0.85 * f_ck / 1.5')).toBe('0.85 f_ck / 1.5')
    expect(formulaSource('d / 4')).toBe('d / 4')
  })

  it('writes them so from the engine’s own formulas', () => {
    const beam = 'symbols F in kN, d in mm\nA = pi * d^2 / 4\nsigma = F / A in MPa'
    expect(formulaOf(beam)).toBe('4 * F / (pi * d ^ 2)')
    expect(formulaSource(formulaOf(beam))).toBe('4 F / (pi d^2)')
    const bending = 'symbols M in kN m, b in mm, h in mm\nI = b * h^3 / 12\nc = h / 2\nsigma = M * c / I'
    expect(formulaSource(formulaOf(bending))).toBe('6 M / (b h^2)')
    expect(formulaSource(formulaOf('symbols a in m\ny = 2 m * (a + 3 mm)'))).toBe('2 m * (a + 3 mm)')
  })

  it('keeps the * where a space would read as something else', () => {
    // A name before a bracket is a call.
    expect(formulaSource('F * (a + b)')).toBe('F * (a + b)')
    expect(formulaSource('2 * (a + b) * c')).toBe('2 * (a + b) * c')
    // A number after a name or a number.
    expect(formulaSource('x * 2')).toBe('x * 2')
    expect(formulaSource('1.2 * 0.5 * x')).toBe('1.2 * 0.5 * x')
    // After a division, a space would divide by the product.
    expect(formulaSource('a / b * c')).toBe('a / b * c')
    expect(formulaSource('0.85 * f_ck / 1.5 * b')).toBe('0.85 f_ck / 1.5 * b')
    expect(formulaSource('a * -b')).toBe('a * -b')
  })

  it('always reads back as the formula', () => {
    for (const text of [
      '4 * F / (pi * d ^ 2)',
      'a / b * c',
      'a / (b * c)',
      '1 / 2 * x',
      '1 / (2 * x)',
      '-(4 * F) / d',
      '-4 * F * d ^ -2',
      'x ^ (a * b) * c',
      '(a * b) ^ 2 * c',
      '2 ^ x * y',
      'F * (a + b) * (c + d) / (2 * e)',
      'sqrt(sigma_x ^ 2 - sigma_x * sigma_y + sigma_y ^ 2 + 3 * t_xy ^ 2)',
      'a * (b / c) * d',
      'a * b / (c * d) * e * f',
      '2 m * (a + 3 mm)',
      'log10(x) * sin(y) * abs(z - 1)',
      'a - b * c - (d - e * f)',
    ]) {
      expect(shape(formulaSource(text)), text).toBe(shape(text))
    }
  })

  it('gives the text back as it came when it can’t be read', () => {
    expect(formulaSource('4 * * F')).toBe('4 * * F')
  })
})
