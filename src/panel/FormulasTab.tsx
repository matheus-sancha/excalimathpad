import { useState, type MouseEvent, type ReactNode } from 'react'
import { FORMULA_ENTRIES, type FormulaEntry } from '../math/formulas.ts'
import { texToHtml, useKatexReady } from '../overlay/katex.ts'
import { entryWords, useWords } from '../text/words.ts'
import { en } from '../text/en.ts'
import { ptBR } from '../text/ptBR.ts'
import { formulaGroups, formulaRowView, matchFormula, type FormulaMatch, type FormulaRowLine } from './formulasTab.ts'
import type { PanelMemory } from './panelMemory.ts'
import { FilterBox } from './FilterBox.tsx'
import { FIGURES } from '../figures/figures.ts'
import { lineCount, type OwnFormula } from '../file/formulaStore.ts'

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
export function FormulasTab({ memory, onPlace, own, figure = entryFigure, footer, entries = FORMULA_ENTRIES }: FormulasTabProps) {
  const [filter, setFilter] = useState('')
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

  return (
    <div className="sheet-panel sheet-formulas">
      <FilterBox label={w.panel.formulas.filter} value={filter} onChange={setFilter} />
      {own && !filtering && (
        <section className="sheet-formulas__group sheet-formulas__mine" aria-label={w.panel.formulas.mine}>
          <h3 className="sheet-panel__group-label">
            <button
              type="button"
              className="sheet-formulas__header"
              aria-expanded={mineOpen}
              onClick={() => toggleGroup(MINE, mineOpen)}
            >
              <span className="sheet-formulas__fold" aria-hidden="true">
                {mineOpen ? '▾' : '▸'}
              </span>
              <span className="sheet-formulas__group-name">{w.panel.formulas.mine}</span>{' '}
              <span className="sheet-formulas__count">{own.length}</span>
            </button>
          </h3>
          {mineOpen &&
            (own.length === 0 ? (
              <p className="sheet-panel__empty">{w.panel.formulas.mineEmpty}</p>
            ) : (
              <ul className="sheet-panel__list">
                {own.map((entry) => {
                  const key = `${OWN_ROW}${entry.title}`
                  const opened = openRow === key
                  return (
                    <li key={key} className="sheet-formulas__entry">
                      <button
                        type="button"
                        className="sheet-formulas__row"
                        aria-expanded={opened}
                        onClick={() => setOpenRow(opened ? null : key)}
                      >
                        <span className="sheet-formulas__name">{entry.title}</span>
                        <span className="sheet-formulas__description">{w.panel.formulas.lines(lineCount(entry))}</span>
                      </button>
                      {opened && <OpenedOwnRow entry={entry} />}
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
      {filtering && groups.length === 0 && <p className="sheet-panel__empty">{w.panel.formulas.noMatch}</p>}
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

/**
 * An opened own row (section 8a, My formulas): the saved lines as text, then Place on sheet,
 * dimmed until placing an own entry is built.
 */
function OpenedOwnRow({ entry }: { entry: OwnFormula }) {
  const w = useWords().panel.formulas
  return (
    <div className="sheet-formulas__opened" role="region" aria-label={entry.title}>
      <pre className="sheet-formulas__lines">{entry.source}</pre>
      <button
        type="button"
        className="sheet-formulas__place is-dimmed"
        aria-disabled
        tabIndex={-1}
        onMouseDown={(event: MouseEvent) => event.preventDefault()}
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
