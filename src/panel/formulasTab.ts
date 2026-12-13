import { evaluateSheet } from '../math/evaluate.ts'
import { FORMULA_GROUPS, formulaLines, type FormulaEntry, type FormulaGroupId } from '../math/formulas.ts'
import type { Words } from '../text/en.ts'
import { entryWords } from '../text/words.ts'
import type { OwnFormula } from '../file/formulaStore.ts'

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

/** Text as the filter compares it: lower case, with no accents (`Inércia` reads `inercia`). */
export function foldText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** A built-in row's match: null for none, else what it matched through (null for its own name or description). */
export type FormulaMatch = { through: string | null } | null

/**
 * Whether a built-in row matches the filter (section 8a, Search), pure: case and accents are
 * ignored, and every typed word must match somewhere in the row: its name, description or
 * keywords, in the language shown (`words`) or the other one (`otherWords`), or one of its symbol
 * names, with or without the underscore (`P_cr`, `Pcr`). A row matched only through its name or
 * description in the language shown has no `through` line; otherwise `through` says what else
 * matched, in the language shown: "keyword: moment of inertia", "Português: Retângulo". An empty
 * filter matches every row, with no line.
 */
export function matchFormula(query: string, entry: FormulaEntry, words: Words, otherWords: Words): FormulaMatch {
  const wanted = foldText(query).split(/\s+/).filter(Boolean)
  if (wanted.length === 0) return { through: null }
  const own = entryWords(words, entry.id)
  const other = entryWords(otherWords, entry.id)
  const names = [...entry.inputs.map(({ name }) => name), ...entry.formulas.map(({ name }) => name)]
  const w = words.panel.formulas
  // Each place a word can match, best first: the row's own words, then a keyword, a symbol, the other language.
  const places: { text: string; through: string | null }[] = [
    ...(own ? [own.name, own.description] : []).map((text) => ({ text, through: null })),
    ...(own?.keywords ?? []).map((keyword) => ({ text: keyword, through: w.throughKeyword(keyword) })),
    ...names.flatMap((name) => [
      { text: name, through: w.throughSymbol(name) },
      { text: name.replaceAll('_', ''), through: w.throughSymbol(name) },
    ]),
    ...(other ? [other.name, other.description, ...other.keywords] : []).map((text) => ({ text, through: w.throughOther(text) })),
  ]
  const through: string[] = []
  for (const word of wanted) {
    const place = places.find(({ text }) => foldText(text).includes(word))
    if (!place) return null
    if (place.through !== null && !through.includes(place.through)) through.push(place.through)
  }
  return { through: through.length > 0 ? through.join(' · ') : null }
}

/**
 * Whether an own row matches the filter (section 8a, Search), pure: by its title and its lines,
 * with the built-in rows' rules: case and accents ignored, and every typed word somewhere in
 * the title or a line. An empty filter matches every row.
 */
export function matchOwnFormula(query: string, entry: Pick<OwnFormula, 'title' | 'source'>): boolean {
  const wanted = foldText(query).split(/\s+/).filter(Boolean)
  const text = foldText(`${entry.title}\n${entry.source}`)
  return wanted.every((word) => text.includes(word))
}
