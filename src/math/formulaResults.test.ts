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
    expect(line.typeset).toEqual({
      kind: 'symbols',
      tex: '\\mathrm{symbols}\\;F,\\,{d}_{o}',
      note: null,
      declared: [
        { name: 'F', unit: null, kind: 'dimensionless' },
        { name: 'd_o', unit: null, kind: 'dimensionless' },
      ],
    })
    expect(line.result).toEqual({ kind: 'empty' })
    expect(lines('symbol x')[0].typeset).toMatchObject({ kind: 'symbols', tex: '\\mathrm{symbol}\\;x', note: null })
  })

  it('draws a trailing note after the declaration', () => {
    const [line] = lines('symbols F # axial load')
    expect(line.typeset).toMatchObject({ kind: 'symbols', tex: '\\mathrm{symbols}\\;F', note: 'axial load' })
    expect(line.result).toEqual({ kind: 'empty' })
  })

  it('makes a format typed on the line its error, and still declares its names', () => {
    const noFormat = { kind: 'error', message: { code: 'symbolsNoFormat' } }
    expect(results('symbols F @bold\nsymbols G @blod\nsymbols H @bold if result > 1\ny = 4 F / 2')).toEqual([
      noFormat,
      noFormat,
      noFormat,
      { kind: 'formula', tex: '2\\cdot F', text: '2 * F', node: expect.anything(), symbols: ['F'], first: 'F', unit: null, unitKind: 'dimensionless', breaks: null },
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
    expect(results('symbols F G')[0]).toEqual({ kind: 'error', message: { code: 'renameNotAName', name: 'F G' } })
    expect(results('symbols F in kN, 2d in mm')[0]).toEqual({ kind: 'error', message: { code: 'renameNotAName', name: '2d' } })
  })
})

describe('formula results (section 9a, Formula results)', () => {
  it('shows nothing for a line that reads as its own equation, a product of three included', () => {
    expect(shows('symbols a, b, c\nA = a b\nP = a b + 2 a c\nQ = 2 a b c')).toEqual(['empty', 'empty', 'empty', 'empty'])
  })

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

  it('leaves a sheet with no symbols line as it was', () => {
    expect(shows('a = 2\nb = a * 3 m\nc = b in mm\nd = y')).toEqual(['empty', '6 m', '6000 mm', 'error Undefined symbol y'])
  })
})

