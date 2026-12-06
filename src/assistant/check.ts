import { evaluateSheet, type SheetBlock, type SheetLine } from '../math/evaluate.ts'
import type { DisplaySettings } from '../math/display.ts'
import { commitFormat, lineFormats, storeFormats, withFormat } from '../math/lineForm.ts'
import { sameResult } from '../math/sameResult.ts'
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
 *   fits (`fitLine`), placed as Apply places it (`applyChanges`); a change that doesn't fit isn't
 *   run. Its results below are the rename form's comparison (`sameResult`).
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
  /** The other lines whose result the change alone changes, in reading order: "Changes 2 results below". */
  below: BelowLine[]
  /** Of those, the lines whose result turns into an error: "Breaks 2 lines below". */
  broken: number
}

/** A line whose result a change changes: where it is now, its text as sent, and both runs. */
export interface BelowLine {
  anchorId: string
  /** Its index in its element now, before the change. */
  line: number
  text: string
  before: SheetLine
  after: SheetLine
  /** Its result turns into an error (or a failed point). */
  breaks: boolean
}

/**
 * A change Apply wrote (section 8, The card later): its element, where its first line landed, and
 * its lines as the listing gives them (each with its stored clause). "Applied" is read from the
 * sheet with it (`appliedAt`), never from a flag an undo would leave wrong.
 */
export interface AppliedChange {
  anchorId: string
  at: number
  lines: string[]
}

/** A math element as Apply reads and writes it: its whole source and stored formats. */
export interface ChangeBlock {
  id: string
  source: string
  formats?: string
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
  return fitLines(lines, at, [sent])
}

/** `fitLine` for several lines together: where they stand at `at`, else where they stand exactly once. */
function fitLines(lines: readonly string[], at: number, sent: readonly string[]): number | null {
  const standsAt = (from: number) => sent.length > 0 && sent.every((text, i) => lines[from + i] === text)
  if (standsAt(at)) return at
  const found = lines.flatMap((_, i) => (standsAt(i) ? [i] : []))
  return found.length === 1 ? found[0] : null
}

/**
 * Where an applied change's lines are on the sheet now, or `null`: they were taken back (an undo)
 * or changed. Found as a change's line is (`fitLine`): at the index Apply wrote them, else where
 * they stand exactly once in their element.
 */
export function appliedAt(blocks: readonly ChangeBlock[], applied: AppliedChange): number | null {
  const block = blocks.find(({ id }) => id === applied.anchorId)
  return block ? fitLines(sentLines(block.source, block.formats ?? ''), applied.at, applied.lines) : null
}

/**
 * Apply and Apply all (section 8, Apply; section 14, 0.9.0): each element's new source and stored
 * formats, for one `writeAnchorSources`, and where each change landed (`null` for one that doesn't
 * fit). Every change is placed by its own fit, from one reading of its element, so two changes in
 * one element are written as that element's one new source; a line two changes fit is the first's.
 * A change's lines all go in its line's place, in order, and the lines below move down with their
 * stored formats. The old line's stored format goes with it: each new line's typed clause moves
 * into its stored format by the line commit's own `commitFormat`.
 */
