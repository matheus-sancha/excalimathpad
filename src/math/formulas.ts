/**
 * The formula library's built-in entries (docs/spec-v1.md section 8a, An
 * entry). Pure data, with no math.js and no words: an entry holds its math as
 * a line writes it, and the text tables hold its name, description, notes,
 * assumptions and keywords, keyed by its `id` (`formulas.entries`), and each
 * group's name, keyed by the group's id (`formulas.groups`). An entry holds no
 * expected numbers: `formulas.reference.ts` works each result out from the
 * inputs, and the book check (`formulas.test.ts`) compares the two.
 */

/** A group's key in the text tables' `formulas.groups` (section 8a, The built-in set). */
export type FormulaGroupId =
  | 'sectionProperties'
  | 'stress'
  | 'beamDeflection'
  | 'buckling'
  | 'energyRotation'
  | 'fluidMechanics'
  | 'electricityMagnetism'

/** The seven groups, in the order the Formulas tab lists them. */
export const FORMULA_GROUPS: readonly FormulaGroupId[] = [
  'sectionProperties',
  'stress',
  'beamDeflection',
  'buckling',
  'energyRotation',
  'fluidMechanics',
  'electricityMagnetism',
]

/** An input line: `name = value`, with the example value and its unit as inserted (`'200 GPa'`). */
export interface FormulaInput {
  name: string
  value: string
}

/** A result line: `name = expr`, then ` in <in>` when the entry carries a display unit. */
export interface FormulaResult {
  name: string
  expr: string
  /**
   * The unit the result is tested in (`'N'`), never inserted: the sheet's unit
   * system still picks what the user sees. A result of another dimension fails
   * the book check's conversion.
   */
  unit: string
  /** A display unit inserted as `in` on the line (`'1/s'` on ω). */
  in?: string
}

export interface FormulaEntry {
  id: string
  group: FormulaGroupId
  /** The input lines, in order, each with its example value. */
  inputs: readonly FormulaInput[]
  /** The result lines, in order, below the inputs. */
  formulas: readonly FormulaResult[]
  /** The citation with its locator, as the source comment line writes it; never translated. */
  source: string
  /** A second case for the book check: some inputs' values, by name, in place of the examples. */
  check: Readonly<Record<string, string>>
}

/**
 * The built-in entries, group by group. The names follow the naming rule
 * (section 8a, An entry): the textbook letter and a short subscript, never a
 * name the engine knows. Each locator is checked by a person with the book in
 * hand before the release (section 8a, The book check); until then it is
 * unverified.
 */
export const FORMULA_ENTRIES: readonly FormulaEntry[] = [
  {
    id: 'rectangle',
    group: 'sectionProperties',
    inputs: [
      { name: 'b_r', value: '50 mm' },
      { name: 'h_r', value: '100 mm' },
    ],
    formulas: [
      { name: 'A_r', expr: 'b_r * h_r', unit: 'mm^2' },
      { name: 'I_r', expr: 'b_r * h_r^3 / 12', unit: 'mm^4' },
      { name: 'W_r', expr: 'b_r * h_r^2 / 6', unit: 'mm^3' },
    ],
    source: 'Shigley, Mechanical Engineering Design, 11th ed., Table A-18',
    check: { b_r: '2 cm', h_r: '0.24 m' },
  },
]

/** A math line of an entry's block: an input's or a result's, by its name. */
export interface FormulaLine {
  name: string
  role: 'input' | 'result'
  /** The line's code, with no note: `b_r = 50 mm`, `A_r = b_r * h_r`. */
  code: string
}

/**
 * The math lines of an entry's block, inputs then results, in the entry's
 * order (section 8a, Placing an entry, items 3 and 4), each input with its
 * example value or the one `values` gives it. The same in every language by
 * construction; the insert adds the title, the comment lines and the notes.
 */
export function formulaLines(entry: FormulaEntry, values: Readonly<Record<string, string>> = {}): FormulaLine[] {
  return [
    ...entry.inputs.map(({ name, value }): FormulaLine => ({
      name,
      role: 'input',
      code: `${name} = ${values[name] ?? value}`,
    })),
    ...entry.formulas.map(({ name, expr, in: shown }): FormulaLine => ({
      name,
      role: 'result',
      code: shown === undefined ? `${name} = ${expr}` : `${name} = ${expr} in ${shown}`,
    })),
  ]
}
