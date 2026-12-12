import type { Words } from '../text/en.ts'
import { entryWords } from '../text/words.ts'
import { readSheetLine, splitLines, type SheetBlock } from './evaluate.ts'
import { formulaLines, type FormulaEntry, type FormulaLine } from './formulas.ts'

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
 *
 * **"Use yours"** (section 8a, Names already on the sheet): given the sheet at the click
 * (`SheetAround`, the elements above and below the block in reading order), an input the
 * sheet assigns above, with or without an error, is not set again (its line becomes
 * `# <name>: uses yours, from above`); a result name the sheet assigns anywhere gets the first
 * free suffix (`P_cr_2`), in its own line and in every line of the block that reads it; and an
 * input the sheet assigns only below keeps its example value and is listed for the toast.
 * `planUseYours` does this on any block's math lines, so an own entry's inferred lines take it too.
 */

/**
 * The sheet around a placed block, in reading order: the elements above it and below it.
 * A name counts as assigned where any line assigns it, with an error or without.
 */
export interface SheetAround {
  above: readonly SheetBlock[]
  below: readonly SheetBlock[]
}

/** What "use yours" did to a block: the inputs it reused, the results it renamed, the below-only inputs. */
export interface UseYours {
  /** The inputs set above the block, in the block's order: their lines became comments. */
  reused: readonly string[]
  /** Each renamed result, old name to new (`P_cr` to `P_cr_2`), for the figure's labels. */
  renames: Readonly<Record<string, string>>
  /** The inputs the sheet assigns only below the block, in the block's order: the toast names them. */
  belowOnly: readonly string[]
}

/** Every name the blocks' lines assign, as the engine reads each line. */
export function assignedNames(blocks: readonly SheetBlock[]): Set<string> {
  const names = new Set<string>()
  for (const block of blocks) {
    for (const text of splitLines(block.source)) {
      const line = readSheetLine(text)
      if (line.kind !== 'blank') for (const name of line.defines) names.add(name)
    }
  }
  return names
}

/** `name` swapped for `to` wherever it stands as a whole name in `code`. */
function swapName(code: string, name: string, to: string): string {
  return code.replace(new RegExp(`(?<![\\w.])${name}(?!\\w)`, 'g'), to)
}

/**
 * "Use yours" on a block's math lines: each line's code with the renamed results, and
 * `reused` lines flagged so the caller writes them as comments. Pure.
 */
export function planUseYours(
  lines: readonly FormulaLine[],
  sheet: SheetAround,
): { lines: (FormulaLine & { reused: boolean })[] } & UseYours {
  const above = assignedNames(sheet.above)
  const below = assignedNames(sheet.below)
  const taken = new Set([...above, ...below, ...lines.map(({ name }) => name)])
  const renames: Record<string, string> = {}
  for (const { name, role } of lines) {
    if (role !== 'result' || !(above.has(name) || below.has(name))) continue
    let n = 2
    while (taken.has(`${name}_${n}`)) n++
    renames[name] = `${name}_${n}`
    taken.add(renames[name])
  }
  const reused = lines.filter(({ name, role }) => role === 'input' && above.has(name)).map(({ name }) => name)
  const belowOnly = lines
    .filter(({ name, role }) => role === 'input' && !above.has(name) && below.has(name))
    .map(({ name }) => name)
  return {
    lines: lines.map((line) => ({
      ...line,
      name: renames[line.name] ?? line.name,
      code: Object.entries(renames).reduce((code, [from, to]) => swapName(code, from, to), line.code),
      reused: line.role === 'input' && reused.includes(line.name),
    })),
    reused,
    renames,
    belowOnly,
  }
}

/** A planned block: an ordinary titled math element, the line its placing opens, and what "use yours" did. */
export interface EntryInsert extends UseYours {
  title: string
  /** The block's lines, one per line of the element's source. */
  lines: readonly string[]
  /**
   * The line the click opens (section 8a, after the click): the first input line,
   * with the caret at the end of its value, before its note. With no input line,
   * the first formula line, its caret at the end of its code. An input "use yours" made a
   * comment is skipped.
   */
  open: { line: number; caret: number }
}

/** A math line with its note, as a line writes one: `code # note`. */
const withNote = (code: string, note: string | undefined) => (note ? `${code} # ${note}` : code)

const NO_SHEET: SheetAround = { above: [], below: [] }

/**
 * The block an entry places, worded in `words` (the table of the language shown), with
 * "use yours" against `sheet`, the sheet around the click (none: an empty sheet).
 */
export function planEntryInsert(entry: FormulaEntry, words: Words, sheet: SheetAround = NO_SHEET): EntryInsert {
  const own = entryWords(words, entry.id)
  const { placed } = words.formulas
  const { lines: math, ...yours } = planUseYours(formulaLines(entry), sheet)
  // A note is keyed by the entry's own name, before any suffix.
  const original = formulaLines(entry)
  const lines = [
    `# ${placed.examples}`,
    ...math.map(({ code, reused }, i) =>
      reused ? `# ${placed.usesYours(original[i].name)}` : withNote(code, own?.notes[original[i].name]),
    ),
    ...(own?.assumptions ? [`# ${own.assumptions}`] : []),
    `# ${placed.source(entry.source)}`,
  ]
  return { title: own?.name ?? entry.id, lines, open: openLine(math, 1), ...yours }
}

/**
 * The line a placed block opens: its first input that isn't reused, else its first result,
 * else its first math line; `offset` is the block's line of the first math line.
 */
export function openLine(math: readonly (FormulaLine & { reused: boolean })[], offset: number): EntryInsert['open'] {
  let first = math.findIndex(({ role, reused }) => role === 'input' && !reused)
  if (first < 0) first = math.findIndex(({ role }) => role === 'result')
  if (first < 0) first = 0
  return { line: offset + first, caret: math[first]?.code.length ?? 0 }
}
