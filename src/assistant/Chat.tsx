import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ClipboardEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { useWords, type Words } from '../text/words.ts'
import { ACCEPT, attachFiles, sentName, type FileLike, type Refusal } from './attachments.ts'
import { onScreenKeyboard } from '../canvas/keyboard.ts'
import type { Device, DropTo } from './AssistantTab.tsx'
import { goingFiles, type Answer, type Attachment, type Conversation, type Entry, type SendWith, type SentFile, type SentWith } from './conversation.ts'
import { failureLines, QUIET_MS } from './answerWords.ts'
import { AnswerText } from './AnswerText.tsx'
import type { AppliedChange } from './check.ts'
import { ProposalCard } from './ProposalCard.tsx'
import { fencedBlocks, isProposal, newElementsOf, PROPOSAL_PARTS, readProposal } from './proposal.ts'
import { chipOf, type Chip } from './chips.ts'
import { withDrift } from './drift.ts'
import { useHostGate } from './hostGate.tsx'
import { instructionsFor } from './instructions.ts'
import guide from '../../docs/math-guide.md?text'
import type { AssistantRequest } from './ports.ts'
import type { SetupKeeper, Setup } from './setup.ts'
import { hostOfSetup, pdfOf, targetOf, type AssistantSheet, type JumpTarget, type SheetNow } from './sheet.ts'

/**
 * The conversation in the Math assistant's tab (docs/spec-v1.md section 8, Math assistant,
 * The conversation; section 13's words): the list over the field, "Goes with your message"
 * above it, New chat and the key button in its header. Its state is the `Conversation`'s,
 * held above the tab, so this component can be removed and drawn again at any time.
 *
 * Every request goes through the host gate first. The field is a `<textarea>`: it takes
 * focus, so it leaves the open line; the chat's buttons never take it, and a Send from one
 * leaves the open line first. An answer is drawn in the small Markdown (`AnswerText`), its
 * references as chips read against its own Send's map; under each message, "Sent with this".
 */
export interface ChatProps {
  conversation: Conversation
  sheet: AssistantSheet
  setup: Setup
  keeper: SetupKeeper
  request: AssistantRequest
  /** The key button: opens the setup card, or closes it. */
  onKey: () => void
  /** The setup card, in the field's place: opened by the key button, or after Remove. */
  composer?: ReactNode
  /**
   * Where the tab's drop goes (section 8, Attachments), which the chat fills while it is drawn;
   * null with attachments off: no paperclip, no picture taken by a paste, no chips.
   */
  dropTo?: DropTo | null
  /** What the plugin runs on (`AssistantTabProps.device`); unset, a computer. */
  device?: Device
}

/** The one name every photo taken with an iPhone's or an iPad's camera arrives under. */
const CAMERA_FILE = 'image.jpg'

/** A chat button: never takes the keyboard, so a line stays open under it. */
const keep = (event: MouseEvent) => event.preventDefault()

/** A refusal in the language shown (section 13, Math assistant: Attachments). */
function refusalWords(refusal: Refusal, w: Words['assistant']['files'], host: string): string {
  switch (refusal.kind) {
    case 'type':
      return w.notType(refusal.name)
    case 'noPdf':
      return w.noPdf(host)
    case 'tooMany':
      return w.tooMany(refusal.most)
    case 'tooBig':
      return w.tooBig(refusal.name, refusal.size, refusal.most, refusal.picture)
    case 'conversationFull':
      return w.conversationFull(refusal.name, refusal.size, refusal.most, refusal.now)
    case 'unreadable':
      return w.unreadable(refusal.name)
  }
}

