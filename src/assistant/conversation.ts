import type { Words } from '../text/words.ts'
import { ask, listModels, type Carried, type FileOut, type Target, type Turn } from './adapters.ts'
import { CONVERSATION_MOST, isPicture, type FileKind, type NewAttachment, type Refusal, type TakeContext } from './attachments.ts'
import type { AppliedChange, CheckSheet } from './check.ts'
import type { Failure } from './errors.ts'
import type { ListingCounts, ListingMap } from './listing.ts'
import type { AssistantRequest } from './ports.ts'
import { PROPOSAL_PARTS, type ProposalParts } from './proposal.ts'
import { repairOf } from './repair.ts'

/**
 * The conversation (docs/spec-v1.md section 8, Math assistant, The conversation and What a
 * Send carries; section 14, 0.7.0). It is held outside the tab's content, one per open sheet:
 * Excalidraw's sidebar removes a tab's content while another tab shows, so the list and an
 * answer still arriving live here, and the answer keeps arriving while the tab is hidden. It
 * is never saved: it ends when the sheet closes (`end`).
 *
 * It makes a request only when `send`, `retry` or `checkKey` is called, which only a press
 * does, and never by itself: no timer and no retry of its own. The one request inside a Send
 * is its repair turn (section 8, Proposals, The check; section 12a): when the answer's proposal
 * has a line the engine refuses or warns about, the same Send asks once more, with its own abort
 * signal, and never a second time.
 */

/** What went with a sent message: its own Send's listing, kept for "Sent with this" and the chips. */
export interface SentWith {
  /** Null for an empty sheet, which carried no listing. */
  counts: ListingCounts | null
  listing: string | null
  /** Each label of that listing; never sent. */
  map: ListingMap | null
}

/**
 * A file attached in this conversation (section 8, Attachments; section 14, 0.10.0): held here
 * and nowhere else, in memory, and gone with the conversation.
 */
export interface Attachment {
  /** By order of attaching in the conversation, from 1; never changes and never comes back. */
  number: number
  /** The name shown on its chip; never sent. */
  name: string
  kind: FileKind
  size: number
  blob: Blob
  /** A picture's thumbnail: an object URL of `blob`, revoked when the file leaves the conversation. */
  url: string | null
  /** Whether it still goes with a Send. */
  goes: boolean
}

export interface Message {
  kind: 'message'
  id: number
  text: string
  sent: SentWith
  /**
   * Its own files, moved from the field by its Send. Each goes again with every later Send
   * until a chip's control takes it off (`goes`).
   */
  files: readonly Attachment[]
  /** Every file its Send carried, the earlier messages' included, as they were then: for "Sent with this". */
  went: readonly SentFile[]
}

/** A file as "Sent with this" lists it: its name, its size and the name it was sent under. */
export interface SentFile {
  number: number
  name: string
  kind: FileKind
  size: number
}

/** Where a picture's thumbnail is drawn from: an object URL of the file in memory, and its end. */
export interface ObjectUrls {
  create: (blob: Blob) => string
  revoke: (url: string) => void
}

/** The page's own, where it has them (jsdom has none: a picture then has no thumbnail). */
const pageUrls = (): ObjectUrls | null =>
  typeof URL.createObjectURL === 'function' ? { create: (blob) => URL.createObjectURL(blob), revoke: (url) => URL.revokeObjectURL(url) } : null

/**
 * An answer's state: `waiting` before anything arrived ("Reading the sheet…"), `arriving`
 * as it is written, then how it ended.
 */
export type AnswerState = 'waiting' | 'arriving' | 'answer' | 'stopped' | 'cut' | 'failed'

/**
 * An answer's repair turn (section 8, Proposals, The check): `fixing` while it runs ("Fixing 3
 * lines the engine refused…"), then how it ended. Only `replaced` changes the answer: its text
 * is then the second answer's. Stopped, cut short or failed, the first answer and its card stay.
 */
export type RepairState =
  | { kind: 'fixing'; lines: number }
  | { kind: 'replaced' }
  | { kind: 'stopped' }
  | { kind: 'cut' }
  | { kind: 'failed'; failure: Failure }

/** Check key pressed under a failed answer, and what it found. */
export type AnswerCheck =
  | { kind: 'checking' }
  | { kind: 'accepted' }
  | { kind: 'refused'; said: string }
  | { kind: 'nothing' }
  | { kind: 'other'; said: string }

