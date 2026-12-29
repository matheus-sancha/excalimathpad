import { SHEET_EXTENSION } from './sheetFormat.ts'
import { words } from '../text/words.ts'

/**
 * Reading and writing sheet files on disk (docs/spec-v1.md section 7). Chrome and
 * Edge on desktop use the File System Access API, which can write back to the
 * file it opened. Elsewhere Open is a file input and Save a download, with no
 * write-back (untested in v1).
 */

/** A file the app can write back to. Opaque outside this module. */
export interface SheetFileHandle {
  readonly kind: 'file'
  readonly name: string
}

/** A file the user picked or dropped. `handle` is null where write-back isn't possible. */
export interface PickedFile {
  name: string
  text: string
  handle: SheetFileHandle | null
}

export interface SavedFile {
  name: string
  handle: SheetFileHandle | null
}

export interface FileAccess {
  /** Null when the user cancels the picker. */
  open(): Promise<PickedFile | null>
  /**
   * Writes back to a file. `onDisk` is the `fingerprint` the file must still have, or
   * `UNKNOWN_FILE`: false when it has another one, and nothing is written; null, after the user said
   * so, writes over whatever is there. Throws with a
   * readable message when the write fails.
   */
  save(handle: SheetFileHandle, text: string, onDisk: string | null): Promise<boolean>
  /** Asks for a new file. Null when the user cancels. */
  saveAs(suggestedName: string, text: string): Promise<SavedFile | null>
  /** Reads a file again from its handle, as it is on disk now. */
  read(handle: SheetFileHandle): Promise<PickedFile>
}

/** A short text that is almost surely another one for another file (FNV-1a, twice): whether a file is as it was read. */
export function fingerprint(text: string): string {
  let a = 0x811c9dc5
  let b = 0x1000193
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    a = Math.imul(a ^ code, 0x1000193)
    b = Math.imul(b ^ code, 0x85ebca6b)
  }
  return [text.length, a >>> 0, b >>> 0].join('-')
}

/** In place of a fingerprint where nobody knows what the file held: no file has it, so a save asks. */
export const UNKNOWN_FILE = 'unknown'

/**
 * What the picker offers, its file type named in the language shown when the
 * picker opens (section 8, Language, 0.6.0). Plain drawings open too, as
 * format 1 sheets.
 */
const pickerTypes = () => [
  {
    description: words().file.pickerType,
    accept: { 'application/json': [SHEET_EXTENSION, '.excalidraw'] },
  },
]

// The File System Access API isn't in TypeScript's DOM types yet.
interface WritableHandle extends SheetFileHandle {
  getFile(): Promise<File>
  createWritable(): Promise<{ write(data: string | Blob): Promise<void>; close(): Promise<void> }>
  queryPermission?(options: { mode: 'readwrite' }): Promise<PermissionState>
  requestPermission?(options: { mode: 'readwrite' }): Promise<PermissionState>
}

interface PickerWindow {
  showOpenFilePicker(options: object): Promise<WritableHandle[]>
  showSaveFilePicker(options: object): Promise<WritableHandle>
}

export function hasFileSystemAccess(target: object = window): boolean {
  return 'showOpenFilePicker' in target && 'showSaveFilePicker' in target
}

/** The browser's file access: the File System Access API where it exists. */
export function browserFileAccess(target: Window = window): FileAccess {
  return hasFileSystemAccess(target)
    ? fileSystemAccess(target as unknown as PickerWindow)
    : fallbackAccess(target.document)
}

/**
 * The web's Save… for a picture (docs/spec-v1.md section 11a, Copy and Save…; section 14, 0.14.0:
 * Export): the port `src/main.tsx` hands App, so this module stays out of the plugin's bundle. The
 * Save picker with the suggested name, the PNG type named in the language shown, and its own `id`,
 * `picture`, so pictures and sheets each reopen in their own last folder; where there is no picker,
 * a download under the same name, as Save as falls back. It never says where the file went (the
 * picker showed it), so it resolves with null, also when the picker is cancelled, which is no
 * failure. The picker asks before it overwrites. Any other failure throws with the browser's reason.
 */
export function browserPictureSave(target: Window = window): (png: Blob, name: string) => Promise<null> {
  if (!hasFileSystemAccess(target)) {
    return async (png, name) => {
      download(target.document, png, name)
      return null
    }
  }
  const picker = target as unknown as PickerWindow
  return async (png, name) => {
    const types = [{ description: words().export.pickerType, accept: { 'image/png': ['.png'] } }]
    const handle = await cancellable(() => picker.showSaveFilePicker({ types, suggestedName: name, id: 'picture' }))
    if (handle) await writeHandle(handle, png)
    return null
  }
}

