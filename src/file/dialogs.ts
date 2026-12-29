import type { SessionDialogs } from './sheetSession.ts'
import { SHEET_EXTENSION } from './sheetFormat.ts'
import type { Words } from '../text/words.ts'

/**
 * The questions the sheet session asks, held as plain state for the UI to show
 * (`FileDialog` in `FileChrome.tsx`). Each question is a promise that the UI's
 * button settles.
 */
export interface PendingDialog {
  kind: 'restore' | 'save-changes' | 'overwrite' | 'update'
  /** The file the question names; null for an untitled sheet. Worded when drawn (`dialogTitle`). */
  name: string | null
  /** The first is the default button. */
  choices: readonly Choice[]
  answer: (choice: Choice) => void
  /** What Esc answers, if anything. */
  escape: Choice | null
}

export type Choice = 'restore' | 'discard' | 'save' | 'dont-save' | 'save-as' | 'overwrite' | 'cancel' | 'reload' | 'later'

export interface DialogHost extends SessionDialogs {
  getPending: () => PendingDialog | null
  subscribe: (listener: () => void) => () => void
  /**
   * A new version is ready (section 12, Updates). Asked once no other question is open, so
   * the recovery offer at launch is answered first; asked again while it waits or shows, it
   * is the same question.
   */
  askUpdate(): Promise<'reload' | 'later'>
}

/**
 * The installed app's updates (section 12, Updates): `src/pwa.ts` gives the service worker's
 * on the web; unset in tests and in a vault, where nothing asks.
 */
export interface AppUpdates {
  /** Calls `listener` when a new version is waiting, at once if one already is. */
  onReady(listener: () => void): () => void
  /** Reloads onto the waiting version. */
  reload(): void
}

/**
 * The question, in section 13's wording, in the language of `words`: it is
 * worded as it is drawn, so a choice in ☰ → Language reaches an open one.
 */
export function dialogTitle({ kind, name }: Pick<PendingDialog, 'kind' | 'name'>, words: Words): string {
  if (kind === 'restore') return words.dialogs.restore(name)
  if (kind === 'update') return words.dialogs.update
  const file = name ?? `${words.file.untitled}${SHEET_EXTENSION}`
  return kind === 'overwrite' ? words.dialogs.fileChanged(file) : words.dialogs.saveChanges(file)
}

export function createDialogHost(message: (text: string) => void): DialogHost {
  let pending: PendingDialog | null = null
  const listeners = new Set<() => void>()
  const show = (next: PendingDialog | null) => {
    pending = next
    listeners.forEach((listener) => listener())
  }

  function ask<C extends Choice>(
    kind: PendingDialog['kind'],
    name: string | null,
    choices: readonly C[],
    escape: C | null,
  ): Promise<C> {
    // One question at a time: a second waits for the first's answer, never replaces it.
    if (pending) return whenClear().then(() => ask(kind, name, choices, escape))
    return new Promise((resolve) =>
      show({
        kind,
        name,
        choices,
        escape,
        answer: (choice) => {
          show(null)
          resolve(choice as C)
        },
      }),
    )
  }

  /** Resolves once no question is open. */
  function whenClear() {
    return new Promise<void>((resolve) => {
      const check = () => {
        if (pending) return
        listeners.delete(check)
        resolve()
      }
      listeners.add(check)
      check()
    })
  }

  let update: Promise<'reload' | 'later'> | null = null
  return {
    getPending: () => pending,
    askUpdate() {
      update ??= ask('update', null, ['reload', 'later'], 'later').finally(() => {
          update = null
        })
      return update
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    // No Esc on the restore offer: discarding the copy by accident loses work.
    askRestore: (name) => ask('restore', name, ['restore', 'discard'], null),
    askSaveChanges: (name) =>
      ask('save-changes', name, ['save', 'dont-save', 'cancel'], 'cancel'),
    askOverwrite: (name) => ask('overwrite', name, ['save-as', 'overwrite', 'cancel'], 'cancel'),
    message,
  }
}