export function Chat({ conversation, sheet, setup, keeper, request, onKey, composer, dropTo = null, device = 'desktop' }: ChatProps) {
  const words = useWords()
  const w = words.assistant
  const state = useSyncExternalStore(conversation.subscribe, conversation.state)
  const { entries, busy, draft, attached } = state
  // The sheet as it is now, for "Goes with your message": made again only when it may differ.
  const now = useSyncExternalStore(sheet.subscribe, sheet.now)
  const [opened, setOpened] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const mobile = device !== 'desktop'
  const returnAddsLine = useOnScreenKeyboard(mobile)
  useLineBreakAlone(field, returnAddsLine, conversation.setDraft)
  useGrowingField(field, device === 'phone' && !composer, draft)
  const gate = useHostGate(keeper.confirmHost)
  const host = hostOfSetup(setup)

  // Attachments (section 8, Attachments): the paperclip's hidden input, the refusals of the last
  // files given, and the picture shown larger, by its number.
  const attachments = dropTo !== null
  const picker = useRef<HTMLInputElement>(null)
  const [refused, setRefused] = useState<readonly string[]>([])
  const [viewing, setViewing] = useState<number | null>(null)
  const attach = (files: readonly FileLike[]) => {
    if (files.length === 0) return
    const named = mobile ? files.map((file) => (file.name === CAMERA_FILE ? renamed(file, w.files.camera) : file)) : files
    void attachFiles(named, { context: conversation.takeContext, attach: conversation.attach }, pdfOf(setup)).then((refusals) =>
      setRefused(refusals.map((refusal) => refusalWords(refusal, w.files, host))),
    )
  }
  // The tab's drop comes here while the chat is drawn.
  useEffect(() => {
    if (!dropTo) return
    dropTo(attach)
    return () => dropTo(null)
  })
  /**
   * Ctrl+V in the field (section 8, Three ways in): a picture with no plain text is attached as
   * "Pasted picture"; plain text pastes as text, and a PDF is never attached by a paste.
   */
  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const data = event.clipboardData
    if (Array.from(data.types).includes('text/plain')) return
    const pictures = Array.from(data.files).filter(({ type }) => type.startsWith('image/'))
    if (pictures.length === 0) return
    event.preventDefault()
    attach(pictures.map((file) => renamed(file, w.files.pasted)))
  }
  const going = goingFiles(state)
  const files = going.length > 0 ? { count: going.length, size: going.reduce((total, { size }) => total + size, 0) } : null
  const viewed =
    viewing === null
      ? null
      : ([...entries.flatMap((entry) => (entry.kind === 'message' ? entry.files : [])), ...attached].find(({ number }) => number === viewing) ?? null)
  /** A sent file's control: out of later Sends, or back in, unless that passes the 40 MB. */
  const setGoes = (file: Attachment) => {
    const refusal = conversation.setGoes(file.number, !file.goes)
    setRefused(refusal ? [refusalWords(refusal, w.files, host)] : [])
  }
  const fileChips = (list: readonly Attachment[], sent: boolean) =>
    list.length > 0 && (
      <div className="assistant-chat__files">
        {list.map((file) => (
          <FileChip
            key={file.number}
            file={file}
            viewing={viewing === file.number}
            onView={() => setViewing(viewing === file.number ? null : file.number)}
            onRemove={sent ? undefined : () => conversation.detach(file.number)}
            onGoes={sent ? () => setGoes(file) : undefined}
          />
        ))}
      </div>
    )

  /**
   * The sheet at this moment, as a Send after `before` carries it, with the rows for the labels of
   * `before` that drifted; null after saying it is too long.
   */
  const sentNow = (before: readonly Entry[]): SentWith | null => {
    const listing = withDrift(sheet.now().listing, before, words)
    if (listing.kind === 'tooLong') {
      setRefusal(listing.message)
      return null
    }
    setRefusal(null)
    return listing.kind === 'empty'
      ? { counts: null, listing: null, map: null }
      : { counts: listing.counts, listing: listing.text, map: listing.map }
  }
  const withThis = (sent: SentWith): SendWith => ({
    request,
    target: targetOf(setup),
    model: setup.model,
    // The Files section goes only while this build takes files (section 8, Attachments); the line
    // pointing at the guide's Formulas tab goes in every build since 0.12.0 (#391).
    instructions: instructionsFor(PROPOSAL_PARTS, attachments, true),
    guide,
    sent,
    // The repair turn checks the proposal as the card does: against the sheet when the answer ends.
    check: () => sheet.now().check,
    words,
  })

  const send = (text: string, fromButton: boolean) => {
    if (busy || !text.trim()) return
    if (fromButton) sheet.leaveLine()
    if (!sentNow(conversation.state().entries)) return
    gate.ask('send', setup, () => {
      // Read again: the sheet as it is when the request goes.
      const sent = sentNow(conversation.state().entries)
      if (!sent) return
      conversation.send(text, withThis(sent))
      if (!fromButton) conversation.setDraft('')
      setRefused([])
    }, goingFiles(conversation.state()).length)
  }
  const retry = () => {
    sheet.leaveLine()
    // The message asked again and what failed aren't the conversation before it.
    const before = () => conversation.state().entries.slice(0, -2)
    if (!sentNow(before())) return
    // Try again carries the earlier files that still go, the failed message's among them; not the field's.
    gate.ask(
      'send',
      setup,
      () => {
        const sent = sentNow(before())
        if (sent) conversation.retry(withThis(sent))
      },
      goingFiles({ ...conversation.state(), attached: [] }).length,
    )
  }
  /**
   * The fourth suggested question (section 8, Proposals): its words go in the field, without
   * the "…", for the user to finish, and nothing is sent. The field takes the keyboard, which
   * leaves the open line as any panel field does.
   */
  const startDraft = () => fill(`${w.suggestedDraft.replace(/…$/, '')} `)
  /** Puts `text` in the field, sends nothing, and gives the field the keyboard with the caret at its end. */
  const fill = (text: string) => {
    conversation.setDraft(text)
    window.requestAnimationFrame(() => {
      field.current?.focus()
      field.current?.setSelectionRange(text.length, text.length)
    })
  }
  // "Turn this into a sheet" (section 8, Attachments): while a file is attached and the field is
  // empty, in a build with new math elements.
  const ready = attachments && PROPOSAL_PARTS.elements && attached.length > 0 && !draft.trim()
  const checkKey = (answer: Answer) =>
    gate.ask('check', setup, () => conversation.checkKey(answer.id, request, targetOf(setup)))

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      conversation.stop()
    } else if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && !returnAddsLine) {
      event.preventDefault()
      send(draft, false)
    }
  }

  const last = entries.at(-1)
  const list = useNewestInView(entries)
  return (
    <div className="assistant-chat">
      <div className="assistant-chat__header">
        <button
          type="button"
          className="assistant-card__button"
          tabIndex={-1}
          onMouseDown={keep}
          disabled={entries.length === 0}
          onClick={() => {
            conversation.clear()
            setRefusal(null)
            setRefused([])
          }}
        >
          {w.newChat}
        </button>
        <button type="button" className="assistant-card__button is-eye" tabIndex={-1} onMouseDown={keep} aria-label={w.keyButton} title={w.keyButton} onClick={onKey}>
          <KeyIcon />
        </button>
      </div>

      <div ref={list} className="assistant-chat__list" data-testid="assistant-list">
        {entries.length === 0 ? (
          <div className="assistant-chat__empty">
            <p>{w.emptyAbout}</p>
            <p>{w.emptySaved}</p>
            <div className="assistant-chat__suggested">
              {w.suggested.map((question) => (
                <button
                  key={question}
                  type="button"
                  className="assistant-card__button"
                  tabIndex={-1}
                  onMouseDown={keep}
                  disabled={busy}
                  onClick={() => send(question, true)}
                >
                  {question}
                </button>
              ))}
              {PROPOSAL_PARTS.elements && (
                <button type="button" className="assistant-card__button" tabIndex={-1} onMouseDown={keep} disabled={busy} onClick={startDraft}>
                  {w.suggestedDraft}
                </button>
              )}
            </div>
          </div>
        ) : (
          entries.map((entry, index) => {
            if (entry.kind === 'message') {
              return (
                <div key={entry.id} className="assistant-chat__sent-message">
                  <p className="assistant-chat__message" data-testid="assistant-message">
                    {entry.text}
                  </p>
                  {fileChips(entry.files, true)}
                  <SentWithView sent={entry.sent} files={entry.went} />
                </div>
              )
            }
            // An answer's labels are read against the map of the Send it answers.
            const message = entries[index - 1]
            return (
              <AnswerView
                key={entry.id}
                answer={entry}
                sent={message?.kind === 'message' ? message.sent : null}
                went={message?.kind === 'message' ? message.went : []}
                now={now}
                onJump={sheet.jump}
                setup={setup}
                last={entry === last}
                busy={busy}
                onRetry={retry}
                onCheckKey={() => checkKey(entry)}
                sheet={sheet}
                conversation={conversation}
              />
            )
          })
        )}
      </div>

      {viewed?.url && (
        // The picture larger, inside the tab, from memory; a press puts it away.
        <button
          type="button"
          className="assistant-chat__view"
          data-testid="assistant-view"
          tabIndex={-1}
          onMouseDown={keep}
          aria-label={w.files.chip(viewed.number, viewed.name, viewed.size)}
          onClick={() => setViewing(null)}
        >
          <img src={viewed.url} alt="" />
        </button>
      )}

      {gate.prompt}
      {refusal && (
        <p className="assistant-card__problem" role="alert">
          {refusal}
        </p>
      )}

      {composer ?? (
        <>
          <div className="assistant-chat__goes">
            <button type="button" className="assistant-card__link" tabIndex={-1} onMouseDown={keep} aria-expanded={opened} onClick={() => setOpened(!opened)}>
              {now.listing.kind === 'listing'
                ? w.goesWith(now.listing.counts.elements, now.listing.counts.lines, now.listing.counts.texts, host, files)
                : now.listing.kind === 'empty'
                  ? w.goesWithEmpty(host, files)
                  : now.listing.message}
            </button>
            {opened && (
              <div className="assistant-chat__goes-list">
                {now.elements.length > 0 && (
                  <ul>
                    {now.elements.map(({ name, lines }, index) => (
                      <li key={index}>{w.goesElement(name, lines)}</li>
                    ))}
                  </ul>
                )}
                <p>{w.goesNote}</p>
              </div>
            )}
          </div>

          {attachments && fileChips(attached, false)}
          {ready && (
            <div className="assistant-chat__ready">
              <button type="button" className="assistant-card__button" tabIndex={-1} onMouseDown={keep} onClick={() => fill(w.files.ready)}>
                {w.files.ready}
              </button>
            </div>
          )}
          {refused.map((line, index) => (
            <p key={index} className="assistant-card__problem" role={index === 0 ? 'alert' : undefined}>
              {line}
            </p>
          ))}
          <div className="assistant-chat__compose">
            <textarea
              ref={field}
              className="assistant-chat__field"
              aria-label={w.placeholder}
              placeholder={w.placeholder}
              rows={device === 'phone' ? 1 : 3}
              enterKeyHint={mobile ? 'enter' : undefined}
              value={draft}
              spellCheck
              onChange={(event) => conversation.setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              onPaste={attachments ? onPaste : undefined}
            />
            {attachments && (
              <>
                {/* The paperclip's own Open dialog: the five types, one file or several (section 14, 0.10.0). */}
                <input
                  ref={picker}
                  type="file"
                  accept={ACCEPT}
                  multiple
                  hidden
                  tabIndex={-1}
                  data-testid="assistant-picker"
                  onChange={(event) => {
                    const input = event.currentTarget
                    const picked = Array.from(input.files ?? [])
                    // Emptied, so picking the same file again is a change.
                    input.value = ''
                    attach(picked)
                  }}
                />
                <button
                  type="button"
                  className="assistant-card__button is-eye"
                  tabIndex={-1}
                  onMouseDown={keep}
                  aria-label={w.files.attach}
                  title={w.files.attach}
                  onClick={() => picker.current?.click()}
                >
                  <PaperclipIcon />
                </button>
              </>
            )}
            {busy ? (
              <button type="button" className="assistant-card__button" tabIndex={-1} onMouseDown={keep} onClick={() => conversation.stop()}>
                {w.stop}
              </button>
            ) : (
              <button
                type="button"
                className="assistant-card__button is-primary"
                tabIndex={-1}
                onMouseDown={keep}
                disabled={!draft.trim() || gate.asking}
                onClick={() => send(draft, false)}
              >
                {w.send}
              </button>
            )}
          </div>
          <p className="assistant-chat__hint">{returnAddsLine ? w.fieldHintMobile : w.fieldHint}</p>
        </>
      )}
    </div>
  )
}

