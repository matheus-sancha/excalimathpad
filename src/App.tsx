import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { AppShell } from './shell/AppShell.tsx'
import {
  SheetCanvas,
  type SheetCanvasHandle,
  type SheetPanelState,
  type SheetPanelTab,
} from './canvas/SheetCanvas.tsx'
import { isMathAnchor, toMathAnchor, writeAnchorSources } from './canvas/mathAnchor.ts'
import { mathSelection } from './canvas/mathSelection.ts'
import { inViewMode, watchViewMode } from './canvas/viewMode.ts'
import { sceneFileFor } from './canvas/sceneFile.ts'
import { elementPayload, estimatedHeight, figureImage, insertMathElements } from './canvas/insertElements.ts'
import { FIGURES } from './figures/figures.ts'
import { relabel } from './math/figureLabel.ts'
import { NEW_ANCHOR_SIZE } from './canvas/addMath.ts'
import { startPlacing } from './canvas/placing.ts'
import { planEntryInsert, planOwnInsert, type EntryInsert, type OwnInsert } from './math/formulaInsert.ts'
import { sheetAround } from './overlay/readingOrder.ts'
import type { FormulaEntry } from './math/formulas.ts'
import { FOLLOW_MARGIN, jumpToAnchor, scrollIntoArea, showAnchors, visibleArea } from './canvas/selection.ts'
import { mathReady } from './overlay/katex.ts'
import { caretRow } from './overlay/caretRow.ts'
import {
  MathOverlay,
  type EditTarget,
  type EvaluatedElement,
  type FlashLines,
  type LineEditControl,
  type OffersShown,
} from './overlay/MathOverlay.tsx'
import { sessionPanelMemory, type PanelMemory } from './panel/panelMemory.ts'
import { ConstantsTab, ProblemsTab, VariablesTab } from './panel/SheetPanel.tsx'
import { SymbolsTab } from './panel/SymbolsTab.tsx'
import { FormulasTab } from './panel/FormulasTab.tsx'
import { FormulasFooter } from './panel/MyFormulas.tsx'
import { useMyFormulas, type SaveState } from './panel/myFormulas.ts'
import { sessionFormulaStore, type FormulaStore, type OwnFormula } from './file/formulaStore.ts'
import type { SymbolInsert } from './math/symbols.ts'
import { FormatTab, type FormatActions } from './panel/FormatTab.tsx'
import { QuickKeys } from './panel/QuickKeys.tsx'
import { SettingsTab } from './panel/SettingsTab.tsx'
import { DEFAULT_SETTINGS, readSheet, SHEET_EXTENSION, type SheetSettings } from './file/sheetFormat.ts'
import { errorCount, type PanelTarget } from './panel/sheetPanel.ts'
import type { RenameRequest } from './panel/RenameForm.tsx'
import { OfferCard } from './overlay/OfferCard.tsx'
import { applyRename } from './math/rename.ts'
import { words } from './text/words.ts'
import { createDialogHost, type AppUpdates } from './file/dialogs.ts'
import type { FileAccess, LaunchedFiles } from './file/fileAccess.ts'
import { FileChrome } from './file/FileChrome.tsx'
import type { RecoveryStore } from './file/recovery.ts'
import { createLineRelay, createSheetSession, displayName, reason as errorReason, type KeptSheet } from './file/sheetSession.ts'
import { formulasSheet, ownFormulaOf, sheetFormulas } from './file/formulasSheet.ts'
import { createVaultSheet, type VaultSheet, type VaultSheetData } from './file/vaultSheet.ts'
import { ignoreSceneDrops } from './canvas/fileRoutes.ts'
import type { PickedImage } from './canvas/imageTool.ts'
import type { ThemeMemory } from './canvas/theme.ts'
import type { PreferencesMemory } from './canvas/preferences.ts'
import type { LanguageMemory } from './canvas/language.ts'
import { confineKeys } from './canvas/vaultKeys.ts'
import { bridgeWindow } from './canvas/popoutBridge.ts'
import { isInSheetPanel, keepPanelPresses } from './canvas/panelPresses.ts'
import { Boundary } from './failure/Boundary.tsx'
import { sheetWords } from './failure/details.ts'
import { FailedNotice } from './failure/FailureActions.tsx'
import { FailureContext, type FailureReport } from './failure/context.ts'
import { createFailureBox, type FailureBox } from './failure/failureBox.ts'
import { FailureScreen } from './failure/FailureScreen.tsx'
import { anchorPlaces, drawingBoxes, drawingsSvg } from './canvas/printScene.ts'
import { boundsOf, drawingsCanvas, pickedArea, pictureArea, picturedElements, pictureSelection, sceneBox } from './canvas/pictureScene.ts'
import { printRowNodes, printViews } from './overlay/printRows.ts'
import type { Box, PageSetting } from './print/pages.ts'
import { drawPicture, type SheetToPicture } from './print/picture.ts'
import type { PictureArea } from './print/chooserBox.ts'
import { copyPicture } from './print/copyPicture.ts'
import { pictureName, savePictureWith, type SavePicture } from './print/savePicture.ts'
import { AreaPicker } from './print/AreaPicker.tsx'
import { ExportChooser } from './print/ExportChooser.tsx'
import { printSheet, type SheetToPrint } from './print/printSheet.ts'
import { AssistantTab } from './assistant/AssistantTab.tsx'
import { applyChanges } from './assistant/check.ts'
import { createConversation } from './assistant/conversation.ts'
import type { AssistantPorts } from './assistant/ports.ts'
import { sheetNow, type AssistantSheet, type SheetNow } from './assistant/sheet.ts'
import { sceneTexts } from './canvas/sceneTexts.ts'

/**
 * What Obsidian's commands do in a sheet tab (docs/spec-v1.md section 8,
 * Inside an Obsidian tab): the same as the app's More tools items.
 */
export interface SheetCommands {
  addMath: () => void
  toggleMathSettings: () => void
  /** ☰ → Math guide (M4d). */
  openMathGuide: () => void
  /**
   * Export… (section 11a, 0.14.0), on every device: opens the chooser, whose Pages row is
   * Print… where the view has a print route (a computer).
   */
  exportChooser: () => void
}

/**
 * A sheet in a vault (M4d, docs/spec-v1.md section 12a): what the plugin's view
 * hands App. With it there is no file chrome, no file keys or drops and no ☰
 * file items; Obsidian's tab owns the file.
 */
