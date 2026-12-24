import { describe, expect, it } from 'vitest'
import type { SceneText } from '../canvas/sceneTexts.ts'
import { DEFAULT_DISPLAY } from '../math/evaluate.ts'
import type { Placed } from '../overlay/readingOrder.ts'
import { en } from '../text/en.ts'
import { createConversation, type Entry, type SentWith } from './conversation.ts'
import { driftedLabels, linesNow, withDrift } from './drift.ts'
import { fakeRequest } from './fixtures/load.ts'
import { listSheet, type Listing } from './listing.ts'

/**
 * The labels that drifted (docs/spec-v1.md section 8, Math assistant, What a Send carries, #543):
 * from what the conversation cites and the listing that goes now, to the rows after it.
 */
type Listed = Extract<Listing, { kind: 'listing' }>
type Block = [id: string, source: string] | [id: string, text: string, kind: 'text']

/** The listing of `blocks`, one under another. */
function listed(...blocks: Block[]): Listed {
  const box = (id: string, index: number) => ({ id, x: 0, y: index * 100, width: 80, height: 40, angle: 0 })
  const listing = listSheet({
    elements: blocks.flatMap(([anchorId, source, kind]) => (kind ? [] : [{ anchorId, title: null, source, lines: [] }])),
    anchors: blocks.flatMap(([id, , kind], index): Placed[] => (kind ? [] : [box(id, index) as Placed])),
    texts: blocks.flatMap(([id, text, kind], index) => (kind ? [{ ...box(id, index), text } as SceneText] : [])),
    settings: DEFAULT_DISPLAY,
    words: en,
  })
  if (listing.kind !== 'listing') throw new Error(listing.kind)
  return listing
}

const sentWith = (listing: Listed): SentWith => ({ counts: listing.counts, listing: listing.text, map: listing.map })

/** One message sent with `listing`, and its answer. */
const asked = (listing: Listed | null, answer: string, text = 'Check this'): Entry[] => [
  { kind: 'message', id: 1, text, sent: listing ? sentWith(listing) : { counts: null, listing: null, map: null }, files: [], went: [] },
  {
    kind: 'answer', id: 2, text: answer, state: 'answer', failure: null, quietSince: 0, check: null,
    repair: null, inserted: null, applied: null, pictures: false,
  },
]

/** The rows after the listing, without the heading; null with no section. */
function rows(entries: Entry[], now: Listed): string[] | null {
  const after = withDrift(now, entries, en)
  if (after === now) return null
  if (after.kind !== 'listing') throw new Error(after.kind)
  expect(after.text.startsWith(`${now.text}\nLabels in earlier messages (they named the sheet as it was then):\n`)).toBe(true)
  expect(after.text.endsWith('\n')).toBe(true)
  expect(after.map).toBe(now.map)
  expect(after.counts).toBe(now.counts)
  return after.text.slice(now.text.length + 1).split('\n').slice(1, -1)
}

const PIPE: Block = ['pipe', 'Q = 30\nA = 2\nv = Q / A']
const PUMP: Block = ['pump', 'H = 12\nP = 5\neta = 0.7']
const NOTE: Block = ['note', 'Pump sizing, rev B', 'text']

