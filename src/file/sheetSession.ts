import { fingerprint, UNKNOWN_FILE, type FileAccess, type PickedFile, type SheetFileHandle } from './fileAccess.ts'
import type { RecoveryStore } from './recovery.ts'
import { words } from '../text/words.ts'
import {
  DEFAULT_SETTINGS,
  readSheet,
  SHEET_EXTENSION,
  writeSheet,
  type ReadSheet,
  type SheetData,
  type SheetSettings,
} from './sheetFormat.ts'

/**
 * The open sheet's file: save, save as, open and the recovery copy
 * (docs/spec-v1.md section 7). Everything outside the browser tab reaches it
 * through the ports below, so this module knows no Excalidraw, React or DOM.
 */

/** The scene half of the file (`src/canvas/sceneFile.ts`). */
export interface SceneFile {
  /** Excalidraw's own JSON for the scene, without the block. */
  serialize(): string
  /**
   * Replaces the scene, as no undo step, and clears undo. It scrolls to the
   * content unless `keepView` (an outside change in a vault keeps scroll and zoom).
   */
  load(scene: SheetData, options?: { keepView?: boolean }): void
  /** Equal keys mean nothing to save (see `saveKey`). */
  saveKey(): string
  onChange(listener: () => void): () => void
  /** Resolves once the starting scene is in: a key taken earlier would be stale. */
  ready(): Promise<void>
}

/** The overlay's line edit (`MathOverlay`). */
export interface LineControl {
  /** Writes the typed line to the scene and keeps it open. */
  commitLine(): void
  /** Writes the typed line and closes the edit. */
  leaveLine(): void
}

export interface SessionDialogs {
  askRestore(name: string | null): Promise<'restore' | 'discard'>
  askSaveChanges(name: string | null): Promise<'save' | 'dont-save' | 'cancel'>
  /** The file on disk isn't the one this sheet read or wrote. */
  askOverwrite(name: string): Promise<'save-as' | 'overwrite' | 'cancel'>
  /** A message the user reads and dismisses (section 13's wording). */
  message(text: string): void
}

/**
 * The sheet a failed view kept (docs/spec-v1.md section 4, Unexpected
 * failures): what Reload the sheet mounts again, as an open does. It is the
 * sheet as of the last line commit or scene change, without the line that
 * was being typed.
 */
export interface KeptSheet {
  text: string
  /** Whether it holds changes its file doesn't. */
  dirty: boolean
  name: string | null
  handle: SheetFileHandle | null
  /** The file as this sheet last read or wrote it (`fingerprint`). */
  onDisk?: string
}

export interface SessionState {
  /** The file name, extension included, or null while untitled. */
  name: string | null
  dirty: boolean
  /** The sheet's settings (section 7): the file's, or the defaults. */
  settings: SheetSettings
}

// Function properties, not methods: React and App take them unbound.
export interface SheetSession {
  getState: () => SessionState
  subscribe: (listener: () => void) => () => void
  /** Offers each recovery copy no window has open until one is restored, then takes the clean mark. Runs once. */
  start(): Promise<void>
  /** Listens to the scene. Returns the way to stop. */
  attach(): () => void
  save(): Promise<boolean>
  saveAs(): Promise<boolean>
  /**
   * Opens a file: from `pick` (a dropped file) or the picker. Picks first, then
   * asks about unsaved changes, then replaces the sheet.
   */
  open(pick?: () => Promise<PickedFile | null>): Promise<void>
  /** Commits the line being typed, so it counts as a change (before the page goes away). */
  commitPending(): void
  /** Runs a scene write that mustn't make a clean sheet dirty (auto-size, style restore). */
  keepClean: (write: () => void) => void
  /** Writes a pending recovery copy now, as the page goes away. */
  flushRecovery(): void
  readonly settings: SheetSettings
  /**
   * Changes the sheet's settings (section 8, Settings tab): saved with the
   * sheet, so the sheet turns dirty; not part of undo.
   */
  setSettings: (next: SheetSettings) => void
  /**
   * The view failed (section 4, Unexpected failures). Returns the sheet as it
   * is, for Reload the sheet (null before the sheet has started, or if the
   * scene can't be read), writing it as the recovery copy if it is dirty. From
   * then on this session writes nothing: no file, no copy.
   */
  fail: () => KeptSheet | null
}

