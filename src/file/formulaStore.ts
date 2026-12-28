import { isKeptElement } from '../canvas/keptContent.ts'
import type { OwnDrawing } from '../canvas/ownDrawings.ts'

export type { OwnDrawing }

/**
 * My formulas, the user's own entries (docs/spec-v1.md section 8a, My formulas): kept in the
 * app's own memory, never in a file. Each home gives App a `FormulaStore`: the web app an
 * IndexedDB store beside the recovery copy (`indexedDbFormulas` in `recovery.ts`, given by
 * `src/main.tsx`), a vault a `formulas` key in the plugin's `data.json` (`plugin/main.ts`). App
 * knows only this port, so the plugin's bundle never names browser storage. Pure but for the
 * two functions a home passes to `listedFormulaStore`.
 */

/**
 * An own entry: a whole titled math element as typed (section 8a, My formulas). Its name is
 * the title. It keeps the title, the title format and every line with its stored formats, as the
 * element's `customData` holds them (section 7, The file), and no position, width or results.
 */
export interface OwnFormula {
  title: string
  /** The title's format as a file stores it (`customData.titleFormat`); `''` for none. */
  titleFormat: string
  /** The lines as typed (`customData.source`). */
  source: string
  /** The lines' stored formats (`customData.formats`); `''` when no line has one. */
  formats: string
  /**
   * The drawings grouped with the block (section 8a, My formulas), as Excalidraw elements with
   * `x` and `y` from the block's top-left; absent for none, and on an entry saved before 0.12.0's
   * drawings (#388). Their shape is the canvas's (`ownDrawings.ts`); this module only keeps them.
   */
  drawings?: readonly OwnDrawing[]
}

/** How a write went: a save that fails, storage full among the reasons, gives the reason to show. */
export type StoreResult = { ok: true } | { ok: false; reason: string }

export interface FormulaStore {
  /** The entries in their order; none when nothing is kept, or what is kept can't be read. */
  list(): Promise<readonly OwnFormula[]>
  /** Adds `entry` at the end. */
  save(entry: OwnFormula): Promise<StoreResult>
  /** Swaps the entry of the same title for `entry`, in its place (a name clash's Replace). */
  replace(entry: OwnFormula): Promise<StoreResult>
  /** Gives the entry titled `from` the title `to`, in its place. The caller refuses a taken or empty name first. */
  rename(from: string, to: string): Promise<StoreResult>
  /** Takes the entry titled `title` out. */
  remove(title: string): Promise<StoreResult>
  /**
   * Puts a removed entry back at `index` (a remove's Undo), or at the end when the list is
   * shorter now; a name taken meanwhile gives it Keep both's.
   */
  restore(entry: OwnFormula, index: number): Promise<StoreResult>
  /** Adds a sheet's entries in one write, a name already kept answered by `choice` (`mergeImport`). */
  addAll(incoming: readonly OwnFormula[], choice: ImportChoice): Promise<StoreResult>
}

/** The one answer an import's name clashes get (section 8a, Add this sheet's formulas). */
export type ImportChoice = 'replace' | 'keep' | 'skip'

/**
 * A store over one kept list: `read` gives what is kept (anything, checked here), `write`
 * keeps the whole list or throws. There is no count limit (section 8a).
 */
export function listedFormulaStore(read: () => Promise<unknown>, write: (entries: readonly OwnFormula[]) => Promise<void>): FormulaStore {
  const list = async () => {
    try {
      return ownFormulasOf(await read()) ?? []
    } catch {
      return []
    }
  }
  const change = async (next: (entries: readonly OwnFormula[]) => readonly OwnFormula[]): Promise<StoreResult> => {
    try {
      await write(next(await list()))
      return { ok: true }
    } catch (error) {
      return { ok: false, reason: error instanceof Error && error.message ? error.message : String(error) }
    }
  }
  return {
    list,
    save: (entry) => change((entries) => [...entries, entry]),
    replace: (entry) =>
      change((entries) =>
        entries.some(({ title }) => title === entry.title)
          ? entries.map((kept) => (kept.title === entry.title ? entry : kept))
          : [...entries, entry],
      ),
    rename: (from, to) => change((entries) => entries.map((kept) => (kept.title === from ? { ...kept, title: to } : kept))),
    remove: (title) => change((entries) => entries.filter((kept) => kept.title !== title)),
    restore: (entry, index) =>
      change((entries) => {
        const back = entries.some(({ title }) => title === entry.title) ? { ...entry, title: keptBothTitle(entry.title, entries) } : entry
        return [...entries.slice(0, index), back, ...entries.slice(index)]
      }),
    addAll: (incoming, choice) => change((entries) => mergeImport(entries, incoming, choice).entries),
  }
}

