import { isPicture, MEDIA_TYPES, sentName, type FileKind } from './attachments.ts'
import { readFailure, type Failure } from './errors.ts'
import type { AssistantRequest, AssistantRequestInit } from './ports.ts'
import { PROVIDERS, type AdapterId, type PdfShape, type ProviderId } from './providers.ts'
import { readEvents } from './stream.ts'

/**
 * The two adapters, hand-written with no SDK (docs/spec-v1.md section 14,
 * 0.7.0; ADR 0008): **Chat Completions** at a base URL, for OpenAI, Google,
 * OpenRouter and every typed address, and **Anthropic's Messages API**, so the
 * fixed instructions and the Math guide carry its cache mark. Both go through
 * the `request` port only, and share one stream reader and one error reader.
 * The key goes only into a header.
 */

/** Where a request goes, and with what key. `provider` is the built-in, or null for a typed address. */
export interface Target {
  address: string
  adapter: AdapterId
  provider: ProviderId | null
  key: string
}

/**
 * A file that goes with a message (section 8, Attachments, What goes, and when): its number in
 * the conversation, its kind and its bytes in memory. Its own name never reaches an adapter.
 */
export interface FileOut {
  number: number
  kind: FileKind
  blob: Blob
}

/** One earlier message or answer, as its text, exactly as the list shows it (section 8, What a Send carries). */
export interface Turn {
  role: 'user' | 'assistant'
  text: string
  /** A message's files that still go, in their order (the third slice). */
  files?: readonly FileOut[]
}

/**
 * What a Send carries, in this order: the instructions, the guide, the conversation, the listing,
 * the message. The listing changes with the sheet, so it goes after all that repeats (#544).
 */
export interface Carried {
  model: string
  instructions: string
  guide: string
  conversation: readonly Turn[]
  /** Null for a sheet with no math element and no text: no listing goes. */
  listing: string | null
  message: string
  /** The message's own files that go (the third slice). */
  files?: readonly FileOut[]
}

/** Each file's bytes as base64, by its number: made for one request and never kept. */
export type FileData = ReadonlyMap<number, string>

export type Built = Omit<AssistantRequestInit, 'signal'> & { address: string }

/** Anthropic's API version, the latest its reference served on 2026-11-22. */
export const ANTHROPIC_VERSION = '2026-10-21'

/**
 * Anthropic's cap on an answer's tokens, which its thinking counts against: at
 * 8,000 a long answer arrived with no text, at 32,000 it arrived whole (#247).
 */
export const MAX_TOKENS = 32_000

function headers({ adapter, key }: Target, json: boolean): Record<string, string> {
  return {
    ...(json ? { 'content-type': 'application/json' } : {}),
    // A typed address may have no key, for a local model.
    ...(key ? { authorization: `Bearer ${key}` } : {}),
    ...(adapter === 'messages'
      ? { 'anthropic-version': ANTHROPIC_VERSION, 'anthropic-dangerous-direct-browser-access': 'true' }
      : {}),
  }
}

/** How a PDF goes at a Chat Completions address: its provider's fact; a typed address, which takes none, the `file` part. */
const pdfShape = (target: Target): PdfShape => PROVIDERS.find(({ id }) => id === target.provider)?.pdf ?? 'file'

/** A turn as it goes in a request; `listing` only with the last message. */
interface Going extends Turn {
  listing?: string | null
}

/**
 * A turn's parts (section 14, 0.10.0, The request): the listing, then each file after a text part
 * that names it by number (`file 1:`), then the text. The bytes go unchanged, as base64, under
 * the fixed name where the shape carries a name.
 */
function partsOf(target: Target, { listing, files = [], text }: Going, slot: (number: number) => string): Record<string, unknown>[] {
  const parts = files.flatMap(({ number, kind }): Record<string, unknown>[] => {
    const label = { type: 'text', text: `file ${number}:` }
    const base64 = slot(number)
    const mediaType = MEDIA_TYPES[kind]
    if (target.adapter === 'messages') {
      return [label, { type: isPicture(kind) ? 'image' : 'document', source: { type: 'base64', media_type: mediaType, data: base64 } }]
    }
    const url = `data:${mediaType};base64,${base64}`
    // Google's compatible address refuses a `file` part and reads a PDF as an image address (observed 2026-11-22).
    if (isPicture(kind) || pdfShape(target) === 'image_url') return [label, { type: 'image_url', image_url: { url } }]
    return [label, { type: 'file', file: { filename: sentName(number, kind), file_data: url } }]
  })
  return [...(listing ? [{ type: 'text', text: listing }] : []), ...parts, { type: 'text', text }]
}

/** Anthropic's cache mark: the request up to and with its block is billed at the repeat discount next time. */
const CACHE_MARK = { cache_control: { type: 'ephemeral' } }

/**
 * The conversation, then the message with the listing before it. An earlier turn is written the
 * same way in every Send, so a longer conversation starts with the bytes of the shorter one.
 * On Messages every turn is blocks, since a cache mark needs one to stand on: the last earlier
 * turn's last block has it. On Chat Completions a turn that is only text goes as that text.
 */