/**
 * Keeps the newest message in view where the list scrolls by itself, on a phone's bottom sheet
 * (section 8, On a phone, 0.15.0): as an answer arrives and as the sheet changes its height,
 * unless the reader has scrolled back; a new message shows either way. In the computer's panel
 * the tab scrolls as one, the list has nothing to scroll, and this does nothing.
 */
function useNewestInView(entries: readonly Entry[]) {
  const list = useRef<HTMLDivElement>(null)
  const following = useRef(true)
  const count = useRef(entries.length)
  useLayoutEffect(() => {
    const box = list.current
    if (!box) return
    // A new height moves the list by itself: the observer below answers it, not the reader.
    let height = box.clientHeight
    const onScroll = () => {
      if (box.clientHeight !== height) return
      following.current = box.scrollHeight - box.scrollTop - box.clientHeight < NEWEST_NEAR
    }
    box.addEventListener('scroll', onScroll, { passive: true })
    const Observer = box.ownerDocument.defaultView?.ResizeObserver
    const observer = Observer && new Observer(() => {
      height = box.clientHeight
      toNewest(box, following.current && count.current > 0)
    })
    observer?.observe(box)
    return () => {
      box.removeEventListener('scroll', onScroll)
      observer?.disconnect()
    }
  }, [])
  useLayoutEffect(() => {
    if (entries.length !== count.current) following.current = true
    count.current = entries.length
    if (list.current) toNewest(list.current, following.current && entries.length > 0)
  }, [entries])
  return list
}

