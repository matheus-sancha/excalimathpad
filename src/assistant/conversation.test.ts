import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Target } from './adapters.ts'
import { createConversation, turnsOf, type Answer, type Entry, type SendWith, type SentWith } from './conversation.ts'
import { withDrift } from './drift.ts'
import { fakeRequest, fixture, type Sent } from './fixtures/load.ts'
import { instructionsFor } from './instructions.ts'
import type { Listing, MapEntry } from './listing.ts'
import { PROPOSAL_PARTS } from './parts.ts'
import { REPAIR_MESSAGE } from './repair.ts'
import type { AssistantRequest } from './ports.ts'
import { DEFAULT_DISPLAY } from '../math/evaluate.ts'
import { en } from '../text/en.ts'

const INSTRUCTIONS = instructionsFor(PROPOSAL_PARTS, false, true)

/**
 * The conversation (docs/spec-v1.md section 8, Math assistant, The conversation and What a
 * Send carries), against the fake port: what each Send carries and in what order, one
 * answer at a time, Stop, New chat, Try again, a closed sheet, and no request it wasn't asked
 * for.
 */
const target: Target = { address: 'https://api.anthropic.com', adapter: 'messages', provider: 'anthropic', key: 'sk-test-0000' }
const sheet = (listing: string | null): SentWith => ({
  counts: listing === null ? null : { elements: 1, lines: 1, texts: 0 },
  listing,
  map: listing === null ? null : new Map(),
})
const withThis = (request: AssistantRequest, listing: string | null = 'E1  (no title)\n  1 | a = 2\n'): SendWith => ({
  request,
  target,
  model: 'claude-sonnet-5-5',
  instructions: INSTRUCTIONS,
  guide: '# Math guide',
  sent: sheet(listing),
  check: () => ({ blocks: [], settings: DEFAULT_DISPLAY }),
  words: en,
})
/** A Messages request: its system texts, and each turn's text parts, with no cache mark. */
const body = (sent: Sent) => {
  const { system, messages } = JSON.parse(sent.body!) as { system: { text: string }[]; messages: { role: string; content: { text: string }[] }[] }
  return { system: system.map(({ text }) => text), messages: messages.map(({ role, content }) => ({ role, content: content.map(({ text }) => text) })) }
}
const answerOf = (conversation: ReturnType<typeof createConversation>) => conversation.state().entries.at(-1) as Answer
const settled = (conversation: ReturnType<typeof createConversation>) =>
  vi.waitFor(() => expect(conversation.state().busy).toBe(false))

/** A request whose answer starts, sends `first`, then waits until it is aborted. */
function hanging(first = 'Partial ') {
  const sent: Sent[] = []
  const request: AssistantRequest = (address, init) => {
    sent.push({ address, ...init })
    const encoder = new TextEncoder()
    const event = `event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":${JSON.stringify(first)}}}\n\n`
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(event))
        init.signal.addEventListener('abort', () => controller.error(init.signal.reason))
      },
    })
    return Promise.resolve({ status: 200, headers: { get: () => 'text/event-stream' }, body })
  }
  return { request, sent }
}

/** A Messages fixture's answer, as the adapter reads it: its text deltas joined. */
function fixtureText(path: string): string {
  return fixture(path)
    .body.split('\n')
    .filter((line) => line.startsWith('data: '))
    .map((line) => JSON.parse(line.slice(6)) as { delta?: { type?: string; text?: string } })
    .map(({ delta }) => (delta?.type === 'text_delta' ? delta.text : ''))
    .join('')
}

afterEach(() => vi.useRealTimers())