describe('the rows after the listing', () => {
  const before = listed(PIPE, PUMP, NOTE)

  it('an element inserted before a cited line: the row names its new label', () => {
    expect(rows(asked(before, 'See [E2:3] and [E1:1].'), listed(['new', 'x = 1'], PIPE, PUMP, NOTE))).toEqual([
      '[E2:3] is now [E3:3]',
      '[E1:1] is now [E2:1]',
    ])
  })

  it('a line added above a cited line in its own element', () => {
    expect(rows(asked(before, '[E2:3]'), listed(PIPE, ['pump', 'H = 12\ng = 9.81\nP = 5\neta = 0.7'], NOTE))).toEqual(['[E2:3] is now [E2:4]'])
  })

  it('a cited line edited, where it was and moved', () => {
    const edited: Block = ['pump', 'H = 12\nP = 5\neta = 0.8']
    expect(rows(asked(before, '[E2:3]'), listed(PIPE, edited, NOTE))).toEqual(['[E2:3] reads differently'])
    expect(rows(asked(before, '[E2:3]'), listed(['new', 'x = 1'], PIPE, edited, NOTE))).toEqual(['[E2:3] is now [E3:3], and reads differently'])
  })

  it('a cited line or element deleted, the lines below it not taken for it', () => {
    expect(rows(asked(before, '[E2:1], [E2:2] and [E2:3]'), listed(PIPE, ['pump', 'H = 12\neta = 0.7'], NOTE))).toEqual([
      '[E2:2] is gone',
      '[E2:3] is now [E2:2]',
    ])
    expect(rows(asked(before, '[E1] and [E1:2], then [E2]'), listed(PUMP, NOTE))).toEqual(['[E1] is gone', '[E1:2] is gone', '[E2] is now [E1]'])
  })

  it('a cited text edited, moved or deleted', () => {
    expect(rows(asked(before, '[T1]'), listed(PIPE, PUMP, ['note', 'Pump sizing, rev C', 'text']))).toEqual(['[T1] reads differently'])
    expect(rows(asked(before, '[T1]'), listed(['top', 'Title', 'text'], PIPE, PUMP, NOTE))).toEqual(['[T1] is now [T2]'])
    expect(rows(asked(before, '[T1]'), listed(PIPE, PUMP))).toEqual(['[T1] is gone'])
  })

  it('a label cited twice has one row, by the last message that cites it', () => {
    const inserted = listed(['new', 'x = 1'], PIPE, PUMP, NOTE)
    expect(rows(asked(before, '[E2:3], again [E2:3] and **[E2:3]**'), inserted)).toEqual(['[E2:3] is now [E3:3]'])
    // Cited again once the sheet had changed, it names that Send's line, which still fits.
    expect(rows([...asked(before, '[E2:3]'), ...asked(inserted, '[E2:3]')], inserted)).toBeNull()
  })

  it('reads the user’s own labels too, and none in code, made up, or from an empty sheet', () => {
    const now = listed(PUMP, NOTE)
    expect(rows(asked(before, 'Fine.', 'Is [E1:3] right?'), now)).toEqual(['[E1:3] is gone'])
    expect(rows(asked(before, '`[E1:3]`, [E9:1] and [E1:8]\n\n```\n[E1:2]\n```'), now)).toBeNull()
    expect(rows(asked(null, '[E1:3]'), now)).toBeNull()
  })

  it('nothing drifted: the listing itself, with no section', () => {
    expect(rows(asked(before, '[E1:1], [E2], [E2:3] and [T1]'), listed(PIPE, PUMP, NOTE))).toBeNull()
    // Another line of the element changed: neither the element nor the line cited drifted.
    expect(rows(asked(before, '[E2] and [E2:3]'), listed(PIPE, ['pump', 'H = 15\nP = 5\neta = 0.7'], NOTE))).toBeNull()
    expect(rows([], before)).toBeNull()
  })

  it('holds no Excalidraw id', () => {
    const now = withDrift(listed(['new', 'x = 1'], PIPE, PUMP), asked(before, '[E1:2] [E2] [T1]'), en)
    expect(now.kind === 'listing' && now.text).not.toMatch(/pipe|pump|note/)
  })

  it('counts toward the cap: over it with the rows, the Send is refused in the existing words', () => {
    const now = listed(PUMP, NOTE)
    const entries = asked(before, '[E1:3]')
    const whole = withDrift(now, entries, en)
    const length = whole.kind === 'listing' ? whole.text.length : 0
    expect(withDrift(now, entries, en, length)).toEqual(whole)
    expect(now.text.length).toBeLessThan(length - 1)
    expect(withDrift(now, entries, en, length - 1)).toEqual({
      kind: 'tooLong', length, limit: length - 1, message: en.assistant.tooLong(length, length - 1),
    })
  })

  it('leaves an empty or too long sheet as it is', () => {
    const empty: Listing = { kind: 'empty' }
    expect(withDrift(empty, asked(before, '[E1:3]'), en)).toBe(empty)
  })
})

describe('driftedLabels after a real Send', () => {
  it('reads the conversation as it is held', async () => {
    const before = listed(PIPE, PUMP)
    const conversation = createConversation()
    conversation.send('What about [E2:1]?', {
      request: fakeRequest('messages/answer.http').request,
      target: { address: 'https://api.anthropic.com', adapter: 'messages', provider: 'anthropic', key: 'sk-test-0000' },
      model: 'm', instructions: '', guide: '', sent: sentWith(before),
      check: () => ({ blocks: [], settings: DEFAULT_DISPLAY }), words: en,
    })
    expect(driftedLabels(conversation.state().entries, listed(PUMP).map)).toEqual([{ label: 'E2:1', now: 'E1:1', differs: false }])
    conversation.end()
  })
})

describe('linesNow', () => {
  const at = (sent: string, now: string) => linesNow([...sent], [...now])

  it.each([
    ['abc', 'abc', [0, 1, 2]],
    ['abc', 'xabc', [1, 2, 3]],
    ['abc', 'ac', [0, null, 1]],
    ['abc', 'aBc', [0, 1, 2]],
    ['abcd', 'xabCd', [1, 2, 3, 4]],
    // Two lines swapped: both are found.
    ['ab', 'ba', [1, 0]],
    // One line changed into two takes the first; two into one leaves the second gone.
    ['abc', 'aBBc', [0, 1, 3]],
    ['abcd', 'aBd', [0, 1, null, 2]],
    ['abc', '', [null, null, null]],
    // An edited line is never paired across a line that stayed.
    ['abc', 'bcX', [null, 0, 1]],
  ])('%s, now %s', (sent, now, expected) => {
    expect(at(sent, now)).toEqual(expected)
  })
})