export function applyChanges(
  blocks: readonly ChangeBlock[],
  changes: readonly ProposedChange[],
): { writes: { anchorId: string; source: string; formats: string }[]; applied: (AppliedChange | null)[] } {
  const applied: (AppliedChange | null)[] = changes.map(() => null)
  const writes: { anchorId: string; source: string; formats: string }[] = []
  for (const anchorId of new Set(changes.map((change) => change.anchorId))) {
    const block = blocks.find(({ id }) => id === anchorId)
    if (!block) continue
    const today = sentLines(block.source, block.formats ?? '')
    const sources = block.source.split('\n')
    const stored = lineFormats(block.formats ?? '', sources.length)
    const taken = new Set<number>()
    const placed = changes
      .flatMap((change, index) => {
        if (change.anchorId !== anchorId) return []
        const fit = fitLine(today, change.line, change.sent)
        if (fit === null || taken.has(fit)) return []
        taken.add(fit)
        return [{ change, index, fit }]
      })
      .sort((a, b) => a.fit - b.fit)
    if (placed.length === 0) continue
    const source: string[] = []
    const formats: string[] = []
    let from = 0
    for (const { change, index, fit } of placed) {
      source.push(...sources.slice(from, fit))
      formats.push(...stored.slice(from, fit))
      const committed = change.lines.map((line) => commitFormat(line, ''))
      applied[index] = { anchorId, at: source.length, lines: committed.map(({ text, stored: clause }) => withFormat(text, clause)) }
      source.push(...committed.map(({ text }) => text))
      formats.push(...committed.map(({ stored: clause }) => clause))
      from = fit + 1
    }
    source.push(...sources.slice(from))
    formats.push(...stored.slice(from))
    writes.push({ anchorId, source: source.join('\n'), formats: storeFormats(formats) })
  }
  return { writes, applied }
}

/** A value as the card names it: a value's text, else nothing. */
function valueOf(line: SheetLine | undefined, name: string): string | null {
  const variable = line?.variables.find((v) => v.name === name)
  return variable?.kind === 'value' ? variable.text : null
}

/**
 * The names a line assigns, as the card counts them: a symbol and a formula aren't among them, as
 * before the Variables tab listed them (section 9a, #405).
 */
function assignedBy(line: SheetLine | undefined): SheetLine['variables'] {
  return (line?.variables ?? []).filter((v) => v.kind !== 'symbol' && v.kind !== 'formula')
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
  for (const { id } of blocks) for (const line of base.get(id) ?? []) for (const v of assignedBy(line)) assigned.set(v.name, line)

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
        for (const v of assignedBy(line)) {
          if (named.has(v.name) || !assigned.has(v.name)) continue
          named.add(v.name)
          reassigned.push({ name: v.name, sheet: valueOf(assigned.get(v.name), v.name), here: valueOf(line, v.name) })
        }
      }
      elements.push({ title: element.title, lines, errors: lines.filter(({ line }) => lineFails(line)).length })
    })
  }

  const same = sameResult()
  const changes = proposal.changes.map((change): CheckedChange => {
    const index = blocks.findIndex(({ id }) => id === change.anchorId)
    const block = blocks[index]
    const today = block ? sentLines(block.source, block.formats ?? '') : []
    const fit = block ? fitLine(today, change.line, change.sent) : null
    if (fit === null) return { change, fit, before: null, after: [], errors: 0, below: [], broken: 0 }
    // Placed as Apply places it, so the card shows what Apply writes.
    const { source, formats } = applyChanges([block], [change]).writes[0]
    const run = evaluateSheet(
      blocks.map((other, i) => (i === index ? { id: block.id, source, formats } : other)),
      sheet.settings,
    )
    const results = run.get(block.id) ?? []
    const after = change.lines.map((text, at) => ({ text, line: results[fit + at] }))
    for (const { line } of after) if (isAssumed(line)) assumed++
    // Every other line, run before and after: the change's line moves its element's lines below it.
    const grown = change.lines.length - 1
    const below = blocks.flatMap(({ id, source: text, formats: stored }) => {
      const was = base.get(id) ?? []
      const now = run.get(id) ?? []
      const shown = sentLines(text, stored ?? '')
      return was.flatMap((line, at): BelowLine[] => {
        if (id === block.id && at === fit) return []
        const then = now[id === block.id && at > fit ? at + grown : at]
        if (then === undefined || same(line, then)) return []
        return [{ anchorId: id, line: at, text: shown[at], before: line, after: then, breaks: !lineFails(line) && lineFails(then) }]
      })
    })
    return {
      change,
      fit,
      before: { text: today[fit], line: base.get(block.id)?.[fit] },
      after,
      errors: after.filter(({ line }) => lineFails(line)).length,
      below,
      broken: below.filter(({ breaks }) => breaks).length,
    }
  })

  return { elements, changes, reassigned, assumed }
}
