import { describe, expect, it } from 'vitest'
import { evaluateSheet, UNEXPECTED_LINE } from '../math/evaluate.ts'
import { inEnglish } from '../test/english.ts'
import { elementLabel, errorCount, problemRows as rowsOf, variableGroups, type PanelElement } from './sheetPanel.ts'

/** The Problems rows, their messages in English (section 14, 0.6.0: tests keep their English). */
const problemRows = (sheet: readonly PanelElement[]) => inEnglish(rowsOf(sheet))

/** Elements in reading order, evaluated as one sheet, as the overlay hands them over. */
function sheetOf(...elements: { source: string; title?: string }[]): PanelElement[] {
  const lines = evaluateSheet(elements.map(({ source }, i) => ({ id: `m${i}`, source })))
  return elements.map(({ title }, i) => ({
    anchorId: `m${i}`,
    title: title ?? null,
    lines: lines.get(`m${i}`)!,
  }))
}

describe('Variables (docs/spec-v1.md section 8)', () => {
  it('lists every name in reading order, grouped by element, values in the system', () => {
    const groups = variableGroups(
      sheetOf({ source: '# Inputs\nD = 102.3 mm\nP = 5412 W # rated' }, { source: 'A_p = pi D^2 / 4' }),
    )

    expect(groups.map((group) => group.label)).toEqual(['Element 1', 'Element 2'])
    expect(groups[0].rows.map(({ name, value, unit, line }) => [name, value, unit, line])).toEqual([
      ['D', '102.3', 'mm', 1],
      ['P', '5.412', 'kW', 2],
    ])
    expect(groups[1].rows[0]).toMatchObject({ name: 'A_p', value: '82.19', unit: 'cm^2', anchorId: 'm1' })
  })

  it('names an element by its title', () => {
    const sheet = sheetOf({ source: 'x = 2', title: 'Pipe flow' }, { source: 'y = 3', title: '  ' })
    expect(variableGroups(sheet).map((group) => group.label)).toEqual(['Pipe flow', 'Element 2'])
    expect(elementLabel(sheet[1], 1)).toBe('Element 2')
  })

  it('shows a name defined twice twice', () => {
    const rows = variableGroups(sheetOf({ source: 'x = 1\nx = x + 1' }))[0].rows
    expect(rows.map(({ name, value }) => [name, value])).toEqual([
      ['x', '1'],
      ['x', '2'],
    ])
  })

  it('shows a function by its signature, "function", and no unit; an error as "error"', () => {
    const rows = variableGroups(sheetOf({ source: 'Hs(Q) = Q * 2\nbad = 1 m + 1 s' }))[0].rows
    expect(rows[0]).toMatchObject({
      name: 'Hs',
      tex: '\\mathit{Hs}\\left(Q\\right)',
      value: 'function',
      unit: '',
      kind: 'function',
    })
    expect(rows[1]).toMatchObject({ name: 'bad', value: 'error', unit: '', kind: 'error' })
  })

  it('shows a list by its summary, with no unit (section 10)', () => {
    const rows = variableGroups(sheetOf({ source: 'Q_s = 1 L/s .. 30 L/s step 1 L/s' }))[0].rows
    expect(rows[0]).toMatchObject({ name: 'Q_s', value: '30 values, 1 … 30 L / s', unit: '', kind: 'value' })
  })

  it('lists a list’s failed points as the line’s error', () => {
    const rows = problemRows(sheetOf({ source: 'x = -1 .. 1\nr(t) = t < 0 ? nope : t\ny = r(x)' }))
    // The body's missing name also warns on the definition.
    expect(rows.filter((row) => row.severity === 'error')).toEqual([
      expect.objectContaining({ line: 2, message: '1 of 3 points failed. At x = -1: in r(-1): Undefined symbol nope' }),
    ])
  })

  it('shows a solve function as "solve function"', () => {
    const rows = variableGroups(sheetOf({ source: 'f(Re, r) = solve f = Re * r, guess f = 1' }))[0].rows
    expect(rows[0]).toMatchObject({ name: 'f', value: 'solve function', unit: '', kind: 'function' })
  })

  it('filters by name, ignoring case, and drops groups left empty', () => {
    const sheet = sheetOf({ source: 'Q_d = 15 L/s\nD = 2 m' }, { source: 'q = 1' })
    const groups = variableGroups(sheet, 'q')
    expect(groups.map((group) => group.rows.map((row) => row.name))).toEqual([['Q_d'], ['q']])
    expect(variableGroups(sheet, 'zz')).toEqual([])
  })
})

