import type { SheetFileHandle } from './fileAccess.ts'
import { listedFormulaStore, type FormulaStore } from './formulaStore.ts'
import { words } from '../text/words.ts'

/**
 * The recovery copy (docs/spec-v1.md section 7): the whole sheet as it would be
 * saved, with its file name and handle, kept in the browser between saves. One
 * for each window: a write replaces that window's.
 */
export interface RecoveryCopy {
  /** The sheet file's text, block included. */
  text: string
  /** The sheet's file name, or null for an untitled sheet. */
  name: string | null
  /** So Ctrl+S after Restore writes back to the same file (#42, question 4). */
  handle: SheetFileHandle | null
  /** The file as this sheet last read or wrote it (`fingerprint`); none in a copy from before 0.17.0. */
  onDisk?: string
}

/** One window's view of the copies. */
export interface RecoveryStore {
  /**
   * This window's copy; without one, the newest copy that no open window holds, which is this
   * window's from then on. Null when every copy left has a window.
   */
  read(): Promise<RecoveryCopy | null>
  write(copy: RecoveryCopy): Promise<void>
  /** Drops this window's copy, never another's. */
  clear(): Promise<void>
  /** Lets this window's copy go but keeps it stored, for a later start: this window isn't offered it again. */
  leave(): void
}

const STORE = 'recovery'
/** The one copy's key up to 0.16.0, which wrote no time. */
const OLD_KEY = 'current'
/** My formulas' store, beside the recovery copy (section 8a, My formulas), from 0.12.0. */
const FORMULAS = 'formulas'
const FORMULAS_KEY = 'all'
/** 2 from 0.12.0, which adds `formulas`; an upgrade from 1 keeps the recovery copy. */
const VERSION = 2

/**
 * The app's one IndexedDB database, `excalimathpad`, with its two stores: the recovery copy
 * and My formulas. Anything unreadable reads as nothing stored.
 */
function appDatabase(name: string, factory: IDBFactory) {
  let opening: Promise<IDBDatabase> | null = null
  const database = () => {
    opening ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(name, VERSION)
      request.onupgradeneeded = () => {
        for (const store of [STORE, FORMULAS]) {
          if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store)
        }
      }
      request.onsuccess = () => {
        // A later version opened in another tab waits for this one to close.
        request.result.onversionchange = () => request.result.close()
        resolve(request.result)
      }
      request.onerror = () => reject(request.error ?? new Error(words().dialogs.reasons.storeWontOpen))
    })
    return opening
  }

  return async <T>(store: string, mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest) =>
    new Promise<T>((resolve, reject) => {
      database().then((db) => {
        const transaction = db.transaction(store, mode)
        const request = act(transaction.objectStore(store))
        transaction.oncomplete = () => resolve(request.result as T)
        transaction.onerror = () => reject(transaction.error ?? new Error(words().dialogs.reasons.storeFailed))
        transaction.onabort = () => reject(transaction.error ?? new Error(words().dialogs.reasons.storeAborted))
      }, reject)
    })
}

/** A copy's key, and its lock, which the browser drops when the window goes, a crash included. */
interface Held {
  key: string
  release: () => void
}

/**
 * The recovery copies in IndexedDB, each under a key of its own. A window holds a Web Lock on its
 * key for as long as it lives, so a copy whose lock is free is one that its window left behind. In
 * a browser without locks every copy counts as left behind. A file handle is structured-cloneable
 * in Chromium, so it is stored as it is. Anything unreadable reads as no copy.
 */
export function indexedDbRecovery(
  name = 'excalimathpad',
  factory: IDBFactory = indexedDB,
  locks: Pick<LockManager, 'request'> | undefined = navigator.locks,
): RecoveryStore {
  const run = appDatabase(name, factory)
  let own: Held | null = null
  /** Dropped or left here, so never offered here again, also when the browser couldn't delete it. */
  const dropped = new Set<string>()

  const newKey = () => `${Date.now()}-${Math.random()}`
  /** Takes the key for this window; null when another window has it. */
  const hold = (key: string): Promise<Held | null> => {
    if (locks === undefined) return Promise.resolve({ key, release: () => {} })
    return new Promise((resolve, reject) => {
      locks
        .request(`${name}-${STORE}-${key}`, { ifAvailable: true }, (lock) => {
          if (lock === null) return resolve(null)
          return new Promise<void>((release) => resolve({ key, release }))
        })
        .catch(reject)
    })
  }
  const get = async (key: string): Promise<RecoveryCopy | null> => {
    const value = await run<unknown>(STORE, 'readonly', (store) => store.get(key))
    if (!isCopy(value) || dropped.has(key)) return null
    const { text, name, handle, onDisk } = value
    return { text, name, handle, onDisk }
  }
  /** The stored keys, the newest copy first; one from before 0.17.0 is last. */
  const keys = async () => {
    const [found, values] = [
      await run<IDBValidKey[]>(STORE, 'readonly', (store) => store.getAllKeys()),
      await run<unknown[]>(STORE, 'readonly', (store) => store.getAll()),
    ]
    const at = (i: number) => (values[i] as { at?: number } | undefined)?.at ?? 0
    return found.map((key, i) => ({ key: key as string, at: at(i) })).sort((a, b) => b.at - a.at)
  }

  return {
    async read() {
      const mine = own && (await get(own.key))
      if (mine) return mine
      for (const { key } of await keys()) {
        const held = await hold(key)
        if (held === null) continue
        // Read with the lock held: its last window may have dropped it meanwhile.
        const copy = await get(key)
        if (copy === null) {
          held.release()
          continue
        }
        own?.release()
        own = held
        if (key === OLD_KEY) {
          // A window still on 0.16.0 writes to this key, with no lock.
          own = (await hold(newKey()))!
          held.release()
          const next = own.key
          await run(STORE, 'readwrite', (store) => {
            store.put(copy, next)
            return store.delete(OLD_KEY)
          })
        }
        return copy
      }
      // Taken now, so the first write needs no lock: it may be the page's last.
      own ??= await hold(newKey())
      return null
    },
    async write(copy) {
      own ??= (await hold(newKey()))!
      const { key } = own
      dropped.delete(key)
      await run(STORE, 'readwrite', (store) => store.put({ ...copy, at: Date.now() }, key))
    },
    async clear() {
      if (own === null) return
      const { key } = own
      dropped.add(key)
      await run(STORE, 'readwrite', (store) => store.delete(key))
    },
    leave() {
      if (own === null) return
      dropped.add(own.key)
      own.release()
      own = null
    },
  }
}

/**
 * My formulas on the web (section 8a, My formulas): the whole list under one key of a store
 * beside the recovery copy, in this browser only. A write that fails (storage full among the
 * reasons) gives its reason; a list that can't be read is none.
 */
export function indexedDbFormulas(name = 'excalimathpad', factory: IDBFactory = indexedDB): FormulaStore {
  const run = appDatabase(name, factory)
  return listedFormulaStore(
    () => run<unknown>(FORMULAS, 'readonly', (store) => store.get(FORMULAS_KEY)),
    async (entries) => {
      await run(FORMULAS, 'readwrite', (store) => store.put(entries, FORMULAS_KEY))
    },
  )
}

function isCopy(value: unknown): value is RecoveryCopy {
  if (typeof value !== 'object' || value === null) return false
  const copy = value as Record<string, unknown>
  return (
    typeof copy.text === 'string' &&
    (copy.name === null || typeof copy.name === 'string') &&
    'handle' in copy
  )
}
