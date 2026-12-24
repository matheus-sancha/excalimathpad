import { describe, expect, it } from 'vitest'
import {
  ANTHROPIC_VERSION,
  ask,
  encodeFiles,
  listModels,
  MAX_TOKENS,
  modelsRequest,
  sendRequest,
  type Carried,
  type FileOut,
  type Outcome,
  type Target,
} from './adapters.ts'
import { sentName } from './attachments.ts'
import { readFailure } from './errors.ts'
import { fakeRequest, FIXTURES, fixture, piecesOf } from './fixtures/load.ts'
import type { AssistantRequest } from './ports.ts'
import { PROVIDERS } from './providers.ts'
import { readEvents } from './stream.ts'
import type { ListingMap, MapEntry } from './listing.ts'
import { readProposal } from './proposal.ts'

/** The adapters, the stream reader and the error reader (docs/spec-v1.md section 14, 0.7.0; section 13, Math assistant). */

const CANARY = 'sk-canary-0123456789abcdefWXYZ'

const anthropic: Target = { address: 'https://api.anthropic.com', adapter: 'messages', provider: 'anthropic', key: CANARY }
const openai: Target = { address: 'https://api.openai.com/v1', adapter: 'chat', provider: 'openai', key: CANARY }
const openrouter: Target = { ...openai, address: 'https://openrouter.ai/api/v1', provider: 'openrouter' }
const google: Target = { ...openai, address: 'https://generativelanguage.googleapis.com/v1beta/openai', provider: 'google' }
const typed: Target = { address: 'http://localhost:11434/v1', adapter: 'chat', provider: null, key: '' }

const carried: Carried = {
  model: 'claude-sonnet-5-5',
  instructions: 'You are the Math assistant.',
  guide: '# Math guide\n\nEvery form.',
  listing: 'E1\n1 Q = 30 L/s = 30 L/s',
  conversation: [
    { role: 'user', text: 'Check this sheet' },
    { role: 'assistant', text: 'It reads well.' },
  ],
  message: 'What is missing?',
}

const run = async (target: Target, path: string | null, size = 7) => {
  const { request, sent } = fakeRequest(path, size)
  const texts: string[] = []
  const outcome = await ask(request, target, carried, new AbortController().signal, (text) => texts.push(text))
  return { outcome, sent, texts }
}

describe("each adapter's request", () => {
  it('Messages: POST <base>/v1/messages, the key in a Bearer header, and only the carried fields', () => {
    const { address, method, headers, body } = sendRequest(anthropic, carried)
    expect([address, method]).toEqual(['https://api.anthropic.com/v1/messages', 'POST'])
    expect(headers).toEqual({
      'content-type': 'application/json',
      authorization: `Bearer ${CANARY}`,
      'anthropic-version': ANTHROPIC_VERSION,
      'anthropic-dangerous-direct-browser-access': 'true',
    })
    expect(JSON.parse(body ?? '')).toEqual({
      model: 'claude-sonnet-5-5',
      max_tokens: MAX_TOKENS,
      stream: true,
      system: [
        { type: 'text', text: carried.instructions },
        { type: 'text', text: carried.guide, cache_control: { type: 'ephemeral' } },
      ],
      messages: [
        { role: 'user', content: [{ type: 'text', text: 'Check this sheet' }] },
        { role: 'assistant', content: [{ type: 'text', text: 'It reads well.', cache_control: { type: 'ephemeral' } }] },
        { role: 'user', content: [{ type: 'text', text: carried.listing }, { type: 'text', text: 'What is missing?' }] },
      ],
    })
    expect(MAX_TOKENS).toBe(32_000)
  })

  it('Chat Completions: POST <base>/chat/completions, the key in a Bearer header, and only the carried fields', () => {
    const { address, method, headers, body } = sendRequest(openrouter, { ...carried, model: 'anthropic/claude-sonnet-5.5' })
    expect([address, method]).toEqual(['https://openrouter.ai/api/v1/chat/completions', 'POST'])
    expect(headers).toEqual({ 'content-type': 'application/json', authorization: `Bearer ${CANARY}` })
    expect(JSON.parse(body ?? '')).toEqual({
      model: 'anthropic/claude-sonnet-5.5',
      stream: true,
      messages: [
        { role: 'system', content: `${carried.instructions}\n\n${carried.guide}` },
        { role: 'user', content: 'Check this sheet' },
        { role: 'assistant', content: 'It reads well.' },
        { role: 'user', content: [{ type: 'text', text: carried.listing }, { type: 'text', text: 'What is missing?' }] },
      ],
    })
  })

  it('an empty sheet sends no listing; a typed address with no key sends no authorization', () => {
    const empty = { ...carried, listing: null }
    expect(JSON.parse(sendRequest(anthropic, empty).body ?? '').messages.at(-1).content).toEqual([{ type: 'text', text: 'What is missing?' }])
    expect(JSON.parse(sendRequest(typed, empty).body ?? '').messages.at(-1).content).toBe('What is missing?')
    expect(sendRequest(typed, empty)).toMatchObject({
      address: 'http://localhost:11434/v1/chat/completions',
      headers: { 'content-type': 'application/json' },
    })
    expect(sendRequest(typed, empty).headers).not.toHaveProperty('authorization')
  })

  it.each([
    ['Messages', anthropic],
    ['Chat Completions', openai],
  ])('%s: the fixed start is the same bytes on two Sends', (_, target) => {
    const first = sendRequest(target, carried).body ?? ''
    const second =
      sendRequest(target, {
        ...carried,
        listing: 'E1\n1 Q = 25 L/s = 25 L/s',
        conversation: [...carried.conversation, { role: 'user', text: 'What is missing?' }, { role: 'assistant', text: 'A source.' }],
        message: 'And now?',
      }).body ?? ''
    // Up to the end of the guide, and its cache mark on Messages.
    const encoded = (text: string) => JSON.stringify(text).slice(1, -1)
    const guide = encoded(carried.guide)
    const start = first.slice(0, first.indexOf(guide) + guide.length)
    expect(start).toContain(encoded(carried.instructions))
    expect(second.startsWith(start)).toBe(true)
    expect(second).not.toBe(first)
  })

  it.each([
    [anthropic, 'https://api.anthropic.com/v1/models'],
    [openai, 'https://api.openai.com/v1/models'],
    [google, 'https://generativelanguage.googleapis.com/v1beta/openai/models'],
    [openrouter, 'https://openrouter.ai/api/v1/models'],
  ])('the model list is GET <base>/models with the key and nothing of the sheet (%#)', (target, address) => {
    const built = modelsRequest(target)
    expect(built).toEqual({
      address,
      method: 'GET',
      headers: {
        authorization: `Bearer ${CANARY}`,
        ...(target.adapter === 'messages'
          ? { 'anthropic-version': ANTHROPIC_VERSION, 'anthropic-dangerous-direct-browser-access': 'true' }
          : {}),
      },
    })
  })
})

