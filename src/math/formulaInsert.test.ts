import { describe, expect, it } from 'vitest'
import { en } from '../text/en.ts'
import { ptBR } from '../text/ptBR.ts'
import { evaluateSheet } from './evaluate.ts'
import { inferInputs, planEntryInsert, planOwnInsert } from './formulaInsert.ts'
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

describe.each(FORMULA_ENTRIES.map((entry) => [entry.id, entry] as const))('every built-in placed on an empty sheet: %s', (_, entry) => {
  it.each([
    ['English', en],
    ['Português', ptBR],
  ] as const)('in %s, evaluates with no error and no warning, with a note on every math line', (_, words) => {
    const block = planEntryInsert(entry, words)
    const lines = evaluateSheet([{ id: 'block', source: block.lines.join('\n') }]).get('block') ?? []
    expect(lines).toHaveLength(block.lines.length)
    expect(lines.filter(({ result, warnings }) => result.kind === 'error' || warnings.length > 0)).toEqual([])
    expect(block.lines.filter((line) => !line.startsWith('#') && !line.includes(' # '))).toEqual([])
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

/**
 * "Use yours" (section 8a, Names already on the sheet): the planner reads the sheet around the
 * click. The beam-like sheet is the prototype's: the user's own `b_r`, `h_r` and a result `I_r`.
 */
describe('"use yours"', () => {
  /** The sheet in reading order with the block at index `at`: each line's result text, by block. */
  const run = (blocks: { id: string; source: string }[]) => evaluateSheet(blocks)
  const results = (sheet: ReturnType<typeof run>, id: string) =>
    (sheet.get(id) ?? []).map(({ result }) => (result.kind === 'value' ? result.text : result.kind === 'error' ? result.message : null))

  it('reuses an input set above: its line is the comment, and the block computes from the user’s value', () => {
    const above = [{ id: 'mine', source: 'b_r = 20 mm' }]
    const block = planEntryInsert(rectangle, en, { above, below: [] })
    expect(block.reused).toEqual(['b_r'])
    expect(block.lines[1]).toBe('# b_r: uses yours, from above')
    expect(planEntryInsert(rectangle, ptBR, { above, below: [] }).lines[1]).toBe('# b_r: usa o seu, de cima')
    const sheet = run([...above, { id: 'block', source: block.lines.join('\n') }])
    // A_r = 20 mm * 100 mm.
    expect(results(sheet, 'block')[3]).toBe('20 cm^2')
  })

  it('reuses an input assigned above with an error: the block’s results say it has an error above', () => {
    const above = [{ id: 'mine', source: 'b_r = 2 mm + 1 kg' }]
    const block = planEntryInsert(rectangle, en, { above, below: [] })
    expect(block.reused).toEqual(['b_r'])
    const sheet = run([...above, { id: 'block', source: block.lines.join('\n') }])
    expect(results(sheet, 'block')[3]).toEqual({ code: 'errorAbove', name: 'b_r' })
  })

  it('gives a taken result name the first free suffix, in its line and every line that reads it', () => {
    const entry: FormulaEntry = {
      ...rectangle,
      formulas: [
        { name: 'I_r', expr: 'b_r * h_r^3 / 12', unit: 'mm^4' },
        { name: 'W_r', expr: 'I_r / (h_r / 2)', unit: 'mm^3' },
      ],
    }
    const once = planEntryInsert(entry, en, { above: [{ id: 'a', source: 'I_r = 1 mm^4' }], below: [] })
    expect(once.renames).toEqual({ I_r: 'I_r_2' })
    expect(once.lines.map(code)).toContain('I_r_2 = b_r * h_r^3 / 12')
    expect(once.lines.map(code)).toContain('W_r = I_r_2 / (h_r / 2)')
    const twice = planEntryInsert(entry, en, { above: [], below: [{ id: 'b', source: 'I_r = 1 mm^4\nI_r_2 = 2 mm^4' }] })
    expect(twice.renames).toEqual({ I_r: 'I_r_3' })
    // The note still comes from the entry's own name.
    expect(twice.lines.find((line) => line.startsWith('I_r_3 ='))).toContain('# second moment of area')
  })

  it('lists an input set only below, and keeps its example value', () => {
    const block = planEntryInsert(rectangle, en, { above: [{ id: 'a', source: 'b_r = 1 mm' }], below: [{ id: 'b', source: 'h_r = 3 mm\nb_r = 2 mm' }] })
    expect(block.belowOnly).toEqual(['h_r'])
    expect(block.lines[2]).toBe('h_r = 100 mm # height, across the bending axis')
    expect(en.formulas.placed.alsoBelow(['E_y', 'L_b', 'I_z'])).toBe(
      'E_y, L_b and I_z are also set below this block; it uses its own example values.',
    )
    expect(ptBR.formulas.placed.alsoBelow(['E_y', 'L_b', 'I_z'])).toBe(
      'E_y, L_b e I_z também são definidos abaixo deste bloco; ele usa os próprios valores de exemplo.',
    )
    expect(planEntryInsert(rectangle, en).belowOnly).toEqual([])
  })

  it('counts a symbol declared above as set: its line is the comment, and the results are formulas in it (#393)', () => {
    const above = [{ id: 'mine', source: 'symbols b_r in mm' }]
    const block = planEntryInsert(rectangle, en, { above, below: [] })
    expect(block.reused).toEqual(['b_r'])
    expect(block.belowOnly).toEqual([])
    expect(block.lines[1]).toBe('# b_r: uses yours, from above')
    const lines = run([...above, { id: 'block', source: block.lines.join('\n') }]).get('block')!
    // Each result is a formula in b_r (the Variables row's), its cell empty where it reads as its
    // own equation (section 9a); none is a number, an error or a warning.
    for (const at of [3, 4, 5]) {
      const { result, warnings, variables } = lines[at]
      expect(['formula', 'empty'], block.lines[at]).toContain(result.kind)
      expect(warnings).toEqual([])
      const [variable] = variables
      expect(variable.kind, block.lines[at]).toBe('formula')
      expect(variable.kind === 'formula' && variable.text).toMatch(/\bb_r\b/)
    }
    // The same for an own entry.
    const own = planOwnInsert({ title: 'Mine', titleFormat: '', source: 'b_r = 50 mm\nA_r = b_r * 2 mm', formats: '' }, en, { above, below: [] })
    expect(own.reused).toEqual(['b_r'])
  })

  it('lists a symbol declared only below with the inputs set below, and keeps its example value (#393)', () => {
    const block = planEntryInsert(rectangle, en, { above: [], below: [{ id: 'b', source: 'symbols h_r in mm' }] })
    expect(block.reused).toEqual([])
    expect(block.belowOnly).toEqual(['h_r'])
    expect(block.lines[2]).toBe('h_r = 100 mm # height, across the bending axis')
  })

  it('opens the first input that isn’t reused; with every input reused, the first formula line', () => {
    const one = planEntryInsert(rectangle, en, { above: [{ id: 'a', source: 'b_r = 1 mm' }], below: [] })
    expect(one.open.line).toBe(2)
    expect(one.lines[2].slice(0, one.open.caret)).toBe('h_r = 100 mm')
    const all = planEntryInsert(rectangle, en, { above: [{ id: 'a', source: 'b_r = 1 mm\nh_r = 2 mm' }], below: [] })
    expect(all.open.line).toBe(3)
    expect(all.lines[3].slice(0, all.open.caret)).toBe('A_r = b_r * h_r')
  })

  it('placed between the user’s lines of a beam sheet, changes none of the user’s results', () => {
    const above = { id: 'above', source: 'b_r = 40 mm\nh_r = 120 mm\nI_r = b_r * h_r^3 / 12\nM_b = 2 kN m' }
    const below = { id: 'below', source: 'sigma_b = M_b * (h_r / 2) / I_r\nA_r = 5 mm^2\nW_r = I_r / (h_r / 2)' }
    const before = run([above, below])
    const block = planEntryInsert(rectangle, en, { above: [above], below: [below] })
    const after = run([above, { id: 'block', source: block.lines.join('\n') }, below])
    expect(results(after, 'above')).toEqual(results(before, 'above'))
    expect(results(after, 'below')).toEqual(results(before, 'below'))
    expect(block.renames).toEqual({ I_r: 'I_r_2', A_r: 'A_r_2', W_r: 'W_r_2' })
  })
})

describe('an own entry (section 8a, My formulas)', () => {
  const bolt = {
    title: 'Bolt preload',
    titleFormat: '{"color":"#e03131"}',
    source: 'L_p = 120 m # length\nA_s = pi * 0.01 m^2\nF_p = 0.7 * A_s * 600 MPa\nsigma_p = F_p / A_s',
    formats: '@yellow\n\n@red if F_p > 1 MN\n',
  }

  it('infers inputs: a value with no name the block assigns, built-ins allowed; every other name is a result', () => {
    expect(inferInputs(bolt.source, bolt.formats).map(({ name, role, index }) => [name, role, index])).toEqual([
      ['L_p', 'input', 0],
      ['A_s', 'input', 1],
      ['F_p', 'result', 2],
      ['sigma_p', 'result', 3],
    ])
    // A function and a line that reads a name the block assigns are results; a comment is neither.
    expect(inferInputs('# notes\nk = 2\nf(x) = k * x\ny = f(3)').map(({ name, role }) => [name, role])).toEqual([
      ['k', 'input'],
      ['f', 'result'],
      ['y', 'result'],
    ])
  })

  it('places as saved on an empty sheet: title, title format, lines and stored formats intact', () => {
    const block = planOwnInsert(bolt, en)
    expect(block.title).toBe('Bolt preload')
    expect(block.titleFormat).toBe(bolt.titleFormat)
    expect(block.lines.join('\n')).toBe(bolt.source)
    expect(block.formats).toBe(bolt.formats)
    expect(block).toMatchObject({ reused: [], renames: {}, belowOnly: [] })
    // The first input opens, the caret at the end of its value, before its note.
    expect(block.lines[block.open.line].slice(0, block.open.caret)).toBe('L_p = 120 m')
    // Nothing translated.
    expect(planOwnInsert(bolt, ptBR).lines.join('\n')).toBe(bolt.source)
  })

  it('reuses an input set above: its line is the comment, its stored format dropped; the next input opens', () => {
    const block = planOwnInsert(bolt, en, { above: [{ id: 'a', source: 'L_p = 2 m' }], below: [] })
    expect(block.reused).toEqual(['L_p'])
    expect(block.lines[0]).toBe('# L_p: uses yours, from above')
    expect(block.formats.split('\n')).toEqual(['', '', '@red if F_p > 1 MN', ''])
    expect(block.open.line).toBe(1)
    expect(block.lines[1].slice(0, block.open.caret)).toBe('A_s = pi * 0.01 m^2')
  })

  it('gives a taken result the first free suffix, in every line and stored clause that reads it', () => {
    const block = planOwnInsert(bolt, en, { above: [], below: [{ id: 'b', source: 'F_p = 1 N\nF_p_2 = 2 N' }] })
    expect(block.renames).toEqual({ F_p: 'F_p_3' })
    expect(block.lines[2]).toBe('F_p_3 = 0.7 * A_s * 600 MPa')
    expect(block.lines[3]).toBe('sigma_p = F_p_3 / A_s')
    expect(block.formats.split('\n')[2]).toBe('@red if F_p_3 > 1 MN')
    const sheet = evaluateSheet([{ id: 'block', source: block.lines.join('\n'), formats: block.formats }])
    expect((sheet.get('block') ?? []).every(({ result }) => result.kind !== 'error')).toBe(true)
  })

  it('lists an input set only below, and keeps its own value', () => {
    const block = planOwnInsert(bolt, en, { above: [], below: [{ id: 'b', source: 'A_s = 1 mm^2' }] })
    expect(block.belowOnly).toEqual(['A_s'])
    expect(block.lines[1]).toBe('A_s = pi * 0.01 m^2')
  })
})