function turns(target: Target, carried: Carried, slot: (number: number) => string) {
  const going: Going[] = [
    ...carried.conversation,
    { role: 'user', text: carried.message, files: carried.files, listing: carried.listing },
  ]
  return going.map((turn, at) => {
    const parts = partsOf(target, turn, slot)
    if (target.adapter === 'chat') return { role: turn.role, content: parts.length === 1 ? turn.text : parts }
    if (at === going.length - 2) Object.assign(parts[parts.length - 1], CACHE_MARK)
    return { role: turn.role, content: parts }
  })
}

/** Every file a Send carries, each once: the earlier messages' that still go, then the message's own. */
const filesOf = (carried: Carried): FileOut[] => [
  ...carried.conversation.flatMap(({ files }) => files ?? []),
  ...(carried.files ?? []),
]

/** Bytes encoded at a time: a multiple of 3, so the pieces' base64 joins with no padding between them. */
const PIECE = 3 * 2 ** 18

/** Gives the page a turn to draw and to take a key, between two pieces. */
const pause = () => new Promise<void>((resolve) => window.setTimeout(resolve, 0))

/** A file's bytes as base64, made in pieces with a pause between them, so the tab stays responsive. */
async function base64Of(blob: Blob, signal: AbortSignal): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const parts: string[] = []
  for (let at = 0; at < bytes.length; at += PIECE) {
    if (at > 0) await pause()
    if (signal.aborted) throw signal.reason
    const piece = bytes.subarray(at, at + PIECE)
    let binary = ''
    for (let from = 0; from < piece.length; from += 0x8000) binary += String.fromCharCode(...piece.subarray(from, from + 0x8000))
    parts.push(btoa(binary))
  }
  return parts.join('')
}

/**
 * Base64 of every file a Send carries, made when its request is built (section 14, 0.10.0,
 * Files are held with the conversation) and kept only by that request.
 */
export async function encodeFiles(carried: Carried, signal: AbortSignal): Promise<Map<number, string>> {
  const data = new Map<number, string>()
  for (const { number, blob } of filesOf(carried)) {
    if (!data.has(number)) data.set(number, await base64Of(blob, signal))
    await pause()
  }
  return data
}

/**
 * A Send's request. The body's start, the instructions, the guide and then the
 * conversation so far, is the same bytes from one Send to the next while the
 * conversation only grows, so a provider's prefix caching applies to all of it;
 * the listing goes with the last message. `data` holds each file's base64.
 */
export function sendRequest(target: Target, carried: Carried, data: FileData = new Map()): Built {
  const { model, instructions, guide } = carried
  // Each file's base64 is put in after the JSON is written, at a mark no message can hold: written
  // through JSON.stringify, 40 MB of files held the page for about 120 ms; joined, about 55.
  const mark = `\u0000file:${Math.random().toString(36).slice(2)}:`
  const slot = (number: number) => `${mark}${number}\u0000`
  const body =
    target.adapter === 'messages'
      ? {
          model,
          max_tokens: MAX_TOKENS,
          stream: true,
          system: [
            { type: 'text', text: instructions },
            { type: 'text', text: guide, ...CACHE_MARK },
          ],
          messages: turns(target, carried, slot),
        }
      : {
          model,
          stream: true,
          messages: [
            { role: 'system', content: `${instructions}\n\n${guide}` },
            ...turns(target, carried, slot),
          ],
        }
  return {
    address: `${target.address}${target.adapter === 'messages' ? '/v1/messages' : '/chat/completions'}`,
    method: 'POST',
    headers: headers(target, true),
    body: withFiles(JSON.stringify(body), mark, data),
  }
}

/** The request's text with each file's mark replaced by its base64: written once, in one join. */
function withFiles(json: string, mark: string, data: FileData): string {
  if (data.size === 0) return json
  // JSON writes the mark's NUL as \u0000; base64 needs no escaping.
  const written = JSON.stringify(mark).slice(1, -1)
  const pieces = json.split(written)
  return [
    pieces[0],
    ...pieces.slice(1).map((piece) => {
      const end = piece.indexOf('\\u0000')
      return `${data.get(Number(piece.slice(0, end))) ?? ''}${piece.slice(end + '\\u0000'.length)}`
    }),
  ].join('')
}

/** Show models' and Check key's request: the model list, with the key and nothing of the sheet. */
export function modelsRequest(target: Target): Built {
  return {
    address: `${target.address}${target.adapter === 'messages' ? '/v1' : ''}/models`,
    method: 'GET',
    headers: headers(target, false),
  }
}

/** How a Send ended. `text` is what had arrived, which stays in the list. */
export type Outcome =
  | { kind: 'answer'; text: string }
  /** The stream ended without the provider's end mark, or stopped at the token cap (`cap`). */
  | { kind: 'cut'; text: string; cap: boolean }
  /** The signal ended it: Stop, Esc, New chat or a closed sheet. */
  | { kind: 'stopped'; text: string }
  | { kind: 'failed'; failure: Failure; text: string }

type Piece = { text?: string; end?: 'mark' | 'cap'; failure?: Failure }