describe('the stream reader', () => {
  const read = async (text: string, size: number) => {
    const events = []
    for await (const event of readEvents(piecesOf(text, size), new AbortController().signal)) events.push(event)
    return events
  }

  it('carries an event cut between two pieces, at every size, and skips comments', async () => {
    const text = ': OPENROUTER PROCESSING\n\nevent: a\ndata: {"t":"é ü"}\n\ndata: one\ndata: two\r\n\r\ndata:[DONE]\n\n'
    const whole = [
      { event: 'a', data: '{"t":"é ü"}' },
      { event: '', data: 'one\ntwo' },
      { event: '', data: '[DONE]' },
    ]
    for (const size of [1, 2, 3, 5, 8, 13, text.length]) expect(await read(text, size), `${size}`).toEqual(whole)
  })

  it('gives the last event when the stream ends without its blank line', async () => {
    expect(await read('data: last', 3)).toEqual([{ event: '', data: 'last' }])
  })
})

describe('each adapter on every fixture', () => {
  const sizes = [1, 7, 64, 100_000]

  it.each<[string, Target, Outcome]>([
    ['messages/answer.http', anthropic, { kind: 'answer', text: 'Hello!' }],
    ['messages/answer-pieces.http', anthropic, { kind: 'answer', text: 'Hello!' }],
    ['messages/cut-short.http', anthropic, { kind: 'cut', text: 'Hello', cap: false }],
    ['messages/max-tokens.http', anthropic, { kind: 'cut', text: '', cap: true }],
    [
      'messages/stream-error.http',
      anthropic,
      { kind: 'failed', failure: { kind: 'other', said: 'Overloaded' }, text: '' },
    ],
    [
      'messages/refused-key.http',
      anthropic,
      { kind: 'failed', failure: { kind: 'refusedKey', said: 'Invalid bearer token' }, text: '' },
    ],
    [
      'messages/no-credit.http',
      anthropic,
      {
        kind: 'failed',
        failure: { kind: 'noCredit', said: 'Your credit balance is too low to access the Anthropic API.' },
        text: '',
      },
    ],
    [
      'messages/unknown-model.http',
      anthropic,
      { kind: 'failed', failure: { kind: 'unknownModel', said: 'model: no-such-model-excalimathpad' }, text: '' },
    ],
    ['chat/answer.http', openai, { kind: 'answer', text: 'Hello!' }],
    ['chat/openrouter-answer.http', openrouter, { kind: 'answer', text: 'Hello!' }],
    ['chat/cut-short.http', openai, { kind: 'cut', text: 'Hello', cap: false }],
    ['chat/length.http', openai, { kind: 'cut', text: 'Hello', cap: true }],
    [
      'chat/openrouter-stream-error.http',
      openrouter,
      { kind: 'failed', failure: { kind: 'other', said: 'Provider disconnected unexpectedly' }, text: '' },
    ],
    [
      'chat/refused-key.http',
      openai,
      { kind: 'failed', failure: { kind: 'refusedKey', said: 'Incorrect API key provided: …' }, text: '' },
    ],
    [
      'chat/google-refused-key.http',
      google,
      { kind: 'failed', failure: { kind: 'refusedKey', said: 'Please pass a valid API key' }, text: '' },
    ],
    [
      'chat/openai-no-credit.http',
      openai,
      { kind: 'failed', failure: { kind: 'noCredit', said: 'Your organization has no prepaid credits remaining.' }, text: '' },
    ],
    [
      'chat/openrouter-no-credit.http',
      openrouter,
      {
        kind: 'failed',
        failure: {
          kind: 'noCredit',
          said: 'Your account or API key has insufficient credits. Add more credits and retry the request.',
        },
        text: '',
      },
    ],
    [
      'chat/unknown-model.http',
      openai,
      {
        kind: 'failed',
        failure: { kind: 'unknownModel', said: 'The model `gpt-0` does not exist or you do not have access to it.' },
        text: '',
      },
    ],
  ])('%s', async (path, target, expected) => {
    for (const size of sizes) expect((await run(target, path, size)).outcome, `${size}`).toEqual(expected)
  })

  it('every fixture is read by a case here, and says where it is from', () => {
    for (const [path] of Object.entries(FIXTURES)) {
      expect(fixture(path).from[0], path).toMatch(
        /^(from documentation, \d{4}-\d\d-\d\d, https:\/\/\S+|from the run of \d{4}-\d\d-\d\d, docs\/research\/\S+|recorded \d{4}-\d\d-\d\d from \S+|written \d{4}-\d\d-\d\d from the prototype's recorded runs, docs\/research\/assistant-sheets\/runs\/\S+)/,
      )
      expect(fixture(path).status, path).toBeGreaterThan(0)
    }
    expect(Object.keys(FIXTURES).sort()).toEqual(
      [
        'chat/answer.http',
        'chat/cut-short.http',
        'chat/google-pdf.http',
        'chat/google-refused-key.http',
        'chat/length.http',
        'chat/models.http',
        'chat/openai-no-credit.http',
        'chat/openrouter-answer.http',
        'chat/openrouter-no-credit.http',
        'chat/openrouter-stream-error.http',
        'chat/pdf.http',
        'chat/picture.http',
        'chat/proposal-both.http',
        'chat/proposal-change.http',
        'chat/proposal-elements.http',
        'chat/proposal-refused.http',
        'chat/proposal-repair.http',
        'chat/refused-key.http',
        'chat/unknown-model.http',
        'messages/answer.http',
        'messages/answer-pieces.http',
        'messages/cut-short.http',
        'messages/max-tokens.http',
        'messages/models.http',
        'messages/no-credit.http',
        'messages/pdf.http',
        'messages/picture.http',
        'messages/proposal-both.http',
        'messages/proposal-change.http',
        'messages/proposal-elements.http',
        'messages/proposal-long.http',
        'messages/proposal-refused.http',
        'messages/proposal-repair.http',
        'messages/refused-key.http',
        'messages/stream-error.http',
        'messages/unknown-model.http',
      ].sort(),
    )
  })

  // The second slice's fixtures (section 14, 0.9.0): each an answer, read as its proposal
  // against the pump run's labels.
  const pump: ListingMap = new Map<string, MapEntry>([
    ['E1:4', { kind: 'line', anchorId: 'inputs', line: 3, text: 'Q_d = 30 L/s # design flow' }],
    ['E2', { kind: 'element', anchorId: 'design', title: 'Design point' }],
  ])
  it.each<[string, { elements: number; changes: number; lines: number }]>([
    ['proposal-elements', { elements: 2, changes: 0, lines: 19 }],
    ['proposal-change', { elements: 0, changes: 1, lines: 0 }],
    ['proposal-both', { elements: 1, changes: 1, lines: 2 }],
    ['proposal-refused', { elements: 1, changes: 0, lines: 7 }],
    ['proposal-repair', { elements: 1, changes: 0, lines: 7 }],
  ])('%s, for each adapter, is an answer holding its proposal', async (name, expected) => {
    for (const [target, path] of [
      [anthropic, `messages/${name}.http`],
      [openai, `chat/${name}.http`],
    ] as const) {
      for (const size of sizes) {
        const { outcome } = await run(target, path, size)
        expect(outcome.kind, path).toBe('answer')
        const proposal = readProposal(outcome.kind === 'answer' ? outcome.text : '', pump, { elements: true, changes: true })
        expect(
          { elements: proposal.elements.length, changes: proposal.changes.length, lines: proposal.elements.reduce((sum, { lines }) => sum + lines.length, 0) },
          path,
        ).toEqual(expected)
      }
    }
  })

  // The Anthropic adapter's max_tokens (section 14, 0.9.0): thinking counts against it, and at
  // the prototype's 8,000 a long drafted sheet arrived with no text.
  it('max_tokens leaves room for the thinking and a long drafted sheet', async () => {
    const path = 'messages/proposal-long.http'
    const used = fixture(path)
      .body.split('\n')
      .filter((line) => line.startsWith('data: '))
      .map((line) => (JSON.parse(line.slice(6)) as { usage?: { output_tokens?: number } }).usage?.output_tokens ?? 0)
      .reduce((most, tokens) => Math.max(most, tokens), 0)
    // The run's own count, its thinking included: over the cap an answer once arrived empty at.
    expect(used).toBe(9_001)
    expect(used).toBeGreaterThan(8_000)
    // At least three times what the longest drafted sheet took, so a longer sheet or more
    // thinking still ends with its text.
    expect(MAX_TOKENS).toBeGreaterThanOrEqual(3 * used)
    expect(JSON.parse(sendRequest(anthropic, carried).body ?? '')).toMatchObject({ max_tokens: MAX_TOKENS })
    for (const size of sizes) {
      const { outcome } = await run(anthropic, path, size)
      expect(outcome.kind).toBe('answer')
      // Seven elements, 43 lines, whole; the run wrote a blank line after each `Title:`.
      const proposal = readProposal(outcome.kind === 'answer' ? outcome.text : '', null, { elements: true, changes: true })
      expect(proposal.elements.map(({ title }) => title)).toEqual([
        'Inputs',
        'Friction and system curve',
        'Design flow',
        'Velocity check',
        'Pump curve and operating point',
        'Head table',
        'Curves plot',
      ])
      expect(proposal.elements.reduce((sum, { lines }) => sum + lines.length, 0)).toBe(43)
    }
  })

  it('no fixture holds text shaped like a key', () => {
    const shapes = [
      /sk-ant-[\w-]{8,}/,
      /sk-or-v1-[0-9a-f]{16,}/,
      /sk-(proj-)?[A-Za-z0-9_-]{20,}/,
      /AIza[0-9A-Za-z_-]{20,}/,
      /Bearer\s+[A-Za-z0-9._-]{12,}/i,
      /xai-[A-Za-z0-9]{20,}/,
    ]
    for (const [path, text] of Object.entries(FIXTURES))
      for (const shape of shapes) expect(shape.test(text), `${path}: ${shape}`).toBe(false)
    // The canary is shaped like one, so the test can catch it.
    expect(shapes.some((shape) => shape.test(CANARY))).toBe(true)
  })

  it('gives the text as it arrives, each time the whole text so far', async () => {
    expect((await run(anthropic, 'messages/answer-pieces.http', 1)).texts).toEqual(['Hello', 'Hello!'])
    expect((await run(openai, 'chat/answer.http', 3)).texts).toEqual(['Hello', 'Hello!'])
  })
})

describe('the outcomes no fixture holds', () => {
  it('a failure with nothing readable is its own outcome', async () => {
    for (const target of [anthropic, openai])
      expect((await run(target, null)).outcome).toEqual({ kind: 'failed', failure: { kind: 'nothing' }, text: '' })
  })

  it('a connection that drops in the middle keeps what arrived, as cut short', async () => {
    const request: AssistantRequest = () => {
      let sent = false
      const body = new ReadableStream<Uint8Array>({
        pull(controller) {
          if (sent) return controller.error(new TypeError('network error'))
          sent = true
          controller.enqueue(new TextEncoder().encode(fixture('chat/cut-short.http').body))
        },
      })
      return Promise.resolve({ status: 200, headers: { get: () => null }, body })
    }
    expect(await ask(request, openai, carried, new AbortController().signal, () => {})).toEqual({
      kind: 'cut',
      text: 'Hello',
      cap: false,
    })
  })

  it('an abort stops the answer and keeps what arrived; one before the request sends nothing readable', async () => {
    const stop = new AbortController()
    const { request } = fakeRequest('messages/answer-pieces.http', 1)
    const outcome = await ask(request, anthropic, carried, stop.signal, () => stop.abort())
    expect(outcome).toEqual({ kind: 'stopped', text: 'Hello' })

    const early = new AbortController()
    early.abort()
    expect(await ask(fakeRequest('chat/answer.http').request, openai, carried, early.signal, () => {})).toEqual({
      kind: 'stopped',
      text: '',
    })
  })

  it('a stream that never ends is ended by the abort, and its body is cancelled', async () => {
    let cancelled = false
    const stop = new AbortController()
    const request: AssistantRequest = () =>
      Promise.resolve({
        status: 200,
        headers: { get: () => null },
        body: new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode(fixture('chat/cut-short.http').body))
          },
          cancel() {
            cancelled = true
          },
        }),
      })
    const outcome = ask(request, openai, carried, stop.signal, () => setTimeout(() => stop.abort(), 5))
    expect(await outcome).toEqual({ kind: 'stopped', text: 'Hello' })
    expect(cancelled).toBe(true)
  })
})