export interface VaultHome {
  /**
   * The view's own container. The app's own key and pointer listeners bind
   * here, never to the global window or document, so each tab hears only
   * itself and a pop-out window works.
   */
  container: HTMLElement
  /**
   * The file as the view holds it, read at each mount: as the view read it,
   * and after Reload the sheet as the view last wrote it. The view shows a
   * refusal itself.
   */
  sheet: VaultSheetData
  /**
   * Hands the view the sheet it writes back, once the canvas is up, and null
   * as the app goes (docs/spec-v1.md section 7, A sheet in a vault).
   */
  connect: (sheet: VaultSheet | null) => void
  /** The sheet now differs from its file: the view asks Obsidian to save. */
  onUnwritten: () => void
  /** The vault's image picker, for Excalidraw's image tool (section 12a, Reach). */
  pickImage: () => Promise<PickedImage | null>
  /** Light or dark, kept in the plugin's `data.json` (section 8, Inside an Obsidian tab). */
  theme: ThemeMemory
  /** Nine of ☰ → Preferences, kept in the plugin's `data.json` (section 8, Preferences). */
  preferences?: PreferencesMemory
  /** Hands the view what its commands do, once the canvas is up, and null as the app goes. */
  commands: (commands: SheetCommands | null) => void
  /**
   * Calls `listener` each time Obsidian moves the view to another window (a
   * pop-out, or back); returns the function that stops.
   */
  onWindowMigrated: (listener: () => void) => () => void
  /**
   * The view is on a phone (`Platform.isPhone`): the Sheet panel is a bottom
   * sheet (docs/spec-v1.md section 8, On a phone, M4d).
   */
  phone?: boolean
  /** What Obsidian runs on, for Copy details (section 4, Unexpected failures). */
  device?: 'desktop' | 'phone' | 'tablet'
  /**
   * Set on a phone, where the pinned Excalidraw draws no toast: the app's toasts
   * (a rename's, the image tool's) show as Obsidian's notice instead (section 8,
   * On a phone). Unset, they are Excalidraw's. A toast with an action (a remove's Undo,
   * section 8a, My formulas) passes it as `action`, a button in the notice.
   */
  notify?: (message: string, action?: ToastAction) => void
  /**
   * Obsidian's `Notice`, on every device: Export…'s notices in a vault (section 11a, After an
   * action). Unset, they are Excalidraw's toast.
   */
  notice?: (message: string) => void
  /**
   * Export…'s Save… in a vault (section 11a, Copy and Save…; 0.14.0): the
   * view's port, which writes the picture where Obsidian's "Default location for new attachments"
   * says for the open sheet, never over a file, and resolves with the path. Unset, Save… does nothing.
   */
  savePicture?: SavePicture
  /** The tab's file name as it is now (`pump-sizing.excalimathpad`), which names a saved picture. */
  fileName?: () => string | null
  /**
   * Print… in a vault (docs/spec-v1.md section 11, Changed on 2026-11-15):
   * the view's route, a hidden frame and the system's dialog, given the sheet
   * as drawn and its Page. Unset on a phone or tablet, where there is no
   * Print… command and no ☰ item.
   */
  print?: (sheet: () => SheetToPrint, page: PageSetting) => Promise<void>
  /**
   * Writes `text` as a new sheet named `name` (no extension) by New sheet's rules and opens it in
   * a new tab (section 7, A sheet in a vault): My formulas' Save as sheet… (section 8a, #389).
   * The view shows a failure itself.
   */
  newSheet?: (name: string, text: string) => Promise<void>
}

/** A toast's one button (section 8a, My formulas: a remove's Undo). */
export interface ToastAction {
  label: string
  run: () => void
}

export interface AppProps {
  /**
   * The web app's disk and browser store (`src/main.tsx` gives the browser's;
   * tests pass fakes). Needed unless `vault` is set, and never imported here,
   * so the plugin's bundle holds no IndexedDB or file pickers.
   */
  files?: FileAccess
  recovery?: RecoveryStore
  /** Where the Sheet panel's open state is kept. Unset: for this page only. */
  panelMemory?: PanelMemory
  /**
   * Where nine of ☰ → Preferences are kept on the web (section 8,
   * Preferences); a vault's are `vault.preferences`. Unset: none is.
   */
  preferences?: PreferencesMemory
  /**
   * Where ☰ → Language is kept (section 8, Language, 0.5.0): browser storage
   * on the web, `data.json` in a vault. Unset: English, and a choice lasts as
   * long as the page.
   */
  language?: LanguageMemory
  /**
   * The Math assistant's two ports (section 14, 0.7.0): how a request is made
   * and where the setup is kept. Each home passes them only where the
   * assistant is on; unset, there is no Math assistant tab and no More tools
   * item. Never imported here, so `src/` names no request API but in `main.tsx`.
   */
  assistant?: AssistantPorts
  /**
   * Where My formulas are kept (section 8a, My formulas): an IndexedDB store on the web
   * (`src/main.tsx`), `data.json` in a vault (`plugin/`). Never imported here, so the plugin's
   * bundle names no browser storage. Unset: for this page only.
   */
  formulas?: FormulaStore
  /**
   * The installed web app's updates (section 12, Updates): the service worker's, from
   * `src/main.tsx`. Unset: nothing asks.
   */
  updates?: AppUpdates
  /**
   * The files the system opens the installed web app with (section 12, Opening files): the
   * browser's `launchQueue`, from `src/main.tsx`. Unset: none.
   */
  launches?: LaunchedFiles
  /**
   * Reads one of the web app's own files from its address (section 12a: the web app loads its own
   * files), for a picture: KaTeX's faces, inlined into the math's image (section 14, 0.14.0:
   * Export). From `src/main.tsx`; unset in a vault, whose faces are
   * already `data:` URLs.
   */
  ownFile?: (address: string) => Promise<Blob>
  /**
   * Export…'s Save… on the web (section 11a, Copy and Save…; section 14, 0.14.0: Export): the Save
   * picker or a download, from `src/file/fileAccess.ts` through `src/main.tsx`, never
   * imported here. A vault's is `vault.savePicture`.
   */
  savePicture?: SavePicture
  /** Set inside an Obsidian view: the sheet is the vault's file. */
  vault?: VaultHome
  /**
   * The untitled sheet's scene. The app starts empty, on the welcome screen
   * (docs/spec-v1.md section 8); tests pass a sheet to work on.
   */
  initialElements?: readonly ExcalidrawElement[]
}

/** The sheet App shows: the web's session with its file chrome, or a vault's file. */
interface SheetFile {
  sheet: {
    getState: () => { settings: SheetSettings }
    subscribe: (listener: () => void) => () => void
    setSettings: (next: SheetSettings) => void
    keepClean: (write: () => void) => void
    start: () => Promise<void>
    fail: () => KeptSheet | null
  }
  web: { session: ReturnType<typeof createSheetSession>; dialogs: ReturnType<typeof createDialogHost> } | null
  /** In a vault: the same sheet, as the view writes it back. */
  vault: VaultSheet | null
}

/** What passes from the sheet to the view's boundary (`createFailureBox`). */
type SheetBox = FailureBox<KeptSheet, readonly EvaluatedElement[]>

/** Export…'s chooser while it is open (section 11a). */
interface Exporting {
  area: PictureArea
  /** The area picked on the sheet (0.14.1), where it was drawn on the canvas and in the scene. */
  picked: { box: Box; scene: Box } | null
  /** Whether the chooser has given way to the picker. */
  picking: boolean
}

/**
 * The app, inside the view's boundary (docs/spec-v1.md section 4, Unexpected
 * failures). A failure outside every smaller boundary replaces the view with
 * the failure screen: the sheet file is told first, while the scene can still
 * be read, so it keeps the sheet and never writes again; Reload the sheet
 * mounts the sheet anew from what was kept.
 */
export default function App(props: AppProps) {
  const [box] = useState((): SheetBox => createFailureBox<KeptSheet, readonly EvaluatedElement[]>([]))
  const [attempt, setAttempt] = useState<{ count: number; resume: KeptSheet | null }>({ count: 0, resume: null })
  const inVault = props.vault !== undefined
  const device = props.vault?.device ?? null
  const report = useMemo(
    (): FailureReport => ({
      home: {
        version: __APP_VERSION__,
        stamp: __BUILD_STAMP__,
        home: inVault ? 'Obsidian plugin' : 'web',
        device: inVault ? device : null,
      },
      words: () => sheetWords(box.sheet(), box.open()),
    }),
    [box, inVault, device],
  )
  return (
    <FailureContext.Provider value={report}>
      <Boundary
        resetKeys={[attempt]}
        onFail={box.failed}
        fallback={(failure) => (
          <FailureScreen
            failure={failure}
            typing={box.typed()}
            // Kept nothing this time (it failed before the sheet loaded): the copy before it stands.
            onReload={() => setAttempt(({ count, resume }) => ({ count: count + 1, resume: box.kept() ?? resume }))}
          />
        )}
      >
        <Sheet key={attempt.count} {...props} box={box} resume={attempt.resume} />
      </Boundary>
    </FailureContext.Provider>
  )
}