describe('Variables: symbols and formulas (docs/spec-v1.md section 9a, Everywhere else)', () => {
  const rowsOf = (source: string) =>
    variableGroups(sheetOf({ source }))[0].rows.map(({ name, value, unit, kind, line }) => [name, value, unit, kind, line])

  it('reads a symbol as "symbol", with the unit it was declared in, or none for a pure number', () => {
    expect(rowsOf('symbols F in kN, q in kN/m, x')).toEqual([
      ['F', 'symbol', 'kN', 'symbol', 0],
      ['q', 'symbol', 'kN/m', 'symbol', 0],
      ['x', 'symbol', '', 'symbol', 0],
    ])
    // The same shape as a function's row: its name typeset, and nothing typeset in its value.
    const [F] = variableGroups(sheetOf({ source: 'symbol F in kN' }))[0].rows
    expect(F).toMatchObject({ tex: 'F', valueTex: null, anchorId: 'm0' })
  })

  it('lists a symbol given a value below twice: as a symbol, then with its value', () => {
    expect(rowsOf('symbols F in kN\ny = 2 F\nF = 10 kN\nz = 2 F')).toEqual([
      ['F', 'symbol', 'kN', 'symbol', 0],
      // The sheet's unit for a force, not the unit F was declared in.
      ['y', '2 * F', 'N', 'formula', 1],
      ['F', '10', 'kN', 'value', 2],
      ['z', '20', 'kN', 'value', 3],
    ])
  })

  it('shows a formula typeset, as its result cell does, with the sheet’s unit for its kind or the line’s `in`', () => {
    const sheet = sheetOf({ source: 'symbols F in kN, d in mm\nA = pi * d^2 / 4\nsigma = F / A\nsigma_M = F / A in MPa' })
    const [, , A, sigma, sigmaM] = variableGroups(sheet)[0].rows
    const cell = sheet[0].lines[2].result
    expect(cell).toMatchObject({ kind: 'formula', unit: 'Pa' })
    expect(sigma).toMatchObject({
      name: 'sigma',
      kind: 'formula',
      value: '4 * F / (pi * d ^ 2)',
      valueTex: cell.kind === 'formula' ? cell.tex : '',
      unit: 'Pa',
      line: 2,
    })
    expect(sigmaM).toMatchObject({ kind: 'formula', valueTex: sigma.valueTex, unit: 'MPa' })
    // A formula that reads as its own equation leaves its result cell empty; its row still shows it.
    expect(sheet[0].lines[1].result).toEqual({ kind: 'empty' })
    expect(A).toMatchObject({ name: 'A', kind: 'formula', value: 'pi * d ^ 2 / 4', unit: 'm^2' })
    expect(A.valueTex).toBe('\\frac{\\pi\\cdot{ d}^{2}}{4}')
  })

  it('shows a pure formula with no unit, and still lists one whose cell shows a format’s or a unit’s error', () => {
    expect(rowsOf('symbols x\ny = x + 1\nz = 2 x in xyz')).toEqual([
      ['x', 'symbol', '', 'symbol', 0],
      ['y', '1 + x', '', 'formula', 1],
      ['z', '2 * x', '', 'formula', 2],
    ])
  })

  it('reads a symbol declared in an unknown unit as a pure number, and a line that declares none as errors', () => {
    expect(rowsOf('symbols F in xyz, d in mm\nsymbols sqrt, h')).toEqual([
      ['F', 'symbol', '', 'symbol', 0],
      ['d', 'symbol', 'mm', 'symbol', 0],
      ['sqrt', 'error', '', 'error', 1],
      ['h', 'error', '', 'error', 1],
    ])
  })

  it('lists a formula once every symbol has a value as its value', () => {
    const rows = rowsOf('symbols F in kN\nP = 2 F\nF = 10 kN\nP_n = P')
    expect(rows[1]).toEqual(['P', '2 * F', 'N', 'formula', 1])
    expect(rows[3]).toEqual(['P_n', '20', 'kN', 'value', 3])
  })

  it('filters symbols and formulas by name, as any row', () => {
    const sheet = sheetOf({ source: 'symbols F in kN, d in mm\nsigma = 4 F / d^2' })
    expect(variableGroups(sheet, 'sig')[0].rows.map((row) => row.name)).toEqual(['sigma'])
    expect(variableGroups(sheet, 'f')[0].rows.map((row) => row.name)).toEqual(['F'])
  })

  it('names a formula’s line in Problems, and a symbols line by its line alone', () => {
    const sheet = sheetOf({ source: 'symbols F in kN, d in xyz\nsigma = F / d^2 in mm' })
    expect(problemRows(sheet).map(({ severity, message, where, line }) => [severity, message, where, line])).toEqual([
      ['error', 'Unknown unit xyz', 'Element 1, line 1', 0],
      ['warning', 'sigma is in N', 'Element 1, line 2 · sigma', 1],
    ])
  })
})

