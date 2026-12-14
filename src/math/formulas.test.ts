import { describe, expect, it } from 'vitest'
import entriesSource from './formulas.ts?raw'
import referenceSource from './formulas.reference.ts?raw'
import { FORMULA_ENTRIES, FORMULA_GROUPS, formulaLines, type FormulaEntry } from './formulas.ts'
import { FORMULA_REFERENCE } from './formulas.reference.ts'
import { evaluateSheet } from './evaluate.ts'
import { caseSource, exampleUnit, nameProblems, runProblems, symbolsProblems, symbolsSource, valueProblems } from '../test/formulaCheck.ts'

/**
 * The formula library's built-in entries and the book check in CI
 * (docs/spec-v1.md section 8a, An entry, The book check; Testing the
 * library). Every entry passes the names, the two runs, the third run with symbols and the values; the
 * words are `panelWords.test.ts`'s. Each check is also fed a broken entry, to
 * show it fails when it should.
 */

const rectangle = FORMULA_ENTRIES.find((entry) => entry.id === 'rectangle')!

describe('the built-in entries', () => {
  it('have the seven groups, and each entry one of them', () => {
    expect(FORMULA_GROUPS).toEqual([
      'sectionProperties',
      'stress',
      'beamDeflection',
      'buckling',
      'energyRotation',
      'fluidMechanics',
      'electricityMagnetism',
    ])
    for (const entry of FORMULA_ENTRIES) expect(FORMULA_GROUPS, entry.id).toContain(entry.group)
  })

  it('each have their own id, names, a source, a reference and a check that overrides inputs', () => {
    const ids = FORMULA_ENTRIES.map((entry) => entry.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(Object.keys(FORMULA_REFERENCE).sort()).toEqual([...ids].sort())
    for (const entry of FORMULA_ENTRIES) {
      const names = [...entry.inputs, ...entry.formulas].map(({ name }) => name)
      expect(new Set(names).size, entry.id).toBe(names.length)
      expect(entry.source, entry.id).toMatch(/\S/)
      const overridden = Object.entries(entry.check)
      expect(overridden.length, entry.id).toBeGreaterThan(0)
      for (const [name, value] of overridden) {
        const input = entry.inputs.find((each) => each.name === name)
        expect(input, `${entry.id}: ${name}`).toBeDefined()
        expect(value, `${entry.id}: ${name}`).not.toBe(input?.value)
      }
    }
  })

  it('are the 42 of the spec’s table, in its 7 groups', () => {
    const counts = FORMULA_GROUPS.map((group) => FORMULA_ENTRIES.filter((entry) => entry.group === group).length)
    expect(counts).toEqual([6, 7, 6, 3, 7, 7, 6])
    expect(FORMULA_ENTRIES).toHaveLength(42)
  })

  it('start with Rectangle, in Section properties', () => {
    expect(rectangle.group).toBe('sectionProperties')
    expect(rectangle.formulas.map(({ name }) => name)).toEqual(['A_r', 'I_r', 'W_r'])
  })
})

describe('the angular velocity and power from torque (section 8a, Each entry uses one form)', () => {
  /** A case's result texts, by name. */
  const shown = (id: string, which: 'example' | 'check') => {
    const entry = FORMULA_ENTRIES.find((each) => each.id === id)!
    const lines = evaluateSheet([{ id, source: caseSource(entry, which) }]).get(id)!
    const names = formulaLines(entry).map(({ name }) => name)
    return Object.fromEntries(lines.map(({ result }, i) => [names[i], result.kind === 'value' ? result.text : result.kind]))
  }

  it('shows ω in 1/s, never in Hz, and P = T ω in watts with no rad', () => {
    for (const which of ['example', 'check'] as const) {
      expect(shown('angularVelocity', which).omega_s).toMatch(/^[\d.]+ s\^-1$/)
      expect(shown('powerTorque', which).P_s).toMatch(/^[\d.]+ k?W$/)
    }
    expect(shown('angularVelocity', 'example').omega_s).toBe('157.1 s^-1')
  })
})

describe('the math lines of a block', () => {
  it('are built from the entry: inputs with their example values, then the results', () => {
    expect(formulaLines(rectangle)).toEqual([
      { name: 'b_r', role: 'input', code: 'b_r = 50 mm' },
      { name: 'h_r', role: 'input', code: 'h_r = 100 mm' },
      { name: 'A_r', role: 'result', code: 'A_r = b_r * h_r' },
      { name: 'I_r', role: 'result', code: 'I_r = b_r * h_r^3 / 12' },
      { name: 'W_r', role: 'result', code: 'W_r = b_r * h_r^2 / 6' },
    ])
  })

  it('take other values for some inputs, and a result’s display unit as `in`', () => {
    const entry: FormulaEntry = { ...rectangle, formulas: [{ name: 'A_r', expr: 'b_r * h_r', unit: 'mm^2', in: 'cm^2' }] }
    expect(formulaLines(entry, { h_r: '0.24 m' }).map(({ code }) => code)).toEqual([
      'b_r = 50 mm',
      'h_r = 0.24 m',
      'A_r = b_r * h_r in cm^2',
    ])
    expect(caseSource(rectangle, 'check').split('\n').slice(0, 2)).toEqual(['b_r = 2 cm', 'h_r = 0.24 m'])
  })
})

describe.each(FORMULA_ENTRIES.map((entry) => [entry.id, entry] as const))('the book check: %s', (_, entry) => {
  it('1. names nothing the engine knows', () => {
    expect(nameProblems(entry)).toEqual([])
  })

  it('2. runs with the example values and with its check, with no error and no warning', () => {
    expect(runProblems(entry)).toEqual([])
  })

  it('2b. runs with every input a symbol carrying its example value’s unit, with no error and no warning (#393)', () => {
    expect(symbolsProblems(entry)).toEqual([])
  })

  it('3. gives the reference’s values at 4 significant figures, in each result’s unit, in both runs', () => {
    expect(valueProblems(entry)).toEqual([])
  })
})

describe('the book check fails when it should', () => {
  const withInput = (name: string, value: string): FormulaEntry => ({ ...rectangle, inputs: [...rectangle.inputs, { name, value }] })

  it('on an input named like a built-in, a unit or a short constant', () => {
    expect(nameProblems(withInput('E', '200 GPa'))).toEqual(['E is a built-in'])
    expect(nameProblems(withInput('L', '2 m'))).toEqual(['L is a unit'])
    expect(nameProblems(withInput('R', '8 ohm'))).toEqual(['R is a constant’s short name'])
    expect(nameProblems({ ...rectangle, formulas: [{ name: 'm_e', expr: 'b_r', unit: 'mm' }] })).toEqual(['m_e is a constant’s short name'])
  })

  it('on a block that warns or fails, in either run', () => {
    expect(runProblems(withInput('E', '200 GPa'))).toEqual([
      'example: E = 200 GPa: ⚠ E shadows the built-in E',
      'check: E = 200 GPa: ⚠ E shadows the built-in E',
    ])
    // Right with the example values, wrong with the check's: a time for a height.
    const sum: FormulaEntry = { ...rectangle, formulas: [{ name: 'L_r', expr: 'b_r + h_r', unit: 'mm' }], check: { h_r: '0.24 s' } }
    expect(runProblems(sum)).toEqual(['check: L_r = b_r + h_r: Units do not match'])
  })

  it('in the third run, on a symbol that warns or a formula whose units don’t match (#393)', () => {
    expect(symbolsSource(rectangle).split('\n')).toEqual(['symbols b_r in mm, h_r in mm', 'A_r = b_r * h_r', 'I_r = b_r * h_r^3 / 12', 'W_r = b_r * h_r^2 / 6'])
    expect([exampleUnit('50 mm'), exampleUnit('-40 MPa'), exampleUnit('100 / s'), exampleUnit('0.02'), exampleUnit('1.002 mPa*s')]).toEqual(['mm', 'MPa', '1 / s', null, 'mPa*s'])
    expect(symbolsProblems({ ...rectangle, formulas: [{ name: 'L_r', expr: 'b_r + h_r', unit: 'mm' }], inputs: [rectangle.inputs[0], { name: 'h_r', value: '0.24 s' }] })).toEqual([
      'symbols: L_r = b_r + h_r: Units do not match',
    ])
    expect(symbolsProblems({ ...rectangle, formulas: [{ name: 'Z_r', expr: 'b_r * h_r^2 / 6', in: 'mm^2', unit: 'mm^2' }] })).toEqual([
      'symbols: Z_r = b_r * h_r^2 / 6 in mm^2: ⚠ Z_r is in m^3',
    ])
  })

  it('on a result 1% off the reference, in both runs', () => {
    const off: FormulaEntry = {
      ...rectangle,
      formulas: rectangle.formulas.map((formula) => (formula.name === 'I_r' ? { ...formula, expr: '1.01 * b_r * h_r^3 / 12' } : formula)),
    }
    expect(valueProblems(off)).toEqual([
      expect.stringMatching(/^example: I_r is 4208333\.\d* mm\^4, the reference 4166666\.\d* mm\^4$/),
      expect.stringMatching(/^check: I_r is /),
    ])
    // A reference that drifted fails just the same.
    const drifted = { rectangle: (x: Readonly<Record<string, number>>) => ({ ...FORMULA_REFERENCE.rectangle(x), A_r: 0.99 * x.b_r * x.h_r }) }
    expect(valueProblems(rectangle, drifted)).toHaveLength(2)
  })

  it('on a `unit` of the wrong dimension', () => {
    const wrong: FormulaEntry = {
      ...rectangle,
      formulas: rectangle.formulas.map((formula) => (formula.name === 'I_r' ? { ...formula, unit: 'mm^3' } : formula)),
    }
    expect(valueProblems(wrong)).toEqual([
      expect.stringMatching(/^example: I_r = .* doesn’t convert to mm\^3$/),
      expect.stringMatching(/^check: I_r = .* doesn’t convert to mm\^3$/),
    ])
  })

  it('on an entry with no reference', () => {
    expect(valueProblems({ ...rectangle, id: 'nothing' })).toEqual(['nothing has no reference function'])
  })
})

describe('the entries and the reference stand apart from the engine', () => {
  /** Every module a source imports, statically or not. */
  const imports = (source: string) =>
    [...source.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g)].map(([, specifier]) => specifier)

  it('formulas.ts imports neither math.js nor the words', () => {
    expect(imports(entriesSource)).toEqual([])
  })

  it('formulas.reference.ts never imports math.js', () => {
    expect(imports(referenceSource).filter((specifier) => /mathjs|\/text\//.test(specifier))).toEqual([])
  })

  it('reads an import when there is one', () => {
    expect(imports("import { all } from 'mathjs'\nimport type { Words } from '../text/en.ts'\nconst m = import('mathjs')")).toEqual([
      'mathjs',
      '../text/en.ts',
      'mathjs',
    ])
  })
})
