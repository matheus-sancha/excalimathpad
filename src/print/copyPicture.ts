import { words } from '../text/words.ts'

/** The clipboard parts of a window that Copy uses: a pop-out's own (section 12a). */
type ClipboardWindow = Pick<Window, 'navigator'> & { ClipboardItem?: typeof ClipboardItem }

/** An error's own words, without a closing full stop (the notice is a sentence of its own). */
export function reasonOf(error: unknown): string {
  const message = (error as { message?: unknown } | null)?.message
  return (typeof message === 'string' && message ? message : String(error)).replace(/\.+$/, '')
}

/**
 * Export…'s Copy (docs/spec-v1.md section 11a, Copy and Save…; section 14, 0.14.0: Export): one
 * `image/png` item on `view`'s clipboard and nothing else. It must be called inside the press's own
 * handler, with the PNG still a promise: WebKit wants the press's activation, and drawing takes a
 * moment. `view` is the window the press was in, so an Obsidian pop-out copies to its own.
 *
 * Then one notice through `tell`: `Picture copied.`, or, when the picture couldn't be made, that
 * nothing was copied, or the clipboard's refusal with its reason. It never throws, and touches no
 * scene. Resolves once the notice is told.
 */
export function copyPicture(view: ClipboardWindow, picture: Promise<Blob>, tell: (message: string) => void): Promise<void> {
  // Its failure is told below, once the clipboard answers: never an unhandled rejection meanwhile.
  picture.catch(() => {})
  let written: Promise<void>
  try {
    const Item = view.ClipboardItem
    const clipboard = view.navigator.clipboard as Clipboard | undefined
    // The app's own reason, in the language shown (section 8, Language): no browser gave one.
    if (!Item || typeof clipboard?.write !== 'function') throw new Error(words().export.noClipboard)
    written = clipboard.write([new Item({ 'image/png': picture })])
  } catch (error) {
    written = Promise.reject(error instanceof Error ? error : new Error(String(error)))
  }
  return written.then(
    () => tell(words().export.copied),
    // A refusal is the clipboard's only once the picture was made; otherwise nothing was made to copy.
    (error: unknown) =>
      picture.then(
        () => tell(words().export.copyFailed(reasonOf(error))),
        () => tell(words().export.notMade),
      ),
  )
}
