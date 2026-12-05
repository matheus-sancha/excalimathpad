import { describe, expect, it } from 'vitest'
import { evaluateSheet, type LineResult, type SheetLine } from './evaluate.ts'

// Formulas with symbols (docs/spec-v1.md section 9a; #399): the symbols line, and a line that
// still holds a symbol with no value shows one fraction, through the bridge (`bridge.test.ts`
// holds the fraction's own rules). New tests compare codes; the words are in `panelWords.test.ts`.

const lines = (source: string): SheetLine[] => evaluateSheet([{ id: 'a', source }]).get('a')!
const results = (source: string): LineResult[] => lines(source).map((line) => line.result)

/** A line's result as one short text: a formula's math.js text, a value, an error's code, or empty. */
function shown(result: LineResult): string {
  switch (result.kind) {
    case 'formula':
      return `formula ${result.text}`
    case 'value':
      return result.text
    case 'error':
      return result.message.code === 'mathjs' ? `error ${result.message.text}` : `error ${result.message.code}`
    default:
      return result.kind
  }
}
const shows = (source: string): string[] => results(source).map(shown)

const EXAMPLE = ['symbols F, d', 'A = pi * d^2 / 4', 'sigma = F / A', 'F = 10 kN', 'd = 20 mm', 'sigma_num = sigma in MPa'].join(
  '\n',
)

describe('the symbols line (section 9a, The symbols line)', () => {
  it('runs the opening example line by line', () => {
    expect(shows(EXAMPLE)).toEqual([
      'empty',
      // Nothing above to substitute: it reads as its own equation.
      'empty',
      'formula 4 * F / (pi * d ^ 2)',
      'empty',
      'empty',
      '31.83 MPa',
    ])
  })

  it('typesets the line as math, keyword upright, with no result', () => {
    const [line] = lines('symbols F, d_o')
    expect(line.typeset).toEqual({ kind: 'symbols', tex: '\\mathrm{symbols}\\;F,\\,{d}_{o}', note: null })
    expect(line.result).toEqual({ kind: 'empty' })
    expect(line.variables).toEqual([])
    expect(lines('symbol x')[0].typeset).toEqual({ kind: 'symbols', tex: '\\mathrm{symbol}\\;x', note: null })
  })

  it('draws a trailing note after the declaration', () => {
    const [line] = lines('symbols F # axial load')
    expect(line.typeset).toEqual({ kind: 'symbols', tex: '\\mathrm{symbols}\\;F', note: 'axial load' })
    expect(line.result).toEqual({ kind: 'empty' })
  })

  it('makes a format typed on the line its error, and still declares its names', () => {
    const noFormat = { kind: 'error', message: { code: 'symbolsNoFormat' } }
    expect(results('symbols F @bold\nsymbols G @blod\nsymbols H @bold if result > 1\ny = 4 F / 2')).toEqual([
      noFormat,
      noFormat,
      noFormat,
      { kind: 'formula', tex: '2\\cdot F', text: '2 * F', node: expect.anything(), symbols: ['F'], first: 'F' },
    ])
  })

  it('takes `symbol` as the same word', () => {
    expect(shows('symbol x\ny = 2 x + 1')).toEqual(['empty', 'formula 1 + 2 * x'])
  })

  it('binds a name from its line down: a use above is defined below', () => {
    const [above] = results('y = 2 x\nsymbols x')
    expect(above).toEqual({ kind: 'error', message: { code: 'definedBelow', name: 'x' } })
  })

  it('keeps any other name with no value an error, so a typo still errors', () => {
    expect(shows('symbols F, d\nA = pi * d^2 / 4\nsigma = F / sigam')[2]).toBe('error Undefined symbol sigam')
    expect(shows('symbols x\ny = x * z')[1]).toBe('error Undefined symbol z')
  })

  it('reserves both words: assigning one is the line’s error, and a use errors where it meets it', () => {
    expect(results('symbols = 3\ny = symbols * 2\nsymbol(x) = x\nz = symbol(2)')).toEqual([
      { kind: 'error', message: { code: 'lineFormName', name: 'symbols' } },
      { kind: 'error', message: { code: 'errorAbove', name: 'symbols' } },
      { kind: 'error', message: { code: 'lineFormName', name: 'symbol' } },
      { kind: 'error', message: { code: 'errorAbove', name: 'symbol' } },
    ])
  })

  it('is an error where a name is not a name', () => {
    expect(results('symbols F in kN')[0]).toEqual({ kind: 'error', message: { code: 'renameNotAName', name: 'F in kN' } })
  })
})