export interface Answer {
  kind: 'answer'
  id: number
  /** What arrived: it stays in the list whatever happens after. */
  text: string
  state: AnswerState
  failure: Failure | null
  /** When something last arrived, or the request went: the 30 seconds' hint counts from it. */
  quietSince: number
  check: AnswerCheck | null
  /** The repair turn, if this answer's Send made one. */
  repair: RepairState | null
  /**
   * The anchors its proposal's last Insert created (section 8, The card later), or null. The
   * card reads from the scene whether any is still there: never a flag an undo would leave wrong.
   */
  inserted: readonly string[] | null
  /**
   * Where each of its proposal's line changes was last applied, by the change's index, or null
   * (section 8, The card later). The card reads from the scene whether its lines are still there.
   */
  applied: readonly (AppliedChange | null)[] | null
  /** Its Send carried a picture: a provider's error then adds that the model may not take pictures (section 8). */
  pictures: boolean
}

export type Entry = Message | Answer

export interface ConversationState {
  entries: readonly Entry[]
  /** An answer is arriving (or a Check key is out): there is no Send, and Send is Stop. */
  busy: boolean
  /** The field's text, kept here so it outlives the tab's content. */
  draft: string
  /** The files attached to the next message, above the field (the third slice). */
  attached: readonly Attachment[]
}

/** What a Send needs besides the message: where it goes, and the sheet as it is now. */
export interface SendWith {
  request: AssistantRequest
  target: Target
  model: string
  /** The instructions for this build (`instructionsFor`): the tab knows its attachments switch. */
  instructions: string
  /** The Math guide's English text. */
  guide: string
  /** The sheet's listing at this Send: null for an empty sheet. */
  sent: SentWith
  /** The sheet as a proposal's check runs it, as it is when the answer ends: for the repair turn. */
  check: () => CheckSheet
  /** The words of the language shown, for the repair turn's results, errors and warnings. */
  words: Words
}

export interface Conversation {
  state: () => ConversationState
  subscribe: (listener: () => void) => () => void
  setDraft: (text: string) => void
  /** Sends `message` with the conversation so far. Nothing while an answer is arriving. */
  send: (message: string, withThis: SendWith) => void
  /** Try again: asks the last message again, with the sheet as it is now, in place of what failed. */
  retry: (withThis: SendWith) => void
  /** Check key under the failed answer `answerId`: the model list, with the key. */
  checkKey: (answerId: number, request: AssistantRequest, target: Target) => void
  /** Insert wrote the proposal of the answer `answerId`: these are its new anchors. */
  setInserted: (answerId: number, anchorIds: readonly string[]) => void
  /** Apply or Apply all wrote line changes of the answer `answerId`: where each landed, by index (null for one not written). */
  setApplied: (answerId: number, applied: readonly (AppliedChange | null)[]) => void
  /** Stop or Esc: cancels the request in flight; what arrived stays, marked "Stopped.". */
  stop: () => void
  /** New chat: stops an arriving answer and empties the list. */
  clear: () => void
  /** The sheet closed: the request in flight is cancelled and the conversation is gone. */
  end: () => void
  /** Attaches a file read and taken to the next message, with the next number. */
  attach: (file: NewAttachment) => void
  /** A chip's ✕ before Send: the file leaves the conversation. */
  detach: (number: number) => void
  /**
   * A sent file's control: takes it out of later Sends, or puts it back. Putting one back that
   * would take the files that still go past 40 MB is refused, with the refusal; null when done.
   */
  setGoes: (number: number, goes: boolean) => Refusal | null
  /** What `takeFile` reads of the conversation: the next message's files, and the size of every file that still goes. */
  takeContext: () => Omit<TakeContext, 'pdf'>
}

/** Every file of the conversation that will go with the next Send: the earlier messages' that still go, then the field's. */
export function goingFiles(state: ConversationState): Attachment[] {
  const earlier = state.entries.flatMap((entry) => (entry.kind === 'message' ? entry.files.filter(({ goes }) => goes) : []))
  return [...earlier, ...state.attached]
}

/** Every file the conversation holds, gone or going. */
const allFiles = (state: ConversationState) => [
  ...state.entries.flatMap((entry) => (entry.kind === 'message' ? entry.files : [])),
  ...state.attached,
]

/** A message's files that still go, as an adapter takes them: number, kind and bytes. */
const filesOut = (files: readonly Attachment[]): FileOut[] =>
  files.filter(({ goes }) => goes).map(({ number, kind, blob }) => ({ number, kind, blob }))