/**
 * Composition root: decides what fills each slot of the shell, and wires the
 * sheet file to the canvas and the line edit, and the sheet's evaluation to the
 * Sheet panel, which lives in Excalidraw's sidebar (docs/spec-v1.md section 8).
 * The shell's own side-panel slot is left empty.
 */
function Sheet({
  files,
  recovery,
  panelMemory,
  preferences,
  language,
  assistant,
  formulas,
  updates,
  launches,
  ownFile,
  savePicture,
  vault,
  initialElements,
  box,
  resume,
}: AppProps & { box: SheetBox; resume: KeptSheet | null }) {
  const [canvas, setCanvas] = useState<SheetCanvasHandle | null>(null)
  const [line] = useState(() => createLineRelay<LineEditControl>())
  const [memory] = useState(() => panelMemory ?? sessionPanelMemory())
  const [formulaStore] = useState(() => formulas ?? sessionFormulaStore())
  const myFormulas = useMyFormulas(formulaStore)
  // The Math assistant's conversation, held above its tab, one per open sheet (section 14,
  // 0.7.0): it ends when another sheet is opened here, or the sheet's view goes.
  const [conversation] = useState(() => createConversation())
  useEffect(() => () => conversation.end(), [conversation])

  const file = useMemo((): SheetFile | null => {
    if (!canvas) return null
    if (vault) {
      // Reload the sheet: what the failed view kept, in place of the file.
      const kept = resume && readSheet(resume.text)
      const sheet = createVaultSheet({
        scene: sceneFileFor(canvas.api),
        line,
        sheet: kept && kept.kind === 'sheet' ? { scene: kept.scene, settings: kept.settings } : vault.sheet,
        onUnwritten: vault.onUnwritten,
        unwrittenAtStart: (kept && kept.kind === 'sheet' && resume?.dirty) || false,
      })
      return { sheet, web: null, vault: sheet }
    }
    if (!files || !recovery) throw new Error('App needs files and recovery, or a vault')
    const dialogs = createDialogHost((message) =>
      canvas.api.setToast({ message, closable: true, duration: 6000 }),
    )
    const session = createSheetSession({
      scene: sceneFileFor(canvas.api),
      files,
      recovery,
      dialogs,
      line,
      resume,
      onOpened: conversation.end,
    })
    return { sheet: session, web: { session, dialogs }, vault: null }
  }, [canvas, files, recovery, vault, line, resume, conversation])

  // The view's boundary tells the sheet file of a failure (section 4, Unexpected failures).
  useLayoutEffect(() => {
    box.file(file ? file.sheet.fail : null)
  }, [box, file])

  // In a vault the sheet loads once Excalidraw is ready and the view writes it
  // back; the web's file chrome starts its own.
  const vaultSheet = file?.vault ?? null
  useEffect(() => {
    if (!vault || !vaultSheet) return
    const detach = vaultSheet.attach()
    vault.connect(vaultSheet)
    void vaultSheet.start()
    return () => {
      detach()
      vault.connect(null)
    }
  }, [vault, vaultSheet])

  // Export… (section 11a, 0.14.0), in Print…'s place: ☰, the plugin's command and Ctrl+Shift+E
  // end an open line as Esc does, then open the chooser, its area line read from the selection as
  // it opens. Its Pages row is Print…, where Print… is: not on Obsidian's mobile app.
  const [exporting, setExporting] = useState<Exporting | null>(null)
  const openExport = useCallback(() => {
    if (canvas) {
      void leaveLine(canvas, line).then(() => {
        const { api } = canvas
        setExporting({ area: pictureArea(api.getSceneElements(), api.getAppState().selectedElementIds), picked: null, picking: false })
      })
    }
  }, [canvas, line])
  // Always handed over, so no ☰ item, key or command falls back to Print…; before the canvas
  // is there it opens nothing.
  const exportChooser = openExport
  // In a vault the tab's file is the sheet: a dropped sheet file is ignored.
  // Obsidian's core keys reach Obsidian, and Excalidraw's export and palette
  // keys stop at the view (section 8, Inside an Obsidian tab).
  const vaultContainer = vault?.container
  useEffect(() => {
    if (!vaultContainer) return
    const stopDrops = ignoreSceneDrops(vaultContainer)
    const stopKeys = confineKeys(vaultContainer, exportChooser)
    return () => {
      stopDrops()
      stopKeys()
    }
  }, [vaultContainer, exportChooser])

  // In a pop-out window, Excalidraw's own listeners are the main window's: the
  // bridge carries the pop-out's events and dialogs across (section 8).
  const [migrations, setMigrations] = useState(0)
  const onWindowMigrated = vault?.onWindowMigrated
  useEffect(() => onWindowMigrated?.(() => setMigrations((n) => n + 1)), [onWindowMigrated])
  useEffect(() => {
    if (vaultContainer) return bridgeWindow(vaultContainer)
  }, [vaultContainer, migrations])

  // A press in the Sheet panel keeps focus, so it never leaves the open line
  // (section 8): heard above React's root, on the page or the view's container.
  const canvasRoot = canvas?.root
  useEffect(() => {
    if (canvasRoot) return keepPanelPresses(canvasRoot, vaultContainer)
  }, [canvasRoot, vaultContainer])

  const imageTool = useMemo(
    () => vault && { keys: vault.container, pick: vault.pickImage, notify: vault.notify },
    [vault],
  )

  // The sheet's settings: the file's, changed from the Settings tab.
  const settings = useSyncExternalStore(
    useCallback((listener: () => void) => file?.sheet.subscribe(listener) ?? (() => {}), [file]),
    () => file?.sheet.getState().settings ?? DEFAULT_SETTINGS,
  )

  // The sheet as last evaluated, for the Sheet panel; null until the first run.
  const [sheet, setSheet] = useState<readonly EvaluatedElement[] | null>(null)
  const onEvaluated = useCallback(
    (next: readonly EvaluatedElement[]) => {
      box.evaluated(next)
      setSheet(next)
    },
    [box],
  )
  const [flash, setFlash] = useState<FlashLines | null>(null)
  const errors = sheet ? errorCount(sheet) : 0

  // A jump from the Sheet panel (section 8): a Variables or Problems row, or a Math assistant
  // chip. The element scrolls to the middle and is selected; a line, when there is one,
  // flashes. Nothing opens.
  const jumpTo = useCallback(
    (id: string, line: number | null) => {
      if (!canvas) return
      jumpToAnchor(canvas.api, id)
      if (line !== null) setFlash({ lines: [{ anchorId: id, line }], key: Date.now() })
      // Floating over a small window, or a sheet on a phone, the panel gets out of the way.
      if (!canvas.panelDocks()) {
        canvas.showSheetPanel({ open: false, tab: canvas.sheetPanel().tab })
      }
      canvas.focusCanvas()
    },
    [canvas],
  )

  // What the Math assistant reads of the sheet (section 8, What a Send carries): the last
  // evaluation, the anchors' boxes, the scene's texts and the settings, read when asked.
  const latest = useRef({ sheet, settings, count: 0, listeners: new Set<() => void>() })
  useEffect(() => {
    const now = latest.current
    Object.assign(now, { sheet, settings, count: now.count + 1 })
    for (const listener of [...now.listeners]) listener()
  }, [sheet, settings])
  const assistantSheet = useMemo((): AssistantSheet | null => {
    if (!canvas) return null
    const { api } = canvas
    // Cheap: the evaluation's count, the language, and each text's and anchor's version.
    const key = () =>
      `${latest.current.count}|${words().assistant.send}|` +
      api
        .getSceneElements()
        .filter((element) => !element.isDeleted && (element.type === 'text' || isMathAnchor(element)))
        .map((element) => `${element.id}.${element.version}`)
        .join(',')
    let cached: { key: string; now: SheetNow } | null = null
    return {
      // The same object until the sheet may have changed, as `useSyncExternalStore` needs.
      now: () => {
        const at = key()
        if (cached?.key === at) return cached.now
        const elements = api.getSceneElements()
        const now = sheetNow({
          elements: latest.current.sheet ?? [],
          anchors: elements.filter(isMathAnchor).map(toMathAnchor),
          texts: sceneTexts(elements),
          settings: latest.current.settings,
          words: words(),
        })
        cached = { key: at, now }
        return now
      },
      subscribe: (listener) => {
        const off = api.onChange(listener)
        latest.current.listeners.add(listener)
        return () => {
          off()
          latest.current.listeners.delete(listener)
        }
      },
      leaveLine: () => line.current?.leaveLine(),
      jump: ({ id, line: at }) => jumpTo(id, at),
      insert: async (elements) => {
        line.current?.leaveLine()
        // KaTeX and its faces first, so the column lays out once (section 14, 0.9.0, the column).
        await mathReady(canvas.root.ownerDocument)
        // Every writer asks View mode first (section 14).
        if (inViewMode(api)) return []
        const ids = insertMathElements(api, elements, canvas.root)
        if (!canvas.panelDocks()) canvas.showSheetPanel({ open: false, tab: canvas.sheetPanel().tab })
        return ids
      },
      // Apply and Apply all (section 8, Apply; section 6): the open line is left first, as its own
      // step, and each change's fit is judged after it, from the scene as committed. One write.
      apply: (changes) => {
        line.current?.leaveLine()
        if (inViewMode(api)) return changes.map(() => null)
        const { writes, applied } = applyChanges(api.getSceneElements().filter(isMathAnchor).map(toMathAnchor), changes)
        const written = new Set(writeAnchorSources(api, writes))
        canvas.focusCanvas()
        return applied.map((record) => (record && written.has(record.anchorId) ? record : null))
      },
      show: (ids) => {
        showAnchors(api, ids)
        if (!canvas.panelDocks()) canvas.showSheetPanel({ open: false, tab: canvas.sheetPanel().tab })
        canvas.focusCanvas()
      },
    }
  }, [canvas, line, jumpTo])

  // The opened sheet: its start has loaded it (the vault's file, or on the web
  // the recovery copy once answered). `start` is the sheet's own, run once.
  const [opened, setOpened] = useState(false)
  useEffect(() => {
    if (!file) return
    let live = true
    void file.sheet.start().then(() => live && setOpened(true))
    return () => {
      live = false
    }
  }, [file])

  // At launch, where the panel docks, it opens unless it was last closed:
  // on Problems if the opened sheet has an error, else on Variables (M4d:
  // warnings alone don't open Problems). It waits for the opened sheet and for
  // an evaluation of all its math, since the first runs before the scene loads.
  const launched = useRef(false)
  useEffect(() => {
    if (!canvas || !sheet || !opened || launched.current) return
    if (sheet.length !== canvas.api.getSceneElements().filter(isMathAnchor).length) return
    launched.current = true
    if (memory.rememberedOpen() === false || !canvas.panelDocks()) return
    const tab: SheetPanelTab = errorCount(sheet) > 0 ? 'problems' : 'variables'
    canvas.showSheetPanel({ open: true, tab })
  }, [canvas, sheet, opened, memory])

  // An edit opens the panel on Format, and its end puts the panel back as it
  // was (section 8, M4d): closed if it was, else on its tab. From M4e it opens
  // the panel only where it docks (or on a phone, whose bottom sheet it stays):
  // on an editor too narrow to dock, an edit switches an open panel to Format
  // and opens nothing. From 0.7.0 an edit keeps the chat: opened while the
  // panel shows Math assistant, it leaves the panel as it is. A tab picked
  // during the edit stays while it lasts; closed during the edit, the panel
  // stays closed. What the app opens or restores itself is never remembered as
  // the user's choice: `automatic` is the state it asked for, until the panel
  // reports reaching it.
  const beforeEdit = useRef<SheetPanelState | null>(null)
  const automatic = useRef<SheetPanelState | null>(null)
  // An edit that ends from a press in the panel (its filter, a row's jump)
  // leaves the panel as it is: the user is working in it. Any key, or a press
  // anywhere else, ends that.
  const pressedInPanel = useRef(false)
  // The last press was a touch (section 4, Touch, M4d): told by the pointer,
  // not the device, so a mouse or a hovering pen on a tablet keeps hover.
  const [touch, setTouch] = useState(false)
  useEffect(() => {
    if (!canvasRoot) return
    const scope: EventTarget = vaultContainer ?? canvasRoot.ownerDocument
    const onPress = (event: Event) => {
      pressedInPanel.current = isInSheetPanel(event.target)
      setTouch((event as PointerEvent).pointerType === 'touch')
    }
    const onKey = () => {
      pressedInPanel.current = false
    }
    scope.addEventListener('pointerdown', onPress, true)
    scope.addEventListener('keydown', onKey, true)
    return () => {
      scope.removeEventListener('pointerdown', onPress, true)
      scope.removeEventListener('keydown', onKey, true)
    }
  }, [canvasRoot, vaultContainer])
  const showAutomatically = useCallback(
    (next: SheetPanelState) => {
      if (!canvas) return
      const now = canvas.sheetPanel()
      if (now.open === next.open && (!next.open || now.tab === next.tab)) {
        canvas.showSheetPanel(next) // only the tab Math settings opens changes
        return
      }
      automatic.current = next
      canvas.showSheetPanel(next)
    },
    [canvas],
  )
  // What is open, for the Format tab (section 4, Format tab, M4d).
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null)
  const phone = vault?.phone ?? false
  const onEdit = useCallback(
    (target: EditTarget | null) => {
      setEditTarget(target)
      if (!canvas) return
      // The view follows the caret: as a line or the title opens, on Enter,
      // on ↑ and ↓ and while typing (section 4, While editing a line, 0.2.1).
      if (target) followCaret(canvas, phone)
      if (target && !beforeEdit.current) {
        const before = canvas.sheetPanel()
        beforeEdit.current = before
        // An edit keeps the chat (section 8, Sheet panel, 0.7.0).
        if (before.open && before.tab === 'assistant') return
        showAutomatically({ open: before.open || phone || canvas.panelDocks(), tab: 'format' })
      } else if (!target && beforeEdit.current) {
        const before = beforeEdit.current
        beforeEdit.current = null
        if (pressedInPanel.current) return
        showAutomatically({ open: before.open && canvas.sheetPanel().open, tab: before.tab })
      }
    },
    [canvas, showAutomatically, phone],
  )

  // On a phone the keyboard and the sheet settle after the edit opens: the
  // caret is followed again each time the visible area changes.
  const editing = editTarget !== null
  useEffect(() => {
    if (!phone || !editing || !canvas) return
    const view = canvas.root.ownerDocument.defaultView
    const viewport = view?.visualViewport
    const clear = () => followCaret(canvas, true)
    viewport?.addEventListener('resize', clear)
    view?.addEventListener('resize', clear)
    return () => {
      viewport?.removeEventListener('resize', clear)
      view?.removeEventListener('resize', clear)
    }
  }, [phone, editing, canvas])

  // The one math element selected, alone: the Format tab's Edit opens it, as Enter does, and
  // Save to my formulas saves it once it has a title (section 8a, My formulas).
  const [selectedMath, setSelectedMath] = useState<string | null>(null)
  const [selectedSave, setSelectedSave] = useState<SaveState>('none')
  const [saveTargetId, setSaveTargetId] = useState<string | null>(null)
  // Whether the sheet has a titled math element: Add this sheet's formulas is on (#390).
  const [sheetTitled, setSheetTitled] = useState(false)
  useEffect(() => {
    if (!canvas) return
    const read = () => {
      const { selectedElementIds } = canvas.api.getAppState()
      const id = mathSelection(canvas.api) === 'one' ? Object.keys(selectedElementIds).find((key) => selectedElementIds[key]) ?? null : null
      setSelectedMath(id)
      const scene = canvas.api.getSceneElements()
      const target = saveTarget(scene, selectedElementIds)
      setSaveTargetId(target?.id ?? null)
      const own = target ? ownFormulaOf(target, scene) : null
      setSelectedSave(target === null ? 'none' : own === 'image' ? 'image' : own ? 'ready' : 'untitled')
      setSheetTitled(scene.some((element) => isMathAnchor(element) && ownFormulaOf(element, scene) !== null))
    }
    read()
    return canvas.api.onChange(read)
  }, [canvas])

  // Excalidraw's View mode (section 8, Preferences): the sheet reads, and nothing the app offers changes it.
  const [viewMode, setViewMode] = useState(false)
  useEffect(() => (canvas ? watchViewMode(canvas.api, setViewMode) : undefined), [canvas])

  // The Format tab's presses act on the open line or title (section 4, Format tab).
  const formatActions = useMemo(
    (): FormatActions => ({
      setFormat: (format) => line.current?.setFormat(format),
      setCommentFormat: (format) => line.current?.setCommentFormat(format),
      setTitleFormat: (format) => line.current?.setTitleFormat(format),
      moveTo: (target) => line.current?.moveTo(target),
      move: (direction) => line.current?.move(direction),
      // As Esc: the line leaves, and the keyboard goes back to the canvas.
      done: () => {
        line.current?.leaveLine()
        canvas?.focusCanvas()
      },
      edit: (anchorId) => line.current?.openLast(anchorId),
      setRules: (rows) => line.current?.setRules(rows),
      typeRules: (rows) => line.current?.typeRules(rows),
      saveRules: () => line.current?.saveRules(),
      leave: () => line.current?.leaveLine(),
      suggest: (text, caret) => line.current?.suggest(text, caret) ?? null,
    }),
    [line, canvas],
  )

  // A Symbols or Constants button (section 4, Symbols tab): into the open line,
  // else the one selected element's last line opens and takes it at its end.
  const canInsert = editTarget !== null || selectedMath !== null
  const insert = (symbol: SymbolInsert) => line.current?.insert(symbol, editTarget ? null : selectedMath)

  const jump = useCallback((target: PanelTarget) => jumpTo(target.anchorId, target.line), [jumpTo])

  // Save to my formulas (section 8a, My formulas): on only while one titled math element is
  // selected. It writes the store alone, so the sheet stays as clean as it was, and undo holds
  // nothing of it.
  const saveState: SaveState = selectedSave
  const { save: saveFormula } = myFormulas
  const saveOwn = useCallback(() => {
    if (!canvas || saveTargetId === null) return
    const scene = canvas.api.getSceneElements()
    const entry = ownFormulaOf(scene.find((element) => element.id === saveTargetId), scene)
    if (entry && entry !== 'image') saveFormula(entry)
  }, [canvas, saveTargetId, saveFormula])

  // Save as sheet… (section 8a, My formulas, #389): My formulas as an ordinary sheet, named in
  // the language shown; the web's Save picker or a download, a vault's New sheet route. The open
  // sheet, its clean mark and its undo stack are untouched.
  const saveFormulasSheet = useCallback(async () => {
    const shown = words()
    const sheet = formulasSheet(myFormulas.entries, shown)
    if (vault) {
      await vault.newSheet?.(sheet.name, sheet.text)
      return
    }
    try {
      await files?.saveAs(`${sheet.name}${SHEET_EXTENSION}`, sheet.text)
    } catch (error) {
      if (!canvas) return
      canvas.api.setToast({ message: shown.panel.formulas.saveSheetFailed(errorReason(error)), closable: true, duration: 6000 })
    }
  }, [myFormulas.entries, vault, files, canvas])

  // Add this sheet's formulas (section 8a, My formulas, #390): every titled math element on the
  // sheet, in the scene's order, with its grouped drawings, as Save would save it; one whose group
  // holds an image is skipped. The store alone, one write, then one toast that counts what went
  // in and names what was skipped. The sheet, its clean mark and its undo stack are untouched.
  const { importAll } = myFormulas
  const addSheetFormulas = useCallback(() => {
    if (!canvas) return
    const { incoming, skipped } = sheetFormulas(canvas.api.getSceneElements())
    importAll(incoming, (added) => {
      const w = words().panel.formulas
      const message = [w.added(added), ...(skipped.length > 0 ? [w.skippedImage(skipped)] : [])].join(' ')
      if (vault?.notify) vault.notify(message)
      else canvas.api.setToast({ message, closable: true, duration: 6000 })
    })
  }, [canvas, importAll, vault])

  // Remove (section 8a, My formulas): the store alone, then a toast with Undo, which puts the
  // entry back in its place. Neither is a step on the sheet, and neither marks it dirty.
  const { remove: removeFormula, restore: restoreFormula } = myFormulas
  const removeOwn = useCallback(
    async (entry: OwnFormula) => {
      const index = await removeFormula(entry)
      if (index === null || !canvas) return
      const w = words().panel.formulas
      const undo = () => void restoreFormula(entry, index)
      if (vault?.notify) {
        vault.notify(w.removed(entry.title), { label: w.undo, run: undo })
        return
      }
      canvas.api.setToast({
        message: (
          <>
            {w.removed(entry.title)}
            <button
              type="button"
              className="sheet-formulas__undo"
              // A no-focus button: an open line stays open.
              tabIndex={-1}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                undo()
                canvas.api.setToast(null)
              }}
            >
              {w.undo}
            </button>
          </>
        ),
        closable: true,
        duration: 6000,
      })
    },
    [canvas, removeFormula, restoreFormula, vault],
  )

  // Place on sheet (section 8a, Placing an entry): the entry's block, planned in the language
  // shown, is placed as Add math's element is. A line open at the press stays open, so Esc
  // while placing keeps it; with none, the canvas takes the keyboard, so Esc reaches placing.
  // The click leaves that line as its own step (a press on the canvas), then writes the block
  // and its selection as one; the panel is put back as it was at the press, on Formulas, before
  // the block's first input line opens, so that edit switches it to Format and its end comes
  // back to Formulas.
  const placeEntry = useCallback(
    (entry: FormulaEntry) => {
      if (!canvas) return
      const shown = words()
      // The figure goes beside the block, its renamed results relabelled (section 8a, Figures).
      const svg = FIGURES[entry.id]
      const asElement = (plan: EntryInsert) => ({
        source: plan.lines.join('\n'),
        formats: '',
        title: plan.title,
        plan,
        ...(svg ? { figure: figureImage(relabel(svg, plan.renames)) } : {}),
      })
      const panel = canvas.sheetPanel()
      const ghost = asElement(planEntryInsert(entry, shown))
      // "Use yours" reads the sheet at the click, with the block where it lands (section 8a).
      const atClick = (at: { x: number; y: number }) => {
        const anchors = canvas.api.getSceneElements().filter(isMathAnchor).map(toMathAnchor)
        return asElement(planEntryInsert(entry, shown, sheetAround(anchors, at, { width: NEW_ANCHOR_SIZE.width, height: estimatedHeight(ghost) })))
      }
      startPlacing(
        canvas.api,
        elementPayload(
          canvas.api,
          ghost,
          (anchorId, { plan }) => {
            showAutomatically(panel)
            line.current?.openAt(anchorId, plan.open.line, plan.open.caret)
            // One toast at insert names every input set only below (section 8a); nothing is stored.
            if (plan.belowOnly.length === 0) return
            const message = shown.formulas.placed.alsoBelow(plan.belowOnly)
            if (vault?.notify) vault.notify(message)
            else canvas.api.setToast({ message, closable: true, duration: 6000 })
          },
          atClick,
        ),
      )
      // On a phone the bottom sheet covers the canvas: it closes while placing waits for its tap,
      // and the click's `showAutomatically(panel)` opens it again with the first input line.
      if (phone) showAutomatically({ open: false, tab: panel.tab })
      if (!line.current?.isOpen()) canvas.focusCanvas()
    },
    [canvas, line, showAutomatically, vault, phone],
  )

  // Place on sheet for an own entry (section 8a, My formulas, "Placing an own entry"): as a
  // built-in entry is placed, but the block is the entry exactly as saved, its title format and
  // stored formats kept, with no figure; "use yours" reads the sheet at the click.
  const placeOwn = useCallback(
    (entry: OwnFormula) => {
      if (!canvas) return
      const shown = words()
      const asElement = (plan: OwnInsert) => ({
        source: plan.lines.join('\n'),
        formats: plan.formats,
        title: plan.title,
        titleFormat: plan.titleFormat,
        plan,
        // Its grouped drawings go back where they were, in one group with it (#388).
        ...(entry.drawings ? { drawings: entry.drawings } : {}),
      })
      const panel = canvas.sheetPanel()
      const ghost = asElement(planOwnInsert(entry, shown))
      const atClick = (at: { x: number; y: number }) => {
        const anchors = canvas.api.getSceneElements().filter(isMathAnchor).map(toMathAnchor)
        return asElement(planOwnInsert(entry, shown, sheetAround(anchors, at, { width: NEW_ANCHOR_SIZE.width, height: estimatedHeight(ghost) })))
      }
      startPlacing(
        canvas.api,
        elementPayload(
          canvas.api,
          ghost,
          (anchorId, { plan }) => {
            showAutomatically(panel)
            line.current?.openAt(anchorId, plan.open.line, plan.open.caret)
            if (plan.belowOnly.length === 0) return
            const message = shown.formulas.placed.alsoBelow(plan.belowOnly)
            if (vault?.notify) vault.notify(message)
            else canvas.api.setToast({ message, closable: true, duration: 6000 })
          },
          atClick,
        ),
      )
      if (phone) showAutomatically({ open: false, tab: panel.tab })
      if (!line.current?.isOpen()) canvas.focusCanvas()
    },
    [canvas, line, showAutomatically, vault, phone],
  )

  // Rename, from the form on a Variables row (section 4, Renaming a name,
  // 0.5.0): the plan the form showed is written to every anchor it changes in
  // one write, one undo step (section 6). A line still open is left first, as
  // its own step. Then the toast, and every changed line flashes where it is:
  // no scroll and no selection. The keyboard goes back to the canvas, so
  // Ctrl+Z reaches the sheet.
  const rename = useCallback(
    ({ target, newName, plan }: RenameRequest) => {
      if (!canvas || plan.refusal !== null) return
      line.current?.leaveLine()
      const changed = new Set(plan.lines.map(({ id }) => id))
      const blocks = canvas.api
        .getSceneElements()
        .filter(isMathAnchor)
        .map(toMathAnchor)
        .filter(({ id }) => changed.has(id))
      const written = writeAnchorSources(
        canvas.api,
        applyRename(blocks, plan.lines).map(({ id, source, formats }) => ({ anchorId: id, source, formats })),
      )
      canvas.focusCanvas()
      if (written.length === 0) return
      // Worded as it shows, in the language shown (section 13, Rename and Language).
      const message = words().offer.renamed(target.name, newName, plan.lines.length, touch)
      if (vault?.notify) vault.notify(message)
      else canvas.api.setToast({ message, closable: true, duration: 6000 })
      setFlash({ lines: plan.lines.map(({ id, line: index }) => ({ anchorId: id, line: index })), key: Date.now() })
    },
    [canvas, line, touch, vault],
  )

  // On a phone a rename's offer is a row at the top of the bottom sheet, the
  // newest of those waiting, and the sheet opens for a new one (section 8, On a phone).
  const [offers, setOffers] = useState<OffersShown | null>(null)
  const newest = offers?.followed.at(-1) ?? null
  const newestKey = newest?.offer.key
  useEffect(() => {
    if (!phone || !canvas || newestKey === undefined) return
    const now = canvas.sheetPanel()
    if (!now.open) showAutomatically({ open: true, tab: now.tab })
  }, [phone, canvas, newestKey, showAutomatically])
  const offerRow =
    phone && offers && newest ? (
      <OfferCard
        followed={newest}
        blocks={offers.blocks}
        titles={offers.titles}
        settings={settings}
        row={{ total: offers.followed.length }}
        touch
        onRename={() => line.current?.answerOffer(newest.offer.key, 'rename')}
        onKeep={() => line.current?.answerOffer(newest.offer.key, 'keep')}
      />
    ) : undefined

  // The flash lasts about 1.5 s; with reduced motion it is an outline that
  // stays until the next click. Either way, the next click clears it: on the
  // page on the web, inside the view in a vault.
  const clickScope = vault?.container
  useEffect(() => {
    if (!flash) return
    const view = clickScope?.ownerDocument.defaultView ?? window
    const scope: EventTarget = clickScope ?? window
    const clear = () => setFlash(null)
    const reduced = view.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const timer = reduced ? undefined : view.setTimeout(clear, 1500)
    scope.addEventListener('pointerdown', clear, { capture: true, once: true })
    return () => {
      view.clearTimeout(timer)
      scope.removeEventListener('pointerdown', clear, { capture: true })
    }
  }, [flash, clickScope])

  // Each panel tab has its own boundary (section 4, Unexpected failures),
  // tried again when what the tabs draw from changes.
  const tab = (content: ReactNode) => (
    <Boundary
      resetKeys={[sheet, editTarget, selectedMath, settings]}
      fallback={(failure) => (
        <p className="sheet-panel__failed" role="alert" title={failure.text}>
          <FailedNotice thing="tab" />
        </p>
      )}
    >
      {content}
    </Boundary>
  )

  const web = file?.web
  // Print… (section 11, Print flow), from 0.14.0 Export…'s Export pages…: on the web
  // also Ctrl+P, through the browser's dialog on the page itself (section 14, Print); in
  // a vault on a computer, through the view's route. One at a time.
  const printing = useRef(false)
  const page = settings.page
  const vaultPrint = vault?.print
  const print = useCallback(() => {
    if (!canvas || printing.current) return
    const printed = web
      ? printOnTheWeb(canvas, web.session, page, line)
      : vaultPrint && printInVault(canvas, vaultPrint, page, line)
    if (!printed) return
    printing.current = true
    void printed.finally(() => {
      printing.current = false
    })
  }, [canvas, web, vaultPrint, page, line])
  // In a vault, only where the view has a print route: a computer.
  const vaultPrintItem = vaultPrint ? print : undefined

  // Obsidian's Add math, Toggle Math settings, Open Math guide and Export… commands act on this tab.
  const handCommands = vault?.commands
  useEffect(() => {
    if (!handCommands || !canvas) return
    handCommands({
      addMath: canvas.addMath,
      toggleMathSettings: canvas.toggleSheetPanel,
      openMathGuide: canvas.openMathGuide,
      exportChooser,
    })
    return () => handCommands(null)
  }, [handCommands, canvas, exportChooser])
  const closeExport = useCallback(() => {
    setExporting(null)
    canvas?.focusCanvas()
  }, [canvas])
  // Export…'s notices: Excalidraw's toast on the web, Obsidian's `Notice` in a vault.
  const vaultNotice = vault?.notice
  const exportNotice = useCallback(
    (message: string) => (vaultNotice ? vaultNotice(message) : canvas?.api.setToast({ message, closable: true, duration: 6000 })),
    [vaultNotice, canvas],
  )
  // Pick an area… (section 11a, An area; 0.14.1): the chooser gives way to the picker, and comes back
  // with the area, or as it was. The area lasts until the chooser closes.
  const pickArea = useCallback(() => setExporting((now) => now && { ...now, picking: true }), [])
  const cancelPick = useCallback(() => setExporting((now) => now && { ...now, picking: false }), [])
  const areaPicked = useCallback(
    (box: Box) => {
      if (!canvas) return
      const { api } = canvas
      const scene = sceneBox(box, api.getAppState())
      setExporting({ area: pickedArea(api.getSceneElements(), scene), picked: { box, scene }, picking: false })
    },
    [canvas],
  )
  const pickedScene = exporting?.picked?.scene ?? null
  // Copy, inside the press's own handler: the picture still a promise, on the press's window's clipboard.
  const copy = useCallback(
    (view: Window) => {
      if (canvas) {
        const doc = canvas.root.ownerDocument
        void copyPicture(view, drawPicture({ doc, sheet: () => sheetToPicture(canvas, pickedScene), ownFile }), exportNotice)
      }
    },
    [canvas, pickedScene, ownFile, exportNotice],
  )
  // Save…, through the home's port: the Save picker or a download on the web, the attachment folder
  // in a vault. The name is the sheet's as it is now, in the language shown.
  const homeSave = web ? savePicture : vault?.savePicture
  const vaultFileName = vault?.fileName
  const save = useCallback(() => {
    if (canvas && homeSave) {
      const doc = canvas.root.ownerDocument
      const name = pictureName(web ? web.session.getState().name : (vaultFileName?.() ?? null))
      void savePictureWith(homeSave, drawPicture({ doc, sheet: () => sheetToPicture(canvas, pickedScene), ownFile }), name, exportNotice)
    }
  }, [canvas, pickedScene, homeSave, web, vaultFileName, ownFile, exportNotice])
  const exportDialog = exporting?.picking ? (
    canvas && <AreaPicker onPick={areaPicked} onCancel={cancelPick} forwardWheel={canvas.forwardWheel} />
  ) : exporting && (
    <ExportChooser
      area={exporting.area}
      picked={exporting.picked?.box}
      onPickArea={pickArea}
      onCopy={copy}
      onSave={homeSave && save}
      onPages={web ? print : vaultPrintItem}
      onClose={closeExport}
    />
  )

  const fileMenu = useMemo(
    () =>
      web && {
        open: () => void web.session.open(),
        save: () => void web.session.save(),
        saveAs: () => void web.session.saveAs(),
        exportChooser,
      },
    [web, exportChooser],
  )

  return (
    <AppShell
      canvas={
        <SheetCanvas
          initialElements={initialElements}
          onReady={setCanvas}
          embeds={!vault}
          vault={!!vault}
          theme={vault?.theme}
          preferences={vault ? vault.preferences : preferences}
          language={language}
          phone={phone}
          touch={touch}
          imageTool={imageTool ?? undefined}
          fileMenu={fileMenu ?? undefined}
          exportChooser={vault ? exportChooser : undefined}
          exportDialog={exportDialog || undefined}
          sheetPanel={{
            errors,
            format: tab(
              <FormatTab
                sheet={sheet ?? []}
                target={editTarget}
                selected={selectedMath}
                resultColor={settings.resultColor}
                touch={touch}
                phone={phone}
                actions={formatActions}
              />,
            ),
            // On touch, while a line or the title is open (section 4, Touch).
            quickKeys: touch && editing ? <QuickKeys onInsert={insert} /> : undefined,
            offer: offerRow,
            compact: editing,
            symbols: tab(<SymbolsTab canInsert={canInsert} onInsert={insert} />),
            variables: tab(
              <VariablesTab
                sheet={sheet ?? []}
                onJump={jump}
                settings={settings}
                onRename={rename}
                onCancel={canvas?.focusCanvas}
              />,
            ),
            problemsTab: tab(<ProblemsTab sheet={sheet ?? []} onJump={jump} />),
            settings:
              file &&
              tab(
                <SettingsTab
                  settings={settings}
                  readOnly={viewMode}
                  onChange={(next) => {
                    if (!canvas || !inViewMode(canvas.api)) file.sheet.setSettings(next)
                  }}
                />,
              ),
            viewMode,
            constants: tab(<ConstantsTab settings={settings} canInsert={canInsert} onInsert={insert} />),
            // The formula library (section 8a); its open groups are remembered per device.
            formulas: tab(
              <FormulasTab
                memory={memory}
                onPlace={viewMode ? undefined : placeEntry}
                own={myFormulas.entries}
                onRenameOwn={myFormulas.rename}
                onRemoveOwn={(entry) => void removeOwn(entry)}
                onPlaceOwn={viewMode ? undefined : placeOwn}
                onAddSheet={addSheetFormulas}
                canAddSheet={sheetTitled}
                footer={
                  <FormulasFooter
                    save={saveState}
                    onSave={saveOwn}
                    clash={myFormulas.clash}
                    onAnswer={myFormulas.answer}
                    failure={myFormulas.failure}
                    kept={vault ? 'vault' : 'web'}
                    onSaveSheet={vault && !vault.newSheet ? undefined : () => void saveFormulasSheet()}
                    hasEntries={myFormulas.entries.length > 0}
                    onAddSheet={addSheetFormulas}
                    canAddSheet={sheetTitled}
                    importClash={myFormulas.importClash}
                    onAnswerImport={myFormulas.answerImport}
                  />
                }
              />,
            ),
            // Only where the home passed the ports (section 14, 0.7.0).
            assistant:
              assistant &&
              tab(
                <AssistantTab
                  ports={assistant}
                  vault={vault !== undefined}
                  conversation={conversation}
                  sheet={assistantSheet ?? undefined}
                />,
              ),
            // Per device, never in the file (section 8, M4e).
            width: memory,
            // Remembered per home; a floating panel closes by itself, so
            // only a docked panel's choice counts.
            onChange: (open, tab) => {
              // The panel an edit opens covers part of the canvas once it is
              // drawn: the caret is followed again in what is left.
              if (open && editing && canvas) followCaret(canvas, phone)
              const asked = automatic.current
              if (asked && asked.open === open && (!open || asked.tab === tab)) {
                // The line wraps short of the panel its edit opened (section 4, The field wraps).
                if (open && editing) line.current?.rewrap()
                automatic.current = null
                return
              }
              if (canvas?.panelDocks()) memory.rememberOpen(open)
            },
          }}
        />
      }
      overlay={
        canvas &&
        file && (
          <>
            <MathOverlay
              api={canvas.api}
              canvasRoot={canvas.root}
              keyScope={vault?.container}
              forwardWheel={canvas.forwardWheel}
              focusCanvas={canvas.focusCanvas}
              control={line}
              keepClean={file.sheet.keepClean}
              onEvaluated={onEvaluated}
              onEdit={onEdit}
              onTyped={box.typing}
              settings={settings}
              resultColor={settings.resultColor}
              touch={touch}
              phone={phone}
              onCaretRow={() => followCaret(canvas, phone)}
              flash={flash}
              onRenameOffer={rename}
              onOffers={phone ? setOffers : undefined}
            />
            {web && <FileChrome session={web.session} dialogs={web.dialogs} canvasRoot={canvas.root} print={print} exportChooser={exportChooser} updates={updates} launched={launches} />}
          </>
        )
      }
    />
  )
}