describe('the labels that drifted (#543)', () => {
  const chat: Target = { address: 'https://api.openai.com/v1', adapter: 'chat', provider: 'openai', key: 'sk-test-0000' }
  const listed = (text: string, ...lines: [label: string, anchorId: string, text: string][]): Listing => ({
    kind: 'listing',
    text,
    counts: { elements: lines.length, lines: lines.length, texts: 0 },
    map: new Map(
      lines.flatMap(([label, anchorId, line]): [string, MapEntry][] => [
        [label, { kind: 'element', anchorId, title: null }],
        [`${label}:1`, { kind: 'line', anchorId, line: 0, text: line }],
      ]),
    ),
  })
  const before = listed('E1  (no title)\n  1 | a = 2\n', ['E1', 'a', 'a = 2'])
  const inserted = listed('E1  (no title)\n  1 | b = 1\n\nE2  (no title)\n  1 | a = 2\n', ['E1', 'b', 'b = 1'], ['E2', 'a', 'a = 2'])

  /** The bodies of two Sends, the second after `now` replaced `before`, its listing given `through`. */
  async function bodies(at: Target, now: Listing, through: (listing: Listing, entries: readonly Entry[]) => Listing) {
    const fake = fakeRequest(at.adapter === 'messages' ? 'messages/answer.http' : 'chat/answer.http')
    const conversation = createConversation()
    for (const [message, listing] of [['What is [E1:1]?', before], ['Fix it', now]] as const) {
      const going = through(listing, conversation.state().entries)
      if (going.kind !== 'listing') throw new Error(going.kind)
      conversation.send(message, { ...withThis(fake.request), target: at, sent: { counts: going.counts, listing: going.text, map: going.map } })
      await settled(conversation)
    }
    return fake.sent.map((sent) => sent.body!)
  }

  it.each([target, chat])('with none, a Send is byte for byte what it was; with one, its row follows the listing ($adapter)', async (at) => {
    const drifting = (listing: Listing, entries: readonly Entry[]) => withDrift(listing, entries, en)
    expect(await bodies(at, before, drifting)).toEqual(await bodies(at, before, (listing) => listing))

    const [first, second] = await bodies(at, inserted, drifting)
    const [plainFirst, plainSecond] = await bodies(at, inserted, (listing) => listing)
    const section = '\nLabels in earlier messages (they named the sheet as it was then):\n[E1:1] is now [E2:1]\n'
    const text = (value: string) => JSON.stringify(value).slice(1, -1)
    const listing = inserted.kind === 'listing' ? inserted.text : ''
    expect(first).toBe(plainFirst)
    expect(second).toBe(plainSecond.replace(text(listing), () => text(listing + section)))
    expect(second).not.toBe(plainSecond)
  })
})

describe('a Send', () => {
  it('carries the instructions, the guide, the conversation, the listing and the message, in that order', async () => {
    const fake = fakeRequest('messages/answer.http')
    const conversation = createConversation()
    conversation.send('Check this sheet', withThis(fake.request))
    expect(conversation.state().busy).toBe(true)
    expect(answerOf(conversation).state).toBe('waiting')
    await settled(conversation)
    expect(answerOf(conversation)).toMatchObject({ state: 'answer', text: 'Hello!' })

    conversation.send('And line 1?', withThis(fake.request, 'E1  (no title)\n  1 | a = 3\n'))
    await settled(conversation)
    const [first, second] = fake.sent.map(body)
    expect(first.system).toEqual([INSTRUCTIONS, '# Math guide'])
    expect(first.messages).toEqual([{ role: 'user', content: ['E1  (no title)\n  1 | a = 2\n', 'Check this sheet'] }])
    // The sheet as it is at the second Send, and the earlier turns as their text: older listings never go again.
    expect(second.system).toEqual([INSTRUCTIONS, '# Math guide'])
    expect(second.messages).toEqual([
      { role: 'user', content: ['Check this sheet'] },
      { role: 'assistant', content: ['Hello!'] },
      { role: 'user', content: ['E1  (no title)\n  1 | a = 3\n', 'And line 1?'] },
    ])
    expect(JSON.stringify(second)).not.toContain('a = 2')
  })

  it('on an empty sheet carries no listing, and the message still goes', async () => {
    const fake = fakeRequest('messages/answer.http')
    const conversation = createConversation()
    conversation.send('How do I write a range?', withThis(fake.request, null))
    await settled(conversation)
    expect(body(fake.sent[0])).toEqual({ system: [INSTRUCTIONS, '# Math guide'], messages: [{ role: 'user', content: ['How do I write a range?'] }] })
    expect(conversation.state().entries[0]).toMatchObject({ kind: 'message', sent: { counts: null, listing: null } })
  })

  it('one answer at a time: no Send while one is arriving, and an empty message sends nothing', async () => {
    const fake = hanging()
    const conversation = createConversation()
    conversation.send('   ', withThis(fake.request))
    expect(fake.sent).toHaveLength(0)
    conversation.send('First', withThis(fake.request))
    conversation.send('Second', withThis(fake.request))
    expect(fake.sent).toHaveLength(1)
    conversation.stop()
    await settled(conversation)
  })

  it('a stream with no end mark is cut short, and Try again asks the same message with the sheet as it is now', async () => {
    const cut = fakeRequest('messages/cut-short.http')
    const conversation = createConversation()
    conversation.send('Check this sheet', withThis(cut.request))
    await settled(conversation)
    expect(answerOf(conversation).state).toBe('cut')
    expect(answerOf(conversation).text).not.toBe('')

    const good = fakeRequest('messages/answer.http')
    conversation.retry(withThis(good.request, 'E1  (no title)\n  1 | a = 9\n'))
    await settled(conversation)
    // What failed is replaced: one message, one answer.
    expect(conversation.state().entries.map((entry) => entry.kind)).toEqual(['message', 'answer'])
    expect(answerOf(conversation)).toMatchObject({ state: 'answer', text: 'Hello!' })
    expect(body(good.sent[0]).messages).toEqual([{ role: 'user', content: ['E1  (no title)\n  1 | a = 9\n', 'Check this sheet'] }])
    expect(conversation.state().entries[0]).toMatchObject({ sent: { listing: 'E1  (no title)\n  1 | a = 9\n' } })
  })

  it('a failure is kept with what the provider said; nothing readable is its own', async () => {
    const conversation = createConversation()
    conversation.send('Hi', withThis(fakeRequest('messages/refused-key.http').request))
    await settled(conversation)
    expect(answerOf(conversation)).toMatchObject({ state: 'failed', failure: { kind: 'refusedKey' } })
    conversation.retry(withThis(fakeRequest(null).request))
    await settled(conversation)
    expect(answerOf(conversation)).toMatchObject({ state: 'failed', failure: { kind: 'nothing' } })
  })
})