/** A message as a turn: its text, and its files that still go. */
const turnOf = (message: Pick<Message, 'text' | 'files'>): Turn => {
  const files = filesOut(message.files)
  return files.length > 0 ? { role: 'user', text: message.text, files } : { role: 'user', text: message.text }
}

/**
 * The earlier messages and answers, as their text, exactly as the list shows them (section 8,
 * What a Send carries): stopped and cut-short answers included, an answer with no text left
 * out. Older listings never go: only the text, and each message's files that still go.
 */
export function turnsOf(entries: readonly Entry[]): Turn[] {
  return entries.flatMap((entry): Turn[] => {
    if (entry.kind === 'message') return [turnOf(entry)]
    return entry.text ? [{ role: 'assistant', text: entry.text }] : []
  })
}

/**
 * One conversation. `parts` are the proposal parts this build reads (`PROPOSAL_PARTS`): with
 * both off no answer holds a proposal, so no repair turn is ever made.
 */
export function createConversation(
  now: () => number = Date.now,
  parts: ProposalParts = PROPOSAL_PARTS,
  urls: ObjectUrls | null = pageUrls(),
): Conversation {
  let state: ConversationState = { entries: [], busy: false, draft: '', attached: [] }
  const listeners = new Set<() => void>()
  let nextId = 1
  let nextFile = 1
  /** The request in flight, and the conversation it belongs to (New chat and `end` start another). */
  let flight: AbortController | null = null
  let generation = 0

  /** Files leaving the conversation: their thumbnails' object URLs are revoked. */
  const forget = (files: readonly Attachment[]) => {
    for (const { url } of files) if (url !== null) urls?.revoke(url)
  }

  const set = (next: Partial<ConversationState>) => {
    state = { ...state, ...next }
    for (const listener of [...listeners]) listener()
  }
  const update = (id: number, change: (answer: Answer) => Partial<Answer>) =>
    set({
      entries: state.entries.map((entry) => (entry.kind === 'answer' && entry.id === id ? { ...entry, ...change(entry) } : entry)),
    })

  /** Asks with `before` as the conversation, `message` as the new message, into a new answer. */
  const run = (before: readonly Entry[], sending: Omit<Message, 'went'>, withThis: SendWith) => {
    const conversation = turnsOf(before)
    const own = turnOf(sending)
    // What this Send carries, each file once, as it is now: "Sent with this" keeps it.
    const byNumber = new Map([...allFiles(state), ...sending.files].map((file) => [file.number, file]))
    const went = [...conversation, own].flatMap(({ files }) =>
      (files ?? []).flatMap(({ number }) => {
        const file = byNumber.get(number)
        return file ? [{ number, name: file.name, kind: file.kind, size: file.size }] : []
      }),
    )
    const message: Message = { ...sending, went }
    const answer: Answer = {
      kind: 'answer',
      id: nextId++,
      text: '',
      state: 'waiting',
      failure: null,
      quietSince: now(),
      check: null,
      repair: null,
      inserted: null,
      applied: null,
      pictures: went.some(({ kind }) => isPicture(kind)),
    }
    const controller = new AbortController()
    flight = controller
    const mine = generation
    set({ entries: [...before, message, answer], busy: true })

    const carried: Carried = {
      model: withThis.model,
      instructions: withThis.instructions,
      guide: withThis.guide,
      conversation,
      listing: withThis.sent.listing,
      message: message.text,
      ...(own.files ? { files: own.files } : {}),
    }
    const live = () => mine === generation
    void ask(withThis.request, withThis.target, carried, controller.signal, (text) => {
      if (live()) update(answer.id, () => ({ text, state: 'arriving', quietSince: now() }))
    }).then((outcome) => {
      if (!live()) return
      const failure = outcome.kind === 'failed' ? outcome.failure : null
      update(answer.id, () => ({ text: outcome.text, state: outcome.kind, failure }))
      const repair =
        outcome.kind === 'answer' && !controller.signal.aborted
          ? repairOf(outcome.text, message.sent.map, withThis.check(), withThis.words, parts)
          : null
      if (repair) {
        // The repair turn: what the Send carried, the first answer, then the proposal as the
        // engine read it. Same host, same signal; its answer is never checked for another.
        update(answer.id, () => ({ repair: { kind: 'fixing', lines: repair.lines }, quietSince: now() }))
        // The message keeps its files: they go again with the repair turn.
        const again: Carried = {
          model: carried.model,
          instructions: carried.instructions,
          guide: carried.guide,
          conversation: [...carried.conversation, own, { role: 'assistant', text: outcome.text }],
          // The one listing goes with the repair's message, the last.
          listing: carried.listing,
          message: repair.message,
        }
        void ask(withThis.request, withThis.target, again, controller.signal, () => {
          if (live()) update(answer.id, () => ({ quietSince: now() }))
        }).then((second) => {
          if (!live()) return
          if (flight === controller) flight = null
          update(answer.id, (): Partial<Answer> => {
            switch (second.kind) {
              case 'answer':
                return { text: second.text, repair: { kind: 'replaced' } }
              case 'failed':
                return { repair: { kind: 'failed', failure: second.failure } }
              default:
                return { repair: { kind: second.kind } }
            }
          })
          set({ busy: false })
        })
        return
      }
      if (flight === controller) flight = null
      set({ busy: false })
    })
  }

  return {
    state: () => state,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    setDraft: (draft) => set({ draft }),
    send: (text, withThis) => {
      if (state.busy || !text.trim()) return
      // The field's files go with the message, and stay with it in the list.
      const files = state.attached
      state = { ...state, attached: [] }
      run(state.entries, { kind: 'message', id: nextId++, text, sent: withThis.sent, files }, withThis)
    },
    retry: (withThis) => {
      const { entries } = state
      const last = entries.at(-1)
      const message = entries.at(-2)
      if (state.busy || last?.kind !== 'answer' || message?.kind !== 'message') return
      // The same message, with the sheet as it is now; what failed is replaced.
      run(entries.slice(0, -2), { ...message, sent: withThis.sent }, withThis)
    },
    checkKey: (answerId, request, target) => {
      if (state.busy) return
      const controller = new AbortController()
      flight = controller
      const mine = generation
      update(answerId, () => ({ check: { kind: 'checking' } }))
      set({ busy: true })
      void listModels(request, target, controller.signal).then((found) => {
        if (mine !== generation) return
        if (flight === controller) flight = null
        const check: AnswerCheck =
          found.kind === 'models'
            ? { kind: 'accepted' }
            : found.failure.kind === 'nothing'
              ? { kind: 'nothing' }
              : found.failure.kind === 'refusedKey'
                ? { kind: 'refused', said: found.failure.said }
                : { kind: 'other', said: found.failure.said }
        update(answerId, () => ({ check }))
        set({ busy: false })
      })
    },
    setInserted: (answerId, inserted) => update(answerId, () => ({ inserted })),
    // A change not written this time keeps where it was applied before.
    setApplied: (answerId, applied) =>
      update(answerId, (answer) => ({ applied: applied.map((record, index) => record ?? answer.applied?.[index] ?? null) })),
    stop: () => flight?.abort(),
    clear: () => {
      flight?.abort()
      flight = null
      generation++
      // A new conversation: its files are gone, and numbering starts again.
      forget(allFiles(state))
      nextFile = 1
      set({ entries: [], busy: false, attached: [] })
    },
    end: () => {
      flight?.abort()
      flight = null
      generation++
      forget(allFiles(state))
      nextFile = 1
      state = { entries: [], busy: false, draft: '', attached: [] }
      for (const listener of [...listeners]) listener()
    },
    attach: ({ name, kind, blob }) => {
      const url = urls && isPicture(kind) ? urls.create(blob) : null
      set({ attached: [...state.attached, { number: nextFile++, name, kind, size: blob.size, blob, url, goes: true }] })
    },
    detach: (number) => {
      const leaving = state.attached.filter((file) => file.number === number)
      if (leaving.length === 0) return
      forget(leaving)
      set({ attached: state.attached.filter((file) => file.number !== number) })
    },
    setGoes: (number, goes) => {
      const file = allFiles(state).find((one) => one.number === number && !state.attached.includes(one))
      if (!file || file.goes === goes) return null
      if (goes) {
        const now = goingFiles(state).reduce((total, { size }) => total + size, 0)
        if (now + file.size > CONVERSATION_MOST) {
          return { kind: 'conversationFull', name: file.name, size: file.size, most: CONVERSATION_MOST, now }
        }
      }
      set({
        entries: state.entries.map((entry) =>
          entry.kind === 'message' && entry.files.includes(file)
            ? { ...entry, files: entry.files.map((one) => (one === file ? { ...one, goes } : one)) }
            : entry,
        ),
      })
      return null
    },
    takeContext: () => ({
      message: state.attached.length,
      conversation: goingFiles(state).reduce((total, { size }) => total + size, 0),
    }),
  }
}