/** `file` under another name, its bytes as they are. */
const renamed = (file: FileLike, name: string): FileLike => ({
  name,
  type: file.type,
  size: file.size,
  arrayBuffer: () => file.arrayBuffer(),
})

/**
 * Whether Return adds a line (section 8, The conversation, 0.15.0): on a phone or a tablet while
 * Obsidian reports an on-screen keyboard. With a hardware keyboard, Enter sends as on a computer.
 */
function useOnScreenKeyboard(mobile: boolean): boolean {
  const [up, setUp] = useState(false)
  useEffect(() => (mobile ? onScreenKeyboard(window, setUp) : undefined), [mobile])
  return mobile && up
}

/**
 * Android's Return may reach the field only as `beforeinput` `insertLineBreak`, with no Enter key:
 * the field adds that line itself. After an Enter key the browser adds it, and this leaves it alone.
 */
function useLineBreakAlone(field: RefObject<HTMLTextAreaElement | null>, on: boolean, setDraft: (text: string) => void) {
  useEffect(() => {
    if (!on) return
    let enter = false
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.target === field.current) enter = event.type === 'keydown' && event.key === 'Enter'
    }
    const onBeforeInput = (event: InputEvent) => {
      const box = field.current
      if (!box || event.target !== box || event.inputType !== 'insertLineBreak' || enter) return
      event.preventDefault()
      box.setRangeText('\n', box.selectionStart, box.selectionEnd, 'end')
      setDraft(box.value)
      if (box.selectionEnd === box.value.length) box.scrollTop = box.scrollHeight
    }
    // On the window: the field goes and comes back with the setup card, and is found as it is now.
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('keyup', onKey, true)
    window.addEventListener('beforeinput', onBeforeInput, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('keyup', onKey, true)
      window.removeEventListener('beforeinput', onBeforeInput, true)
    }
  }, [field, on, setDraft])
}