describe('Stop, New chat and a closed sheet', () => {
  it('Stop cancels the request through its signal; what arrived stays, marked stopped', async () => {
    const fake = hanging('Half an answer')
    const conversation = createConversation()
    conversation.send('Check this sheet', withThis(fake.request))
    await vi.waitFor(() => expect(answerOf(conversation)).toMatchObject({ state: 'arriving', text: 'Half an answer' }))
    conversation.stop()
    await settled(conversation)
    expect(fake.sent[0].signal.aborted).toBe(true)
    expect(answerOf(conversation)).toMatchObject({ state: 'stopped', text: 'Half an answer' })
    // A stopped answer goes with the next Send as its text.
    expect(turnsOf(conversation.state().entries)).toEqual([
      { role: 'user', text: 'Check this sheet' },
      { role: 'assistant', text: 'Half an answer' },
    ])
  })

  it('New chat stops an arriving answer and empties the list; nothing of it comes back', async () => {
    const fake = hanging()
    const conversation = createConversation()
    conversation.send('Check this sheet', withThis(fake.request))
    conversation.clear()
    expect(fake.sent[0].signal.aborted).toBe(true)
    expect(conversation.state()).toMatchObject({ entries: [], busy: false })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(conversation.state().entries).toEqual([])
  })

  it('a closed sheet ends it: the request is cancelled, and the list and the field are empty', () => {
    const fake = hanging()
    const conversation = createConversation()
    conversation.setDraft('half typed')
    conversation.send('Check this sheet', withThis(fake.request))
    conversation.end()
    expect(fake.sent[0].signal.aborted).toBe(true)
    expect(conversation.state()).toEqual({ entries: [], busy: false, draft: '', attached: [] })
  })
})

/**
 * Files in a conversation (section 8, Attachments: The chips, What goes, and when, Where a file
 * lives; section 14, 0.10.0): numbered by order of attaching, held in memory with the
 * conversation, a picture's thumbnail an object URL revoked when the file leaves it.
 */