describe('Problems (docs/spec-v1.md section 8)', () => {
  it('lists errors and warnings in one list, in reading order, with where they are', () => {
    const sheet = sheetOf(
      { source: 'K = 5.4 # fittings\nx = 1 m + 1 s', title: 'Pipe flow' },
      { source: '# note only\n2 + ' },
    )

    expect(problemRows(sheet).map(({ severity, message, where, line }) => [severity, message, where, line])).toEqual([
      ['warning', 'K shadows the unit K', 'Pipe flow, line 1 · K', 0],
      ['error', 'Units do not match', 'Pipe flow, line 2 · x', 1],
      ['error', 'Unexpected end of expression (char 4)', 'Element 2, line 2', 1],
    ])
  })

  it('counts errors only for the badge: the list keeps every warning (M4d)', () => {
    const sheet = sheetOf({ source: 'K = 5.4\nx = 1 m + 1 s' }, { source: 'K = 1 m + 1 s' })

    expect(problemRows(sheet)).toHaveLength(4)
    expect(errorCount(sheet)).toBe(2)
    expect(errorCount(sheetOf({ source: 'K = 5.4\nm = 2 * 3' }))).toBe(0)
  })

  it('carries the failure of a line the app itself failed on, for the row’s actions (M4e)', () => {
    const [element] = sheetOf({ source: 'x = 2\ny = x + 1' })
    const unexpected = { text: 'TypeError: boom', stack: 'TypeError: boom\n    at somewhere' }
    const failed: PanelElement = {
      ...element,
      lines: [element.lines[0], { ...element.lines[1], result: { kind: 'error', message: UNEXPECTED_LINE, unexpected } }],
    }

    expect(problemRows([failed])).toEqual([
      expect.objectContaining({ severity: 'error', message: 'this line hit an unexpected error in Excalimathpad', line: 1, unexpected }),
    ])
    // A sheet's own error has none.
    expect(problemRows(sheetOf({ source: 'q = nope' }))[0]).not.toHaveProperty('unexpected')
  })

  it('keeps a line’s error before its warnings', () => {
    expect(problemRows(sheetOf({ source: 'K = 1 m + 1 s' })).map((row) => row.severity)).toEqual([
      'error',
      'warning',
    ])
  })

  it('lists a comment line’s clause error, and counts it for the badge (M4d)', () => {
    const sheet = sheetOf({ source: '@bold @L # Pumps\n@bold if x > 1 # Pipes', title: 'Pipe flow' })

    expect(problemRows(sheet).map(({ severity, message, where }) => [severity, message, where])).toEqual([
      ['error', 'rules need a math line', 'Pipe flow, line 2'],
    ])
    expect(errorCount(sheet)).toBe(1)
  })

  it('is empty for a clean sheet', () => {
    const sheet = sheetOf({ source: '# all good\nx = 2' })
    expect(problemRows(sheet)).toEqual([])
    expect(errorCount(sheet)).toBe(0)
  })
})
