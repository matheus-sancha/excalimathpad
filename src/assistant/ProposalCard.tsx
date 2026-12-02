import { useDeferredValue, useMemo, useState, type MouseEvent } from 'react'
import { useWords } from '../text/words.ts'
import { appliedAt, checkProposal, type AppliedChange, type BelowLine, type CheckedChange, type CheckedLine, type CheckSheet } from './check.ts'
import { resultRows } from './listing.ts'
import type { ReadProposal } from './proposal.ts'

/**
 * A proposal's card (docs/spec-v1.md section 8, Math assistant, Proposals, The card; section
 * 14, 0.9.0): the heading with its counts, then the line changes, then the new math elements,
 * each part with its rows; a part with nothing in it isn't shown. Nothing is typeset: a line is
 * its source with the engine's result, written as the listing writes it (`resultRows`).
 *
 * **The check follows the sheet** as the rename form's follows typing: the card reads the sheet
 * through `useDeferredValue`, so a key or a drag is drawn first and the card after it. It never
 * writes: `checkProposal` runs on copies (section 2, Invariants).
 *
 * **Insert** (#319) writes the new elements through `onInsert`. Once it has, the part reads
 * "Inserted" with Show on sheet while any anchor it created is on the sheet (`live`, read from the
 * scene, so an undo or a delete of all of them offers Insert again).
 *
 * **Apply** (#320) writes one change, and **Apply all** every change that fits and isn't applied,
 * through `onApply`. A row reads "Applied" with Show on sheet while the lines its Apply wrote are
 * still in its element (`appliedAt`, read from the sheet), so an undo offers Apply again. A row
 * that doesn't fit says so, has no Apply, and keeps its lines as source. "Changes 2 results
 * below" opens to the lines the change alone changes, each with its result before and after;
 * where one turns into an error it reads "Breaks 2 lines below", in amber. Like every chat button
 * they never take the keyboard.
 */
export interface ProposalCardProps {
  proposal: ReadProposal
  /**
   * The names shown of the files its Send carried (section 8, Attachments, "Turn this into a
   * sheet"): with any, one fixed sentence under the heading. The app reads none of the notes.
   */
  files?: readonly string[]
  /** The sheet as it is now (`SheetNow.check`): the same object until it may have changed. */
  sheet: CheckSheet
  /** Each math element's name now, by its anchor's id (`SheetNow.names`). */
  names: ReadonlyMap<string, string>
  /** The anchors this card's last Insert created, or null. */
  inserted?: readonly string[] | null
  /** The math elements on the sheet now, by their anchors' ids. */
  live?: ReadonlySet<string>
  /** Insert all; absent, the button is dimmed (while the answer is being repaired). */
  onInsert?: () => void
  /** Show on sheet: these anchors, the live ones of the last Insert. */
  onShow?: (anchorIds: readonly string[]) => void
  /** Where each line change was last applied, by index, or null. */
  applied?: readonly (AppliedChange | null)[] | null
  /** Apply (one index) or Apply all; absent, both are dimmed (while the answer is being repaired). */
  onApply?: (indexes: readonly number[]) => void
  /** An applied row's Show on sheet: the chip's jump to the first of its lines. */
  onJump?: (anchorId: string, line: number) => void
}

/** A change's row as the card draws it: applied (its lines are on the sheet, here), fitting, or not. */
type RowState = { kind: 'applied'; at: number } | { kind: 'fits' } | { kind: 'notFit' }

const keep = (event: MouseEvent) => event.preventDefault()

