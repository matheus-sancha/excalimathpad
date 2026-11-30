import type { NewElement } from '../canvas/insertElements.ts'
import { commitFormat, storeFormats } from '../math/lineForm.ts'
import type { ListingMap } from './listing.ts'

/**
 * Reading an answer's proposal (docs/spec-v1.md section 8, Math assistant, Proposals, What the
 * model writes; section 14, 0.9.0: reading an answer is one pure function). From an answer's
 * whole text and the map of the Send it answers, to the new math elements it proposes, the line
 * changes it proposes, and every marked block that is neither, with why. A mark counts only on
 * the line before a code block, blank lines between them allowed (five of Haiku's seven runs
 * wrote one): `Title: <title>` makes the block a proposed element,
 * `Change [E1:4]:` makes it a line change. A block with neither stays suggested lines.
 *
 * The marks are read as the prototype's runs wrote them (`docs/research/assistant-sheets`): the
 * word in either case, and a bold (`**Title:**`) around the mark or the whole line. Nothing
 * else of the answer is read for a mark.
 */

/** Which parts this build reads (section 14, 0.9.0: one build-time switch per part). */
export interface ProposalParts {
  elements: boolean
  changes: boolean
}

/** The build's own parts: each off in a release build until its part ships (`featureSwitches.ts`). */
export const PROPOSAL_PARTS: ProposalParts = { elements: __PROPOSAL_ELEMENTS__, changes: __PROPOSAL_CHANGES__ }

/** A proposed math element: its title (`null` for `Title:` with nothing after it) and its lines. */
export interface ProposedElement {
  title: string | null
  lines: string[]
}

/**
 * A proposed line change: its lines take the place of the line its label names. `anchorId`,
 * `line` (from 0) and `sent` (the line as the listing gave it) are the map's.
 */
export interface ProposedChange {
  label: string
  anchorId: string
  line: number
  sent: string
  lines: string[]
}

/**
 * Why a marked block isn't part of the proposal, so it stays suggested lines (section 8, Not a
 * change; a titled block with no line of text is dropped).
 */
export type NotProposed =
  /** A titled block with no line of text. */
  | 'emptyElement'
  /** A change's label isn't in that Send's map (or the Send carried no listing). */
  | 'unknownLabel'
  /** A change's label names a text, `[T1]`. */
  | 'textLabel'
  /** A change's label names a whole element, `[E2]`. */
  | 'elementLabel'
  /** A change's block has no line of text. */
  | 'emptyChange'
  /** A second change naming a line an earlier change of the same answer names: the first counts. */
  | 'sameLine'

/** A marked block that isn't the proposal's: its mark's line (from 0 in the answer) and why. */
export interface RefusedMark {
  at: number
  why: NotProposed
}

export interface ReadProposal {
  elements: ProposedElement[]
  changes: ProposedChange[]
  refused: RefusedMark[]
  /**
   * The answer as the chat draws it once the proposal is a card: the text before the first
   * proposed block's mark, and the text after it with every proposed block (its mark and its
   * fence) taken out. Both whole answers' text when there is no proposal.
   */
  before: string
  after: string
}