describe('files in a conversation', () => {
  function urls() {
    let next = 0
    const live = new Set<string>()
    return {
      live,
      urls: {
        create: (blob: Blob) => {
          const url = `blob:test/${++next}-${blob.type}`
          live.add(url)
          return url
        },
        revoke: (url: string) => void live.delete(url),
      },
    }
  }
  const picture = (name: string, size = 10) => ({ name, kind: 'png' as const, blob: new Blob([new Uint8Array(size)], { type: 'image/png' }) })
  const pdf = (name: string, size = 10) => ({ name, kind: 'pdf' as const, blob: new Blob([new Uint8Array(size)], { type: 'application/pdf' }) })

  it('numbers files by order of attaching, never again after one is removed', () => {
    const { live, urls: made } = urls()
    const conversation = createConversation(Date.now, undefined, made)
    conversation.attach(picture('one.png'))
    conversation.attach(pdf('two.pdf'))
    conversation.detach(1)
    conversation.attach(picture('three.png'))
    expect(conversation.state().attached.map(({ number, name }) => [number, name])).toEqual([
      [2, 'two.pdf'],
      [3, 'three.png'],
    ])
    // A picture has a thumbnail, a PDF none; the removed picture's is revoked.
    expect(conversation.state().attached.map(({ url }) => url)).toEqual([null, 'blob:test/2-image/png'])
    expect([...live]).toEqual(['blob:test/2-image/png'])
  })

  it('a Send takes the field’s files with its message; they still go, and count for the next', async () => {
    const conversation = createConversation(Date.now, undefined, urls().urls)
    conversation.attach(picture('one.png', 1_000))
    conversation.attach(pdf('two.pdf', 2_000))
    expect(conversation.takeContext()).toEqual({ message: 2, conversation: 3_000 })
    const fake = fakeRequest('messages/answer.http')
    conversation.send('Check this sheet', withThis(fake.request))
    await settled(conversation)
    const [message] = conversation.state().entries
    expect(message.kind === 'message' && message.files.map(({ number, goes }) => [number, goes])).toEqual([
      [1, true],
      [2, true],
    ])
    expect(conversation.state().attached).toEqual([])
    // The next message starts with none, and the conversation's files that still go count.
    expect(conversation.takeContext()).toEqual({ message: 0, conversation: 3_000 })
    conversation.attach(picture('three.png', 500))
    expect(conversation.state().attached.map(({ number }) => number)).toEqual([3])
    expect(conversation.takeContext()).toEqual({ message: 1, conversation: 3_500 })
    // A file goes under its number, never its own name.
    expect(fake.sent[0].body).not.toContain('one.png')
    expect(fake.sent[0].body).not.toContain('two.pdf')
  })

  /** Each user message of a request: "listing" where it has it, its file parts' labels, then its text. */
  const userTurns = (sent: Sent) =>
    (JSON.parse(sent.body!) as { messages: { role: string; content: string | { type: string; text?: string }[] }[] }).messages
      .filter(({ role }) => role === 'user')
      .map(({ content }) =>
        typeof content === 'string' ? content : content.map((part) => (part.type !== 'text' ? part.type : part.text?.startsWith('E1  ') ? 'listing' : part.text)).join(' '),
      )

  it('a file goes again with every later Send, before its own message’s text, until it is taken off (#327)', async () => {
    const conversation = createConversation(Date.now, undefined, urls().urls)
    const fake = fakeRequest('messages/answer.http')
    conversation.attach(picture('secret-photo.png', 1_000))
    conversation.send('What is this?', withThis(fake.request))
    await settled(conversation)
    conversation.attach(pdf('calc.pdf', 2_000))
    conversation.send('And this?', withThis(fake.request))
    await settled(conversation)
    conversation.send('Both together?', withThis(fake.request))
    await settled(conversation)
    expect(fake.sent.map(userTurns)).toEqual([
      ['listing file 1: image What is this?'],
      ['file 1: image What is this?', 'listing file 2: document And this?'],
      ['file 1: image What is this?', 'file 2: document And this?', 'listing Both together?'],
    ])
    // Its own name goes nowhere; "Sent with this" keeps what each Send carried.
    for (const sent of fake.sent) expect(sent.body).not.toMatch(/secret-photo|calc\.pdf/)
    expect(conversation.state().entries.flatMap((entry) => (entry.kind === 'message' ? [entry.went.map(({ number }) => number)] : []))).toEqual([
      [1],
      [1, 2],
      [1, 2],
    ])
    expect(answerOf(conversation).pictures).toBe(true)

    // Taken off: later Sends carry it no more, the 40 MB no longer counts it, and "Sent with this" says so.
    expect(conversation.setGoes(1, false)).toBeNull()
    expect(conversation.takeContext().conversation).toBe(2_000)
    conversation.send('Only the PDF now', withThis(fake.request))
    await settled(conversation)
    expect(userTurns(fake.sent[3])).toEqual(['What is this?', 'file 2: document And this?', 'Both together?', 'listing Only the PDF now'])
    expect(answerOf(conversation).pictures).toBe(false)
    const last = conversation.state().entries.at(-2)
    expect(last?.kind === 'message' && last.went.map(({ name }) => name)).toEqual(['calc.pdf'])
    // And put back.
    expect(conversation.setGoes(1, true)).toBeNull()
    expect(conversation.takeContext().conversation).toBe(3_000)
  })

  it('putting a file back past 40 MB is refused, and it stays off', async () => {
    const conversation = createConversation(Date.now, undefined, urls().urls)
    const fake = fakeRequest('messages/answer.http')
    conversation.attach(pdf('a.pdf', 15_000_000))
    conversation.send('One', withThis(fake.request))
    // Only the file on a sent message matters here: Stop ends the Send before 15 MB is encoded.
    conversation.stop()
    await settled(conversation)
    expect(fake.sent).toHaveLength(0)
    conversation.setGoes(1, false)
    conversation.attach(pdf('b.pdf', 15_000_000))
    conversation.attach(pdf('c.pdf', 15_000_000))
    expect(conversation.setGoes(1, true)).toEqual({ kind: 'conversationFull', name: 'a.pdf', size: 15_000_000, most: 40_000_000, now: 30_000_000 })
    const [message] = conversation.state().entries
    expect(message.kind === 'message' && message.files[0].goes).toBe(false)
    // A file still on the field has no such control.
    expect(conversation.setGoes(2, false)).toBeNull()
    expect(conversation.state().attached.every(({ goes }) => goes)).toBe(true)
  })

  it('Try again keeps the message’s files', async () => {
    const conversation = createConversation(Date.now, undefined, urls().urls)
    conversation.attach(picture('one.png'))
    conversation.send('Check this sheet', withThis(fakeRequest('messages/refused-key.http').request))
    await settled(conversation)
    conversation.retry(withThis(fakeRequest('messages/answer.http').request))
    await settled(conversation)
    const [message] = conversation.state().entries
    expect(message.kind === 'message' && message.files.map(({ name }) => name)).toEqual(['one.png'])
    expect(answerOf(conversation).state).toBe('answer')
  })

  it('Try again carries the same files (#327)', async () => {
    const conversation = createConversation(Date.now, undefined, urls().urls)
    conversation.attach(picture('one.png'))
    const failing = fakeRequest('messages/refused-key.http')
    conversation.send('Check this sheet', withThis(failing.request))
    await settled(conversation)
    const again = fakeRequest('messages/answer.http')
    conversation.retry(withThis(again.request))
    await settled(conversation)
    expect(userTurns(again.sent[0])).toEqual(userTurns(failing.sent[0]))
    expect(userTurns(again.sent[0])).toEqual(['listing file 1: image Check this sheet'])
  })

  it('New chat and a closed sheet drop every file and revoke every thumbnail; numbering starts again', () => {
    const { live, urls: made } = urls()
    const conversation = createConversation(Date.now, undefined, made)
    conversation.attach(picture('one.png'))
    conversation.send('Check this sheet', withThis(hanging().request))
    // Attached while the answer arrives: it goes with the next message.
    conversation.attach(picture('two.png'))
    expect(conversation.state().attached.map(({ number }) => number)).toEqual([2])
    expect(live.size).toBe(2)
    conversation.clear()
    expect(live.size).toBe(0)
    expect(conversation.state()).toMatchObject({ entries: [], attached: [] })
    conversation.attach(picture('again.png'))
    expect(conversation.state().attached[0].number).toBe(1)
    conversation.end()
    expect(live.size).toBe(0)
    expect(conversation.state().attached).toEqual([])
  })
})

