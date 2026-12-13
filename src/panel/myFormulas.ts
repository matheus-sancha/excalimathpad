import { useCallback, useEffect, useState } from 'react'
import {
  importClashes,
  keptBothTitle,
  mergeImport,
  renameRefusal,
  type FormulaStore,
  type ImportChoice,
  type OwnFormula,
  type StoreResult,
} from '../file/formulaStore.ts'

/**
 * My formulas in the Formulas tab (docs/spec-v1.md section 8a, My formulas): the list as the
 * store keeps it, a save with its one question on a name already taken, and a rename, a
 * remove and its Undo. `FormulasTab`
 * draws the rows, first, above the seven groups; `MyFormulas.tsx` the pinned footer.
 */

/** Whether Save is on, and if not, why: one titled math element, one untitled, or anything else. */
export type SaveState = 'ready' | 'untitled' | 'image' | 'none'

/** A save, or a rename, remove or its Undo, that failed: the entry's name and the reason the store gave. */
export interface SaveFailure {
  kind: 'save' | 'change' | 'import'
  title: string
  reason: string
}

export interface MyFormulas {
  /** The own entries, in their order; empty until the store has been read. */
  entries: readonly OwnFormula[]
  /** Saves `entry`, or asks first when its name is already in My formulas. */
  save: (entry: OwnFormula) => void
  /** The name a save is waiting on, asked once with Replace and Keep both; null when none. */
  clash: string | null
  answer: (choice: 'replace' | 'keep') => void
  failure: SaveFailure | null
  /** Renames the entry titled `from` (trimmed); false when refused (`renameRefusal`) or when the store fails. */
  rename: (from: string, to: string) => Promise<boolean>
  /** Removes `entry`; the place it was in, for its Undo, or null when the store fails. */
  remove: (entry: OwnFormula) => Promise<number | null>
  /** A remove's Undo: puts `entry` back at `index`. */
  restore: (entry: OwnFormula, index: number) => Promise<void>
  /**
   * Add this sheet's formulas (#390): adds `incoming` in one write, asking once first when any
   * name is already kept; `done` gets how many went in, once they have (never on a failure).
   */
  importAll: (incoming: readonly OwnFormula[], done: (added: number) => void) => void
  /** How many names the import waiting on its question has already in My formulas; null when none waits. */
  importClash: number | null
  answerImport: (choice: ImportChoice) => void
}

/**
 * The list and its saves, over the home's store. Saving writes only the store: it is no undo
 * step on the sheet and never marks it dirty (section 8a).
 */
export function useMyFormulas(store: FormulaStore): MyFormulas {
  const [entries, setEntries] = useState<readonly OwnFormula[]>([])
  const [pending, setPending] = useState<OwnFormula | null>(null)
  const [failure, setFailure] = useState<SaveFailure | null>(null)

  useEffect(() => {
    let live = true
    void store.list().then((kept) => {
      if (live) setEntries(kept)
    })
    return () => {
      live = false
    }
  }, [store])

  const write = useCallback(
    async (entry: OwnFormula, how: 'save' | 'replace') => {
      const result = await (how === 'save' ? store.save(entry) : store.replace(entry))
      if (result.ok) {
        setFailure(null)
        setEntries(await store.list())
      } else {
        setFailure({ kind: 'save', title: entry.title, reason: result.reason })
      }
    },
    [store],
  )

  // A rename, a remove or its Undo: the store alone, so no undo step and the sheet stays clean.
  const change = useCallback(
    async (title: string, act: () => Promise<StoreResult>) => {
      const result = await act()
      if (result.ok) {
        setFailure(null)
        setEntries(await store.list())
        return true
      }
      setFailure({ kind: 'change', title, reason: result.reason })
      return false
    },
    [store],
  )
  const rename = useCallback(
    async (from: string, to: string) => {
      if (renameRefusal(from, to, entries) !== null) return false
      if (to.trim() === from) return true
      return change(from, () => store.rename(from, to.trim()))
    },
    [entries, change, store],
  )
  const remove = useCallback(
    async (entry: OwnFormula) => {
      const index = entries.findIndex(({ title }) => title === entry.title)
      if (index < 0) return null
      return (await change(entry.title, () => store.remove(entry.title))) ? index : null
    },
    [entries, change, store],
  )
  const restore = useCallback(
    async (entry: OwnFormula, index: number) => {
      await change(entry.title, () => store.restore(entry, index))
    },
    [change, store],
  )

  const save = useCallback(
    (entry: OwnFormula) => {
      if (entries.some(({ title }) => title === entry.title)) {
        setPending(entry)
        return
      }
      setPending(null)
      void write(entry, 'save')
    },
    [entries, write],
  )

  const answer = useCallback(
    (choice: 'replace' | 'keep') => {
      if (!pending) return
      setPending(null)
      if (choice === 'replace') void write(pending, 'replace')
      else void write({ ...pending, title: keptBothTitle(pending.title, entries) }, 'save')
    },
    [entries, pending, write],
  )

  // An import: the store alone, one write, so no undo step and the sheet stays clean.
  const [importing, setImporting] = useState<{ incoming: readonly OwnFormula[]; clashes: number; done: (added: number) => void } | null>(null)
  const writeImport = useCallback(
    async (incoming: readonly OwnFormula[], choice: ImportChoice, done: (added: number) => void) => {
      const { added } = mergeImport(await store.list(), incoming, choice)
      const result = await store.addAll(incoming, choice)
      if (!result.ok) {
        setFailure({ kind: 'import', title: '', reason: result.reason })
        return
      }
      setFailure(null)
      setEntries(await store.list())
      done(added)
    },
    [store],
  )
  const importAll = useCallback(
    (incoming: readonly OwnFormula[], done: (added: number) => void) => {
      const clashes = importClashes(entries, incoming)
      if (clashes > 0) {
        setImporting({ incoming, clashes, done })
        return
      }
      setImporting(null)
      void writeImport(incoming, 'keep', done)
    },
    [entries, writeImport],
  )
  const answerImport = useCallback(
    (choice: ImportChoice) => {
      if (!importing) return
      setImporting(null)
      void writeImport(importing.incoming, choice, importing.done)
    },
    [importing, writeImport],
  )

  return {
    entries,
    save,
    clash: pending?.title ?? null,
    answer,
    failure,
    rename,
    remove,
    restore,
    importAll,
    importClash: importing?.clashes ?? null,
    answerImport,
  }
}