/** A code block's opening fence, as the chat's reader opens one (`markdown.ts`). */
const FENCE = /^ {0,3}(`{3,}|~{3,})/
const BOLD = String.raw`(?:\*\*|__)?`
const TITLE = new RegExp(String.raw`^\s*${BOLD}title\s*:${BOLD}\s*(.*?)\s*${BOLD}\s*$`, 'i')
const CHANGE = new RegExp(String.raw`^\s*${BOLD}change\s*\[([^\]\n]*)\]\s*:?\s*${BOLD}\s*:?\s*$`, 'i')

/** A mark read from the line before a code block, or none. */
export type BlockMark = { kind: 'title'; title: string | null } | { kind: 'change'; label: string } | null

/** The mark a line makes, for the parts this build reads. */
export function markOf(line: string, parts: ProposalParts): BlockMark {
  if (parts.elements) {
    const title = TITLE.exec(line)
    if (title) return { kind: 'title', title: title[1].trim() === '' ? null : title[1].trim() }
  }
  if (parts.changes) {
    const change = CHANGE.exec(line)
    if (change) return { kind: 'change', label: change[1].trim() }
  }
  return null
}

/** One code block of an answer: its mark's line, its fence's line, its last line, and its lines. */
interface Fenced {
  mark: BlockMark
  /** The mark's line, or the fence's when there is no mark. */
  from: number
  /** The closing fence's line, or the answer's last line when it never closes. */
  to: number
  lines: string[]
}

/** Every code block of an answer, in order, each with the mark on the line before it, past blank lines. */
export function fencedBlocks(answer: string, parts: ProposalParts): Fenced[] {
  const lines = answer.replace(/\r\n?/g, '\n').split('\n')
  const found: Fenced[] = []
  for (let at = 0; at < lines.length; at++) {
    const fence = FENCE.exec(lines[at])
    if (!fence) continue
    const mark = fence[1]
    const closes = new RegExp(`^ {0,3}${mark[0] === '`' ? '`' : '~'}{${mark.length},} *$`)
    const code: string[] = []
    let end = at + 1
    while (end < lines.length && !closes.test(lines[end])) code.push(lines[end++])
    // An unclosed block runs to the end, and a last empty line is no line of it.
    if (end === lines.length && code.length > 0 && code[code.length - 1] === '') code.pop()
    // The mark's line: the first line above the fence that isn't blank.
    let above = at - 1
    while (above >= 0 && lines[above].trim() === '') above--
    const blockMark = above >= 0 ? markOf(lines[above], parts) : null
    found.push({ mark: blockMark, from: blockMark ? above : at, to: Math.min(end, lines.length - 1), lines: code })
    at = end
  }
  return found
}

const hasText = (lines: readonly string[]) => lines.some((line) => line.trim() !== '')

/** An answer's proposal, read against the map of the Send it answers. */
export function readProposal(answer: string, map: ListingMap | null, parts: ProposalParts = PROPOSAL_PARTS): ReadProposal {
  const text = answer.replace(/\r\n?/g, '\n')
  const lines = text.split('\n')
  const elements: ProposedElement[] = []
  const changes: ProposedChange[] = []
  const refused: RefusedMark[] = []
  const taken: Fenced[] = []
  const changed = new Set<string>()

  for (const block of fencedBlocks(text, parts)) {
    const { mark } = block
    if (!mark) continue
    if (mark.kind === 'title') {
      if (!hasText(block.lines)) {
        refused.push({ at: block.from, why: 'emptyElement' })
        continue
      }
      elements.push({ title: mark.title, lines: block.lines })
      taken.push(block)
      continue
    }
    const entry = map?.get(mark.label)
    const why: NotProposed | null = !entry
      ? 'unknownLabel'
      : entry.kind === 'text'
        ? 'textLabel'
        : entry.kind === 'element'
          ? 'elementLabel'
          : !hasText(block.lines)
            ? 'emptyChange'
            : changed.has(`${entry.anchorId}\n${entry.line}`)
              ? 'sameLine'
              : null
    if (why || !entry || entry.kind !== 'line') {
      refused.push({ at: block.from, why: why ?? 'unknownLabel' })
      continue
    }
    changed.add(`${entry.anchorId}\n${entry.line}`)
    changes.push({ label: mark.label, anchorId: entry.anchorId, line: entry.line, sent: entry.text, lines: block.lines })
    taken.push(block)
  }

  if (taken.length === 0) return { elements, changes, refused, before: text, after: '' }
  const first = taken[0].from
  const out = new Set<number>()
  for (const block of taken) for (let at = block.from; at <= block.to; at++) out.add(at)
  const after = lines.slice(first).filter((_, i) => !out.has(first + i))
  return {
    elements,
    changes,
    refused,
    before: lines.slice(0, first).join('\n').trimEnd(),
    after: after.join('\n').trim(),
  }
}

/** Whether an answer holds a proposal: anything that becomes the card. */
export function isProposal(read: ReadProposal): boolean {
  return read.elements.length > 0 || read.changes.length > 0
}

/**
 * A proposal's new elements as Insert writes them (section 8, Insert): a format clause typed in a
 * proposed line moves into its stored format, by the same code a line commit uses.
 */
export function newElementsOf(elements: readonly ProposedElement[]): NewElement[] {
  return elements.map(({ title, lines }) => {
    const committed = lines.map((line) => commitFormat(line, ''))
    return { title, source: committed.map(({ text }) => text).join('\n'), formats: storeFormats(committed.map(({ stored }) => stored)) }
  })
}