describe('the error reader', () => {
  it('reads each no-credit answer only at its own provider; a typed address gets the quoted message', () => {
    const anthropicBody = fixture('messages/no-credit.http').body
    const openaiBody = fixture('chat/openai-no-credit.http').body
    const openrouterBody = fixture('chat/openrouter-no-credit.http').body
    expect(readFailure(400, anthropicBody, 'anthropic', '').kind).toBe('noCredit')
    expect(readFailure(429, openaiBody, 'openai', '').kind).toBe('noCredit')
    expect(readFailure(402, openrouterBody, 'openrouter', '').kind).toBe('noCredit')
    for (const provider of [null, 'google'] as const) {
      expect(readFailure(400, anthropicBody, provider, '').kind).toBe('other')
      expect(readFailure(429, openaiBody, provider, '').kind).toBe('other')
      expect(readFailure(402, openrouterBody, provider, '').kind).toBe('other')
    }
    // OpenAI's older code, and its type alone, read the same.
    const quota = '{"error":{"message":"You exceeded your current quota.","type":"insufficient_quota","code":"insufficient_quota"}}'
    expect(readFailure(429, quota, 'openai', '')).toEqual({ kind: 'noCredit', said: 'You exceeded your current quota.' })
    // A rate limit is not "no credit".
    const limit = '{"error":{"message":"Rate limit reached","type":"rate_limit_error","code":"slow_down"}}'
    expect(readFailure(429, limit, 'openai', '').kind).toBe('other')
  })

  it("reads OpenRouter's 403, a guardrail or a budget, as the provider's words, not a refused key", () => {
    const budget = '{"error":{"code":403,"message":"Budget limit exceeded (weekly limit). Contact your org admin."}}'
    expect(readFailure(403, budget, 'openrouter', '')).toEqual({
      kind: 'other',
      said: 'Budget limit exceeded (weekly limit). Contact your org admin.',
    })
    expect(readFailure(403, '{"type":"error","error":{"type":"permission_error","message":"No"}}', 'anthropic', '').kind).toBe(
      'refusedKey',
    )
  })

  it('finds the message in each of the six shapes, and quotes a plain body or the status', () => {
    expect(readFailure(400, '{"code":"x","error":"As a string"}', null, '').kind === 'other').toBe(true)
    expect(readFailure(400, '{"code":"x","error":"As a string"}', null, '')).toEqual({ kind: 'other', said: 'As a string' })
    expect(readFailure(422, '{"detail":"Mistral says"}', null, '')).toEqual({ kind: 'other', said: 'Mistral says' })
    expect(readFailure(400, '{"message":"Cerebras says","type":"t","code":"c"}', null, '')).toEqual({
      kind: 'other',
      said: 'Cerebras says',
    })
    expect(readFailure(500, 'upstream timed out', null, '')).toEqual({ kind: 'other', said: 'upstream timed out' })
    expect(readFailure(502, '<html><body>Bad gateway</body></html>', null, '')).toEqual({ kind: 'other', said: 'HTTP 502' })
    expect(readFailure(503, '', null, '')).toEqual({ kind: 'other', said: 'HTTP 503' })
  })

  it('replaces a verbatim copy of the key by "…" and its last four characters', () => {
    const body = JSON.stringify({ error: { message: `Incorrect API key provided: ${CANARY}. Check ${CANARY}.` } })
    expect(readFailure(401, body, 'openai', CANARY)).toEqual({
      kind: 'refusedKey',
      said: 'Incorrect API key provided: …WXYZ. Check …WXYZ.',
    })
  })
})

