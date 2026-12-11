import type { Words } from '../text/en.ts'
import { entryWords } from '../text/words.ts'
import { formulaLines, type FormulaEntry } from './formulas.ts'

/**
 * The insert planner (docs/spec-v1.md section 8a, Placing an entry; Testing the
 * library): what a built-in entry places, as one titled math element. Pure, beside
 * `planRename`: from an entry and the words of the language shown, `planEntryInsert`
 * gives the block's title and lines, top to bottom, and the line Place on sheet opens.
 *
 * 1. the title, the entry's name;
 * 2. `# Example values: replace them`;
 * 3. the inputs, with their example values, units and notes;
 * 4. the formula lines, each with its note and any `in` the entry carries;
 * 5. the assumptions comment line;
 * 6. `# Source: <citation with locator>`.
 *
 * The comment lines and notes are in the language shown; the math lines come from
 * `formulaLines`, so they are the same in every language, and the citation is never
 * translated. Nothing ties the block to its entry once placed.
 */

/** A planned block: an ordinary titled math element, and the line its placing opens. */
export interface EntryInsert {
  title: string
  /** The block's lines, one per line of the element's source. */
  lines: readonly string[]
  /**
   * The line the click opens (section 8a, after the click): the first input line,
   * with the caret at the end of its value, before its note. With no input line,
   * the first formula line, its caret at the end of its code.
   */
  open: { line: number; caret: number }
}

/** A math line with its note, as a line writes one: `code # note`. */
const withNote = (code: string, note: string | undefined) => (note ? `${code} # ${note}` : code)

/** The block an entry places, worded in `words` (the table of the language shown). */
export function planEntryInsert(entry: FormulaEntry, words: Words): EntryInsert {
  const own = entryWords(words, entry.id)
  const { placed } = words.formulas
  const math = formulaLines(entry)
  const lines = [
    `# ${placed.examples}`,
    ...math.map(({ name, code }) => withNote(code, own?.notes[name])),
    ...(own?.assumptions ? [`# ${own.assumptions}`] : []),
    `# ${placed.source(entry.source)}`,
  ]
  // Line 0 is the comment, so the math lines start at 1.
  const first = Math.max(0, math.findIndex(({ role }) => role === 'input'))
  return {
    title: own?.name ?? entry.id,
    lines,
    open: { line: 1 + first, caret: math[first]?.code.length ?? 0 },
  }
}
