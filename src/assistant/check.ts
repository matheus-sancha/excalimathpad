import { evaluateSheet, type SheetBlock, type SheetLine } from '../math/evaluate.ts'
import type { DisplaySettings } from '../math/display.ts'
import { lineFormats, storeFormats } from '../math/lineForm.ts'
import { sentLines } from './listing.ts'
import type { ProposedChange, ProposedElement } from './proposal.ts'

/**
 * The check of a proposal (docs/spec-v1.md section 8, Proposals, The check and A change fits;
 * section 14, 0.9.0: the check and fits are pure functions; section 2, a proposal's check never
 * changes the sheet). It runs the engine on copies of the sheet's blocks and writes nothing.
 *
 * - New elements run after the sheet as it is now, as its last elements in reading order, in
 *   its one scope: where Insert puts them.
 * - Each change runs as if it alone were applied to the sheet as it is now, at the line where it
 *   fits (`fitLine`); a change that doesn't fit isn't run.
 */

/** The sheet as the check reads it: its blocks in reading order, and its unit system and Digits. */
export interface CheckSheet {
  blocks: readonly SheetBlock[]
  settings: DisplaySettings
}

/** A proposed line and what the engine made of it (`undefined` past the engine's lines). */
export interface CheckedLine {
  text: string
  line: SheetLine | undefined
}

export interface CheckedElement {
  title: string | null
  lines: CheckedLine[]
  /** Its lines the engine refused, or whose list or plot has a failed point. */
  errors: number
}

export interface CheckedChange {
  change: ProposedChange
  /** The line's index in its element today, or `null`: it doesn't fit (the element is gone, or the line changed). */
  fit: number | null
  /** The line as it is now, with its result: the change's `-` row. */
  before: CheckedLine | null
  /** The change's lines run in its place: its `+` rows. Empty when it doesn't fit. */
  after: CheckedLine[]
  errors: number
}

/** A name a proposed element assigns that the sheet already assigns, and both values where they are values. */
export interface Reassigned {
  name: string
  sheet: string | null
  here: string | null
}

export interface ProposalCheck {
  elements: CheckedElement[]
  changes: CheckedChange[]
  /** In the order the elements first assign them. */
  reassigned: Reassigned[]
  /** Proposed lines carrying the `@yellow` highlight (section 8, Assumed inputs). */
  assumed: number
}

/** Where an element's proposed lines run, after every block of the sheet. Never an anchor's id. */
const PROPOSED = 'proposal:'

/** Whether the engine refused a line, or a point of its list or plot failed. */
export function lineFails(line: SheetLine | undefined): boolean {
  if (!line) return false
  if (line.result.kind === 'error') return true
  if (line.result.kind === 'list' && line.result.failed !== null) return true
  return line.plot !== null && line.plot.failed.length > 0
}

const isAssumed = (line: SheetLine | undefined) => line?.typeset.kind === 'math' && line.typeset.format.color === 'yellow'

/**
 * Where a change fits in its element today (section 8, A change fits), or `null`. `lines` are
 * the element's lines as the listing gives them (`sentLines`: each with its stored clause), `at`
 * the sent line's index and `sent` its text as sent. The line at `at` with the sent text fits
 * there; else exactly one line with that text fits where it is (it only moved); else none.
 */
export function fitLine(lines: readonly string[], at: number, sent: string): number | null {
  if (lines[at] === sent) return at
  const found = lines.flatMap((line, i) => (line === sent ? [i] : []))
  return found.length === 1 ? found[0] : null
}

/** A value as the card names it: a value's text, else nothing. */
function valueOf(line: SheetLine | undefined, name: string): string | null {
  const variable = line?.variables.find((v) => v.name === name)
  return variable?.kind === 'value' ? variable.text : null
}

/** The proposal checked against the sheet as it is now. */
export function checkProposal(
  sheet: CheckSheet,
  proposal: { elements: readonly ProposedElement[]; changes: readonly ProposedChange[] },
): ProposalCheck {
  // Copies only: nothing the check makes reaches the sheet's own blocks.
  const blocks = sheet.blocks.map(({ id, source, formats }) => ({ id, source, formats }))
  const base = evaluateSheet(blocks, sheet.settings)
  let assumed = 0

  // The sheet's names, each with the line that last assigns it.
  const assigned = new Map<string, SheetLine>()
  for (const { id } of blocks) for (const line of base.get(id) ?? []) for (const v of line.variables) assigned.set(v.name, line)

  const elements: CheckedElement[] = []
  const reassigned: Reassigned[] = []
  if (proposal.elements.length > 0) {
    const proposed = proposal.elements.map((element, i) => ({ id: `${PROPOSED}${i}`, source: element.lines.join('\n') }))
    const run = evaluateSheet([...blocks, ...proposed], sheet.settings)
    const named = new Set<string>()
    proposal.elements.forEach((element, i) => {
      const results = run.get(proposed[i].id) ?? []
      const lines = element.lines.map((text, at) => ({ text, line: results[at] }))
      for (const { line } of lines) {
        if (isAssumed(line)) assumed++
        for (const v of line?.variables ?? []) {
          if (named.has(v.name) || !assigned.has(v.name)) continue
          named.add(v.name)
          reassigned.push({ name: v.name, sheet: valueOf(assigned.get(v.name), v.name), here: valueOf(line, v.name) })
        }
      }
      elements.push({ title: element.title, lines, errors: lines.filter(({ line }) => lineFails(line)).length })
    })
  }

  const changes = proposal.changes.map((change): CheckedChange => {
    const index = blocks.findIndex(({ id }) => id === change.anchorId)
    const block = blocks[index]
    const today = block ? sentLines(block.source, block.formats ?? '') : []
    const fit = block ? fitLine(today, change.line, change.sent) : null
    if (fit === null) return { change, fit, before: null, after: [], errors: 0 }
    const sources = block.source.split('\n')
    const stored = lineFormats(block.formats ?? '', sources.length)
    // The old line's stored format goes with it: a new line carries its own, typed (section 8, Apply).
    const applied = {
      id: block.id,
      source: [...sources.slice(0, fit), ...change.lines, ...sources.slice(fit + 1)].join('\n'),
      formats: storeFormats([...stored.slice(0, fit), ...change.lines.map(() => ''), ...stored.slice(fit + 1)]),
    }
    const run = evaluateSheet(
      blocks.map((other, i) => (i === index ? applied : other)),
      sheet.settings,
    )
    const results = run.get(block.id) ?? []
    const after = change.lines.map((text, at) => ({ text, line: results[fit + at] }))
    for (const { line } of after) if (isAssumed(line)) assumed++
    return {
      change,
      fit,
      before: { text: today[fit], line: base.get(block.id)?.[fit] },
      after,
      errors: after.filter(({ line }) => lineFails(line)).length,
    }
  })

  return { elements, changes, reassigned, assumed }
}
