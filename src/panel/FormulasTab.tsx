import { useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { FORMULA_ENTRIES, type FormulaEntry } from '../math/formulas.ts'
import { texToHtml, useKatexReady } from '../overlay/katex.ts'
import { entryWords, useWords } from '../text/words.ts'
import { en } from '../text/en.ts'
import { ptBR } from '../text/ptBR.ts'
import { formulaGroups, formulaRowView, matchFormula, matchOwnFormula, type FormulaMatch, type FormulaRowLine } from './formulasTab.ts'
import type { PanelMemory } from './panelMemory.ts'
import { FilterBox } from './FilterBox.tsx'
import { FIGURES } from '../figures/figures.ts'
import { drawingCount, lineCount, renameRefusal, type OwnFormula } from '../file/formulaStore.ts'
import { AddSheetButton } from './MyFormulas.tsx'

/** My formulas' id among the open groups, remembered with the seven (section 8a, item 3). */
export const MINE = 'mine'

/** Where the open groups are remembered, per device and never in the file (section 8a): `PanelMemory` is one. */
export type FormulaGroupMemory = Pick<PanelMemory, 'rememberedFormulaGroups' | 'rememberFormulaGroups'>

export interface FormulasTabProps {
  /** Read once as the tab mounts; told the open groups at each fold or unfold. */
  memory: FormulaGroupMemory
  /** Place on sheet (section 8a, Placing an entry). Unset, the button is drawn dimmed and does nothing. */
  onPlace?: (entry: FormulaEntry) => void
  /** My formulas' entries, first, above the seven groups (section 8a, My formulas). Unset, there is no such group. */
  own?: readonly OwnFormula[]
  /** An own row's ✎: renames it, true once done; false keeps the field open. Unset, the ✎ is dimmed. */
  onRenameOwn?: (from: string, to: string) => Promise<boolean>
  /** An own row's 🗑. Unset, it is dimmed. */
  onRemoveOwn?: (entry: OwnFormula) => void
  /** An opened own row's Place on sheet (section 8a, My formulas). Unset, it is dimmed. */
  onPlaceOwn?: (entry: OwnFormula) => void
  /** Add this sheet's formulas, beside an empty My formulas' sentence (#390); unset, not drawn. */
  onAddSheet?: () => void
  /** Whether the open sheet has a titled math element: unset or false, the button is dimmed. */
  canAddSheet?: boolean
  /** An opened built-in row's figure, after its source (section 8a, Figures): the entry's own by default. */
  figure?: (entry: FormulaEntry) => ReactNode
  /** The pinned footer, under the list (section 8a, The Formulas tab, item 5). */
  footer?: ReactNode
  /** The built-in set; the tests give their own. */
  entries?: readonly FormulaEntry[]
}

/**
 * The Formulas tab (docs/spec-v1.md section 8a, The Formulas tab): the filter
 * box, then My formulas (open until folded), then the seven groups of built-in
 * entries, each a header with its count, folded until the user opens it, with
 * the open groups remembered through `memory`. A row shows the entry's name and
 * description in the language shown; opened, every result's formula typeset,
 * one per row (each scrolls sideways in its own box), the input names, the
 * source, the figure's slot, then Place on sheet. One row is open at a time.
 *
 * The filter (`matchFormula`, section 8a, Search) shows only the rows that match, every group
 * with one open and the rest hidden, each row matched other than by its name or description
 * with what it matched through under it; it changes no folding, so clearing it brings back the
 * remembered groups. A header pressed while filtering does nothing.
 *
 * The filter is a typed field and takes the keyboard, so it leaves an open
 * line; every other press here keeps it (section 8, Sheet panel): the panel's
 * `keepPanelPresses` prevents its `mousedown`, and Place on sheet, which acts
 * on the line, is a no-focus button besides.
 */
export function FormulasTab({
  memory,
  onPlace,
  own,
  onRenameOwn,
  onRemoveOwn,
  onPlaceOwn,
  onAddSheet,
  canAddSheet = false,
  figure = entryFigure,
  footer,
  entries = FORMULA_ENTRIES,
}: FormulasTabProps) {
  const [filter, setFilter] = useState('')
  // The own row whose name is being edited, by its title; one at a time.
  const [renaming, setRenaming] = useState<string | null>(null)
  // My formulas starts open, the seven folded (section 8a, items 2 and 3).
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(memory.rememberedFormulaGroups() ?? [MINE]))
  const [openRow, setOpenRow] = useState<string | null>(null)
  const katexReady = useKatexReady()
  const w = useWords()
  // The search reads both languages, whichever is shown (section 8a, Search).
  const other = w === en ? ptBR : en
  const filtering = filter.trim() !== ''
  const matches = new Map<string, FormulaMatch>(entries.map((entry) => [entry.id, matchFormula(filter, entry, w, other)]))
  // While the filter has text, every group with a match shows open and the rest are hidden; the
  // remembered folding is left as it is, and comes back when the filter is cleared.
  const groups = formulaGroups(entries)
    .map((group) => (filtering ? { ...group, entries: group.entries.filter((entry) => matches.get(entry.id)) } : group))
    .filter((group) => !filtering || group.entries.length > 0)

  const toggleGroup = (id: string, folding: boolean) => {
    const next = new Set(open)
    if (folding) next.delete(id)
    else next.add(id)
    setOpen(next)
    memory.rememberFormulaGroups([...next])
    // A row folded out of sight is no longer the open one.
    if (folding && entries.some((entry) => entry.id === openRow && entry.group === id)) setOpenRow(null)
    if (folding && id === MINE && openRow?.startsWith(OWN_ROW)) setOpenRow(null)
  }
  const mineOpen = open.has(MINE)
  // While the filter has text, My formulas shows open if it has a match, and is hidden if not.
  const ownShown = (own ?? []).filter((entry) => !filtering || matchOwnFormula(filter, entry))
  const mineUnfolded = filtering || mineOpen

  return (
    <div className="sheet-panel sheet-formulas">
      <FilterBox label={w.panel.formulas.filter} value={filter} onChange={setFilter} />
      {own && (!filtering || ownShown.length > 0) && (
        <section className="sheet-formulas__group sheet-formulas__mine" aria-label={w.panel.formulas.mine}>
          <h3 className="sheet-panel__group-label">
            <button
              type="button"
              className="sheet-formulas__header"
              aria-expanded={mineUnfolded}
              onClick={() => {
                if (!filtering) toggleGroup(MINE, mineOpen)
              }}
            >
              <span className="sheet-formulas__fold" aria-hidden="true">
                {mineUnfolded ? '▾' : '▸'}
              </span>
              <span className="sheet-formulas__group-name">{w.panel.formulas.mine}</span>{' '}
              <span className="sheet-formulas__count">{ownShown.length}</span>
            </button>
          </h3>
          {mineUnfolded &&
            (own.length === 0 ? (
              <div className="sheet-formulas__mine-empty">
                <p className="sheet-panel__empty">{w.panel.formulas.mineEmpty}</p>
                {/* Add this sheet's formulas beside the sentence (section 8a, #390). */}
                {onAddSheet && <AddSheetButton onAddSheet={onAddSheet} canAddSheet={canAddSheet} />}
              </div>
            ) : (
              <ul className="sheet-panel__list">
                {ownShown.map((entry) => {
                  const key = `${OWN_ROW}${entry.title}`
                  const opened = openRow === key
                  return (
                    <li key={key} className="sheet-formulas__entry">
                      {renaming === entry.title ? (
                        <OwnRenameField
                          entry={entry}
                          entries={own}
                          onRename={(to) => {
                            void onRenameOwn?.(entry.title, to).then((done) => {
                              if (!done) return
                              setRenaming(null)
                              if (opened) setOpenRow(`${OWN_ROW}${to.trim()}`)
                            })
                          }}
                          onCancel={() => setRenaming(null)}
                        />
                      ) : (
                        <div className="sheet-formulas__own">
                          <button
                            type="button"
                            className="sheet-formulas__row"
                            aria-expanded={opened}
                            onClick={() => setOpenRow(opened ? null : key)}
                          >
                            <span className="sheet-formulas__name">{entry.title}</span>
                            <span className="sheet-formulas__description">{w.panel.formulas.lines(lineCount(entry))}</span>
                          </button>
                          <RowButton
                            label={w.panel.formulas.renameEntry(entry.title)}
                            glyph="✎"
                            dimmed={!onRenameOwn}
                            onPress={() => setRenaming(entry.title)}
                          />
                          <RowButton
                            label={w.panel.formulas.removeEntry(entry.title)}
                            glyph="🗑"
                            dimmed={!onRemoveOwn}
                            onPress={() => {
                              if (opened) setOpenRow(null)
                              onRemoveOwn?.(entry)
                            }}
                          />
                        </div>
                      )}
                      {opened && <OpenedOwnRow entry={entry} onPlace={onPlaceOwn} />}
                    </li>
                  )
                })}
              </ul>
            ))}
        </section>
      )}
      {groups.map((group) => {
        const name = w.formulas.groups[group.id]
        const unfolded = filtering || open.has(group.id)
        return (
          <section key={group.id} className="sheet-formulas__group" aria-label={name}>
            <h3 className="sheet-panel__group-label">
              <button
                type="button"
                className="sheet-formulas__header"
                aria-expanded={unfolded}
                onClick={() => {
                  if (!filtering) toggleGroup(group.id, unfolded)
                }}
              >
                <span className="sheet-formulas__fold" aria-hidden="true">
                  {unfolded ? '▾' : '▸'}
                </span>
                <span className="sheet-formulas__group-name">{name}</span>{' '}
                <span className="sheet-formulas__count">{group.entries.length}</span>
              </button>
            </h3>
            {unfolded && (
              <ul className="sheet-panel__list">
                {group.entries.map((entry) => {
                  const own = entryWords(w, entry.id)
                  const opened = openRow === entry.id
                  const through = matches.get(entry.id)?.through ?? null
                  return (
                    <li key={entry.id} className="sheet-formulas__entry">
                      <button
                        type="button"
                        className="sheet-formulas__row"
                        aria-expanded={opened}
                        onClick={() => setOpenRow(opened ? null : entry.id)}
                      >
                        <span className="sheet-formulas__name">{own?.name ?? entry.id}</span>
                        {own && <span className="sheet-formulas__description">{own.description}</span>}
                        {filtering && through && <span className="sheet-formulas__through">{through}</span>}
                      </button>
                      {opened && (
                        <OpenedRow
                          entry={entry}
                          label={own?.name ?? entry.id}
                          katexReady={katexReady}
                          figure={figure?.(entry)}
                          onPlace={onPlace}
                        />
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      })}
      {filtering && groups.length === 0 && ownShown.length === 0 && <p className="sheet-panel__empty">{w.panel.formulas.noMatch}</p>}
      {footer}
    </div>
  )
}

/**
 * An entry's figure in its opened row (section 8a, Figures): its SVG inline, so it is drawn in
 * `currentColor` and follows the theme, scaled to the row's width and 240 px at most.
 */
function entryFigure(entry: FormulaEntry): ReactNode {
  const svg = FIGURES[entry.id]
  if (!svg) return null
  return <div className="sheet-formulas__figure" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
}

/** An own row's key in `openRow`, beside the built-in rows' ids: one row is open across both. */
const OWN_ROW = 'own:'

/** An own row's ✎ or 🗑: a no-focus button, so a press leaves an open line open (section 8, Sheet panel). */
function RowButton({ label, glyph, dimmed, onPress }: { label: string; glyph: string; dimmed: boolean; onPress: () => void }) {
  return (
    <button
      type="button"
      className={`sheet-panel__rename sheet-formulas__own-button${dimmed ? ' is-dimmed' : ''}`}
      aria-label={label}
      title={label}
      aria-disabled={dimmed ? true : undefined}
      tabIndex={-1}
      onMouseDown={(event: MouseEvent) => event.preventDefault()}
      onClick={() => {
        if (!dimmed) onPress()
      }}
    >
      <span aria-hidden="true">{glyph}</span>
    </button>
  )
}

/**
 * An own row's name, edited in place (section 8a, My formulas): a typed field that takes the
 * keyboard as it mounts, the name selected, so it leaves an open line, as the rename form's
 * does. Enter or Rename renames; Esc or Cancel keeps the name. An empty name, or one already in
 * My formulas, is refused with its reason under the field.
 */
function OwnRenameField({
  entry,
  entries,
  onRename,
  onCancel,
}: {
  entry: OwnFormula
  entries: readonly OwnFormula[]
  onRename: (to: string) => void
  onCancel: () => void
}) {
  const w = useWords().panel
  const [typed, setTyped] = useState(entry.title)
  const refusal = renameRefusal(entry.title, typed, entries)
  const reason = refusal === 'empty' ? w.formulas.renameEmpty : refusal === 'taken' ? w.formulas.taken(typed.trim()) : null
  const rename = () => {
    if (refusal === null) onRename(typed)
  }
  return (
    <div className="sheet-rename sheet-formulas__rename" role="group" aria-label={w.formulas.renameEntry(entry.title)}>
      <input
        type="text"
        className="sheet-rename__field"
        aria-label={w.formulas.renameField(entry.title)}
        aria-invalid={refusal === null ? undefined : true}
        value={typed}
        autoFocus
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setTyped(event.currentTarget.value)}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            rename()
          } else if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            onCancel()
          }
        }}
      />
      {reason && <p className="sheet-rename__reason is-refused">{reason}</p>}
      <div className="sheet-rename__actions">
        <button type="button" className="sheet-rename__button is-primary" disabled={refusal !== null} onClick={rename}>
          {w.rename.rename}
        </button>
        <button type="button" className="sheet-rename__button" onClick={onCancel}>
          {w.rename.cancel}
        </button>
      </div>
    </div>
  )
}

/**
 * An opened own row (section 8a, My formulas): the saved lines as text, then Place on sheet,
 * dimmed until placing an own entry is built.
 */
function OpenedOwnRow({ entry, onPlace }: { entry: OwnFormula; onPlace?: (entry: OwnFormula) => void }) {
  const w = useWords().panel.formulas
  return (
    <div className="sheet-formulas__opened" role="region" aria-label={entry.title}>
      <pre className="sheet-formulas__lines">{entry.source}</pre>
      {drawingCount(entry) > 0 && <p className="sheet-formulas__drawings">{w.drawings(drawingCount(entry))}</p>}
      <button
        type="button"
        className={`sheet-formulas__place${onPlace ? '' : ' is-dimmed'}`}
        aria-disabled={onPlace ? undefined : true}
        // A no-focus button (section 14), as a built-in row's.
        tabIndex={-1}
        onMouseDown={(event: MouseEvent) => event.preventDefault()}
        onClick={() => onPlace?.(entry)}
      >
        {w.place}
      </button>
    </div>
  )
}

/** An opened built-in row: its formulas, its inputs' names, its source, its figure, then Place on sheet. */
function OpenedRow({
  entry,
  label,
  katexReady,
  figure,
  onPlace,
}: {
  entry: FormulaEntry
  label: string
  katexReady: boolean
  figure: ReactNode
  onPlace?: (entry: FormulaEntry) => void
}) {
  const w = useWords().panel.formulas
  const view = formulaRowView(entry)
  return (
    <div className="sheet-formulas__opened" role="region" aria-label={label}>
      {view.formulas.map((line) => (
        // Its own box scrolls sideways when the formula is wider than the row (section 8a, item 4).
        <div key={line.name} className="sheet-formulas__formula" data-name={line.name}>
          <Typeset line={line} katexReady={katexReady} display />
        </div>
      ))}
      <p className="sheet-formulas__meta sheet-formulas__inputs">
        {w.inputs}:{' '}
        {view.inputs.map((line, index) => (
          <span key={line.name} data-name={line.name}>
            {index > 0 && ', '}
            <Typeset line={line} katexReady={katexReady} />
          </span>
        ))}
      </p>
      <p className="sheet-formulas__meta sheet-formulas__source">
        {w.source}: {entry.source}
      </p>
      {figure}
      <button
        type="button"
        className={`sheet-formulas__place${onPlace ? '' : ' is-dimmed'}`}
        aria-disabled={onPlace ? undefined : true}
        // A no-focus button (section 14): it acts on the open line, which keeps the keyboard.
        tabIndex={-1}
        onMouseDown={(event: MouseEvent) => event.preventDefault()}
        onClick={() => onPlace?.(entry)}
      >
        {w.place}
      </button>
    </div>
  )
}

/**
 * A line as KaTeX sets it, or its code until KaTeX has loaded (or can't set it).
 * A formula is set in display style, so a fraction is full size, on its row.
 */
function Typeset({ line, katexReady, display = false }: { line: FormulaRowLine; katexReady: boolean; display?: boolean }) {
  const html = katexReady ? texToHtml(display ? `\\displaystyle ${line.tex}` : line.tex) : null
  return html === null ? <code>{line.code}</code> : <span dangerouslySetInnerHTML={{ __html: html }} />
}
