import { useCallback, useEffect, useState } from 'react'
import { keptBothTitle, type FormulaStore, type OwnFormula } from '../file/formulaStore.ts'

/**
 * My formulas in the Formulas tab (docs/spec-v1.md section 8a, My formulas): the list as the
 * store keeps it, and a save with its one question on a name already taken. `FormulasTab`
 * draws the rows, first, above the seven groups; `MyFormulas.tsx` the pinned footer.
 */

/** Whether Save is on, and if not, why: one titled math element, one untitled, or anything else. */
export type SaveState = 'ready' | 'untitled' | 'none'

/** A save that failed, with the entry's name and the reason the store gave. */
export interface SaveFailure {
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
        setFailure({ title: entry.title, reason: result.reason })
      }
    },
    [store],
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

  return { entries, save, clash: pending?.title ?? null, answer, failure }
}