export function ProposalCard({
  proposal,
  files = [],
  sheet,
  names,
  inserted = null,
  live,
  onInsert,
  onShow,
  applied = null,
  onApply,
  onJump,
}: ProposalCardProps) {
  const words = useWords()
  const w = words.assistant.proposal
  // The sheet a key or a drag just changed is drawn first; the check follows it.
  const later = useDeferredValue(sheet)
  const check = useMemo(() => checkProposal(later, proposal), [later, proposal])
  const lines = check.elements.reduce((sum, element) => sum + element.lines.length, 0)
  // "Applied" is read from the sheet: the lines Apply wrote are still there. Else the check's fit.
  const states = check.changes.map(({ fit }, index): RowState => {
    const record = applied?.[index]
    const at = record ? appliedAt(later.blocks, record) : null
    return at !== null ? { kind: 'applied', at } : fit !== null ? { kind: 'fits' } : { kind: 'notFit' }
  })
  const toApply = check.changes.flatMap((_, index) => (states[index].kind === 'fits' ? [index] : []))
  const withErrors = toApply.filter((index) => check.changes[index].errors > 0).length
  const elementErrors = check.elements.reduce((sum, { errors }) => sum + errors, 0)
  // Read from the scene: some of what Insert created is still there.
  const shown = (inserted ?? []).filter((id) => live?.has(id))

  return (
    <section className="assistant-proposal" data-testid="assistant-proposal">
      <h3 className="assistant-proposal__heading">{w.heading(check.changes.length, check.elements.length, lines)}</h3>
      {files.length > 0 && (
        <p className="assistant-proposal__note" data-testid="assistant-read-from">
          {w.readFrom(files)}
        </p>
      )}

      {check.changes.length > 0 && (
        <div className="assistant-proposal__part" data-part="changes">
          <div className="assistant-proposal__part-head">
            <h4 className="assistant-proposal__part-name">{w.changes}</h4>
            {toApply.length > 0 && <Button label={w.applyAll(toApply.length, withErrors)} onPress={onApply && (() => onApply(toApply))} />}
          </div>
          {check.changes.map((checked, index) => (
            <ChangeRow
              key={index}
              checked={checked}
              state={states[index]}
              names={names}
              onApply={onApply && (() => onApply([index]))}
              onJump={onJump}
            />
          ))}
        </div>
      )}

      {check.elements.length > 0 && (
        <div className="assistant-proposal__part" data-part="elements">
          <div className="assistant-proposal__part-head">
            <h4 className="assistant-proposal__part-name">{w.elements}</h4>
            {shown.length > 0 ? (
              <span className="assistant-proposal__done" data-testid="proposal-inserted">
                {w.inserted}
                <Button label={w.showOnSheet} onPress={onShow && (() => onShow(shown))} />
              </span>
            ) : (
              <Button label={w.insertAll(elementErrors)} onPress={onInsert} />
            )}
          </div>
          {check.elements.map((element, index) => (
            <ElementRow
              key={index}
              name={w.elementRow(element.title ?? words.panel.element(sheet.blocks.length + index + 1), element.lines.length)}
              errors={element.errors}
              lines={element.lines}
            />
          ))}
        </div>
      )}

      {check.reassigned.length > 0 && <p className="assistant-proposal__note">{w.reassigned(check.reassigned)}</p>}
      {check.assumed > 0 && (
        <p className="assistant-proposal__note is-assumed">
          {w.assumed(check.assumed)} {w.checkSource}
        </p>
      )}
    </section>
  )
}

/** A card button: dimmed with no action (until its issue fills it), and never takes the keyboard. */
function Button({ label, onPress }: { label: string; onPress?: () => void }) {
  return (
    <button type="button" className="assistant-card__button" tabIndex={-1} onMouseDown={keep} disabled={!onPress} onClick={onPress}>
      {label}
    </button>
  )
}

/** A line change's row: its line in the panel's words, then Apply or Applied, then its lines. */
function ChangeRow({
  checked: { change, fit, before, after, errors, below, broken },
  state,
  names,
  onApply,
  onJump,
}: {
  checked: CheckedChange
  state: RowState
  names: ReadonlyMap<string, string>
  onApply?: () => void
  onJump?: (anchorId: string, line: number) => void
}) {
  const words = useWords()
  const w = words.assistant.proposal
  const at = state.kind === 'applied' ? state.at : (fit ?? change.line)
  const name = words.panel.line(names.get(change.anchorId) ?? change.label, at + 1)
  return (
    <div className="assistant-proposal__row" data-testid="proposal-change" data-state={state.kind} data-fits={state.kind === 'fits'}>
      <div className="assistant-proposal__row-head">
        <span className="assistant-proposal__name">{name}</span>
        {state.kind === 'fits' && <Button label={w.apply(errors > 0)} onPress={onApply} />}
        {state.kind === 'applied' && (
          <span className="assistant-proposal__done" data-testid="proposal-applied">
            {w.applied}
            <Button label={w.showOnSheet} onPress={onJump && (() => onJump(change.anchorId, state.at))} />
          </span>
        )}
      </div>
      {state.kind === 'fits' ? (
        <>
          <div className="assistant-proposal__lines">
            {before && <Line mark="-" checked={before} />}
            {after.map((line, index) => (
              <Line key={index} mark="+" checked={line} />
            ))}
          </div>
          {below.length > 0 && <Below lines={below} broken={broken} names={names} />}
        </>
      ) : (
        <>
          {state.kind === 'notFit' && <p className="assistant-proposal__note">{w.notFit}</p>}
          <code className="assistant-code__source">{change.lines.join('\n')}</code>
        </>
      )}
    </div>
  )
}

