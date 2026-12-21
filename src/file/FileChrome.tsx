import { useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { useBesideMenu, useFileRoutes, type FileRouteHandlers } from '../canvas/fileRoutes.ts'
import { ABOVE_DRAWING_BELOW_UI_Z_INDEX } from '../canvas/layers.ts'
import { dialogTitle, type AppUpdates, type Choice, type DialogHost, type PendingDialog } from './dialogs.ts'
import type { LaunchedFiles, SheetFileHandle } from './fileAccess.ts'
import { displayName, type SheetSession } from './sheetSession.ts'
import { useWords, type Words } from '../text/words.ts'
import './FileChrome.css'

export interface FileChromeProps {
  session: SheetSession
  dialogs: DialogHost
  /** The element the canvas fills, to place the name beside Excalidraw's ☰ button. */
  canvasRoot: HTMLElement | null
  /** Print… (section 11, Print flow): Ctrl+P, taken from the browser. */
  print: () => void
  /**
   * Export… (section 11a, 0.14.0), behind Export's switch: Ctrl+Shift+E opens the chooser, and the
   * browser's own Print line names Export…. Unset, the key is swallowed and the line names Print….
   */
  exportChooser?: () => void
  /** The installed app's updates (section 12, Updates); unset, nothing asks. */
  updates?: AppUpdates
  /** The files the system opens the installed app with (section 12, Opening files). */
  launched?: LaunchedFiles
}

/**
 * The sheet file's part of the screen (docs/spec-v1.md sections 7 and 8): the
 * file name beside the ☰ button, the window title, the two questions and the
 * leave prompt. The keys and drops it answers are taken from Excalidraw by
 * `src/canvas/fileRoutes.ts`.
 */
export function FileChrome({ session, dialogs, canvasRoot, print, exportChooser, updates, launched }: FileChromeProps) {
  const { name, dirty } = useSyncExternalStore(session.subscribe, session.getState)
  const pending = useSyncExternalStore(dialogs.subscribe, dialogs.getPending)
  const besideMenu = useBesideMenu(canvasRoot)
  const words = useWords()

  useEffect(() => {
    const detach = session.attach()
    void session.start()
    return detach
  }, [session])

  // A file opened from Windows goes through Open, after the recovery offer at launch
  // (section 7, Opening; section 12, Opening files).
  useEffect(() => {
    launched?.onLaunch((pick) => {
      void session.start().then(() => session.open(pick))
    })
  }, [launched, session])

  // A new version waits until it is asked for, after the recovery offer at launch: Reload
  // takes it, Later keeps this page and its sheet, and the next launch asks again (section 12,
  // Updates). A sheet with unsaved changes still gets the leave prompt below.
  useEffect(
    () =>
      updates?.onReady(() => {
        void session
          .start()
          .then(() => dialogs.askUpdate())
          .then((choice) => {
            if (choice === 'reload') updates.reload()
          })
      }),
    [updates, dialogs, session],
  )

  // The window title, and the line the browser's own Print shows (`src/index.css`),
  // in the language shown (section 8, Language, 0.6.0).
  useEffect(() => {
    document.title = `${dirty ? '● ' : ''}${displayName(name)}`
  }, [name, dirty, words])
  const printLine = exportChooser ? words.print.browserLineExport : words.print.browserLine
  useEffect(() => {
    document.documentElement.style.setProperty('--math-print-line', JSON.stringify(printLine))
  }, [printLine])

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      // A line still being typed counts, as it does for Open.
      session.commitPending()
      if (!session.getState().dirty) return
      event.preventDefault()
      // Older Chromium still asks only when this is set.
      event.returnValue = ''
    }
    const onPageHide = () => session.flushRecovery()
    window.addEventListener('beforeunload', onBeforeUnload)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [session])

  const routes = useMemo<FileRouteHandlers>(
    () => ({
      save: () => void session.save(),
      saveAs: () => void session.saveAs(),
      open: () => void session.open(),
      print,
      exportChooser,
      openDropped: (file, handle) =>
        void session.open(async () => ({
          name: file.name,
          text: await file.text(),
          handle: asFileHandle(await handle),
        })),
    }),
    [session, print, exportChooser],
  )
  useFileRoutes(routes)

  return (
    <>
      <div
        className="file-name"
        data-testid="file-name"
        style={{
          zIndex: ABOVE_DRAWING_BELOW_UI_Z_INDEX,
          // Hidden until Excalidraw's ☰ button is laid out.
          visibility: besideMenu ? undefined : 'hidden',
          left: besideMenu?.left,
          top: besideMenu?.top,
          height: besideMenu?.height,
          lineHeight: besideMenu ? `${besideMenu.height}px` : undefined,
          maxWidth: besideMenu?.maxWidth,
        }}
      >
        {dirty ? '● ' : ''}
        {name ?? words.file.untitled}
      </div>
      {pending && createPortal(<FileDialog dialog={pending} />, document.body)}
    </>
  )
}

function asFileHandle(value: unknown): SheetFileHandle | null {
  return typeof value === 'object' && value !== null && (value as { kind?: string }).kind === 'file'
    ? (value as SheetFileHandle)
    : null
}

/** Each choice's button, in the language shown (section 13, App). */
const label = (choice: Choice, { dialogs }: Words): string =>
  ({
    restore: dialogs.restoreButton,
    discard: dialogs.discard,
    save: dialogs.save,
    'dont-save': dialogs.dontSave,
    cancel: dialogs.cancel,
    reload: dialogs.reload,
    later: dialogs.later,
  })[choice]

function FileDialog({ dialog }: { dialog: PendingDialog }) {
  const words = useWords()
  const firstRef = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => firstRef.current?.focus(), [dialog])

  return (
    <div className="file-dialog__backdrop">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="file-dialog-title"
        className="file-dialog"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && dialog.escape) dialog.answer(dialog.escape)
        }}
      >
        <p id="file-dialog-title" className="file-dialog__title">
          {dialogTitle(dialog, words)}
        </p>
        <div className="file-dialog__buttons">
          {dialog.choices.map((choice, i) => (
            <button
              key={choice}
              ref={i === 0 ? firstRef : undefined}
              type="button"
              className={i === 0 ? 'file-dialog__primary' : undefined}
              onClick={() => dialog.answer(choice)}
            >
              {label(choice, words)}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