describe('no request it was not asked for', () => {
  it('time passing makes none: no timer gives up and nothing is asked again', async () => {
    vi.useFakeTimers()
    const fake = hanging()
    const conversation = createConversation()
    conversation.send('Check this sheet', withThis(fake.request))
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(fake.sent).toHaveLength(1)
    expect(fake.sent[0].signal.aborted).toBe(false)
    expect(conversation.state().busy).toBe(true)
    conversation.stop()
  })

  it('an answer that fails is not asked again until Try again', async () => {
    vi.useFakeTimers()
    const fake = fakeRequest(null)
    const conversation = createConversation()
    conversation.send('Hi', withThis(fake.request))
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(fake.sent).toHaveLength(1)
  })

  it('Check key under a failed answer asks for the model list only, with the key', async () => {
    const conversation = createConversation()
    conversation.send('Hi', withThis(fakeRequest(null).request))
    await settled(conversation)
    const models = fakeRequest('messages/models.http')
    conversation.checkKey(answerOf(conversation).id, models.request, target)
    await settled(conversation)
    expect(answerOf(conversation).check).toEqual({ kind: 'accepted' })
    expect(models.sent.map(({ method, address, body }) => [method, address, body])).toEqual([
      ['GET', 'https://api.anthropic.com/v1/models', undefined],
    ])
  })
})

