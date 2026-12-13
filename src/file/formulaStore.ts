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
}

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
  }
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
  return value.filter(isOwnFormula).map(({ title, titleFormat, source, formats }) => ({ title, titleFormat, source, formats }))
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

/** How many lines an own row counts ("6 lines"): every line as typed. */
export function lineCount(entry: OwnFormula): number {
  return entry.source.split('\n').length
}