describe('the model list', () => {
  it('gives the names, or the refusal read as a Send is', async () => {
    expect(await listModels(fakeRequest('chat/models.http').request, openai, new AbortController().signal)).toEqual({
      kind: 'models',
      names: ['model-id-0', 'model-id-1'],
    })
    // Every id of the list, in its order; re-recorded, the list changes, so the fixture says which.
    const recorded = (JSON.parse(fixture('messages/models.http').body) as { data: { id: string }[] }).data.map(({ id }) => id)
    expect(recorded.length).toBeGreaterThan(1)
    expect(recorded).toContain(PROVIDERS.find(({ id }) => id === 'anthropic')?.defaultModel)
    expect(await listModels(fakeRequest('messages/models.http').request, anthropic, new AbortController().signal)).toEqual({
      kind: 'models',
      names: recorded,
    })
    expect(await listModels(fakeRequest('chat/refused-key.http').request, openai, new AbortController().signal)).toEqual({
      kind: 'failed',
      failure: { kind: 'refusedKey', said: 'Incorrect API key provided: …' },
    })
    expect(await listModels(fakeRequest(null).request, openai, new AbortController().signal)).toEqual({
      kind: 'failed',
      failure: { kind: 'nothing' },
    })
    // A 200 that isn't a list.
    expect(await listModels(fakeRequest('chat/answer.http').request, openai, new AbortController().signal)).toMatchObject({
      kind: 'failed',
      failure: { kind: 'other' },
    })
  })
})