const parse = (data: string): Record<string, unknown> | undefined => {
  try {
    const value: unknown = JSON.parse(data)
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined
  } catch {
    return undefined
  }
}

/** An error inside a 200's stream (Anthropic's `error` event; OpenRouter's top-level `error`). */
function streamFailure(error: unknown, target: Target): Failure {
  const code = error && typeof error === 'object' ? (error as { code?: unknown }).code : undefined
  return readFailure(typeof code === 'number' ? code : 0, JSON.stringify({ error }), target.provider, target.key)
}

/** What one event of the stream holds. */
function readPiece(adapter: AdapterId, data: string, target: Target): Piece {
  if (adapter === 'chat' && data === '[DONE]') return { end: 'mark' }
  const event = parse(data)
  if (!event) return {}
  if (event.error) return { failure: streamFailure(event.error, target) }
  if (adapter === 'messages') {
    const delta = event.delta as { type?: unknown; text?: unknown; stop_reason?: unknown } | undefined
    if (event.type === 'content_block_delta' && delta?.type === 'text_delta' && typeof delta.text === 'string')
      return { text: delta.text }
    if (event.type === 'message_delta' && delta?.stop_reason === 'max_tokens') return { end: 'cap' }
    if (event.type === 'message_stop') return { end: 'mark' }
    return {}
  }
  const choice = (event.choices as { delta?: { content?: unknown }; finish_reason?: unknown }[] | undefined)?.[0]
  const text = typeof choice?.delta?.content === 'string' ? choice.delta.content : undefined
  if (choice?.finish_reason === 'length') return { text, end: 'cap' }
  return { text }
}

/** A refused answer's body, as text; '' when it can't be read. */
async function bodyText(body: ReadableStream<Uint8Array> | null, signal: AbortSignal): Promise<string> {
  if (!body) return ''
  let text = ''
  try {
    for await (const piece of chunks(body, signal)) text += piece
  } catch {
    // What arrived is all there is.
  }
  return text
}

async function* chunks(body: ReadableStream<Uint8Array>, signal: AbortSignal): AsyncGenerator<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  try {
    for (;;) {
      if (signal.aborted) throw signal.reason
      const { done, value } = await reader.read()
      if (done) return
      yield decoder.decode(value, { stream: true })
    }
  } finally {
    void reader.cancel().catch(() => {})
  }
}

const ok = (status: number) => status >= 200 && status < 300

/**
 * A Send: the request through the port, then the answer read as it arrives.
 * `onText` gets the whole text so far after each piece. It never throws.
 */
export async function ask(
  request: AssistantRequest,
  target: Target,
  carried: Carried,
  signal: AbortSignal,
  onText: (text: string) => void,
): Promise<Outcome> {
  let text = ''
  let answered = false
  try {
    // With no file the request goes at once, as before the third slice.
    const data = filesOf(carried).length > 0 ? await encodeFiles(carried, signal) : new Map<number, string>()
    const { address, ...init } = sendRequest(target, carried, data)
    const answer = await request(address, { ...init, signal })
    answered = true
    if (!ok(answer.status)) {
      const failure = readFailure(answer.status, await bodyText(answer.body, signal), target.provider, target.key)
      return signal.aborted ? { kind: 'stopped', text } : { kind: 'failed', failure, text }
    }
    if (!answer.body) return { kind: 'cut', text, cap: false }
    for await (const { data } of readEvents(answer.body, signal)) {
      const piece = readPiece(target.adapter, data, target)
      if (piece.text) {
        text += piece.text
        onText(text)
      }
      if (piece.failure) return { kind: 'failed', failure: piece.failure, text }
      if (piece.end === 'cap') return { kind: 'cut', text, cap: true }
      if (piece.end === 'mark') return { kind: 'answer', text }
    }
    return { kind: 'cut', text, cap: false }
  } catch {
    if (signal.aborted) return { kind: 'stopped', text }
    // The connection dropped in the middle, or nothing came back at all.
    return answered ? { kind: 'cut', text, cap: false } : { kind: 'failed', failure: { kind: 'nothing' }, text }
  }
}

/** Show models' and Check key's answer: the models' names, or why not. It never throws. */
export async function listModels(
  request: AssistantRequest,
  target: Target,
  signal: AbortSignal,
): Promise<{ kind: 'models'; names: string[] } | { kind: 'failed'; failure: Failure }> {
  const { address, ...init } = modelsRequest(target)
  try {
    const answer = await request(address, { ...init, signal })
    const text = await bodyText(answer.body, signal)
    if (!ok(answer.status))
      return { kind: 'failed', failure: readFailure(answer.status, text, target.provider, target.key) }
    const data = parse(text)?.data
    if (!Array.isArray(data)) return { kind: 'failed', failure: readFailure(answer.status, text, null, target.key) }
    const names = data.flatMap((model: { id?: unknown }) => (typeof model?.id === 'string' ? [model.id] : []))
    return { kind: 'models', names }
  } catch {
    return { kind: 'failed', failure: { kind: 'nothing' } }
  }
}
