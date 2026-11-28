import { evaluateSheet } from '../math/evaluate.ts'
import { FORMULA_GROUPS, formulaLines, type FormulaEntry, type FormulaGroupId } from '../math/formulas.ts'

/**
 * What the Formulas tab shows of a built-in entry (docs/spec-v1.md section 8a,
 * The Formulas tab), pure: the groups in order with their entries, and an
 * opened row's typeset lines. `FormulasTab.tsx` draws them.
 */

/** A line an opened row shows: its name, its TeX, and its code for the plain text shown before KaTeX loads. */
export interface FormulaRowLine {
  name: string
  tex: string
  code: string
}

/** An opened row's lines: every result's formula in the entry's order, then its inputs' names. */
export interface FormulaRowView {
  formulas: readonly FormulaRowLine[]
  inputs: readonly FormulaRowLine[]
}

const views = new WeakMap<FormulaEntry, FormulaRowView>()

/**
 * An entry's opened row, typeset by the engine from the block's own math lines
 * (`formulaLines`), so it reads as the placed block will: each result as
 * `name = expression` (Rectangle: `A_r`, `I_r`, `W_r`), each input as its name.
 * The same in every language; worked out once per entry.
 */
export function formulaRowView(entry: FormulaEntry): FormulaRowView {
  const known = views.get(entry)
  if (known) return known
  const lines = formulaLines(entry)
  const typeset = evaluateSheet([{ id: entry.id, source: lines.map((line) => line.code).join('\n') }]).get(entry.id) ?? []
  const view: FormulaRowView = { formulas: [], inputs: [] }
  lines.forEach((line, index) => {
    const shown = typeset[index]?.typeset
    const name = shown?.kind === 'math' && shown.name !== null ? shown.name : line.name
    if (line.role === 'input') {
      ;(view.inputs as FormulaRowLine[]).push({ name: line.name, tex: name, code: line.name })
    } else {
      const tex = shown?.kind === 'math' ? `${name} = ${shown.expression}` : line.code
      ;(view.formulas as FormulaRowLine[]).push({ name: line.name, tex, code: line.code })
    }
  })
  views.set(entry, view)
  return view
}

/** The seven groups in the tab's order, each with its entries in the set's order. */
export function formulaGroups(
  entries: readonly FormulaEntry[],
): readonly { id: FormulaGroupId; entries: readonly FormulaEntry[] }[] {
  return FORMULA_GROUPS.map((id) => ({ id, entries: entries.filter((entry) => entry.group === id) }))
}
