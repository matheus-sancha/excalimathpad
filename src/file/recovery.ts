import type { SheetFileHandle } from './fileAccess.ts'
import { listedFormulaStore, type FormulaStore } from './formulaStore.ts'
import { words } from '../text/words.ts'

/**
 * The recovery copy (docs/spec-v1.md section 7): the whole sheet as it would be
 * saved, with its file name and handle, kept in the browser between saves. One
 * at a time: a write replaces it.
 */
export interface RecoveryCopy {
  /** The sheet file's text, block included. */
  text: string
  /** The sheet's file name, or null for an untitled sheet. */
  name: string | null
  /** So Ctrl+S after Restore writes back to the same file (#42, question 4). */
  handle: SheetFileHandle | null
}

export interface RecoveryStore {
  read(): Promise<RecoveryCopy | null>
  write(copy: RecoveryCopy): Promise<void>
  clear(): Promise<void>
}

const STORE = 'recovery'
const KEY = 'current'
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

/**
 * The recovery copy in IndexedDB. A file handle is structured-cloneable in
 * Chromium, so it is stored as it is. Anything unreadable reads as no copy.
 */
export function indexedDbRecovery(
  name = 'excalimathpad',
  factory: IDBFactory = indexedDB,
): RecoveryStore {
  const run = appDatabase(name, factory)
  return {
    async read() {
      const value = await run<unknown>(STORE, 'readonly', (store) => store.get(KEY))
      return isCopy(value) ? value : null
    },
    async write(copy) {
      await run(STORE, 'readwrite', (store) => store.put(copy, KEY))
    },
    async clear() {
      await run(STORE, 'readwrite', (store) => store.delete(KEY))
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