/**
 * The follow rule (docs/spec-v1.md section 4, While editing a line, 0.2.1,
 * #191): once the edit has laid out, the canvas scrolls the least distance
 * that puts the caret's row inside the visible area less the margin. Only
 * while the open field has the keyboard, so typing in a Format tab field
 * doesn't move the view.
 */
function followCaret(canvas: SheetCanvasHandle, phone: boolean) {
  const document = canvas.root.ownerDocument
  document.defaultView?.requestAnimationFrame(() => {
    const field = canvas.root.closest('.app-shell__stage')?.querySelector<HTMLTextAreaElement>('.math-element__field')
    if (!field || document.activeElement !== field) return
    const area = visibleArea(canvas.root, phone)
    scrollIntoArea(canvas.api, caretRow(field, area.right - area.left - 2 * FOLLOW_MARGIN), area)
  })
}

/**
 * The sheet as it is drawn, for the print view (section 11, Print): the
 * drawings from the scene, each math element at its anchor's place with its
 * laid-out body's size and rows, and the overlay's view to copy. Both homes
 * read it the same way.
 */
function sheetToPrint(canvas: SheetCanvasHandle, page: PageSetting, inlineFonts = false): SheetToPrint {
  const stage = canvas.root.closest('.app-shell__stage') ?? canvas.root
  const { views, colors } = printViews(stage)
  const elements = anchorPlaces(canvas.api).flatMap((anchor) => {
    const view = views.get(anchor.id)
    return view ? [{ ...anchor, width: view.width, height: view.height, rows: view.rows, view: view.view }] : []
  })
  return {
    drawings: drawingBoxes(canvas.api),
    elements,
    page,
    colors,
    drawingsOn: (top, bottom) => drawingsSvg(canvas.api, top, bottom, { inlineFonts }),
    rowNodes: printRowNodes,
  }
}