describe('the canary key', () => {
  it('shows nowhere but a request’s header', async () => {
    const reflected = JSON.stringify({ error: { message: `Bad key ${CANARY}` } })
    for (const [target, path] of [
      [anthropic, 'messages/answer.http'],
      [anthropic, 'messages/refused-key.http'],
      [openai, 'chat/answer.http'],
      [openrouter, 'chat/openrouter-stream-error.http'],
      [google, 'chat/google-refused-key.http'],
    ] as const) {
      const { outcome, sent, texts } = await run(target, path)
      const models = fakeRequest(path)
      await listModels(models.request, target, new AbortController().signal)
      for (const { address, headers, body, method } of [...sent, ...models.sent]) {
        expect(JSON.stringify({ address, body, method }), path).not.toContain(CANARY)
        expect(Object.entries(headers).filter(([, value]) => value.includes(CANARY))).toEqual([
          ['authorization', `Bearer ${CANARY}`],
        ])
      }
      expect(JSON.stringify([outcome, texts]), path).not.toContain(CANARY)
    }
    expect(JSON.stringify(readFailure(401, reflected, 'anthropic', CANARY))).not.toContain(CANARY)
  })
})

describe('files in a request (the third slice, #327; section 14, 0.10.0, The request)', () => {
  const bytes = (length: number, seed: number) => Uint8Array.from({ length }, (_, at) => (at * 31 + seed) & 255)
  const pictureBytes = bytes(3_000, 1)
  const pdfBytes = bytes(5_000, 7)
  const picture: FileOut = { number: 1, kind: 'png', blob: new Blob([pictureBytes], { type: 'image/png' }) }
  const pdf: FileOut = { number: 2, kind: 'pdf', blob: new Blob([pdfBytes], { type: 'application/pdf' }) }
  const withFiles: Carried = {
    ...carried,
    conversation: [
      { role: 'user', text: 'Check this sheet', files: [picture] },
      { role: 'assistant', text: 'It reads well.' },
    ],
    message: 'And this one?',
    files: [pdf],
  }
  const base64 = (of: Uint8Array) => Buffer.from(of).toString('base64')
  const bodyOf = async (target: Target, sending: Carried = withFiles) => {
    const { request, sent } = fakeRequest(target.adapter === 'messages' ? 'messages/answer.http' : 'chat/answer.http')
    expect((await ask(request, target, sending, new AbortController().signal, () => {})).kind).toBe('answer')
    expect(sent).toHaveLength(1)
    return sent[0].body ?? ''
  }
  const label = (number: number) => ({ type: 'text', text: `file ${number}:` })

  it('Messages: each file before its message’s text, after a part naming it; a picture an image block, a PDF a document block', async () => {
    const body = JSON.parse(await bodyOf(anthropic))
    expect(body.messages).toEqual([
      {
        role: 'user',
        content: [
          label(1),
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: base64(pictureBytes) } },
          { type: 'text', text: 'Check this sheet' },
        ],
      },
      { role: 'assistant', content: [{ type: 'text', text: 'It reads well.', cache_control: { type: 'ephemeral' } }] },
      {
        role: 'user',
        content: [
          { type: 'text', text: carried.listing },
          label(2),
          { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: base64(pdfBytes) } },
          { type: 'text', text: 'And this one?' },
        ],
      },
    ])
  })

  it.each([
    ['OpenAI', openai],
    ['OpenRouter', openrouter],
  ])('Chat Completions at %s: a picture an image_url part, a PDF a file part named file-2.pdf', async (_, target) => {
    const { messages } = JSON.parse(await bodyOf(target))
    expect(messages.slice(1)).toEqual([
      {
        role: 'user',
        content: [
          label(1),
          { type: 'image_url', image_url: { url: `data:image/png;base64,${base64(pictureBytes)}` } },
          { type: 'text', text: 'Check this sheet' },
        ],
      },
      { role: 'assistant', content: 'It reads well.' },
      {
        role: 'user',
        content: [
          { type: 'text', text: carried.listing },
          label(2),
          { type: 'file', file: { filename: 'file-2.pdf', file_data: `data:application/pdf;base64,${base64(pdfBytes)}` } },
          { type: 'text', text: 'And this one?' },
        ],
      },
    ])
  })

  it('Chat Completions at Google: a PDF as an image_url part with a data:application/pdf address', async () => {
    const { messages } = JSON.parse(await bodyOf(google))
    expect(messages[3].content).toEqual([
      { type: 'text', text: carried.listing },
      label(2),
      { type: 'image_url', image_url: { url: `data:application/pdf;base64,${base64(pdfBytes)}` } },
      { type: 'text', text: 'And this one?' },
    ])
    expect(messages[1].content[1]).toEqual({ type: 'image_url', image_url: { url: `data:image/png;base64,${base64(pictureBytes)}` } })
  })

  it('each provider constant holds how its PDF goes; a typed address has none, and a PDF it holds anyway goes as a file part', async () => {
    expect(Object.fromEntries(PROVIDERS.map(({ id, pdf: shape }) => [id, shape]))).toEqual({
      anthropic: 'document',
      openai: 'file',
      google: 'image_url',
      openrouter: 'file',
    })
    expect(JSON.parse(await bodyOf(typed)).messages[3].content[2].type).toBe('file')
  })

  it('names each picture kind by its own media type, and sends a file under file-<number>.<extension>', async () => {
    const kinds: [FileOut['kind'], string, string][] = [
      ['png', 'image/png', 'file-3.png'],
      ['jpeg', 'image/jpeg', 'file-3.jpg'],
      ['webp', 'image/webp', 'file-3.webp'],
      ['gif', 'image/gif', 'file-3.gif'],
      ['pdf', 'application/pdf', 'file-3.pdf'],
    ]
    for (const [kind, type, name] of kinds) {
      expect(sentName(3, kind)).toBe(name)
      const one: Carried = { ...carried, files: [{ number: 3, kind, blob: new Blob([pictureBytes], { type }) }] }
      const content = JSON.parse(await bodyOf(anthropic, one)).messages.at(-1).content
      expect(content[2].source.media_type, kind).toBe(type)
    }
  })

  it.each([
    ['Messages', anthropic],
    ['Chat Completions', openai],
  ])('%s: the fixed start is the same bytes as without a file', async (_, target) => {
    const without = sendRequest(target, carried).body ?? ''
    const withThem = await bodyOf(target)
    const guide = JSON.stringify(carried.guide).slice(1, -1)
    const start = without.slice(0, without.indexOf(guide) + guide.length)
    expect(withThem.startsWith(start)).toBe(true)
  })

  it.each([
    ['Messages', anthropic],
    ['Chat Completions', openai],
    ['Chat Completions at Google', google],
  ])('%s: the next Send starts with every byte of this one, up to its last earlier turn, whatever the listing (#544)', async (_, target) => {
    const first = await bodyOf(target)
    const second = await bodyOf(target, {
      ...withFiles,
      conversation: [
        ...withFiles.conversation,
        { role: 'user', text: withFiles.message, files: [pdf] },
        { role: 'assistant', text: 'A source.' },
      ],
      listing: 'E1\n1 Q = 25 L/s = 25 L/s',
      message: 'And now?',
      files: [],
    })
    // The last earlier turn's text ends it: what follows is its cache mark on Messages, which moves on.
    const last = JSON.stringify('It reads well.')
    const start = first.slice(0, first.indexOf(last) + last.length)
    expect(start).toContain(base64(pictureBytes))
    expect(start).not.toContain('30 L/s')
    expect(second.startsWith(start)).toBe(true)
    expect(second).not.toContain('30 L/s')
  })

  it('Messages: the guide has a cache mark, and the last earlier turn’s last block a second, when there is one', async () => {
    const marked = (body: string) => {
      const { system, messages } = JSON.parse(body) as { system: object[]; messages: { content: { text?: string }[] }[] }
      return [...system, ...messages.flatMap(({ content }) => content)].flatMap((block) => ('cache_control' in block ? [(block as { text?: string }).text] : []))
    }
    expect(marked(await bodyOf(anthropic))).toEqual([carried.guide, 'It reads well.'])
    expect(marked(await bodyOf(anthropic, { ...withFiles, conversation: [] }))).toEqual([carried.guide])
    // An earlier message with files whose answer never came: the mark is on its text, the last block.
    expect(marked(await bodyOf(anthropic, { ...withFiles, conversation: withFiles.conversation.slice(0, 1) }))).toEqual([carried.guide, 'Check this sheet'])
    expect(await bodyOf(openai)).not.toContain('cache_control')
  })

  it('makes base64 in pieces that join to the whole: the bytes sent equal the file’s', async () => {
    for (const length of [0, 1, 2, 3, 786_431, 786_432, 786_433, 2_000_001]) {
      const of = bytes(length, length)
      const data = await encodeFiles({ ...carried, files: [{ number: 1, kind: 'pdf', blob: new Blob([of]) }] }, new AbortController().signal)
      expect(data.get(1) === base64(of), `${length}`).toBe(true)
    }
  })

  it.each<[string, Target, string]>([
    ['messages/picture.http', anthropic, 'The datasheet [file 1] gives a rated head of 61.3 m.'],
    ['messages/pdf.http', anthropic, 'The PDF [file 1] gives a rated head of 61.3 m.'],
    ['chat/picture.http', openai, 'The datasheet [file 1] gives a rated head of 61.3 m.'],
    ['chat/pdf.http', openai, 'The PDF [file 1] gives a rated head of 61.3 m.'],
    ['chat/pdf.http', openrouter, 'The PDF [file 1] gives a rated head of 61.3 m.'],
    ['chat/google-pdf.http', google, '61.3 m'],
  ])('%s: a streamed answer to a message with a file', async (path, target, text) => {
    const file = path.includes('picture') ? picture : pdf
    for (const size of [1, 7, 100_000]) {
      const { request, sent } = fakeRequest(path, size)
      const outcome = await ask(request, target, { ...carried, conversation: [], files: [file] }, new AbortController().signal, () => {})
      expect(outcome, `${size}`).toEqual({ kind: 'answer', text })
      expect(sent[0].body).toContain(base64(file === picture ? pictureBytes : pdfBytes))
    }
  })

  it('Stop while the files are being encoded sends nothing', async () => {
    const { request, sent } = fakeRequest('messages/answer.http')
    const controller = new AbortController()
    const big: Carried = { ...carried, files: [{ number: 1, kind: 'pdf', blob: new Blob([bytes(5_000_000, 3)]) }] }
    const asked = ask(request, anthropic, big, controller.signal, () => {})
    controller.abort()
    expect(await asked).toEqual({ kind: 'stopped', text: '' })
    expect(sent).toHaveLength(0)
  })

  /**
   * 40 MB of files through the fake port, the most a conversation sends (section 8, What is taken).
   * The tab stays responsive: the build's measure is that no stretch of the Send's own work, from
   * the press until the request is made, holds the page for more than 150 ms, read as the longest
   * gap between ticks of a 5 ms timer (about 55 ms where #327 was built, against about 120 ms when
   * the base64 went through JSON). The base64 is made in pieces with a pause between them; what is
   * left in one stretch is joining the request's text.
   */
  it('40 MB of files: the page is never held for more than 150 ms while the request is built', async () => {
    const files: FileOut[] = [15_000_000, 15_000_000, 5_000_000, 5_000_000].map((size, at) => ({
      number: at + 1,
      kind: at < 2 ? 'pdf' : 'png',
      blob: new Blob([new Uint8Array(size).fill(at + 1)]),
    }))
    const { request, sent } = fakeRequest('messages/answer.http')
    let last = performance.now()
    let longest = 0
    const ticks = setInterval(() => {
      const now = performance.now()
      longest = Math.max(longest, now - last)
      last = now
    }, 5)
    const started = performance.now()
    const outcome = await ask(request, anthropic, { ...carried, files }, new AbortController().signal, () => {})
    const took = performance.now() - started
    await new Promise((resolve) => setTimeout(resolve, 10))
    clearInterval(ticks)
    expect(outcome.kind).toBe('answer')
    expect(sent[0].body?.length).toBeGreaterThan(53_000_000)
    console.info(`40 MB of files: the longest stretch ${Math.round(longest)} ms, the whole build ${Math.round(took)} ms`)
    expect(longest).toBeLessThan(150)
  }, 60_000)
})