/**
 * On a phone the field is as tall as what it holds, from one row to the six its CSS stops at
 * (section 8, On a phone, 0.15.0), by its own `scrollHeight`: older iOS has no `field-sizing`.
 * Its row keeps its height while the field is measured, so the list above never moves for it.
 */
function useGrowingField(field: RefObject<HTMLTextAreaElement | null>, on: boolean, draft: string) {
  useLayoutEffect(() => {
    if (!on) return
    const fit = () => {
      const box = field.current
      const row = box?.parentElement
      if (!box || !row) return
      const { scrollTop } = box
      row.style.height = `${row.offsetHeight}px`
      box.style.removeProperty('height')
      box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`
      row.style.removeProperty('height')
      box.scrollTop = box.selectionEnd === box.value.length ? box.scrollHeight : scrollTop
    }
    fit()
    // Turned on its side, the phone wraps the text elsewhere.
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [field, on, draft])
}

/** How near its end (px) the list still counts as following the newest message. */
const NEWEST_NEAR = 24

function toNewest(list: HTMLElement, follow: boolean): void {
  if (follow && list.scrollHeight > list.clientHeight) list.scrollTop = list.scrollHeight
}

/** Re-draws once `at` has passed, so the waiting line's hint shows by itself. Nothing else happens then. */
function usePassed(at: number | null): boolean {
  const [passed, setPassed] = useState<number | null>(null)
  useEffect(() => {
    if (at === null) return
    const timer = window.setTimeout(() => setPassed(at), Math.max(0, at - Date.now()))
    return () => window.clearTimeout(timer)
  }, [at])
  return at !== null && passed === at
}

interface AnswerViewProps {
  answer: Answer
  /** What went with the message this answers: its map names the chips. */
  sent: SentWith | null
  /** Every file that message's Send carried: a proposal's card names them. */
  went: readonly SentFile[]
  now: SheetNow
  onJump: (to: JumpTarget) => void
  setup: Setup
  /** Only the last answer has Try again: it asks the last message again. */
  last: boolean
  busy: boolean
  onRetry: () => void
  onCheckKey: () => void
  sheet: AssistantSheet
  conversation: Conversation
}

function AnswerView({ answer, sent, went, now, onJump, setup, last, busy, onRetry, onCheckKey, sheet, conversation }: AnswerViewProps) {
  const words = useWords()
  const w = words.assistant
  const host = hostOfSetup(setup)
  const arriving = answer.state === 'waiting' || answer.state === 'arriving'
  const quiet = usePassed(arriving ? answer.quietSince + QUIET_MS : null)
  const failed = answer.state === 'failed' && answer.failure
  const online = navigator.onLine
  const { repair } = answer
  const fixing = repair?.kind === 'fixing'
  const quietRepair = usePassed(fixing ? answer.quietSince + QUIET_MS : null)
  // A repair turn that failed keeps the first answer, and says so in section 13's words, with no
  // Try again of its own; one that was stopped says nothing more.
  const lines = failed
    ? failureLines(answer, setup, w, online)
    : repair?.kind === 'failed'
      ? failureLines({ ...answer, failure: repair.failure, check: null }, setup, w, online)
      : repair?.kind === 'cut'
        ? [w.cutShort]
        : []
  // "You're offline." has Try again only: the device already said why.
  const canCheck = failed && online && answer.failure?.kind === 'nothing' && answer.check === null
  const canRetry = last && (answer.state === 'failed' || answer.state === 'cut')
  return (
    <div className="assistant-chat__answer" data-testid="assistant-answer" data-state={answer.state} data-repair={repair?.kind}>
      {answer.text && (
        <AnswerBody
          answer={answer}
          arriving={arriving}
          sent={sent}
          went={went}
          now={now}
          sheet={sheet}
          // Insert waits while the answer is being repaired: the second answer may replace it.
          onInserted={fixing ? undefined : (ids) => conversation.setInserted(answer.id, ids)}
          // Apply waits as Insert does.
          onApplied={fixing ? undefined : (applied) => conversation.setApplied(answer.id, applied)}
          onJump={onJump}
          reference={(label) => <ChipView label={label} chip={chipOf(sent?.map ?? null, label, now, words)} onJump={onJump} />}
        />
      )}
      {arriving && (
        <p className="assistant-chat__status" role="status">
          {answer.state === 'waiting' && w.reading} {quiet && w.stillWaiting(host)}
        </p>
      )}
      {fixing && (
        <p className="assistant-chat__status" role="status">
          {w.proposal.fixing(repair.lines)} {quietRepair && w.stillWaiting(host)}
        </p>
      )}
      {answer.state === 'stopped' && <p className="assistant-chat__status">{w.stopped}</p>}
      {answer.state === 'cut' && <p className="assistant-chat__status">{w.cutShort}</p>}
      {lines.map((line, index) => (
        <p key={index} className="assistant-card__problem" role={index === 0 ? 'alert' : undefined}>
          {line}
        </p>
      ))}
      {(canCheck || canRetry) && (
        <div className="assistant-card__actions">
          {canCheck && (
            <button type="button" className="assistant-card__button" tabIndex={-1} onMouseDown={keep} disabled={busy} onClick={onCheckKey}>
              {w.checkKey}
            </button>
          )}
          {canRetry && (
            <button type="button" className="assistant-card__button" tabIndex={-1} onMouseDown={keep} disabled={busy} onClick={onRetry}>
              {w.tryAgain}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * An answer's text (section 8, Proposals, While it arrives): as it is written, its marked blocks
 * are plain source under their mark; once it has ended and holds a proposal, the blocks fold into
 * one card where the first of them stood, the prose before and after kept. A stopped or cut-short
 * answer never becomes a card: its blocks stay suggested lines, with Copy.
 */
function AnswerBody({
  answer,
  arriving,
  sent,
  went,
  now,
  sheet,
  onInserted,
  onApplied,
  onJump,
  reference,
}: {
  answer: Answer
  arriving: boolean
  sent: SentWith | null
  went: readonly SentFile[]
  now: SheetNow
  sheet: AssistantSheet
  /** Insert wrote these anchors; absent, Insert is dimmed. */
  onInserted?: (anchorIds: readonly string[]) => void
  /** Apply wrote line changes: where each landed, by the change's index; absent, Apply is dimmed. */
  onApplied?: (applied: readonly (AppliedChange | null)[]) => void
  /** Show on sheet under an applied change: the chip's jump. */
  onJump: (to: JumpTarget) => void
  reference: (label: string) => ReactNode
}) {
  const map = sent?.map ?? null
  const ended = answer.state === 'answer'
  const marked = useMemo(
    () => (arriving ? fencedBlocks(answer.text, PROPOSAL_PARTS).map(({ mark }) => mark !== null) : undefined),
    [answer.text, arriving],
  )
  const proposal = useMemo(() => (ended ? readProposal(answer.text, map) : null), [answer.text, ended, map])
  const live = useMemo(() => new Set(now.scene.anchors.map(({ id }) => id)), [now.scene])
  if (!proposal || !isProposal(proposal)) {
    return <AnswerText text={answer.text} arriving={arriving} reference={reference} marked={marked} />
  }
  return (
    <>
      {proposal.before && <AnswerText text={proposal.before} arriving={false} reference={reference} />}
      <ProposalCard
        proposal={proposal}
        files={[...new Set(went.map(({ name }) => name))]}
        sheet={now.check}
        names={now.names}
        inserted={answer.inserted}
        live={live}
        onInsert={onInserted && (() => void sheet.insert(newElementsOf(proposal.elements)).then((ids) => ids.length > 0 && onInserted(ids)))}
        onShow={sheet.show}
        applied={answer.applied}
        onApply={
          onApplied &&
          ((indexes) => {
            const written = sheet.apply(indexes.map((index) => proposal.changes[index]))
            const applied = proposal.changes.map((_, index) => written[indexes.indexOf(index)] ?? null)
            if (applied.some((record) => record !== null)) onApplied(applied)
          })
        }
        onJump={(id, line) => onJump({ id, line })}
      />
      {proposal.after && <AnswerText text={proposal.after} arriving={false} reference={reference} />}
    </>
  )
}

/**
 * A reference (section 8, An answer): a chip that jumps, one that says its line changed and
 * jumps to its element, one struck through that does nothing, or the label as written. A press
 * is the Problems row's jump: it never opens a line and never takes the keyboard.
 */
function ChipView({ label, chip, onJump }: { label: string; chip: Chip | null; onJump: (to: JumpTarget) => void }) {
  if (!chip) return <>[{label}]</>
  const to = chip.to
  if (!to) {
    return (
      <s className="assistant-chip is-gone" data-chip={label}>
        {chip.name}
      </s>
    )
  }
  return (
    <button type="button" className="assistant-chip" data-chip={label} data-state={chip.state} tabIndex={-1} onMouseDown={keep} onClick={() => onJump(to)}>
      {chip.name}
    </button>
  )
}

/**
 * "Sent with this" under a sent message (section 8, An answer): its counts, and pressed, the
 * listing exactly as it was sent, read-only, with its heading and its last line. An empty sheet
 * carried none, so there is nothing to open.
 */
function SentWithView({ sent, files }: { sent: SentWith; files: readonly SentFile[] }) {
  const w = useWords().assistant
  const [open, setOpen] = useState(false)
  const going = files.length > 0 ? { count: files.length, size: files.reduce((total, { size }) => total + size, 0) } : null
  const listed = sent.counts && sent.listing !== null ? { counts: sent.counts, listing: sent.listing } : null
  // An empty sheet with no file carried nothing to open.
  if (!listed && !going) return <p className="assistant-chat__sent">{w.sentWithEmpty}</p>
  return (
    <div className="assistant-chat__sent">
      <button type="button" className="assistant-card__link" tabIndex={-1} onMouseDown={keep} aria-expanded={open} onClick={() => setOpen(!open)}>
        {listed ? w.sentWith(listed.counts.elements, listed.counts.lines, listed.counts.texts, going) : w.sentWithEmptyFiles(going ?? { count: 0, size: 0 })}
      </button>
      {open && (
        <div className="assistant-chat__listing" role="region" aria-label={w.sentHeading}>
          {listed && (
            <>
              <p className="assistant-chat__listing-heading">{w.sentHeading}</p>
              <pre className="assistant-chat__listing-text" data-testid="assistant-sent-listing">
                {listed.listing}
              </pre>
            </>
          )}
          {going && (
            <ul className="assistant-chat__sent-files" data-testid="assistant-sent-files">
              {files.map(({ number, name, kind, size }) => (
                <li key={number}>{w.files.sentAs(name, size, sentName(number, kind))}</li>
              ))}
            </ul>
          )}
          <p className="assistant-chat__listing-last">{w.sentLast}</p>
        </div>
      )}
    </div>
  )
}

/**
 * A file's chip (section 8, Attachments, The chips): its number, name and size; a picture's
 * thumbnail, drawn from memory, which a press shows larger; before Send, ✕ removes the file.
 * A PDF shows its words only. After Send, its control takes it out of later Sends, when the chip
 * reads "not sent again", and puts it back.
 */
function FileChip({
  file,
  viewing,
  onView,
  onRemove,
  onGoes,
}: {
  file: Attachment
  viewing: boolean
  onView: () => void
  onRemove?: () => void
  onGoes?: () => void
}) {
  const w = useWords().assistant.files
  const words = w.chip(file.number, file.name, file.size)
  return (
    <span className="assistant-file" data-testid="assistant-file" data-file={file.number} data-kind={file.kind} data-goes={file.goes}>
      {file.url !== null && (
        <button type="button" className="assistant-file__thumb" tabIndex={-1} onMouseDown={keep} aria-label={words} aria-pressed={viewing} onClick={onView}>
          <img src={file.url} alt="" />
        </button>
      )}
      <span className="assistant-file__words">{words}</span>
      {onGoes && !file.goes && <span className="assistant-file__off">{w.notSent}</span>}
      {onGoes && (
        <button type="button" className="assistant-card__link assistant-file__goes" tabIndex={-1} onMouseDown={keep} onClick={onGoes}>
          {file.goes ? w.dontSend : w.sendAgain}
        </button>
      )}
      {onRemove && (
        <button type="button" className="assistant-file__remove" tabIndex={-1} onMouseDown={keep} aria-label={w.remove} title={w.remove} onClick={onRemove}>
          ✕
        </button>
      )}
    </span>
  )
}

function PaperclipIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8" />
    </svg>
  )
}

function KeyIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="15" r="4" />
      <path d="M11 12l8-8M16 7l2 2M14 9l2 2" />
    </svg>
  )
}