/**
 * The sheet as it is drawn, for a picture (section 11a, What a picture holds): only what the
 * selection pictures by Excalidraw's rule, or the whole sheet with nothing selected; each pictured
 * math element at its anchor's place with its laid-out body; and the drawings by Excalidraw. With a
 * picked `area` (An area, 0.14.1) the selection doesn't count: the whole sheet, cut at the area's edge.
 */
function sheetToPicture(canvas: SheetCanvasHandle, area: Box | null): SheetToPicture {
  const stage = canvas.root.closest('.app-shell__stage') ?? canvas.root
  const { views, colors } = printViews(stage)
  const pictured = area ? picturedElements(canvas.api.getSceneElements(), {}) : pictureSelection(canvas.api)
  const elements = anchorPlaces(canvas.api).flatMap((anchor) => {
    const view = pictured.math.has(anchor.id) ? views.get(anchor.id) : undefined
    return view ? [{ ...anchor, width: view.width, height: view.height, rows: view.rows, view: view.view }] : []
  })
  return {
    drawings: boundsOf(pictured.drawings),
    clip: pictured.frame && boundsOf([pictured.frame]),
    area,
    elements,
    colors,
    rowNodes: printRowNodes,
    drawingsOn: (region, scale) => drawingsCanvas(canvas.api, pictured, region, scale, canvas.root.ownerDocument),
  }
}

