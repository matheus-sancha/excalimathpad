import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { useWords } from '../text/words.ts'
import type { Answer, Conversation, SendWith, SentWith } from './conversation.ts'
import { failureLines, QUIET_MS } from './answerWords.ts'
import { AnswerText } from './AnswerText.tsx'
import type { AppliedChange } from './check.ts'
import { ProposalCard } from './ProposalCard.tsx'
import { fencedBlocks, isProposal, newElementsOf, PROPOSAL_PARTS, readProposal } from './proposal.ts'
import { chipOf, type Chip } from './chips.ts'
import { useHostGate } from './hostGate.tsx'
import guide from '../../docs/math-guide.md?text'
import type { AssistantRequest } from './ports.ts'
import type { SetupKeeper, Setup } from './setup.ts'
import { hostOfSetup, targetOf, type AssistantSheet, type JumpTarget, type SheetNow } from './sheet.ts'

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
}

/** A chat button: never takes the keyboard, so a line stays open under it. */
const keep = (event: MouseEvent) => event.preventDefault()

export function Chat({ conversation, sheet, setup, keeper, request, onKey, composer }: ChatProps) {
  const words = useWords()
  const w = words.assistant
  const { entries, busy, draft } = useSyncExternalStore(conversation.subscribe, conversation.state)
  // The sheet as it is now, for "Goes with your message": made again only when it may differ.
  const now = useSyncExternalStore(sheet.subscribe, sheet.now)
  const [opened, setOpened] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const gate = useHostGate(keeper.confirmHost)
  const host = hostOfSetup(setup)

  /** The sheet at this moment, as a Send carries it; null after saying it is too long. */
  const sentNow = (): SentWith | null => {
    const { listing } = sheet.now()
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
    guide,
    sent,
    // The repair turn checks the proposal as the card does: against the sheet when the answer ends.
    check: () => sheet.now().check,
    words,
  })

  const send = (text: string, fromButton: boolean) => {
    if (busy || !text.trim()) return
    if (fromButton) sheet.leaveLine()
    if (!sentNow()) return
    gate.ask('send', setup, () => {
      // Read again: the sheet as it is when the request goes.
      const sent = sentNow()
      if (!sent) return
      conversation.send(text, withThis(sent))
      if (!fromButton) conversation.setDraft('')
    })
  }
  const retry = () => {
    sheet.leaveLine()
    if (!sentNow()) return
    gate.ask('send', setup, () => {
      const sent = sentNow()
      if (sent) conversation.retry(withThis(sent))
    })
  }
  /**
   * The fourth suggested question (section 8, Proposals): its words go in the field, without
   * the "…", for the user to finish, and nothing is sent. The field takes the keyboard, which
   * leaves the open line as any panel field does.
   */
  const startDraft = () => {
    const text = `${w.suggestedDraft.replace(/…$/, '')} `
    conversation.setDraft(text)
    window.requestAnimationFrame(() => {
      field.current?.focus()
      field.current?.setSelectionRange(text.length, text.length)
    })
  }
  const checkKey = (answer: Answer) =>
    gate.ask('check', setup, () => conversation.checkKey(answer.id, request, targetOf(setup)))

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      conversation.stop()
    } else if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      send(draft, false)
    }
  }

  const last = entries.at(-1)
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
          }}
        >
          {w.newChat}
        </button>
        <button type="button" className="assistant-card__button is-eye" tabIndex={-1} onMouseDown={keep} aria-label={w.keyButton} title={w.keyButton} onClick={onKey}>
          <KeyIcon />
        </button>
      </div>

      <div className="assistant-chat__list" data-testid="assistant-list">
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
                  <SentWithView sent={entry.sent} />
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
                ? w.goesWith(now.listing.counts.elements, now.listing.counts.lines, now.listing.counts.texts, host)
                : now.listing.kind === 'empty'
                  ? w.goesWithEmpty(host)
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

          <div className="assistant-chat__compose">
            <textarea
              ref={field}
              className="assistant-chat__field"
              aria-label={w.placeholder}
              placeholder={w.placeholder}
              rows={3}
              value={draft}
              spellCheck
              onChange={(event) => conversation.setDraft(event.target.value)}
              onKeyDown={onKeyDown}
            />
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
          <p className="assistant-chat__hint">{w.fieldHint}</p>
        </>
      )}
    </div>
  )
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

function AnswerView({ answer, sent, now, onJump, setup, last, busy, onRetry, onCheckKey, sheet, conversation }: AnswerViewProps) {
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
function SentWithView({ sent }: { sent: SentWith }) {
  const w = useWords().assistant
  const [open, setOpen] = useState(false)
  if (!sent.counts || sent.listing === null) return <p className="assistant-chat__sent">{w.sentWithEmpty}</p>
  const { elements, lines, texts } = sent.counts
  return (
    <div className="assistant-chat__sent">
      <button type="button" className="assistant-card__link" tabIndex={-1} onMouseDown={keep} aria-expanded={open} onClick={() => setOpen(!open)}>
        {w.sentWith(elements, lines, texts)}
      </button>
      {open && (
        <div className="assistant-chat__listing" role="region" aria-label={w.sentHeading}>
          <p className="assistant-chat__listing-heading">{w.sentHeading}</p>
          <pre className="assistant-chat__listing-text" data-testid="assistant-sent-listing">
            {sent.listing}
          </pre>
          <p className="assistant-chat__listing-last">{w.sentLast}</p>
        </div>
      )}
    </div>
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
