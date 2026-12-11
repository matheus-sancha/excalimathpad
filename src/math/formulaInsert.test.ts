import { describe, expect, it } from 'vitest'
import { en } from '../text/en.ts'
import { ptBR } from '../text/ptBR.ts'
import { evaluateSheet } from './evaluate.ts'
import { planEntryInsert } from './formulaInsert.ts'
import { FORMULA_ENTRIES, type FormulaEntry } from './formulas.ts'

/**
 * The insert planner (docs/spec-v1.md section 8a, Placing an entry; Testing the
 * library): the block a built-in entry places, line for line, in each language.
 */

const rectangle = FORMULA_ENTRIES.find((entry) => entry.id === 'rectangle')!
const source = 'Shigley, Mechanical Engineering Design, 11th ed., Table A-18'

/** A line's code, without its note. */
const code = (line: string) => line.replace(/\s*#.*$/, '')

describe("Rectangle's block", () => {
  it('in English: title, the examples comment, inputs, formulas, assumptions and source', () => {
    const block = planEntryInsert(rectangle, en)
    expect(block.title).toBe('Rectangle')
    expect(block.lines).toEqual([
      '# Example values: replace them',
      'b_r = 50 mm # width, along the bending axis',
      'h_r = 100 mm # height, across the bending axis',
      'A_r = b_r * h_r # area',
      'I_r = b_r * h_r^3 / 12 # second moment of area about the centroidal axis',
      'W_r = b_r * h_r^2 / 6 # elastic section modulus, I_r / (h_r / 2)',
      '# Solid section; bending about the centroidal axis parallel to b_r',
      `# Source: ${source}`,
    ])
  })

  it('in Português: the same math lines, the comments and notes in Português, the citation as it is', () => {
    const block = planEntryInsert(rectangle, ptBR)
    expect(block.title).toBe('Retângulo')
    expect(block.lines).toEqual([
      '# Valores de exemplo: substitua-os',
      'b_r = 50 mm # largura, ao longo do eixo de flexão',
      'h_r = 100 mm # altura, perpendicular ao eixo de flexão',
      'A_r = b_r * h_r # área',
      'I_r = b_r * h_r^3 / 12 # momento de inércia em relação ao eixo centroidal',
      'W_r = b_r * h_r^2 / 6 # módulo de resistência elástico, I_r / (h_r / 2)',
      '# Seção maciça; flexão em torno do eixo centroidal paralelo a b_r',
      `# Fonte: ${source}`,
    ])
  })

  it('has math lines identical in both languages', () => {
    const math = (lines: readonly string[]) => lines.filter((line) => !line.startsWith('#')).map(code)
    expect(math(planEntryInsert(rectangle, ptBR).lines)).toEqual(math(planEntryInsert(rectangle, en).lines))
  })

  it('opens its first input line, the caret at the end of the value', () => {
    const block = planEntryInsert(rectangle, en)
    expect(block.open.line).toBe(1)
    expect(block.lines[1].slice(0, block.open.caret)).toBe('b_r = 50 mm')
  })

  it('evaluates with no error and no warning on an empty sheet', () => {
    const block = planEntryInsert(rectangle, en)
    const lines = evaluateSheet([{ id: 'block', source: block.lines.join('\n') }]).get('block') ?? []
    expect(lines).toHaveLength(block.lines.length)
    expect(lines.filter(({ result, warnings }) => result.kind === 'error' || warnings.length > 0)).toEqual([])
  })
})

describe('an entry with no input line', () => {
  it('opens its first formula line, the caret at the end of its code', () => {
    const entry: FormulaEntry = { ...rectangle, inputs: [], formulas: [{ name: 'A_r', expr: '2 m * 3 m', unit: 'm^2' }] }
    const block = planEntryInsert(entry, en)
    expect(block.open.line).toBe(1)
    expect(block.lines[1].slice(0, block.open.caret)).toBe('A_r = 2 m * 3 m')
  })
})
