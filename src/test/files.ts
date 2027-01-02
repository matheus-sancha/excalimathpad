import { IDBFactory } from 'fake-indexeddb'
import { vi } from 'vitest'
import { fingerprint, type FileAccess, type SheetFileHandle } from '../file/fileAccess.ts'
import { indexedDbRecovery, type RecoveryCopy, type RecoveryStore } from '../file/recovery.ts'

/** The handle a fake file of this name has. */
export const handleFor = (name: string) => ({ kind: 'file', name }) as SheetFileHandle

/** A disk the test can read: every save lands in `disk`, by file name. */
export function fakeFileAccess() {
  const disk = new Map<string, string>()
  return {
    disk,
    handleFor,
    open: vi.fn<FileAccess['open']>(async () => null),
    save: vi.fn<FileAccess['save']>(async (handle, text, onDisk) => {
      const now = disk.get(handle.name)
      if (onDisk !== null && now !== undefined && fingerprint(now) !== onDisk) return false
      disk.set(handle.name, text)
      return true
    }),
    saveAs: vi.fn<FileAccess['saveAs']>(async (name, text) => {
      disk.set(name, text)
      return { name, handle: handleFor(name) }
    }),
    read: vi.fn<FileAccess['read']>(async (handle) => ({
      name: handle.name,
      text: disk.get(handle.name) ?? '',
      handle,
    })),
  }
}

/** A recovery store in memory, optionally holding a copy from "before the reload". */
export function fakeRecovery(initial: RecoveryCopy | null = null) {
  let copy = initial
  let left = false
  return {
    current: () => copy,
    read: vi.fn(async () => (left ? null : copy)),
    leave: vi.fn(() => void (left = true)),
    write: vi.fn(async (next: RecoveryCopy) => {
      copy = next
    }),
    clear: vi.fn(async () => {
      copy = null
    }),
  } satisfies RecoveryStore & { current: () => RecoveryCopy | null }
}

/** One browser profile: its pages share the recovery copies, and a page's locks go when it crashes. */
export function fakeBrowser() {
  const factory = new IDBFactory()
  const held = new Set<string>()
  const openPage = () => {
    const mine = new Set<string>()
    const request = async (name: string, _: LockOptions, callback: (lock: Lock | null) => unknown) => {
      if (held.has(name)) return callback(null)
      held.add(name)
      mine.add(name)
      await callback({ name, mode: 'exclusive' })
      held.delete(name)
    }
    return {
      recovery: indexedDbRecovery('t', factory, { request } as unknown as LockManager),
      /** The page is gone, with no chance to write or answer. */
      crash: () => mine.forEach((name) => held.delete(name)),
    }
  }
  /** Every stored copy's text. */
  const copies = () =>
    new Promise<string[]>((resolve, reject) => {
      const open = factory.open('t')
      open.onerror = () => reject(open.error ?? new Error('no database'))
      open.onsuccess = () => {
        const all = open.result.transaction('recovery').objectStore('recovery').getAll()
        all.onsuccess = () => {
          open.result.close()
          resolve((all.result as RecoveryCopy[]).map(({ text }) => text))
        }
      }
    })
  return { factory, openPage, copies }
}