/**
 * Print… on the web (section 11, Print flow; section 14, Print): an open line
 * ends first and is drawn closed, then the pages are built on the page itself
 * and the browser's dialog opens, the window's title the plain name while it
 * is open (section 8). `window.print()` returns when the dialog closes.
 */
async function printOnTheWeb(
  canvas: SheetCanvasHandle,
  session: { getState: () => { name: string | null } },
  page: PageSetting,
  line: { current: LineEditControl | null },
): Promise<void> {
  const doc = canvas.root.ownerDocument
  const view = doc.defaultView
  await leaveLine(canvas, line)
  const { name } = session.getState()
  await printSheet({
    doc,
    sheet: () => sheetToPrint(canvas, page),
    // The footer's name, "Untitled" in the language shown (section 11, Furniture).
    name: name ?? words().file.untitled,
    title: {
      get: () => doc.title,
      set: (title) => {
        doc.title = title
      },
      plain: displayName(name),
    },
    print: () => view?.print(),
    notify: (message) => canvas.api.setToast({ message, closable: true, duration: 6000 }),
  })
}

/** Print… ends an open line first, as Esc does, and the overlay draws it closed before it is copied. */
async function leaveLine(canvas: SheetCanvasHandle, line: { current: LineEditControl | null }): Promise<void> {
  const view = canvas.root.ownerDocument.defaultView
  line.current?.leaveLine()
  await new Promise<void>((resolve) => (view ? view.requestAnimationFrame(() => resolve()) : resolve()))
}

/**
 * Print… in a vault (section 11, Changed on 2026-11-15): an open line ends
 * first, then the view's route builds the pages in its hidden frame, with
 * Excalidraw's fonts inside the drawings' SVG, since the frame hasn't loaded them.
 */
async function printInVault(
  canvas: SheetCanvasHandle,
  route: NonNullable<VaultHome['print']>,
  page: PageSetting,
  line: { current: LineEditControl | null },
): Promise<void> {
  await leaveLine(canvas, line)
  await route(() => sheetToPrint(canvas, page, true), page)
}

/**
 * The math element Save to my formulas would save (section 8a, My formulas): the one math
 * element selected, alone or through its group (every other element selected is in its
 * outermost group); null for anything else.
 */
function saveTarget(scene: readonly ExcalidrawElement[], selectedIds: Readonly<Record<string, boolean>>): ExcalidrawElement | null {
  const selected = scene.filter(({ id }) => selectedIds[id])
  const math = selected.filter(isMathAnchor)
  if (math.length !== 1) return null
  const [anchor] = math
  const outer = anchor.groupIds.at(-1)
  return selected.every((element) => element === anchor || (outer !== undefined && element.groupIds.includes(outer))) ? anchor : null
}