export interface SessionPorts {
  scene: SceneFile
  files: FileAccess
  recovery: RecoveryStore
  dialogs: SessionDialogs
  line: LineControl
  /** How long after the last change the recovery copy is written. */
  recoveryDelayMs?: number
  /** A sheet a failed view kept: `start` loads it without asking, in place of the recovery offer. */
  resume?: KeptSheet | null
  /**
   * Another sheet was opened in this one's place: what lasts only while a sheet is open ends
   * (the Math assistant's conversation, spec section 8, 0.7.0).
   */
  onOpened?: () => void
}

/**
 * The four file messages (section 13, App), each worded in the language shown
 * when it is read. A `reason` passes through as it arrives.
 */
export const MESSAGES = {
  get newer() {
    return words().dialogs.newer
  },
  get notASheet() {
    return words().dialogs.notASheet
  },
  saveFailed: (name: string, reason: string) => words().dialogs.saveFailed(name, reason),
  openFailed: (reason: string) => words().dialogs.openFailed(reason),
}

export function createSheetSession({
  scene,
  files,
  recovery,
  dialogs,
  line,
  recoveryDelayMs = 500,
  resume = null,
  onOpened,
}: SessionPorts): SheetSession {
  let name: string | null = null
  let handle: SheetFileHandle | null = null
  /** The file as this sheet last read or wrote it, or `UNKNOWN_FILE` (a copy from 0.16.0). */
  let onDisk: string = UNKNOWN_FILE
  let settings = DEFAULT_SETTINGS
  /** Ctrl+S goes to Save as: untitled, or a file that isn't a sheet (a `.excalidraw`). */
  let saveAsOnly = true
  /** The key at the last open or save. Null: dirty until saved (a restored copy). */
  let cleanKey: string | null = ''
  let lastKey = ''
  /** False until the recovery offer is answered: nothing may overwrite the copy before. */
  let started = false
  let starting: Promise<void> | null = null
  let busy = false
  /** Set once the view has failed: nothing is written after. */
  let failed = false
  let pendingCopy: number | null = null
  let recoveryQueue: Promise<unknown> = Promise.resolve()

  let state: SessionState = { name, dirty: false, settings }
  const listeners = new Set<() => void>()
  const isDirty = () => cleanKey === null || lastKey !== cleanKey
  const publish = () => {
    const next = { name, dirty: started && isDirty(), settings }
    if (next.name === state.name && next.dirty === state.dirty && next.settings === state.settings) {
      return
    }
    state = next
    listeners.forEach((listener) => listener())
  }

  // Recovery reads and writes run in order, so a write that started before a
  // save can never land after the save's clear.
  const queueRecovery = (op: () => Promise<unknown>) => {
    recoveryQueue = recoveryQueue.then(op).catch(() => {})
    return recoveryQueue
  }
  const sheetText = () => writeSheet(scene.serialize(), settings)
  /** What a save would write: the scene's key and the settings. */
  const currentKey = () => `${scene.saveKey()}|${JSON.stringify(settings)}`
  const cancelPendingCopy = () => {
    if (pendingCopy !== null) window.clearTimeout(pendingCopy)
    pendingCopy = null
  }
  const writeCopyNow = () => {
    cancelPendingCopy()
    if (failed || !started || !isDirty()) return
    const copy = { text: sheetText(), name, handle, onDisk }
    void queueRecovery(() => recovery.write(copy))
  }
  const scheduleCopy = () => {
    cancelPendingCopy()
    pendingCopy = window.setTimeout(writeCopyNow, recoveryDelayMs)
  }

  /**
   * Re-reads the scene. Excalidraw reports a change only after React commits,
   * so a flow that has just written the line reads the key itself.
   */
  const onSceneChange = () => {
    if (failed) return
    const key = currentKey()
    if (key === lastKey) return
    lastKey = key
    publish()
    if (started && isDirty()) scheduleCopy()
  }

  /** The sheet as it is now is what the file holds. */
  const markClean = (key: string) => {
    // A save that finishes after the view failed: the kept copy stays.
    if (failed) return
    cleanKey = key
    lastKey = currentKey()
    cancelPendingCopy()
    void queueRecovery(() => recovery.clear())
    publish()
    // Changed while the save was in flight: the copy must hold that.
    if (isDirty()) scheduleCopy()
  }

  const adopt = (
    file: { name: string | null; handle: SheetFileHandle | null; onDisk?: string },
    sheetSettings: SheetSettings,
  ) => {
    name = file.name
    handle = file.handle
    onDisk = file.onDisk ?? UNKNOWN_FILE
    settings = sheetSettings
    saveAsOnly = !handle || !isSheetName(name)
  }

  /** One flow at a time: a key pressed during a dialog or a picker does nothing. */
  const exclusive = async <T>(flow: () => Promise<T>, idle: T): Promise<T> => {
    if (busy || !started || failed) return idle
    busy = true
    try {
      return await flow()
    } finally {
      busy = false
    }
  }

  const doSaveAs = async (): Promise<boolean> => {
    line.commitLine()
    const text = sheetText()
    const key = currentKey()
    let saved
    try {
      saved = await files.saveAs(suggestedName(name), text)
    } catch (error) {
      dialogs.message(MESSAGES.saveFailed(suggestedName(name), reason(error)))
      return false
    }
    if (!saved) return false
    adopt({ ...saved, onDisk: fingerprint(text) }, settings)
    markClean(key)
    return true
  }

  const doSave = async (): Promise<boolean> => {
    if (saveAsOnly || !handle || !name) return doSaveAs()
    line.commitLine()
    const text = sheetText()
    const key = currentKey()
    try {
      if (!(await files.save(handle, text, onDisk))) {
        const answer = await dialogs.askOverwrite(name)
        if (answer === 'cancel') return false
        if (answer === 'save-as') return doSaveAs()
        await files.save(handle, text, null)
      }
      onDisk = fingerprint(text)
    } catch (error) {
      dialogs.message(MESSAGES.saveFailed(name, reason(error)))
      return false
    }
    markClean(key)
    return true
  }

  /** Runs a pick or a read; a failure is said, not taken for a file that isn't a sheet. */
  const readOrSay = async (get: () => Promise<PickedFile | null>) => {
    try {
      return await get()
    } catch (error) {
      dialogs.message(MESSAGES.openFailed(reason(error)))
      return null
    }
  }

  /** Says why a file can't open. */
  const isReadable = (read: ReadSheet): read is Extract<ReadSheet, { kind: 'sheet' }> => {
    if (read.kind === 'sheet') return true
    dialogs.message(read.kind === 'newer' ? MESSAGES.newer : MESSAGES.notASheet)
    return false
  }

  return {
    get settings() {
      return settings
    },
    setSettings(next) {
      if (JSON.stringify(next) === JSON.stringify(settings)) return
      settings = next
      onSceneChange()
      publish()
    },
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    start() {
      starting ??= (async () => {
        await scene.ready()
        const kept = resume && readSheet(resume.text)
        if (resume && kept && kept.kind === 'sheet') {
          // Reload the sheet (section 4, Unexpected failures): as an open, and
          // dirty if it was. Its recovery copy, if any, is already written.
          scene.load(kept.scene)
          adopt(resume, kept.settings)
          lastKey = currentKey()
          cleanKey = resume.dirty ? null : lastKey
          started = true
          publish()
          return
        }
        // Nothing writes the copy before `started`, so this read needs no queue.
        const next = () => recovery.read().catch(() => null)
        let restored = false
        for (let copy = await next(); copy && !restored; copy = restored ? null : await next()) {
          const read = (await dialogs.askRestore(copy.name)) === 'restore' ? readSheet(copy.text) : null
          if (read && isReadable(read)) {
            scene.load(read.scene)
            adopt(copy, read.settings)
            restored = true
          } else if (read?.kind === 'newer') recovery.leave()
          else await queueRecovery(() => recovery.clear())
        }
        lastKey = currentKey()
        cleanKey = restored ? null : lastKey
        started = true
        publish()
      })()
      return starting
    },

    attach() {
      const stop = scene.onChange(onSceneChange)
      return () => {
        stop()
        writeCopyNow()
      }
    },

    save: () => exclusive(doSave, false),
    saveAs: () => exclusive(doSaveAs, false),

    open: (pick) =>
      exclusive(async () => {
        // Commit but keep the line open: Cancel or a refused file leave it as it was.
        line.commitLine()
        onSceneChange()
        // Pick first, while the key press or click that asked is fresh: Chromium's
        // pickers need it, and a Save as before would use it up.
        let picked = await readOrSay(pick ?? (() => files.open()))
        if (!picked) return
        let read = readSheet(picked.text)
        if (!isReadable(read)) return
        if (isDirty()) {
          const answer = await dialogs.askSaveChanges(name)
          if (answer === 'cancel') return
          if (answer === 'save') {
            if (!(await doSave())) return
            // The save may have written the very file that was picked (the sheet's
            // own file, or Save as onto it). Read it again, so what loads is what's
            // on disk, not the text from before the save.
            const pickedHandle = picked.handle
            if (pickedHandle) {
              picked = await readOrSay(() => files.read(pickedHandle))
              if (!picked) return
              read = readSheet(picked.text)
              if (!isReadable(read)) return
            }
          }
        }
        line.leaveLine()
        scene.load(read.scene)
        adopt({ ...picked, onDisk: fingerprint(picked.text) }, read.settings)
        // The user chose not to keep the old sheet's changes, so its copy goes too.
        markClean(currentKey())
        onOpened?.()
      }, undefined),

    commitPending() {
      if (!started || failed) return
      line.commitLine()
      onSceneChange()
    },

    keepClean(write) {
      onSceneChange()
      const wasClean = !isDirty()
      write()
      if (wasClean && !failed) {
        cleanKey = currentKey()
        lastKey = cleanKey
        publish()
      }
    },

    flushRecovery: () => {
      if (pendingCopy !== null) writeCopyNow()
    },

    fail: () => {
      if (failed) return null
      let kept: KeptSheet | null = null
      if (started) {
        try {
          const text = sheetText()
          lastKey = currentKey()
          kept = { text, dirty: isDirty(), name, handle, onDisk }
        } catch {
          // A scene that can't be read is kept nowhere: the last copy stands.
        }
      }
      cancelPendingCopy()
      failed = true
      if (kept?.dirty) {
        const copy = { text: kept.text, name, handle, onDisk }
        void queueRecovery(() => recovery.write(copy))
      }
      return kept
    },
  }
}