describe('the repair turn (section 8, Proposals, The check; section 12a)', () => {
  const refused = fixtureText('messages/proposal-refused.http')

  /** The first answer from `first`, then a repair request that waits until it is aborted. */
  function thenHanging(first: string) {
    const fake = fakeRequest(first)
    const waiting = hanging('Title: Fixed')
    const sent: Sent[] = []
    const request: AssistantRequest = (address, init) => {
      sent.push({ address, ...init })
      return sent.length === 1 ? fake.request(address, init) : waiting.request(address, init)
    }
    return { request, sent }
  }

  it('makes one more request when a proposed line is refused: same host, same signal, the Send, the first answer and the proposal as read', async () => {
    const fake = fakeRequest(['messages/proposal-refused.http', 'messages/proposal-repair.http'])
    const conversation = createConversation()
    conversation.send('Draft a position check', withThis(fake.request))
    await settled(conversation)
    expect(fake.sent).toHaveLength(2)
    const [first, second] = fake.sent
    expect(second.address).toBe(first.address)
    expect(second.signal).toBe(first.signal)
    expect(body(second).system).toEqual(body(first).system)
    const messages = body(second).messages
    expect(messages.slice(0, 2)).toEqual([
      { role: 'user', content: ['Draft a position check'] },
      { role: 'assistant', content: [refused] },
    ])
    expect(messages[2].role).toBe('user')
    // One listing, with the repair's message (#544).
    const listing = 'E1  (no title)\n  1 | a = 2\n'
    expect(body(first).messages[0].content[0]).toBe(listing)
    expect(second.body!.split(JSON.stringify(listing))).toHaveLength(2)
    expect(messages[2].content).toHaveLength(2)
    expect(messages[2].content[0]).toBe(listing)
    expect(messages[2].content[1].startsWith(`${REPAIR_MESSAGE}\n\nTitle: Hole Position Check (ASME Y14.5 RFS)\n  1 | dx = 0.08 mm // Measured deviation in X\n    ! error: `)).toBe(true)
    expect(messages).toHaveLength(3)

    // The second answer replaces the first: one message, one answer, and only it goes with later Sends.
    expect(conversation.state().entries.map((entry) => entry.kind)).toEqual(['message', 'answer'])
    expect(answerOf(conversation)).toMatchObject({ state: 'answer', text: fixtureText('messages/proposal-repair.http'), repair: { kind: 'replaced' } })
    expect(turnsOf(conversation.state().entries)).toEqual([
      { role: 'user', text: 'Draft a position check' },
      { role: 'assistant', text: fixtureText('messages/proposal-repair.http') },
    ])
  })

  it('says how many lines it fixes while it runs, the first answer still in the list, and Send still Stop', async () => {
    const fake = thenHanging('messages/proposal-refused.http')
    const conversation = createConversation()
    conversation.send('Draft a position check', withThis(fake.request))
    await vi.waitFor(() => expect(answerOf(conversation).repair).toEqual({ kind: 'fixing', lines: 7 }))
    expect(answerOf(conversation)).toMatchObject({ state: 'answer', text: refused })
    expect(conversation.state().busy).toBe(true)
    conversation.stop()
    await settled(conversation)
  })

  it('makes none when the proposal is clean, or the answer holds none', async () => {
    for (const path of ['messages/proposal-elements.http', 'messages/answer.http']) {
      const fake = fakeRequest(path)
      const conversation = createConversation()
      conversation.send('Draft a sheet', withThis(fake.request))
      await settled(conversation)
      expect(fake.sent, path).toHaveLength(1)
      expect(answerOf(conversation).repair, path).toBeNull()
    }
  })

  it('makes none after the second answer, whatever it holds', async () => {
    vi.useFakeTimers()
    const fake = fakeRequest('messages/proposal-refused.http')
    const conversation = createConversation()
    conversation.send('Draft a position check', withThis(fake.request))
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    // The second answer is refused as the first was: still only two requests.
    expect(fake.sent).toHaveLength(2)
    expect(conversation.state().busy).toBe(false)
    expect(answerOf(conversation)).toMatchObject({ text: refused, repair: { kind: 'replaced' } })
  })

  it('Stop during it cancels it and keeps the first answer', async () => {
    const fake = thenHanging('messages/proposal-refused.http')
    const conversation = createConversation()
    conversation.send('Draft a position check', withThis(fake.request))
    await vi.waitFor(() => expect(answerOf(conversation).repair?.kind).toBe('fixing'))
    conversation.stop()
    await settled(conversation)
    expect(fake.sent).toHaveLength(2)
    expect(fake.sent[1].signal.aborted).toBe(true)
    expect(answerOf(conversation)).toMatchObject({ state: 'answer', text: refused, failure: null, repair: { kind: 'stopped' } })
    expect(turnsOf(conversation.state().entries).at(-1)).toEqual({ role: 'assistant', text: refused })
  })

  it('a failed or cut-short repair keeps the first answer, and says how it ended', async () => {
    const failing = fakeRequest(['messages/proposal-refused.http', null])
    const conversation = createConversation()
    conversation.send('Draft a position check', withThis(failing.request))
    await settled(conversation)
    expect(answerOf(conversation)).toMatchObject({ state: 'answer', text: refused, failure: null, repair: { kind: 'failed', failure: { kind: 'nothing' } } })

    const cut = fakeRequest(['messages/proposal-refused.http', 'messages/cut-short.http'])
    const again = createConversation()
    again.send('Draft a position check', withThis(cut.request))
    await settled(again)
    expect(answerOf(again)).toMatchObject({ state: 'answer', text: refused, repair: { kind: 'cut' } })
  })

  it('New chat during it: nothing of it comes back', async () => {
    const fake = thenHanging('messages/proposal-refused.http')
    const conversation = createConversation()
    conversation.send('Draft a position check', withThis(fake.request))
    await vi.waitFor(() => expect(answerOf(conversation).repair?.kind).toBe('fixing'))
    conversation.clear()
    expect(fake.sent[1].signal.aborted).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(conversation.state()).toMatchObject({ entries: [], busy: false })
  })

  it('the repair turn carries the message’s files again (#327)', async () => {
    const fake = fakeRequest(['messages/proposal-refused.http', 'messages/proposal-repair.http'])
    const conversation = createConversation(Date.now, undefined, null)
    conversation.attach({ name: 'drawing.pdf', kind: 'pdf', blob: new Blob([new Uint8Array(50)], { type: 'application/pdf' }) })
    conversation.send('Turn this into a sheet', withThis(fake.request))
    await settled(conversation)
    expect(fake.sent).toHaveLength(2)
    const [first, second] = fake.sent.map((sent) => JSON.parse(sent.body!).messages as { content: { type: string }[] }[])
    // The listing has moved on to the repair's message.
    expect(second[0].content).toEqual(first[0].content.slice(1))
    expect(second[0].content).toEqual([
      { type: 'text', text: 'file 1:' },
      { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: Buffer.from(new Uint8Array(50)).toString('base64') } },
      { type: 'text', text: 'Turn this into a sheet' },
    ])
    // The repair's own message carries no file.
    expect(second[2].content.map(({ type }) => type)).toEqual(['text', 'text'])
  })

  it('with both switches off, no repair turn is ever made', async () => {
    const fake = fakeRequest(['messages/proposal-refused.http', 'messages/proposal-repair.http'])
    const conversation = createConversation(Date.now, { elements: false, changes: false })
    conversation.send('Draft a position check', withThis(fake.request))
    await settled(conversation)
    expect(fake.sent).toHaveLength(1)
    expect(answerOf(conversation)).toMatchObject({ state: 'answer', text: refused, repair: null })
  })
})