describe('a declared name wins (section 9a, The symbols line; #400)', () => {
  it('wins silently over a unit, a constant and a built-in value, from the line down', () => {
    const sheet = lines('symbols F in kN, h, E, R\na = F h / (E R)\nF = 10 kN\ny = 2 F\nz = h + 1')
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
    const sheet = lines('symbols F in kN\nF = 10 kN\ny = 2 F\nsymbols F\nz = 4 F / 2')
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

describe('units on symbols and the unit check (section 9a; #401)', () => {
  const UNITS = ['symbols F in kN, d in mm', 'A = pi * d^2 / 4', 'sigma = F / A in MPa', 'F = 10 kN', 'd = 20 mm', 'sigma_num = sigma in MPa'].join(
    '\n',
  )

  /** A formula result's unit and its kind, or the line's result shown when it isn't a formula. */
  const unitOf = (result: LineResult) => (result.kind === 'formula' ? [result.unit, result.unitKind] : shown(result))

  it('runs the opening example with units line by line, the formula’s unit included', () => {
    const sheet = lines(UNITS)
    expect(sheet.map((line) => shown(line.result))).toEqual([
      'empty',
      'empty',
      'formula 4 * F / (pi * d ^ 2)',
      'empty',
      'empty',
      '31.83 MPa',
    ])
    expect(unitOf(sheet[2].result)).toEqual(['MPa', 'pressure'])
    // `A` still shadows the ampere, as on any sheet; nothing here is of the wrong kind.
    expect(sheet.flatMap((line) => line.warnings)).toEqual([{ code: 'shadows', name: 'A', what: 'unit' }])
  })

  it('shows a formula in the sheet’s unit for its kind with no `in`, unprefixed, in each system', () => {
    const source = 'symbols F in kN, d in mm\nsigma = 8 F / (2 pi d^2)\nL = 4 d / 2\nk = 2 F / (4 d)'
    const si = lines(source)
    expect([unitOf(si[1].result), unitOf(si[2].result), unitOf(si[3].result)]).toEqual([
      ['Pa', 'pressure'],
      ['m', 'length'],
      // A kind off the list shows as a number of it would: composed base units.
      ['kg / s^2', null],
    ])
    const uscs = evaluateSheet([{ id: 'a', source }], { units: { system: 'uscs', custom: {} }, digits: 4 }).get('a')!
    expect(unitOf(uscs[1].result)).toEqual(['psi', 'pressure'])
  })

  it('reads each `in` as the unit of the symbol before it, and draws it typeset', () => {
    const [line] = lines('symbols F in kN, d in mm, x')
    expect(line.typeset).toEqual({
      kind: 'symbols',
      tex: '\\mathrm{symbols}\\;F\\;\\mathrm{in}\\;\\mathrm{kN},\\,d\\;\\mathrm{in}\\;\\mathrm{mm},\\,x',
      note: null,
      declared: [
        { name: 'F', unit: 'kN', kind: 'force' },
        { name: 'd', unit: 'mm', kind: 'length' },
        { name: 'x', unit: null, kind: 'dimensionless' },
      ],
    })
    expect(line.result).toEqual({ kind: 'empty' })
  })

  it('reads `symbols L in in` as L in inches, as `in in^2` reads on a math line', () => {
    const sheet = lines('symbols L in in, S in in^2\ny = 4 L / 2\nL = 3 ft')
    expect(sheet[0].typeset.kind === 'symbols' && sheet[0].typeset.declared).toEqual([
      { name: 'L', unit: 'in', kind: 'length' },
      { name: 'S', unit: 'in^2', kind: 'area' },
    ])
    expect(unitOf(sheet[1].result)).toEqual(['m', 'length'])
    expect(sheet[2].warnings).toEqual([])
  })

  it('makes an unknown unit on a symbol the line’s error, and still declares its names', () => {
    const sheet = lines('symbols F in xyz, d in mm\ny = 4 d / 2')
    expect(sheet[0].result).toEqual({ kind: 'error', message: { code: 'unknownUnit', name: 'xyz' } })
    expect(unitOf(sheet[1].result)).toEqual(['m', 'length'])
  })

  it('makes a mismatch the line’s error, with no formula, and has an error above below it', () => {
    expect(results('symbols F in kN, d in mm\nbad = F + d\ny = 2 bad')).toEqual([
      { kind: 'empty' },
      { kind: 'error', message: { code: 'unitsDoNotMatch' } },
      { kind: 'error', message: { code: 'errorAbove', name: 'bad' } },
    ])
  })

  it('holds a symbol with no unit to a pure number', () => {
    expect(results('symbols x\ny = x + 2 m')[1]).toEqual({ kind: 'error', message: { code: 'unitsDoNotMatch' } })
    // math.js's other wordings of a unit error, each read by the check: a unit where a number goes.
    for (const formula of ['L + 2', '2 + L', 'sin(L)', 'exp(L)']) {
      expect(results(`symbols L in m\ny = ${formula}`)[1], formula).toEqual({ kind: 'error', message: { code: 'unitsDoNotMatch' } })
    }
    expect(results('symbols x\ny = 2 sin(x) + exp(x) / 1')[1].kind).not.toBe('error')
  })

  it('never fails a line on a stand-in’s domain or a zero', () => {
    // Each stand-in is 1: under each root and log it is out of the domain, or a zero.
    const source = 'symbols x, L in m\na = sqrt(x - 2)\nb = log10(x - 1)\nc = sqrt(L - 2 m)\nd = log10(L / (1 m) - 1)\ne = 1 / (x - 1)'
    expect(results(source).slice(1).map((result) => result.kind)).toEqual(['formula', 'empty', 'empty', 'empty', 'formula'])
  })

  it('warns on a later value of another kind, still assigns it, and is silent for any unit of the kind', () => {
    const sheet = lines('symbols F in kN, x\nF = 40 mm\ny = 2 F\nF = 2500 N\nx = 3 m\nx = 4')
    expect(sheet.map((line) => line.warnings)).toEqual([
      [],
      [{ code: 'declaredAs', name: 'F', kind: 'force', unit: 'kN' }],
      [],
      [],
      [{ code: 'declaredAs', name: 'x', kind: 'dimensionless', unit: null }],
      [],
    ])
    expect(shown(sheet[2].result)).toBe('80 mm')
  })

  it('names a declared unit off the kinds list by its unit', () => {
    const [, value] = lines('symbols q in kN/m\nq = 3 kN')
    expect(value.warnings).toEqual([{ code: 'declaredAs', name: 'q', kind: null, unit: 'kN/m' }])
  })

  it('checks a formula’s kind against its `in`: a wrong kind warns with its unit composed in the sheet’s system', () => {
    const sheet = lines('symbols F in kN, A in mm\nsigma = 2 F / (2 A) in mm\nk = 2 F / (2 A) in N/m')
    expect(sheet[1].warnings).toEqual([{ code: 'formulaIsIn', name: 'sigma', unit: 'N/m' }])
    expect(unitOf(sheet[1].result)).toEqual(['mm', null])
    expect(sheet[2].warnings).toEqual([])
    // A kind on the list gives its unit in the system.
    expect(lines('symbols F in kN, d in mm\nsigma = 4 F / (pi d^2) in mm')[1].warnings).toEqual([
      { code: 'formulaIsIn', name: 'sigma', unit: 'Pa' },
    ])
  })

  it('keeps the clause, so with the values given the line shows its number in that unit, balanced', () => {
    const given = 'F = 10 kN\nA = 2 mm\nsigma = F / A in mm'
    const sheet = lines(`symbols F in kN, A in mm\n${given}`)
    expect(shown(sheet[3].result)).toBe(shown(lines(given)[2].result))
    expect(shown(sheet[3].result)).toMatch(/mm/)
    expect(sheet[3].warnings).toEqual([])
  })

  it('offers the formula’s kind in its unit slot, by name only, with no values', () => {
    const [, sigma, , pure] = lines('symbols F in kN, d in mm\nsigma = 4 F / (pi d^2)\nsymbols x\ny = 2 x + 1')
    expect(sigma.unitSlot).toEqual({
      kind: 'pressure',
      system: '',
      options: ['Pa', 'kPa', 'MPa', 'mbar', 'bar', 'psi', 'ksi', 'atm'].map((unit) => ({ unit, text: '' })),
      chosen: null,
    })
    expect(pure.unitSlot).toEqual({ kind: 'dimensionless', system: '', options: [{ unit: '%', text: '' }], chosen: null })
    expect(lines('symbols F in kN, d in mm\nsigma = 4 F / (pi d^2) in MPa')[1].unitSlot?.chosen).toBe('MPa')
  })
})

// Outside the subset (#402): each form names the formula and its first symbol with no value, or
// the symbol used there directly, and the lines below say the line has an error above.
describe('a symbol outside the subset (section 9a, Formula results)', () => {
  const HEAD = 'symbols F in kN, d in mm\nA = pi * d^2 / 4\nsigma = F / A\nx = 1 .. 3\n'
  const formula = { kind: 'error', message: { code: 'formulaNeedsValue', name: 'sigma', symbol: 'F' } }
  const symbol = { kind: 'error', message: { code: 'symbolNeedsValue', name: 'F' } }
  const below = { kind: 'error', message: { code: 'errorAbove', name: 'c' } }
  /** The results of `line` and of a line below that uses its name, under the example's head. */
  const under = (line: string): LineResult[] => results(`${HEAD}${line}\nz = c + 1`).slice(4)

  it.each([
    ['a comparison', 'c = sigma > 3 MPa', formula],
    ['if()', 'c = if(sigma > 1 MPa, 1, 2)', formula],
    ['? :', 'c = sigma > 1 MPa ? 1 : 2', formula],
    ['a range', 'c = 0 kN .. F', symbol],
    ['a range’s step', 'c = 0 MPa .. 9 MPa step sigma', formula],
    ['an index', 'c = sigma[2]', formula],
    ['a matrix', 'c = [F, 1]', symbol],
    ['a solve', 'c = solve y * sigma = 3 kN, for y = 0 m^2 .. 1 m^2', formula],
    ['an operator the bridge refuses', 'c = F % 2', symbol],
    ['a comparison inside a call', 'c = max(F > 2 kN, 1)', symbol],
  ])('makes %s the line’s error, and the line below says so', (_form, line, error) => {
    expect(under(line)).toEqual([error, below])
  })

  it('names the symbol with no value first in the sheet’s order, whatever the formula’s own order', () => {
    // `d` is declared first here, so it is the one named.
    expect(results('symbols d, F\nsigma = F / d^2\nc = sigma > 3')[2]).toEqual({
      kind: 'error',
      message: { code: 'formulaNeedsValue', name: 'sigma', symbol: 'd' },
    })
    // Once `d` has a value, the formula still needs `F`.
    expect(results('symbols d, F\nsigma = F / d^2\nd = 20 mm\nc = sigma > 3')[3]).toEqual({
      kind: 'error',
      message: { code: 'formulaNeedsValue', name: 'sigma', symbol: 'F' },
    })
  })

  it('names the first name the line reads, as typed, that has no value', () => {
    expect(results('symbols a, b\nr = a / b\nc = r + (b > 2)\nc = 2 * (b > 2) + r').slice(2)).toEqual([
      { kind: 'error', message: { code: 'formulaNeedsValue', name: 'r', symbol: 'a' } },
      { kind: 'error', message: { code: 'symbolNeedsValue', name: 'b' } },
    ])
  })

  it('makes a symbol before ( a call, as a value is', () => {
    const call = { kind: 'error', message: { code: 'symbolNotFunction', name: 'M' } }
    expect(results('symbols M, h\nc = M (h / 2)\nz = c + 1\nw = M (2)').slice(1)).toEqual([call, below, call])
    // A value there keeps its own message, and math.js's function stays a function.
    expect(shows('symbols h\nM = 3\nc = M (h / 2)\nw = sqrt (h)')).toEqual(['empty', 'empty', 'error valueNotFunction', 'empty'])
  })

  it('warns from a rule’s condition, and the line keeps its result', () => {
    const [own, viaResult, plain, numeric] = lines(
      `${HEAD}c = sigma @red if sigma > 3 MPa\ns_2 = sigma @red if result > 3 MPa\nsigma @red if result > 3 MPa\nn_1 = 3 @red if F > 3 kN`,
    ).slice(4)
    const rule = (condition: string, inner: object) => [{ code: 'rule', condition, inner }]
    expect(shown(own.result)).toBe('formula 4 * F / (pi * d ^ 2)')
    expect(own.warnings).toEqual(rule('sigma > 3 MPa', formula.message))
    expect(own.ruleStates).toEqual([{ kind: 'warning', message: formula.message }])
    // `result` on a formula line is the formula: named as the line's name, or as `result`.
    expect(shown(viaResult.result)).toBe('formula 4 * F / (pi * d ^ 2)')
    expect(viaResult.warnings).toEqual(rule('result > 3 MPa', { code: 'formulaNeedsValue', name: 's_2', symbol: 'F' }))
    expect(plain.warnings).toEqual(rule('result > 3 MPa', { code: 'formulaNeedsValue', name: 'result', symbol: 'F' }))
    // A numeric line keeps its number, and a symbol is never read as the unit of its name (farad).
    expect(numeric.result).toEqual({ kind: 'empty' })
    expect(numeric.warnings).toEqual(rule('F > 3 kN', symbol.message))
  })

  it('makes a formula in table() or plot() the line’s error, and draws nothing', () => {
    const [table, tableOfSymbol, plot, single] = lines(`${HEAD}table(x, sigma)\ntable(x, x * F)\nplot(x, sigma)\ntable(sigma)`).slice(4)
    expect([table.result, tableOfSymbol.result, plot.result, single.result]).toEqual([formula, symbol, formula, formula])
    expect([table.table, tableOfSymbol.table, plot.plot, single.table]).toEqual([null, null, null, null])
  })

  it('reads a symbol in a function’s body as the call’s error, never as the unit of its name', () => {
    expect(results('symbols F in kN\nf(y) = y * F\nc = f(2)').slice(2)).toEqual([
      { kind: 'error', message: { code: 'inCall', name: 'f', args: ['2'], inner: symbol.message } },
    ])
  })

  it('gives a formula’s number wherever a line reads it, once every symbol has a value', () => {
    const [table, compared, ruled, solved, range, , called] = lines(
      [
        HEAD + 'F = 10 kN\nd = 20 mm',
        'table(x, sigma in MPa)',
        'c = sigma > 3 MPa',
        'q = 3 MPa @red if sigma > 3 MPa',
        'r = solve y * sigma = 3 kN, for y = 0 m^2 .. 1 m^2',
        'r2 = 0 MPa .. sigma step 10 MPa',
        'f(y) = y * sigma\ng = f(2) in MPa',
      ].join('\n'),
    ).slice(6)
    expect(table.table?.rows.map((row) => row[1])).toEqual(Array.from({ length: 3 }, () => ({ ok: true, text: '31.83' })))
    expect(shown(compared.result)).toBe('true')
    expect([ruled.warnings, ruled.ruleStates]).toEqual([[], [{ kind: 'true' }]])
    expect(shown(solved.result)).toBe('94.25 mm^2')
    expect(range.result).toMatchObject({ kind: 'list' })
    expect(shown(called.result)).toBe('63.66 MPa')
  })

  it('stops a symbol whose value is a formula of itself', () => {
    expect(results('symbols F\ny = 2 F\nF = 3 y\nz = y + 1')[3]).toEqual({ kind: 'error', message: { code: 'endlessRecursion', name: 'y' } })
  })
})

describe('a formula keeps the values of its own line (section 9a, Formula results; #571)', () => {
  it('keeps a matrix as it was before an indexed assignment', () => {
    expect(shows('symbols x\ni_v = [10, 20]\ny = x*i_v\ni_v[1] = 90\nx = 2\ny').at(-1)).toBe('[20, 40]')
    const area = 'symbols F in kN\nA_v = [10 mm^2, 20 mm^2]\nf(t, n) = t/A_v[n]\ns_1 = f(F, 1)\nA_v[1] = 40 mm^2\nF = 10 kN\ns_1 in MPa'
    expect(shows(area).at(-1)).toBe('1000 MPa')
  })

  it('reads a formula anew on each line, and for its rules', () => {
    expect(shows('symbols F\ny = 2*F\nF = 3\ny\nF = 4\ny').slice(3)).toEqual(['6', 'empty', '8'])
    const [, , , ruled] = lines('symbols F\ny = 2*F\nF = 3\nF = y @bold if y == 12')
    expect(ruled.ruleTruth).toEqual([true])
  })

  it('runs a long chain of formulas one after the other', { timeout: 20_000 }, () => {
    const chain = Array.from({ length: 1500 }, (_, k) => `g_${k + 1} = g_${k} + 1`)
    expect(shows(['symbols x', 'g_0 = x', ...chain, 'x = 2', 'g_1500'].join('\n')).at(-1)).toBe('1502')
  })

  it('checks the units again once a symbol has another meaning', () => {
    const wrong = { kind: 'error', message: { code: 'unitsDoNotMatch' } }
    // `y` was checked with x in m; from its new line on, x is in s, a value or a formula.
    expect(results('symbols x in m, k\ny = x*k\nz = y + 1 m\nsymbols x in s\nw = y + 1 m')[4]).toEqual(wrong)
    expect(results('symbols x in m, k\ny = x*k\nz = y + 1 m\nx = 3 s\nw = y + 1 m')[4]).toEqual(wrong)
    // `a` had a value on `y`'s line, whatever it is declared as below.
    expect(shows('symbols F\na = 2\ny = a F\nsymbols a in s\nz = y + 1')[4]).toBe('formula 1 + 2 * F')
    expect(results('symbols x in m, k, t in s\ny = x*k\nz = y + 1 m\nx = 2*t\nw = y + 1 m')[4]).toEqual(wrong)
    // Also where a line that failed has taken its declaration away.
    expect(results('symbols x in m, k, t in s\ny = x*k\nx = nope\nx = t\nz = y + 1 s\nx = k\nw = y + 1 s')[6]).toEqual(wrong)
  })

  it('needs no value for a symbol that cancels', () => {
    expect(shows('symbols x, y\nr = x*y/x\nt = 2*r*x/x\ny = 4\nr\nt').slice(-2)).toEqual(['4', '8'])
    // Also where a formula it uses has it.
    expect(shows('symbols x, y\nr = y/x\nt = r*x\ny = 4\nt').at(-1)).toBe('4')
    expect(shows('symbols x, y\nr = y/x\nt = r*x\ny = 4\nr').at(-1)).toBe('formula y / x')
  })

  it('reads each function once, however many use it', { timeout: 5000 }, () => {
    const chain = Array.from({ length: 58 }, (_, k) => `f_${k + 2}(x) = if(x > 0, x, f_${k + 1}(x) + f_${k}(x))`)
    const doubled = Array.from({ length: 38 }, (_, k) => `a_${39 - k} = a_${38 - k} + a_${37 - k}`)
    expect(shows(['symbols F', 'f_0(x) = x', 'f_1(x) = x', ...chain, 's_1 = F*f_59(1)', 't_1 = s_1*2', 'F = 3', 't_1'].join('\n')).at(-1)).toBe('6')
    const formulas = [`symbols ${Array.from({ length: 40 }, (_, k) => `a_${k}`).join(', ')}`, 'y = 2*a_39', ...doubled]
    expect(results([...formulas, 'z = y + 1'].join('\n')).at(-1)).toEqual({ kind: 'error', message: { code: 'formulaTooLarge' } })
    expect(shows([...formulas, 'a_0 = 1', 'a_1 = 1', 'y'].join('\n')).at(-1)).toBe('2.047·10⁸')
  })

  it('uses the values its other names had there, not a later one', () => {
    const issue = 'symbols F in kN\nd = 20 mm\ns_1 = F/(pi*d^2/4)\nd = 40 mm\nF = 10 kN\ns_1 in MPa'
    expect(shows(issue)[5]).toBe('31.83 MPa')
    expect(shows('symbols F\nA_1 = 2\ny = F/A_1\nA_1 = 4\nF = 8\ny')[5]).toBe('4')
    // A name redefined from its own formula, and one that becomes a symbol again.
    expect(shows('symbols F\na = 2\ny = a F\na = 2 y\nF = 1\na\ny').slice(5)).toEqual(['4', '2'])
    expect(shows('symbols F\na = 2\ny = a F\nsymbols a\nF = 1\ny')[5]).toBe('2')
  })

  it('does so in every reader: a function, a list, an aggregate, a rule, a table, a solve', () => {
    const head = 'symbols F\nk_1 = 2\nf(x) = k_1 x\nx_s = 1 .. 3\ny = F f(3)\nw = F x_s\nm_1 = F max(x_s)\nk_1 = 5\nx_s = 7 .. 9\nF = 1\n'
    const below = 'y\nw\nm_1\nmax(w)\nf(3)\ng(x) = x y\ng(1)\nh(a) = solve x y = a, guess x = 1\nh(12)\ntable(w, y)\n3 @bold if y == 6'
    const read = lines(head + below).slice(10)
    expect(read.map(({ result }) => (result.kind === 'list' ? result.summary : shown(result)))).toEqual([
      '6',
      { code: 'listSummary', noun: 'values', count: 3, of: 3, first: '1', last: '3' },
      '3',
      '3',
      '15',
      'empty',
      '6',
      'empty',
      '2',
      'empty',
      '3',
    ])
    expect(read[9].table?.rows[2]).toEqual([
      { ok: true, text: '3' },
      { ok: true, text: '6' },
    ])
    expect(read[10].ruleTruth).toEqual([true])
  })

  it('writes the old value where a later formula uses it, and keeps a name that means the same', () => {
    const sheet = 'symbols F in kN\nd = 20 mm\nL = 3 m\nM_1 = F L/d\nd = 40 mm\nM_2 = M_1 d\nF = 1 kN\nM_2'
    expect(shows(sheet).slice(5)).toEqual(['formula F * d * L / 20 mm', 'empty', '6 kJ'])
    expect(shows('symbols F\nA_1 = 2\ny = F/A_1\nA_1 = 4\nz = y A_1\nF = 8\nz').slice(4)).toEqual(['formula F * A_1 / 2', 'empty', '16'])
  })

  it('stops a formula that uses one whose old names can’t be written', () => {
    // `f` reads another `k_1` now, and `m` was the metre.
    const stopped = (name: string) => ({ kind: 'error', message: { code: 'formulaNeedsValue', name, symbol: 'F' } })
    expect(results('symbols F\nk_1 = 2\nf(x) = k_1 x\ny = F f(3)\nk_1 = 5\nz = 2 y')[5]).toEqual(stopped('y'))
    expect(results('symbols F\nk_1 = 2\ns(a) = solve x*k_1 = a, guess x = 1\ny = F*s(4)\nk_1 = 4\nz = 2*y')[5]).toEqual(stopped('y'))
    expect(results('symbols F\ny = 2 m * F\nm = 5 kg\nz = 2 y')[3]).toEqual(stopped('y'))
    expect(shows('symbols F\ny = 2 m * F\nm = 5 kg\nF = 3\ny')[4]).toBe('6 m')
  })
})

describe('what a line defines, for the Variables tab (section 9a, Everywhere else; #405)', () => {
  const variables = (source: string) => lines(source).map((line) => line.variables)

  it('lists a symbols line’s symbols, each with the unit it was declared in', () => {
    expect(variables('symbols F in kN, q in kN/m, x\nsymbol L in in')).toEqual([
      [
        { name: 'F', kind: 'symbol', unit: 'kN' },
        { name: 'q', kind: 'symbol', unit: 'kN/m' },
        { name: 'x', kind: 'symbol', unit: null },
      ],
      [{ name: 'L', kind: 'symbol', unit: 'in' }],
    ])
  })

  it('declares a pure number for a unit that isn’t one, and keeps the symbols of a line with a format', () => {
    expect(variables('symbols F in xyz, d in mm\nsymbols t @bold')).toEqual([
      [
        { name: 'F', kind: 'symbol', unit: null },
        { name: 'd', kind: 'symbol', unit: 'mm' },
      ],
      [{ name: 't', kind: 'symbol', unit: null }],
    ])
  })

  it('lists each name of a symbols line that can declare none as an error', () => {
    expect(variables('symbols F, sqrt')).toEqual([
      [
        { name: 'F', kind: 'error' },
        { name: 'sqrt', kind: 'error' },
      ],
    ])
  })

  it('lists a formula as its result shows it: typeset, as text, and its unit', () => {
    const [, area, sigma, inMPa] = lines('symbols F in kN, d in mm\nA = pi * d^2 / 4\nsigma = F / A\ns = F / A in MPa')
    const result = sigma.result
    expect(result.kind).toBe('formula')
    if (result.kind !== 'formula') return
    expect(sigma.variables).toEqual([{ name: 'sigma', kind: 'formula', tex: result.tex, text: '4 * F / (pi * d ^ 2)', unit: 'Pa' }])
    expect(inMPa.variables).toEqual([{ name: 's', kind: 'formula', tex: result.tex, text: result.text, unit: 'MPa' }])
    // It reads as its own equation, so its cell is empty; the Variables tab still lists its formula.
    expect(area.result).toEqual({ kind: 'empty' })
    expect(area.variables).toEqual([{ name: 'A', kind: 'formula', tex: '\\frac{\\pi\\cdot{ d}^{2}}{4}', text: 'pi * d ^ 2 / 4', unit: 'm^2' }])
  })

  it('lists a formula whose cell shows its format’s error or an unknown unit’s, and a pure one with no unit', () => {
    const [, bold, unknown, pure] = lines('symbols F in kN, x\ny = 2 F @nope\nz = 2 F in xyz\nw = x + 1')
    expect(bold.result.kind).toBe('error')
    expect(bold.variables).toEqual([{ name: 'y', kind: 'formula', tex: '2\\cdot F', text: '2 * F', unit: 'N' }])
    expect(unknown.result).toEqual({ kind: 'error', message: { code: 'unknownUnit', name: 'xyz' } })
    expect(unknown.variables).toEqual([{ name: 'z', kind: 'formula', tex: '2\\cdot F', text: '2 * F', unit: 'N' }])
    expect(pure.variables).toEqual([{ name: 'w', kind: 'formula', tex: '1+ x', text: '1 + x', unit: null }])
  })

  it('lists a formula line that fails as an error, and a later value as a value', () => {
    expect(variables('symbols F in kN, d in mm\nbad = F + d\nF = 10 kN\nP = 2 F')).toEqual([
      [
        { name: 'F', kind: 'symbol', unit: 'kN' },
        { name: 'd', kind: 'symbol', unit: 'mm' },
      ],
      [{ name: 'bad', kind: 'error' }],
      [{ name: 'F', kind: 'value', text: '10 kN' }],
      [{ name: 'P', kind: 'value', text: '20 kN' }],
    ])
  })
})

describe('where a long formula can break (section 9a, In the result cell and print; #404)', () => {
  const breaks = (source: string) => {
    const result = results(source).at(-1)!
    return result.kind === 'formula' ? result.breaks : undefined
  }

  it('gives the numerator’s terms, each without its sign, and the denominator', () => {
    expect(breaks('symbols N, M, V, h\nw = N - M / h + V')).toEqual({
      root: false,
      terms: [
        { minus: true, tex: 'M' },
        { minus: false, tex: 'N\\cdot h' },
        { minus: false, tex: 'V\\cdot h' },
      ],
      denominator: 'h',
    })
  })

  it('gives a sum with no bar its terms, and the terms under one square root', () => {
    expect(breaks('symbols a, b\nc = 2 a\ny = c + b - 2')).toMatchObject({ root: false, denominator: null, terms: { length: 3 } })
    expect(breaks('symbols a, b\nc = a^2\ny = sqrt(c + b^2)')).toEqual({
      root: true,
      terms: [
        { minus: false, tex: '{ a}^{2}' },
        { minus: false, tex: '{ b}^{2}' },
      ],
      denominator: null,
    })
  })

  it('has nothing to break in a formula with no sum on top', () => {
    expect(breaks('symbols F, d\nA = pi * d^2 / 4\nsigma = F / A')).toBeNull()
    expect(breaks('symbols a, b\ny = 2 sqrt(a + b) / b\nz = y')).toBeNull()
  })
})
