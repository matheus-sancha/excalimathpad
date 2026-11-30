import { useDeferredValue, useMemo, useState, type MouseEvent } from 'react'
import { useWords } from '../text/words.ts'
import { checkProposal, type CheckedLine, type CheckSheet } from './check.ts'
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
 * scene, so an undo or a delete of all of them offers Insert again). Apply stays dimmed until
 * #320. Like every chat button they never take the keyboard.
 */
export interface ProposalCardProps {
  proposal: ReadProposal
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
}

const keep = (event: MouseEvent) => event.preventDefault()

export function ProposalCard({ proposal, sheet, names, inserted = null, live, onInsert, onShow }: ProposalCardProps) {
  const words = useWords()
  const w = words.assistant.proposal
  // The sheet a key or a drag just changed is drawn first; the check follows it.
  const later = useDeferredValue(sheet)
  const check = useMemo(() => checkProposal(later, proposal), [later, proposal])
  const lines = check.elements.reduce((sum, element) => sum + element.lines.length, 0)
  const fitting = check.changes.filter(({ fit }) => fit !== null)
  const withErrors = fitting.filter(({ errors }) => errors > 0).length
  const elementErrors = check.elements.reduce((sum, { errors }) => sum + errors, 0)
  // Read from the scene: some of what Insert created is still there.
  const shown = (inserted ?? []).filter((id) => live?.has(id))

  return (
    <section className="assistant-proposal" data-testid="assistant-proposal">
      <h3 className="assistant-proposal__heading">{w.heading(check.changes.length, check.elements.length, lines)}</h3>

      {check.changes.length > 0 && (
        <div className="assistant-proposal__part" data-part="changes">
          <div className="assistant-proposal__part-head">
            <h4 className="assistant-proposal__part-name">{w.changes}</h4>
            <Button label={w.applyAll(fitting.length, withErrors)} />
          </div>
          {check.changes.map(({ change, fit, before, after, errors }, index) => {
            const name = words.panel.line(names.get(change.anchorId) ?? change.label, (fit ?? change.line) + 1)
            return (
              <div key={index} className="assistant-proposal__row" data-testid="proposal-change" data-fits={fit !== null}>
                <div className="assistant-proposal__row-head">
                  <span className="assistant-proposal__name">{name}</span>
                  {fit !== null && <Button label={w.apply(errors > 0)} />}
                </div>
                {fit === null ? (
                  <>
                    <p className="assistant-proposal__note">{w.notFit}</p>
                    <code className="assistant-code__source">{change.lines.join('\n')}</code>
                  </>
                ) : (
                  <div className="assistant-proposal__lines">
                    {before && <Line mark="-" checked={before} />}
                    {after.map((checked, at) => (
                      <Line key={at} mark="+" checked={checked} />
                    ))}
                  </div>
                )}
              </div>
            )
          })}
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