/**
 * "Changes 2 results below", or "Breaks 2 lines below" in amber where a line turns into an error:
 * a press opens it to those lines, each with its result before (`-`) and after (`+`).
 */
function Below({ lines, broken, names }: { lines: readonly BelowLine[]; broken: number; names: ReadonlyMap<string, string> }) {
  const words = useWords()
  const w = words.assistant.proposal
  const [open, setOpen] = useState(false)
  return (
    <div className="assistant-proposal__below" data-testid="proposal-below">
      <button
        type="button"
        className={`assistant-proposal__toggle${broken > 0 ? ' is-broken' : ''}`}
        tabIndex={-1}
        onMouseDown={keep}
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
      >
        {broken > 0 ? w.breaksBelow(broken) : w.changesBelow(lines.length)}
      </button>
      {open && (
        <div className="assistant-proposal__lines">
          {lines.map(({ anchorId, line, text, before, after, breaks }) => (
            <div key={`${anchorId}:${line}`} className="assistant-proposal__line" data-breaks={breaks || undefined}>
              <span className="assistant-proposal__name">{words.panel.line(names.get(anchorId) ?? '', line + 1)}</span>
              <code className="assistant-proposal__source">{text}</code>
              {resultRows(text, before, words).map((row, at) => (
                <code key={`-${at}`} className="assistant-proposal__result" data-mark="-">{`- ${row}`}</code>
              ))}
              {resultRows(text, after, words).map((row, at) => (
                <code key={`+${at}`} className={`assistant-proposal__result${/^! /.test(row) ? ' is-error' : ''}`} data-mark="+">
                  {`+ ${row}`}
                </code>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** A new element's row: its name and line count and an error mark; a press opens it to its lines. */
function ElementRow({ name, errors, lines }: { name: string; errors: number; lines: readonly CheckedLine[] }) {
  const words = useWords()
  const [open, setOpen] = useState(false)
  return (
    <div className="assistant-proposal__row" data-testid="proposal-element">
      <button
        type="button"
        className="assistant-proposal__toggle"
        tabIndex={-1}
        onMouseDown={keep}
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
      >
        <span className="assistant-proposal__name">{name}</span>
        {errors > 0 && (
          <span className="assistant-proposal__errors" title={words.tools.errors(errors)} aria-label={words.tools.errors(errors)}>
            !
          </span>
        )}
      </button>
      {open && (
        <div className="assistant-proposal__lines">
          {lines.map((checked, at) => (
            <Line key={at} checked={checked} />
          ))}
        </div>
      )}
    </div>
  )
}

/** One proposed line: its source (after a change's mark), then its result rows. */
function Line({ checked, mark }: { checked: CheckedLine; mark?: '-' | '+' }) {
  const words = useWords()
  const rows = resultRows(checked.text, checked.line, words)
  return (
    <div className="assistant-proposal__line" data-mark={mark}>
      <code className="assistant-proposal__source">{mark ? `${mark} ${checked.text}` : checked.text}</code>
      {rows.map((row, at) => (
        <code key={at} className={`assistant-proposal__result${/^! /.test(row) ? ' is-error' : ''}`}>
          {mark ? `  ${row}` : row}
        </code>
      ))}
    </div>
  )
}