/** True for a file Ctrl+S may write back to: a sheet, not a plain drawing. */
export function isSheetName(name: string | null): boolean {
  return !!name && name.toLowerCase().endsWith(SHEET_EXTENSION)
}

/**
 * Hands the session's line port to whatever control the overlay mounts. It is
 * a ref object, so it goes straight into `MathOverlay`'s `control`.
 */
/**
 * The line edit, as the file chrome and the Sheet panel reach it: the overlay
 * fills `current` (it is the overlay's `control` ref); the relay's own methods
 * are what the session uses, and the panel calls `current`'s (M4d).
 */
export function createLineRelay<C extends LineControl & { isOpen(): boolean } = LineControl & { isOpen(): boolean }>(): LineControl & {
  isOpen(): boolean
  current: C | null
} {
  return {
    current: null,
    commitLine() {
      this.current?.commitLine()
    },
    leaveLine() {
      this.current?.leaveLine()
    },
    isOpen() {
      return this.current?.isOpen() ?? false
    },
  }
}

/** What Save as offers: the sheet's name, `pump.excalidraw` as `pump.excalimathpad`. */
export function suggestedName(name: string | null): string {
  if (!name) return `${words().file.untitled}${SHEET_EXTENSION}`
  if (isSheetName(name)) return name
  return `${name.replace(/\.[^.]*$/, '')}${SHEET_EXTENSION}`
}

/**
 * The name without its extension, for the window title: `pump-sizing`, or
 * `Untitled` in the language shown (`Sem título`, section 8, Language, 0.6.0).
 */
export function displayName(name: string | null): string {
  return name ? name.replace(/\.[^.]*$/, '') : words().file.untitled
}

/** The error's own words. A DOMException isn't an `Error` in every realm, so read `message`. */
export function reason(error: unknown): string {
  const message = (error as { message?: unknown } | null)?.message
  return typeof message === 'string' && message ? message : String(error)
}