/**
 * How many of `incoming`'s names My formulas already has: the count the import's one question
 * gives ("3 of these formulas have names already in My formulas.").
 */
export function importClashes(entries: readonly OwnFormula[], incoming: readonly OwnFormula[]): number {
  const kept = new Set(entries.map(({ title }) => title))
  return incoming.filter(({ title }) => kept.has(title)).length
}

/**
 * The library after an import (section 8a, Add this sheet's formulas), and how many went in.
 * A name already kept is answered by `choice`: Replace swaps the entry in its place, Keep both
 * adds it as Keep both names it, Skip leaves it out. A name new to the library goes at the end;
 * one the sheet holds twice is kept both times, numbered as Keep both.
 */
export function mergeImport(
  entries: readonly OwnFormula[],
  incoming: readonly OwnFormula[],
  choice: ImportChoice,
): { entries: readonly OwnFormula[]; added: number } {
  const before = new Set(entries.map(({ title }) => title))
  let next = [...entries]
  let added = 0
  for (const entry of incoming) {
    if (before.has(entry.title)) {
      if (choice === 'skip') continue
      if (choice === 'replace') next = next.map((kept) => (kept.title === entry.title ? entry : kept))
      else next.push({ ...entry, title: keptBothTitle(entry.title, next) })
    } else {
      next.push(next.some(({ title }) => title === entry.title) ? { ...entry, title: keptBothTitle(entry.title, next) } : entry)
    }
    added++
  }
  return { entries: next, added }
}

/**
 * Why a rename to `to` is refused (section 8a, My formulas): an empty name, or one already in
 * My formulas (another entry's: the entry's own name is no change); null when it is allowed.
 */
export function renameRefusal(from: string, to: string, entries: readonly OwnFormula[]): 'empty' | 'taken' | null {
  const name = to.trim()
  if (name === '') return 'empty'
  if (name !== from && entries.some(({ title }) => title === name)) return 'taken'
  return null
}

/** A store that lasts as long as the page: what App uses when given none. */
export function sessionFormulaStore(): FormulaStore {
  let kept: readonly OwnFormula[] = []
  return listedFormulaStore(
    async () => kept,
    async (entries) => {
      kept = entries
    },
  )
}

/**
 * A kept list of own entries, or null when `value` isn't a list (both homes read it as
 * stored). An item that isn't an entry is dropped and the rest kept, so one bad item never
 * costs the library.
 */
export function ownFormulasOf(value: unknown): readonly OwnFormula[] | null {
  if (!Array.isArray(value)) return null
  return value.filter(isOwnFormula).map(({ title, titleFormat, source, formats, drawings }) => {
    // Drawings that can't be read, or that a sheet doesn't keep, are dropped, never the entry.
    const kept = Array.isArray(drawings) ? drawings.filter(isOwnDrawing) : []
    return { title, titleFormat, source, formats, ...(kept.length > 0 ? { drawings: kept } : {}) }
  })
}

function isOwnDrawing(value: unknown): value is OwnDrawing {
  if (typeof value !== 'object' || value === null || !isKeptElement(value)) return false
  const { id, type, x, y } = value as Record<string, unknown>
  return typeof id === 'string' && typeof type === 'string' && Number.isFinite(x) && Number.isFinite(y)
}

function isOwnFormula(value: unknown): value is OwnFormula {
  if (typeof value !== 'object' || value === null) return false
  const { title, titleFormat, source, formats } = value as Record<string, unknown>
  return typeof title === 'string' && title !== '' && typeof titleFormat === 'string' && typeof source === 'string' && typeof formats === 'string'
}

/**
 * The name a clash's Keep both gives (section 8a, My formulas): "Bolt preload (2)", then
 * "(3)", the first that no entry has.
 */
export function keptBothTitle(title: string, entries: readonly OwnFormula[]): string {
  const taken = new Set(entries.map((entry) => entry.title))
  let n = 2
  while (taken.has(`${title} (${n})`)) n++
  return `${title} (${n})`
}

/**
 * How many drawings an opened own row counts ("With 2 drawings"); 0 for none. A text bound in a
 * shape or on an arrow is part of it, as Excalidraw draws it, and isn't counted.
 */
export function drawingCount(entry: OwnFormula): number {
  return (entry.drawings ?? []).filter((drawing) => typeof drawing.containerId !== 'string').length
}

/** How many lines an own row counts ("6 lines"): every line as typed. */
export function lineCount(entry: OwnFormula): number {
  return entry.source.split('\n').length
}
