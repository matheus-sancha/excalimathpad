import { isAssignmentNode, isFunctionAssignmentNode } from 'mathjs'
import type { Words } from '../text/en.ts'
import { entryWords } from '../text/words.ts'
import { readSheetLine, splitLines, type SheetBlock } from './evaluate.ts'
import { formulaLines, type FormulaEntry, type FormulaLine } from './formulas.ts'
import { commentStart, lineFormats, storeFormats } from './lineForm.ts'
import { applyRename, planRename } from './rename.ts'
import { bodyNames } from './warnings.ts'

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

/** An own entry as the planner reads it: a titled math element as saved (section 8a, My formulas). */
export interface OwnBlock {
  title: string
  titleFormat: string
  source: string
  formats: string
}

/** An own entry's math line that assigns one name: its index in the block, and its role. */
export interface InferredLine extends FormulaLine {
  /** The line's index in the block, from 0. */
  index: number
}

/**
 * An own entry's inputs and results, inferred (section 8a, My formulas, "Placing an own entry"):
 * an input is a line that gives one name a value using no name the block itself assigns
 * (`L_p = 120 m`, and also `A_s = pi * 0.01 m^2`); every other name the block assigns is a
 * result (`r_2 = 2 * r_1`, a function, a solve's unknown, a range). Each line read as the
 * engine reads it, with its stored clause; a line that assigns nothing is neither. A result's
 * `code` is the line as typed; an input's is the line without its note.
 */
export function inferInputs(source: string, formats = ''): InferredLine[] {
  const texts = splitLines(source)
  const stored = lineFormats(formats, texts.length)
  const read = texts.map((text, index) => readSheetLine(text, stored[index]))
  const assigned = new Set(read.flatMap((line) => (line.kind === 'blank' ? [] : line.defines)))
  const found: InferredLine[] = []
  read.forEach((line, index) => {
    if (line.kind === 'blank' || line.defines.length === 0) return
    const input =
      line.kind === 'parsed' &&
      line.defines.length === 1 &&
      isAssignmentNode(line.node) &&
      !isFunctionAssignmentNode(line.node) &&
      // Called names too: `y = f(3)` reads the block's own `f`.
      bodyNames(line.node.value).every((name) => !assigned.has(name))
    for (const name of line.defines) {
      found.push({ name, role: input ? 'input' : 'result', code: codeOf(texts[index]), index })
    }
  })
  return found
}

/** A line's code, its note left off: what the caret goes to the end of. */
function codeOf(text: string): string {
  const at = commentStart(text)
  return (at < 0 ? text : text.slice(0, at)).trimEnd()
}

/** A planned own block: as saved, with "use yours" done, and the line its placing opens. */
export interface OwnInsert extends UseYours {
  title: string
  titleFormat: string
  /** The block's lines, one per line of the element's source. */
  lines: readonly string[]
  /** The lines' stored formats, as `customData.formats` holds them. */
  formats: string
  open: EntryInsert['open']
}

/**
 * The block an own entry places (section 8a, My formulas, "Placing an own entry"): exactly as
 * saved, its title, title format, lines and stored formats, with no example-values or source
 * line and nothing translated; then "use yours" against `sheet`, as for a built-in entry, on its
 * inferred inputs and results. A reused input's line becomes `# <name>: uses yours, from above`
 * in the language shown (`words`), its stored format dropped; a taken result name gets the first
 * free suffix in its own line and every use in the block, renamed as a rename reads the block
 * (`planRename`), so a note or a text keeps the old name.
 */
export function planOwnInsert(entry: OwnBlock, words: Words, sheet: SheetAround = NO_SHEET): OwnInsert {
  const inferred = inferInputs(entry.source, entry.formats)
  const { reused, renames, belowOnly } = planUseYours(inferred, sheet)
  let block: SheetBlock = { id: OWN_BLOCK, source: entry.source, formats: entry.formats }
  for (const [from, to] of Object.entries(renames)) {
    // Every line that assigns the name starts a reach of its own: each is renamed in turn.
    for (const { index } of inferred.filter(({ name }) => name === from)) {
      const plan = planRename([block], { id: OWN_BLOCK, line: index, name: from }, to)
      if (plan && plan.refusal === null) block = applyRename([block], plan.lines)[0]
    }
  }
  const texts = splitLines(block.source)
  const stored = lineFormats(block.formats ?? '', texts.length)
  const reusedLines = new Set(inferred.filter(({ name, role }) => role === 'input' && reused.includes(name)).map(({ index }) => index))
  const lines = texts.map((text, index) => {
    if (!reusedLines.has(index)) return text
    stored[index] = ''
    return `# ${words.formulas.placed.usesYours(inferred.find((line) => line.index === index)!.name)}`
  })
  // The line the click opens: the first input left, else the first result, else the first line.
  const after = inferInputs(lines.join('\n'), storeFormats(stored))
  const first = after.find(({ role }) => role === 'input') ?? after.find(({ role }) => role === 'result')
  const open = first ? { line: first.index, caret: first.code.length } : { line: 0, caret: codeOf(lines[0] ?? '').length }
  // Nothing reused: the stored formats go as they are (renamed, if a name was).
  const kept = reusedLines.size === 0 ? (block.formats ?? '') : storeFormats(stored)
  return { title: entry.title, titleFormat: entry.titleFormat, lines, formats: kept, open, reused, renames, belowOnly }
}

const OWN_BLOCK = 'own'