describe('formula results (section 9a, Formula results)', () => {
  it('names the symbols a formula still holds, in reading order, and the first', () => {
    const sigma = results(EXAMPLE)[2]
    expect(sigma.kind === 'formula' && [sigma.symbols, sigma.first, sigma.tex]).toEqual([
      ['F', 'd'],
      'F',
      '\\frac{4\\cdot F}{\\pi\\cdot{ d}^{2}}',
    ])
  })

  it('substitutes a formula into the formula below it', () => {
    expect(shows('symbols M, b, h\nI = b h^3 / 12\nc = h / 2\nsigma = M c / I')).toEqual([
      'empty',
      'empty',
      'empty',
      'formula 6 * M / (b * h ^ 2)',
    ])
  })

  it('shows nothing for a formula that reads as its own equation, implicit products included', () => {
    expect(shows('symbols p, r, t, x\nsigma_y = p r / t\ny = 2 x\nA = pi * x^2 / 4')).toEqual(['empty', 'empty', 'empty', 'empty'])
    expect(shows('symbols x\nq = x^2 / x')[1]).toBe('formula x')
  })

  it('keeps a name with a value as its name, and a decimal as typed', () => {
    // The bridge leaves a line with a decimal as typed, so it reads as its own equation.
    expect(shows('symbols x\na = 3\ny = 2 a x\nw = 1.2 x / 3')).toEqual(['empty', 'empty', 'formula 2 * x * a', 'empty'])
  })

  it('gives a later value for the lines below, and leaves the formulas above as formulas', () => {
    expect(shows('symbols F\nG = 2 F\nF = 3\nH = G + 1\nK = G * F')).toEqual(['empty', 'empty', 'empty', '7', '18'])
    expect(shows('symbols F\nG = 4 F / 2\nF = 3')[1]).toBe('formula 2 * F')
  })

  it('makes a name a symbol again under a later symbols line', () => {
    expect(shows('symbols F\nG = 4 F / 2\nF = 3\nH = G\nsymbols F\nK = G')).toEqual([
      'empty',
      'formula 2 * F',
      'empty',
      '6',
      'empty',
      'formula 2 * F',
    ])
  })

  it('gives the lines below a failed formula has an error above', () => {
    expect(results('symbols x\ny = 10^100000 x\nz = y + 1')[2]).toEqual({ kind: 'error', message: { code: 'errorAbove', name: 'y' } })
  })

  it('makes the size guard the line’s error, for both of its examples', () => {
    const squarings = `${'('.repeat(30)}x${')^2'.repeat(30)}`
    expect(results(`symbols x\ny = 10^100000 x\nz = ${squarings}`).slice(1)).toEqual([
      { kind: 'error', message: { code: 'formulaTooLarge' } },
      { kind: 'error', message: { code: 'formulaTooLarge' } },
    ])
  })

  it('makes a form outside the subset the line’s error, with a plain message until #402', () => {
    const unsupported = { kind: 'error', message: { code: 'formulaUnsupported' } }
    expect(results('symbols x, M, h\ny = x > 2\nz = M (h / 2)').slice(1)).toEqual([unsupported, unsupported])
  })

  it('leaves a sheet with no symbols line as it was', () => {
    expect(shows('a = 2\nb = a * 3 m\nc = b in mm\nd = y')).toEqual(['empty', '6 m', '6000 mm', 'error Undefined symbol y'])
  })
})

describe('a declared name wins (section 9a, The symbols line; #400)', () => {
  it('wins silently over a unit, a constant and a built-in value, from the line down', () => {
    const sheet = lines('symbols F, h, E, R\na = F h / (E R)\nF = 10 kN\ny = 2 F\nz = h + 1')
    expect(sheet.map((line) => shown(line.result))).toEqual(['empty', 'empty', 'empty', '20 kN', 'formula 1 + h'])
    expect(sheet.map((line) => line.warnings)).toEqual([[], [], [], [], []])
    expect(shows('symbols F, h, E, R\nsigma = 4 F / (2 h E R)')[1]).toBe('formula 2 * F / (h * E * R)')
  })

  it('takes a solve line’s solved name as a later value, silent too', () => {
    const sheet = lines('symbols h\nh = solve x^2 = 2, for x = 0 .. 10')
    expect(shown(sheet[1].result)).toBe('1.414')
    expect(sheet[1].warnings).toEqual([])
  })

  it('falls back again after a value fails, and leaves a parameter of the name its warning', () => {
    const sheet = lines('symbols F\nsq(F) = F^2\nF = 1 +\ny = 2 F')
    expect(sheet[1].warnings).toEqual([{ code: 'shadows', name: 'F', what: 'unit' }])
    expect(sheet[3].warnings).toEqual([{ code: 'readsAsUnit', name: 'F', what: 'unit', failed: true }])
  })

  it('makes a name a symbol again under a later symbols line, after a value, silently', () => {
    const sheet = lines('symbols F\nF = 10 kN\ny = 2 F\nsymbols F\nz = 4 F / 2')
    expect(sheet.map((line) => shown(line.result))).toEqual(['empty', 'empty', '20 kN', 'empty', 'formula 2 * F'])
    expect(sheet.flatMap((line) => line.warnings)).toEqual([])
  })

  it('keeps the fallback warning on a use above the line', () => {
    const [above] = lines('y = 2 F\nsymbols F')
    expect(above.warnings).toEqual([{ code: 'readsAsUnit', name: 'F', what: 'unit', failed: false }])
  })
})

describe('what a symbols line can’t declare (section 9a, The symbols line; #400)', () => {
  it('refuses a function name, as the line’s error', () => {
    expect(results('symbols sin')[0]).toEqual({ kind: 'error', message: { code: 'symbolIsFunction', name: 'sin' } })
    expect(results('symbols F, max')[0]).toEqual({ kind: 'error', message: { code: 'symbolIsFunction', name: 'max' } })
    expect(results('symbol if')[0]).toEqual({ kind: 'error', message: { code: 'symbolIsFunction', name: 'if' } })
  })

  it('declares a name math.js holds that no line can call', () => {
    expect(shows('symbols on, Node, chain\ny = 4 on Node chain / 2')).toEqual(['empty', 'formula 2 * on * Node * chain'])
  })

  it('refuses a line-form keyword, as the line’s error', () => {
    for (const word of ['table', 'plot', 'solve', 'symbols', 'symbol']) {
      expect(results(`symbols x, ${word}`)[0]).toEqual({ kind: 'error', message: { code: 'symbolIsLineForm', name: word } })
    }
  })

  it('declares none of the line’s names when it is an error, so a use below has an error above', () => {
    const sheet = lines('symbols x, sqrt\ny = 2 x')
    expect(sheet[0].typeset.kind).toBe('symbols')
    expect(sheet[1].result).toEqual({ kind: 'error', message: { code: 'errorAbove', name: 'x' } })
  })
})