function fileSystemAccess(picker: PickerWindow): FileAccess {
  return {
    async open() {
      const handles = await cancellable(() =>
        picker.showOpenFilePicker({ types: pickerTypes(), multiple: false, id: 'sheet' }),
      )
      const handle = handles?.[0]
      if (!handle) return null
      return readHandle(handle)
    },
    async save(handle, text, onDisk) {
      const file = handle as WritableHandle
      await allowWriting(file)
      if (onDisk !== null) {
        const now = await textNow(file)
        if (now !== null && fingerprint(now) !== onDisk) return false
      }
      await writeHandle(file, text)
      return true
    },
    read: readHandle,
    async saveAs(suggestedName, text) {
      const handle = await cancellable(() =>
        picker.showSaveFilePicker({ types: pickerTypes(), suggestedName, id: 'sheet' }),
      )
      if (!handle) return null
      await writeHandle(handle, text)
      return { name: handle.name, handle }
    },
  }
}

/**
 * The files the system opens the installed web app with (docs/spec-v1.md section 12, Opening
 * files): a `.excalimathpad` double-clicked or opened with "Open with" in Windows reaches the
 * app's `launchQueue` (Chrome and Edge 102+ on desktop, installed app only). `onLaunch`'s
 * `open` takes the file's read, which goes through Open's route; the handle is kept, so Save
 * writes back to that file.
 */
export interface LaunchedFiles {
  onLaunch(open: (pick: () => Promise<PickedFile>) => void): void
}

interface LaunchWindow {
  launchQueue?: { setConsumer(consumer: (params: { files?: readonly SheetFileHandle[] }) => void): void }
}

/** The browser's `launchQueue`, where it has one; none in a tab, Firefox or the plugin. */
export function browserLaunchedFiles(target: object = window): LaunchedFiles | undefined {
  const queue = (target as LaunchWindow).launchQueue
  if (!queue) return undefined
  return {
    onLaunch(open) {
      queue.setConsumer(({ files }) => {
        // One sheet per window: the manifest opens each file in a window of its own.
        const handle = files?.[0]
        if (handle) open(() => readHandle(handle))
      })
    },
  }
}

/** Reads a file from its handle: picked, dropped, launched, or restored from the recovery copy. */
export async function readHandle(handle: SheetFileHandle): Promise<PickedFile> {
  const file = await (handle as WritableHandle).getFile()
  return { name: file.name, text: await file.text(), handle }
}

/** The file's text as it is on disk; null when the file is gone, which a save writes again. */
async function textNow(handle: WritableHandle): Promise<string | null> {
  try {
    return (await readHandle(handle)).text
  } catch (error) {
    if ((error as { name?: string } | null)?.name === 'NotFoundError') return null
    throw error
  }
}

async function allowWriting(handle: WritableHandle) {
  // A handle restored from the recovery copy starts without write permission.
  if (handle.queryPermission && (await handle.queryPermission({ mode: 'readwrite' })) !== 'granted') {
    const granted = await handle.requestPermission?.({ mode: 'readwrite' })
    if (granted !== 'granted') throw new Error(words().dialogs.reasons.writeRefused)
  }
}

async function writeHandle(handle: WritableHandle, data: string | Blob) {
  await allowWriting(handle)
  const writable = await handle.createWritable()
  await writable.write(data)
  await writable.close()
}

/** Runs a picker; a cancelled one gives null, any other failure throws. */
async function cancellable<T>(pick: () => Promise<T>): Promise<T | null> {
  try {
    return await pick()
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return null
    throw error
  }
}

function fallbackAccess(document: Document): FileAccess {
  return {
    open: () =>
      new Promise((resolve) => {
        const input = document.createElement('input')
        input.type = 'file'
        input.accept = `${SHEET_EXTENSION},.excalidraw,application/json`
        input.addEventListener('change', () => {
          const file = input.files?.[0]
          if (!file) return resolve(null)
          void file.text().then((text) => resolve({ name: file.name, text, handle: null }))
        })
        input.addEventListener('cancel', () => resolve(null))
        input.click()
      }),
    async save() {
      throw new Error(words().dialogs.reasons.cannotWriteBack)
    },
    async read() {
      throw new Error(words().dialogs.reasons.cannotReadAgain)
    },
    async saveAs(suggestedName, text) {
      download(document, new Blob([text], { type: 'application/json' }), suggestedName)
      return { name: suggestedName, handle: null }
    },
  }
}

/** Saves `data` as a download named `name`: where there is no Save picker. */
function download(document: Document, data: Blob, name: string) {
  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}
