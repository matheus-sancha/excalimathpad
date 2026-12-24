import type { Words } from '../text/words.ts'
import type { Entry } from './conversation.ts'
import { LISTING_LIMIT, type Listing, type ListingMap } from './listing.ts'
import { readAnswer, type Inline } from './markdown.ts'

/**
 * The labels that drifted (docs/spec-v1.md section 8, Math assistant, What a Send carries). A
 * label is a position, so after the sheet changed, `E2:3` in an earlier answer may name another
 * line in the listing that goes now. `driftedLabels` finds the labels the conversation cites that
 * no longer name what they named, by anchor or text id, and `withDrift` writes them after the
 * listing's last line. With none, the listing is returned as it is. No id is ever written.
 */

/** Where a cited label's line, element or text stands now. */
export interface Drifted {
  label: string
  /** Its label in the listing that goes now, or null: it is gone. */
  now: string | null
  /** Its text differs from what was sent. Never for a whole element, as for its chip. */
  differs: boolean
}

const HEADING = 'Labels in earlier messages (they named the sheet as it was then):'

/** The labels a message or an answer cites, in order, as the chips read them: none in code. */
function citedLabels(text: string): string[] {
  const inLine = (parts: readonly Inline[]): string[] =>
    parts.flatMap((part) => (part.kind === 'ref' ? [part.label] : part.kind === 'bold' ? inLine(part.parts) : []))
  return readAnswer(text, false).flatMap((block) => {
    if (block.kind === 'code') return []
    return (block.kind === 'list' ? block.items.flat() : block.lines).flatMap(inLine)
  })
}

/** An element's lines as a listing gave them, by its map. */
function linesOf(map: ListingMap, anchorId: string): string[] {
  const lines: string[] = []
  for (const entry of map.values()) if (entry.kind === 'line' && entry.anchorId === anchorId) lines[entry.line] = entry.text
  return lines
}

/**
 * Each sent line's index in the element's lines now, or null where it is gone. Lines are matched
 * in order by their text (the longest common run of lines), then a line whose text stands once in
 * both is one that moved. What is left between two matched lines was edited, and pairs in order;
 * a sent line with nothing left to pair with was deleted.
 */
export function linesNow(sent: readonly string[], now: readonly string[]): (number | null)[] {
  const at: (number | null)[] = sent.map(() => null)
  const taken = new Set<number>()
  const match = (from: number, to: number) => {
    at[from] = to
    taken.add(to)
  }

  // The same lines at the start and at the end need no search.
  let start = 0
  for (; start < sent.length && start < now.length && sent[start] === now[start]; start++) match(start, start)
  let sentEnd = sent.length
  let nowEnd = now.length
  for (; sentEnd > start && nowEnd > start && sent[sentEnd - 1] === now[nowEnd - 1]; sentEnd--, nowEnd--) {
    match(sentEnd - 1, nowEnd - 1)
  }

  // common[i][j]: how many lines match, in order, from sent line start + i and today's start + j on.
  const rows = sentEnd - start
  const columns = nowEnd - start
  const common = Array.from({ length: rows + 1 }, () => new Uint32Array(columns + 1))
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = columns - 1; j >= 0; j--) {
      common[i][j] =
        sent[start + i] === now[start + j] ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1])
    }
  }
  /** Today's lines matched in order: an edited line is never paired across one. */
  const inOrder = new Set<number>()
  for (let i = 0, j = 0; i < rows && j < columns; ) {
    if (sent[start + i] === now[start + j]) {
      match(start + i, start + j)
      inOrder.add(start + j)
      i++
      j++
    } else if (common[i + 1][j] >= common[i][j + 1]) i++
    else j++
  }

  const once = (lines: readonly string[], text: string) => lines.indexOf(text) === lines.lastIndexOf(text)
  for (let i = start; i < sentEnd; i++) {
    if (at[i] !== null) continue
    const to = now.indexOf(sent[i])
    if (to !== -1 && once(sent, sent[i]) && once(now, sent[i])) match(i, to)
  }

  let next = start
  for (let i = start; i < sentEnd; i++) {
    const found = at[i]
    if (found !== null) {
      if (inOrder.has(found)) next = found + 1
      continue
    }
    while (next < nowEnd && taken.has(next) && !inOrder.has(next)) next++
    if (next < nowEnd && !taken.has(next)) match(i, next++)
  }
  return at
}

/** Where `label` of the Send whose map is `sent` stands in the listing whose map is `now`; null when it hasn't drifted, or is in no map. */
function driftOf(label: string, sent: ListingMap, now: ListingMap): Drifted | null {
  const entry = sent.get(label)
  if (!entry) return null
  if (entry.kind === 'line') {
    const today = now.get(label)
    if (today?.kind === 'line' && today.anchorId === entry.anchorId && today.text === entry.text) return null
  }
  for (const [current, found] of now) {
    if (entry.kind === 'text') {
      if (found.kind !== 'text' || found.textId !== entry.textId) continue
      const differs = found.text !== entry.text
      return current === label && !differs ? null : { label, now: current, differs }
    }
    if (found.kind !== 'element' || found.anchorId !== entry.anchorId) continue
    if (entry.kind === 'element') return current === label ? null : { label, now: current, differs: false }
    const lines = linesOf(now, entry.anchorId)
    // The line at its own number with its own text is that line, whatever moved round it.
    const line = lines[entry.line] === entry.text ? entry.line : linesNow(linesOf(sent, entry.anchorId), lines)[entry.line]
    if (line === null) break
    return { label, now: `${current}:${line + 1}`, differs: lines[line] !== entry.text }
  }
  return { label, now: null, differs: false }
}

/**
 * The labels `entries` cite that no longer name what they named, against `now`, the map of the
 * listing that goes. A message's labels and its answer's are read against that message's own map.
 * Each label is once, in the order first cited, by the last message or answer that cites it.
 */
export function driftedLabels(entries: readonly Entry[], now: ListingMap): Drifted[] {
  const cited = new Map<string, ListingMap>()
  let map: ListingMap | null = null
  for (const entry of entries) {
    if (entry.kind === 'message') map = entry.sent.map
    if (!map) continue
    for (const label of citedLabels(entry.text)) if (map.has(label)) cited.set(label, map)
  }
  return [...cited].flatMap(([label, sent]) => driftOf(label, sent, now) ?? [])
}

function row({ label, now, differs }: Drifted): string {
  if (now === null) return `[${label}] is gone`
  if (now === label) return `[${label}] reads differently`
  return `[${label}] is now [${now}]${differs ? ', and reads differently' : ''}`
}

/**
 * The listing as a Send after `entries` carries it: with the drifted labels' rows after its last
 * line, or the same listing when none drifted. The cap counts the rows too.
 */
export function withDrift(listing: Listing, entries: readonly Entry[], w: Words, limit = LISTING_LIMIT): Listing {
  if (listing.kind !== 'listing') return listing
  const drifted = driftedLabels(entries, listing.map)
  if (drifted.length === 0) return listing
  const text = `${listing.text}\n${[HEADING, ...drifted.map(row)].join('\n')}\n`
  if (text.length > limit) return { kind: 'tooLong', length: text.length, limit, message: w.assistant.tooLong(text.length, limit) }
  return { ...listing, text }
}
