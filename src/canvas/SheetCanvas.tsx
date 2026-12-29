import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Excalidraw, FONT_FAMILY, MainMenu, Sidebar, WelcomeScreen, restoreAppState, useI18n } from '@excalidraw/excalidraw'
import type { ExcalidrawElement, ExcalidrawEmbeddableElement } from '@excalidraw/excalidraw/element/types'
import type { AppState, ExcalidrawImperativeAPI, ExcalidrawProps, LibraryItems, UIOptions } from '@excalidraw/excalidraw/types'
import '@excalidraw/excalidraw/index.css'
import { startAddMath } from './addMath.ts'
import { isPlacing } from './placing.ts'
import { IMAGE_TOO_BIG_SIZE, insertImage, measureIn, takeOverImageTool, type PickedImage } from './imageTool.ts'
import { markMathSelection, markTouch } from './mathSelection.ts'
import { inViewMode, watchViewMode } from './viewMode.ts'
import { keepMenuKeys } from './menuKeys.ts'
import { askEmbedsAgain, drawsEmbed, validateEmbed } from './embeds.ts'
import { placeSvgLayer } from './svgLayer.ts'
import { keptLibrary } from './keptContent.ts'
import { keepDropped } from './sheetDrop.ts'
import { openSheetLink, takeMiddleClicks } from './sheetLinks.ts'
import { keepPasted, notePastes } from './sheetPaste.ts'
import { SHEET_PANEL_TABS, SHEET_SIDEBAR_CLASS, type SheetPanelTab } from './panelPresses.ts'
import { BottomSheet } from './BottomSheet.tsx'
import { PanelResizeHandle } from './PanelResizeHandle.tsx'
import { PANEL_WIDTH, clampPanelWidth, docksAbove, type PanelWidthMemory } from './panelWidth.ts'
import { closeMoreTools, markMoreTools, useMoreToolsSlot } from './moreTools.ts'
import type { SheetTheme, ThemeMemory } from './theme.ts'
import {
  preferencesAppState,
  readPreferences,
  samePreferences,
  type Preferences,
  type PreferencesMemory,
} from './preferences.ts'
import { DEFAULT_LANGUAGE, LANGUAGES, isSheetLanguage, type LanguageMemory, type SheetLanguage } from './language.ts'
import { EXPORT_CLASS, swallowCopyAsPngKey, VAULT_CLASS } from './vaultItems.ts'
import { SheetCommandPalette } from './commandPalette.tsx'
import { StylePanelButtons, computerFormFactor } from './stylePanel.tsx'
import { MathGuide } from '../guide/MathGuide.tsx'
import { showLanguage, useWords, words as wordsNow } from '../text/words.ts'
import './SheetCanvas.css'

/**
 * Re-dispatches a wheel event that landed on something outside Excalidraw
 * (an overlay control) onto Excalidraw's canvas, so scroll/pinch over math
 * still pans and zooms. Excalidraw listens for `wheel` on its own container
 * and only acts on canvas/textarea targets inside it.
 */
export type ForwardWheel = (event: WheelEvent) => void

/** What modules outside the canvas (the math overlay) get to work with. */
export interface SheetCanvasHandle {
  /** Excalidraw's public imperative API: scene, app state, subscriptions. */
  api: ExcalidrawImperativeAPI
  forwardWheel: ForwardWheel
  /** Gives the keyboard to Excalidraw, which only hears keys inside its container. */
  focusCanvas: () => void
  /** The element Excalidraw fills, the same box as the overlay's stage. */
  root: HTMLElement
  /** Add math, as its More tools item does: placing starts and the canvas takes the keyboard. */
  addMath: () => void
  /** Math settings, as its More tools item does: the panel opens on its last tab, or closes. */
  toggleSheetPanel: () => void
  /** Whether the Sheet panel is open, and its tab: the one shown, or the one Math settings opens. */
  sheetPanel: () => SheetPanelState
  /**
   * Opens the panel on `tab`, or closes it with `tab` as the one Math settings
   * opens next (an edit's open and restore, section 8, M4d).
   */
  showSheetPanel: (state: SheetPanelState) => void
  /**
   * Whether the panel docks beside the sheet at the editor's width (section 8,
   * M4e): read from the docking width Excalidraw is given, so the two never
   * differ. Never on a phone, whose panel is the bottom sheet.
   */
  panelDocks: () => boolean
  /** ☰ → Math guide: opens the guide's dialog (section 8, Math guide, M4d). */
  openMathGuide: () => void
  /** Tells the user that a file held something a sheet doesn't keep (section 7, What a sheet keeps). */
  partLeftOut: () => void
}

/** The Sheet panel's state: open or closed, and its tab. */
export interface SheetPanelState {
  open: boolean
  tab: SheetPanelTab
}

/** The ☰ menu's file items (docs/spec-v1.md section 8). */
export interface FileMenu {
  open: () => void
  save: () => void
  saveAs: () => void
  /**
   * Export… (section 11a, 0.14.0): the item in Print…'s place, with Ctrl+Shift+E.
   * Ctrl+P still prints, through the file chrome's keys.
   */
  exportChooser: () => void
}

export { SHEET_SIDEBAR_CLASS } from './panelPresses.ts'

/** Excalidraw's sidebar name for the Sheet panel. */
export const SHEET_PANEL = 'sheet'

export { SHEET_PANEL_TABS, type SheetPanelTab } from './panelPresses.ts'

/** What fills the Sheet panel (docs/spec-v1.md section 8); the canvas draws its frame. */
export interface SheetPanelSlot {
  /** Errors (M4d: warnings alone show none): the badge on Math settings, More tools and Problems. */
  errors: number
  /** The open line's or title's format (M4d). */
  format?: ReactNode
  /** Buttons that type at the caret (M4d). */
  symbols?: ReactNode
  variables: ReactNode
  problemsTab: ReactNode
  settings?: ReactNode
  /** The built-in constants. */
  constants?: ReactNode
  /** The formula library (section 8a, The Formulas tab): the tab after Constants. */
  formulas?: ReactNode
  /**
   * The Math assistant (section 8, Math assistant, 0.7.0): the last tab, on a
   * phone the bottom sheet's too (0.15.0), and its More tools item. Unset, there is neither.
   */
  assistant?: ReactNode
  /**
   * The pinned row above the tab icons, on touch while a line or the title is
   * open (section 4, Touch, M4d); unset, there is none.
   */
  quickKeys?: ReactNode
  /**
   * Set while View mode is on: its line at the panel's top, above everything
   * else, in both its forms (section 8, Preferences; section 13), worded in the
   * language shown. Unset, there is none.
   */
  viewMode?: boolean
  /**
   * On a phone, the rename's offer as a row at the top of the bottom sheet,
   * above the quick keys (section 8, On a phone, 0.5.0); unset, there is none.
   */
  offer?: ReactNode
  /** A line or the title is open: on a phone the bottom sheet is short (section 8, On a phone). */
  compact?: boolean
  /** Opened, closed, or moved to another tab. */
  onChange?: (open: boolean, tab: SheetPanelTab) => void
  /**
   * Where the panel's width is remembered (section 8, M4e): read once, and
   * told the width each drag or key ends at. Unset, the width lasts as long
   * as the canvas.
   */
  width?: PanelWidthMemory
}

export interface SheetCanvasProps {
  /** Called once Excalidraw has mounted. */
  onReady?: (handle: SheetCanvasHandle) => void
  /** Scene to start with. */
  initialElements?: readonly ExcalidrawElement[]
  /** The app's file items, at the top of the ☰ menu. */
  fileMenu?: FileMenu
  /**
   * Export… in a vault (section 11a, 0.14.0), on every device: the first
   * ☰ item, with no key, in Print…'s place. The web's is `fileMenu`'s.
   */
  exportChooser?: () => void
  /**
   * Export…'s chooser while it is open (section 11a), drawn inside Excalidraw's box as the Math
   * guide is, so it takes Excalidraw's theme and stays in the view's own container.
   */
  exportDialog?: ReactNode
  /** Math settings: its More tools item and the panel. */
  sheetPanel?: SheetPanelSlot
  /**
   * Whether Excalidraw may load embeds (YouTube, Figma…) in iframes. The web
   * draws those `validateEmbed` lets through; the plugin turns them off, since it makes no
   * request (docs/spec-v1.md section 12a, Data protection).
   */
  embeds?: boolean
  /**
   * Set in a vault: Excalidraw's image tool opens the vault's own picker
   * instead of the operating system's (docs/spec-v1.md section 12a, Reach).
   */
  imageTool?: ImageToolSlot
  /**
   * Set in an Obsidian tab: the items docs/spec-v1.md section 8 lists as
   * hidden in the plugin are hidden (`VAULT_CLASS`), and Excalidraw's AI items
   * are off.
   */
  vault?: boolean
  /**
   * Where light or dark is remembered: the canvas opens in the mode last
   * chosen, and tells the memory each change. Unset (the web), it opens light
   * and remembers nothing.
   */
  theme?: ThemeMemory
  /**
   * Where nine of ☰ → Preferences, and the style panel, are remembered (section 8, Preferences):
   * the canvas starts with them, and tells the memory each change. Unset, it
   * starts with Excalidraw's own and remembers nothing.
   */
  preferences?: PreferencesMemory
  /**
   * Where ☰ → Language is remembered (section 8, Language, 0.5.0): the canvas
   * opens in the language last chosen, English until one is, and tells the
   * memory each choice. Unset, a choice lasts as long as the canvas.
   */
  language?: LanguageMemory
  /**
   * On a phone (the plugin's `Platform.isPhone`, section 8, On a phone, M4d)
   * the Sheet panel is a bottom sheet (`BottomSheet.tsx`) in place of
   * Excalidraw's sidebar; the handle and Math settings act on it the same way.
   */
  phone?: boolean
  /**
   * The last press in the view was a touch (section 4, Touch, M4d): the hint
   * for one math element and the welcome hint name the taps.
   */
  touch?: boolean
  /** On a phone, where Excalidraw draws no toast: how the canvas's own messages are shown (`VaultHome.notify`). */
  notify?: (message: string) => void
}

/** How long Excalidraw may take to show its toast for a paste or a drop. */
const EXCALIDRAW_TOAST_MS = 300

/**
 * What is drawn in place of an embed that isn't one the web app draws, its address; null leaves
 * the embed to Excalidraw. It is asked at each drawing (`embeds.ts`).
 */
const embedNotDrawn = ({ link }: ExcalidrawEmbeddableElement) =>
  link && drawsEmbed(link) ? null : (
    <div style={{ display: 'grid', placeItems: 'center', height: '100%', overflowWrap: 'anywhere', textAlign: 'center' }}>{link}</div>
  )

/** The vault's image picker, and where the tool's key is heard. */
export interface ImageToolSlot {
  /** The view's own container. */
  keys: HTMLElement
  /** Lists the vault's images and reads the one picked; null when nothing is. */
  pick: () => Promise<PickedImage | null>
  /** On a phone, where Excalidraw draws no toast: how a refusal is shown (`VaultHome.notify`). */
  notify?: (message: string) => void
}

/**
 * Excalidraw's own open, save and export, turned off: its save drops the
 * sheet's block (ADR 0004). Its Ctrl+Shift+S and Ctrl+Shift+E ignore these, so
 * the file chrome takes those keys itself.
 */
const CANVAS_ACTIONS: UIOptions['canvasActions'] = { loadScene: false, saveToActiveFile: false, saveAsImage: false, export: false }

/**
 * New text starts in the Normal font, for headings and prose beside the math,
 * and can still switch to hand-drawn (docs/spec-v1.md section 4, Text on the
 * sheet). New shapes keep Excalidraw's defaults.
 */
const INITIAL_APP_STATE = { currentItemFontFamily: FONT_FAMILY.Nunito }

/**
 * The drawing surface: the official, unforked Excalidraw component.
 * The `src/canvas/` modules are the only ones that import
 * `@excalidraw/excalidraw` at runtime (ADR 0001).
 */
export function SheetCanvas({
  onReady,
  initialElements,
  fileMenu,
  exportChooser,
  exportDialog,
  sheetPanel,
  embeds = true,
  imageTool,
  vault = false,
  theme,
  preferences,
  language: languageMemory,
  phone = false,
  touch = false,
  notify,
}: SheetCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const words = useWords()
  // The tab Math settings opens: the one last shown.
  const lastTab = useRef<SheetPanelTab>('variables')
  const [docked, setDocked] = useState(true)
  // The panel's width (section 8, M4e): the remembered one, read once, then
  // the drag handle's. It is the `--sheet-panel-width` this box hands down to
  // Excalidraw's `--right-sidebar-width` (`SheetCanvas.css`), and the docking
  // width follows it: one value, passed to Excalidraw and read by `panelDocks`.
  const widthMemory = sheetPanel?.width
  const [panelWidth, setPanelWidth] = useState(() => clampPanelWidth(widthMemory?.rememberedWidth() ?? PANEL_WIDTH))
  const docksAboveRef = useRef(docksAbove(panelWidth))
  const showPanelWidth = useCallback((width: number) => {
    docksAboveRef.current = docksAbove(width)
    setPanelWidth(width)
  }, [])
  const uiOptions = useMemo(
    (): Partial<UIOptions> => ({ canvasActions: CANVAS_ACTIONS, dockedSidebarBreakpoint: docksAbove(panelWidth), getFormFactor: computerFormFactor }),
    [panelWidth],
  )
  // On a phone the panel is the bottom sheet, whose state is held here.
  const [bottom, setBottom] = useState<SheetPanelState>({ open: false, tab: 'variables' })
  const bottomRef = useRef(bottom)
  const showBottom = useCallback((next: SheetPanelState) => {
    lastTab.current = next.tab
    bottomRef.current = next
    setBottom(next)
  }, [])
  // The bottom sheet reports each change, as Excalidraw's sidebar does.
  const onPanelChange = useRef(sheetPanel?.onChange)
  useLayoutEffect(() => {
    onPanelChange.current = sheetPanel?.onChange
  })
  const reported = useRef(bottom)
  useEffect(() => {
    if (reported.current === bottom) return
    reported.current = bottom
    onPanelChange.current?.(bottom.open, bottom.tab)
  }, [bottom])
  // The same box as `containerRef`, as state, for what waits on it.
  const [root, setRoot] = useState<HTMLElement | null>(null)
  const moreTools = useMoreToolsSlot(root)
  // The Math guide's dialog (section 8, Math guide), from ☰ or Obsidian's command.
  const [guideOpen, setGuideOpen] = useState(false)
  const openMathGuide = useCallback(() => setGuideOpen(true), [])

  const forwardWheel = useCallback((event: WheelEvent) => {
    const canvas = containerRef.current?.querySelector('canvas')
    if (!canvas) return
    // Stop the browser acting on it too (ctrl+wheel would zoom the page).
    event.preventDefault()
    canvas.dispatchEvent(new WheelEvent(event.type, event))
  }, [])

  const focusCanvas = useCallback(() => {
    containerRef.current?.querySelector<HTMLElement>('.excalidraw')?.focus()
  }, [])

  // Excalidraw's language (section 8, Language): the one last chosen, else
  // English, read once; then each choice in ☰. Excalidraw holds one language
  // for the whole page, so in a vault a choice in another tab reaches this one
  // too: `LanguageShown` follows it, once Excalidraw has loaded its texts.
  const [langCode, setLangCode] = useState<SheetLanguage>(() => languageMemory?.rememberedLanguage() ?? DEFAULT_LANGUAGE)
  // Excalidraw's own words, in the language it shows: the image-too-big toast is its text.
  const excalidrawText = useRef<ExcalidrawText | null>(null)
  const followLanguage = useCallback((shown: string, text: ExcalidrawText) => {
    excalidrawText.current = text
    if (isSheetLanguage(shown)) setLangCode(shown)
  }, [])
  const chooseLanguage = useCallback(
    (next: SheetLanguage) => {
      setLangCode(next)
      languageMemory?.rememberLanguage(next)
    },
    [languageMemory],
  )

  // The mode the canvas opens in: the one last chosen, else light; and the
  // remembered preferences, over Excalidraw's own defaults. Read once.
  const [initialData] = useState(() => ({
    elements: initialElements ?? [],
    appState: {
      ...INITIAL_APP_STATE,
      ...preferencesAppState(preferences?.rememberedPreferences() ?? {}, restoreAppState(null, null)),
      theme: theme?.rememberedTheme() ?? 'light',
    },
  }))

  // The style panel, hidden until its palette button shows it (section 8, Style panel buttons).
  const [stylePanelOpen, setStylePanelOpen] = useState(() => preferences?.rememberedPreferences().stylePanelOpen ?? false)

  // Excalidraw hands out its API from its own constructor, which can run before
  // this container is attached. So the handle goes out from an effect, once both
  // exist, rather than from that callback.
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null)

  // The canvas's own messages: at once, or after a paste, a drop or an open, whose own toast from
  // Excalidraw may hold a button (Split into separate text elements): it comes a moment later, and
  // ours follows once it has gone. A message of ours that still shows is replaced.
  const ownToast = useRef<AppState['toast']>(null)
  const say = useCallback(
    (message: string) => {
      if (notify) return notify(message)
      ownToast.current = { message, closable: true, duration: 6000 }
      api?.setToast(ownToast.current)
    },
    [api, notify],
  )
  const sayAfter = useCallback(
    (message: string) => {
      if (notify) return notify(message)
      const sayWhenFree = () => {
        if (!api) return
        const shown = api.getAppState().toast
        if (!shown || shown === ownToast.current) say(message)
        // Not at once: the next paste closes Excalidraw's offer, and may make one of its own.
        else api.onStateChange({ predicate: ({ toast }) => toast !== shown, callback: soon, once: true })
      }
      const soon = () => void window.setTimeout(sayWhenFree, EXCALIDRAW_TOAST_MS)
      soon()
    },
    [api, notify, say],
  )
  const partLeftOut = useCallback(() => sayAfter(wordsNow().canvas.partLeftOut), [sayAfter])
  // For the handle, which stays the same one.
  const partLeftOutRef = useRef(partLeftOut)
  useLayoutEffect(() => {
    partLeftOutRef.current = partLeftOut
  })
  const onReadyRef = useRef(onReady)
  useLayoutEffect(() => {
    onReadyRef.current = onReady
  })
  useEffect(() => {
    const root = containerRef.current
    if (!api || !root) return
    const addMath = () => {
      startAddMath(api)
      // The keyboard goes to the canvas, so Esc cancels and M keeps placing.
      focusCanvas()
    }
    const toggleSheetPanel = phone
      ? () => showBottom({ open: !bottomRef.current.open, tab: lastTab.current })
      : () => api.toggleSidebar({ name: SHEET_PANEL, tab: lastTab.current })
    const sheetPanel = (): SheetPanelState => {
      if (phone) return { open: bottomRef.current.open, tab: lastTab.current }
      const open = api.getAppState().openSidebar
      const shown = open?.name === SHEET_PANEL
      return { open: shown, tab: shown && isPanelTab(open.tab) ? open.tab : lastTab.current }
    }
    const showSheetPanel = ({ open, tab }: SheetPanelState) => {
      lastTab.current = tab
      if (phone) showBottom({ open, tab })
      else if (open) api.toggleSidebar({ name: SHEET_PANEL, tab, force: true })
      else if (sheetPanel().open) api.toggleSidebar({ name: SHEET_PANEL, force: false })
    }
    const panelDocks = () => !phone && root.clientWidth > docksAboveRef.current
    onReadyRef.current?.({
      api,
      forwardWheel,
      focusCanvas,
      root,
      addMath,
      toggleSheetPanel,
      sheetPanel,
      showSheetPanel,
      panelDocks,
      openMathGuide,
      partLeftOut: () => partLeftOutRef.current(),
    })
  }, [api, forwardWheel, focusCanvas, phone, showBottom, openMathGuide])

  // Excalidraw's own box, where the bottom sheet and the Math guide are drawn,
  // so they take its theme. Excalidraw has drawn it by the time its API is handed out.
  const excalidrawBox = useMemo(
    () => (api && root ? root.querySelector<HTMLElement>('.excalidraw') : null),
    [api, root],
  )

  // Excalidraw decides whether its sidebar fits (docks) from the docking width
  // only when its window or its box is resized: since the canary a new
  // `UIOptions.dockedSidebarBreakpoint` alone changes nothing (0.18.1 read it
  // again in `componentDidUpdate`). So when a new width takes the panel across
  // the docking width, Excalidraw is told with the `resize` it listens for, on
  // the view's window and, for a tab moved to a pop-out, the code's own. One
  // event for each crossing, none for a drag that stays on one side. Its public
  // `refresh` then draws it. No scene change, no undo step (the panel run).
  const drawnWidth = useRef(panelWidth)
  useEffect(() => {
    if (!api || drawnWidth.current === panelWidth) return
    const docked = (width: number) => !!root && root.clientWidth > docksAbove(width)
    const crossed = docked(drawnWidth.current) !== docked(panelWidth)
    drawnWidth.current = panelWidth
    if (crossed && root) {
      const view = root.ownerDocument.defaultView
      for (const target of new Set([view, window])) target?.dispatchEvent(new Event('resize'))
    }
    api.refresh()
  }, [api, panelWidth, root])

  // Excalidraw's Copy to clipboard as PNG is hidden (section 11a, 0.14.0), and its key copies
  // nothing: Export…'s Copy is the only PNG route.
  useEffect(() => {
    if (root) return swallowCopyAsPngKey(root)
  }, [root])

  // A change of light or dark (☰ Dark mode, Alt+Shift+D) is remembered.
  useEffect(() => {
    if (!api || !theme) return
    let last: SheetTheme = api.getAppState().theme
    return api.onChange((_elements, appState) => {
      if (appState.theme === last) return
      last = appState.theme
      theme.rememberTheme(last)
    })
  }, [api, theme])

  // Each change of a preference is remembered for the next sheet (section 8, Preferences).
  const lastPreferences = useRef<Preferences | null>(null)
  useEffect(() => {
    if (!api || !preferences) return
    const remember = (appState: AppState) => {
      const now = readPreferences(appState, stylePanelOpen)
      const last = lastPreferences.current
      lastPreferences.current = now
      if (last && !samePreferences(now, last)) preferences.rememberPreferences(now)
    }
    remember(api.getAppState())
    return api.onChange((_elements, appState) => remember(appState))
  }, [api, preferences, stylePanelOpen])

  // More tools' button shows placing and the error count while it is closed.
  const errors = sheetPanel?.errors ?? 0
  useEffect(() => {
    if (!api || !root) return
    const mark = () => markMoreTools(root, { placing: isPlacing(api.getAppState()), problems: errors })
    mark()
    return api.onChange(mark)
  }, [api, root, errors])

  // In a vault the image tool picks from the vault, and the picked image is copied in.
  useEffect(() => {
    if (!api || !root || !imageTool) return
    return takeOverImageTool(root, imageTool.keys, () => {
      // Its key 9 is still heard in View mode, where an image would change the sheet.
      if (inViewMode(api)) return
      void imageTool.pick().then((image) => {
        if (!image) return
        const tooBig = excalidrawText.current?.('errors.fileTooBig', IMAGE_TOO_BIG_SIZE) ?? ''
        return insertImage(api, image, measureIn(root.ownerDocument), tooBig, imageTool.notify)
      })
    })
  }, [api, root, imageTool])

  // What comes in by Excalidraw's own routes, and what goes out by a link (section 7, What a
  // sheet keeps; section 8, Links on the sheet). A file's scene is `loadScene`'s.
  useEffect(() => (root ? notePastes(root) : undefined), [root])
  const onPaste = useCallback<NonNullable<ExcalidrawProps['onPaste']>>(
    (data, event) => {
      const leftOut = keepPasted(data, event)
      if (leftOut) sayAfter(leftOut === 'picture' ? words.canvas.pictureLeftOut : words.canvas.partLeftOut)
      return true
    },
    [sayAfter, words],
  )
  const onLibraryChange = useCallback(
    (items: LibraryItems) => {
      const kept = keptLibrary(items)
      if (!kept) return
      void api?.updateLibrary({ libraryItems: kept, merge: false })
      partLeftOut()
    },
    [api, partLeftOut],
  )
  useEffect(() => (api && embeds ? askEmbedsAgain(api) : undefined), [api, embeds])
  const openLink = useCallback(
    (link: string) => api && root && openSheetLink(link, { api, root, refused: () => say(words.canvas.linkNotOpened) }),
    [api, root, say, words],
  )
  const onLinkOpen = useCallback<NonNullable<ExcalidrawProps['onLinkOpen']>>(
    (element, event) => {
      // Always: Excalidraw's own way opens some links in the app's window.
      event.preventDefault()
      openLink(element.link ?? '')
    },
    [openLink],
  )
  useEffect(() => (root ? takeMiddleClicks(root, openLink) : undefined), [root, openLink])

  // View mode takes Excalidraw's toolbar, and More tools with it: ☰ then offers
  // Math settings, so the Sheet panel can still be opened to read (section 8, Preferences).
  const [viewMode, setViewMode] = useState(false)
  useEffect(() => (api ? watchViewMode(api, setViewMode) : undefined), [api])
  // It opens the panel, or leaves it open: never closes it.
  const openSheetPanelNow = useCallback(() => {
    if (!api) return
    if (phone) showBottom({ open: true, tab: lastTab.current })
    else api.toggleSidebar({ name: SHEET_PANEL, tab: lastTab.current, force: true })
  }, [api, phone, showBottom])

  // The palette's Add math: placing starts once the palette's dialog has gone, as its item does.
  const addMathNow = useCallback(() => {
    if (!api) return
    startAddMath(api)
    focusCanvas()
  }, [api, focusCanvas])

  // A key on a focused entry of Excalidraw's menus never reaches its shortcuts.
  useEffect(() => (root ? keepMenuKeys(root) : undefined), [root])

  // The reduced panel and the hint, while only math is selected.
  useEffect(() => {
    const root = containerRef.current
    if (api && root) return markMathSelection(api, root)
  }, [api])
  useEffect(() => {
    const root = containerRef.current
    if (root) return markTouch(root, touch)
  }, [touch])

  // Excalidraw's trails drawn at the pointer, whatever box the view is in.
  useEffect(() => {
    const root = containerRef.current
    if (api && root) return placeSvgLayer(api, root)
  }, [api])

  // The tabs the panel has, in their order, each with what fills it.
  const panelTabs = sheetPanel
    ? SHEET_PANEL_TABS.flatMap((tab) => {
        const content = {
          format: sheetPanel.format,
          symbols: sheetPanel.symbols,
          variables: sheetPanel.variables,
          problems: sheetPanel.problemsTab,
          constants: sheetPanel.constants,
          formulas: sheetPanel.formulas,
          settings: sheetPanel.settings,
          assistant: sheetPanel.assistant,
        }[tab]
        return content ? [[tab, content] as const] : []
      })
    : []

  // The panel's notice, then the quick keys: the panel's top in both its forms.
  const panelTop = sheetPanel?.viewMode ? (
    <>
      <p className="sheet-panel__notice" role="status">
        {words.panel.viewMode}
      </p>
      {sheetPanel.quickKeys}
    </>
  ) : (
    sheetPanel?.quickKeys
  )

  return (
    <div
      ref={(node) => {
        containerRef.current = node
        setRoot(node)
      }}
      className={[vault && VAULT_CLASS, EXPORT_CLASS].filter(Boolean).join(' ')}
      style={{ width: '100%', height: '100%', ['--sheet-panel-width' as string]: `${panelWidth}px` }}
      onDropCapture={(event) => keepDropped(event.nativeEvent, partLeftOut)}
    >
      <Excalidraw
        onExcalidrawAPI={setApi}
        initialData={initialData}
        UIOptions={uiOptions}
        langCode={langCode}
        // Section 12a, Data protection (0.7.0): Excalidraw's AI items, Text to diagram and
        // Magic frame, are off in both homes, so the Math assistant is the only AI in the app.
        aiEnabled={false}
        // `false` makes every embed invalid, so none loads its iframe.
        validateEmbeddable={embeds ? validateEmbed : false}
        renderEmbeddable={embedNotDrawn}
        onPaste={onPaste}
        onLibraryChange={onLibraryChange}
        onLinkOpen={onLinkOpen}
        // Nothing is drawn top right: the app's items go into More tools.
        // This prop is where Excalidraw hands over its app state on each render.
        renderTopRightUI={(_isMobile, appState) =>
          api &&
          root &&
          moreTools &&
          createPortal(
            <>
              <div className="math-tools__heading">{words.tools.heading}</div>
              <MoreToolsItem
                icon="∑"
                label={words.tools.addMath}
                shortcut="M"
                pressed={isPlacing(appState)}
                title={words.tools.addMathTitle}
                onSelect={() => {
                  closeMoreTools(root)
                  startAddMath(api)
                  // The item would keep the keyboard: Esc and M go to the canvas.
                  focusCanvas()
                }}
              />
              {sheetPanel && (
                // `sidebar-trigger` on a wrapper with no box: a floating panel's
                // outside click ignores the item (Excalidraw checks `closest`),
                // rather than closing the panel the item then reopens. On the
                // item itself Excalidraw's button styles hid its label (#102).
                <div className="math-tools__trigger sidebar-trigger">
                  <MoreToolsItem
                    icon={<SettingsIcon />}
                    label={words.tools.mathSettings}
                    pressed={phone ? bottom.open : appState.openSidebar?.name === SHEET_PANEL}
                    title={words.tools.mathSettingsTitle}
                    onSelect={() => {
                      closeMoreTools(root)
                      if (phone) showBottom({ open: !bottomRef.current.open, tab: lastTab.current })
                      else api.toggleSidebar({ name: SHEET_PANEL, tab: lastTab.current })
                    }}
                  >
                    {sheetPanel.errors > 0 && (
                      <span
                        className="math-tools__badge"
                        aria-label={words.tools.errors(sheetPanel.errors)}
                      >
                        {sheetPanel.errors}
                      </span>
                    )}
                  </MoreToolsItem>
                </div>
              )}
              {sheetPanel?.assistant && (
                // The third item (section 8, App chrome, 0.7.0): it opens the panel on
                // Math assistant, or closes the panel when that tab is the one showing.
                <div className="math-tools__trigger sidebar-trigger">
                  <MoreToolsItem
                    icon={<TabIcon tab="assistant" />}
                    label={words.tools.assistant}
                    pressed={phone ? bottom.open && bottom.tab === 'assistant' : isShowing(appState.openSidebar, 'assistant')}
                    title={words.tools.assistant}
                    onSelect={() => {
                      closeMoreTools(root)
                      if (phone) showBottom({ open: !(bottomRef.current.open && bottomRef.current.tab === 'assistant'), tab: 'assistant' })
                      else if (isShowing(api.getAppState().openSidebar, 'assistant')) api.toggleSidebar({ name: SHEET_PANEL, force: false })
                      else api.toggleSidebar({ name: SHEET_PANEL, tab: 'assistant', force: true })
                    }}
                  />
                </div>
              )}
            </>,
            moreTools,
          )
        }
      >
        <SheetMenu
          fileMenu={fileMenu}
          exportChooser={exportChooser}
          onMathGuide={openMathGuide}
          onMathSettings={viewMode && sheetPanel ? openSheetPanelNow : undefined}
          language={langCode}
          onLanguage={chooseLanguage}
        />
        <SheetWelcome fileMenu={fileMenu} touch={touch} onMathGuide={openMathGuide} />
        <LanguageShown onShown={followLanguage} />
        {/* The web's only (section 8, Command palette): in a vault the palette is Obsidian's. */}
        {api && fileMenu && (
          <SheetCommandPalette
            api={api}
            commands={{ ...fileMenu, addMath: addMathNow, mathSettings: openSheetPanelNow, mathGuide: openMathGuide }}
          />
        )}
        {api && root && !phone && (
          <StylePanelButtons api={api} root={root} open={stylePanelOpen} onOpen={setStylePanelOpen} focusCanvas={focusCanvas} />
        )}
        {sheetPanel && !phone && (
          <Sidebar
            name={SHEET_PANEL}
            docked={docked}
            onDock={setDocked}
            className={SHEET_SIDEBAR_CLASS}
            onStateChange={(state) => {
              const open = state?.name === SHEET_PANEL
              if (open && isPanelTab(state.tab)) lastTab.current = state.tab
              sheetPanel.onChange?.(open, lastTab.current)
            }}
          >
            {/* No key from a panel control reaches Excalidraw's shortcuts (section 8):
                a focused <select> or tab isn't a field to them, so Delete deleted the
                selected element. The panel's own handlers, inside, still run. A box
                with no box of its own (`display: contents`), so the layout is Excalidraw's. */}
            <div className="sheet-sidebar__keys" onKeyDown={(event) => event.stopPropagation()}>
            <PanelResizeHandle
              width={panelWidth}
              onWidth={showPanelWidth}
              onSettle={(width) => widthMemory?.rememberWidth(width)}
            />
            <Sidebar.Tabs>
              {panelTop}
              <Sidebar.Header>
                <Sidebar.TabTriggers>
                  {panelTabs.map(([tab]) => (
                    <Sidebar.TabTrigger
                      key={tab}
                      tab={tab}
                      className="excalidraw-button sidebar-tab-trigger sheet-tab"
                      title={words.panel.tabs[tab]}
                    >
                      <TabFace tab={tab} errors={sheetPanel.errors} />
                    </Sidebar.TabTrigger>
                  ))}
                </Sidebar.TabTriggers>
              </Sidebar.Header>
              {panelTabs.map(([tab, content]) => (
                <Sidebar.Tab key={tab} tab={tab}>
                  {/* The tabs are icons only (M4e): the shown tab's name is a heading over its content. */}
                  <h2 className="sheet-sidebar__heading">{words.panel.tabs[tab]}</h2>
                  {content}
                </Sidebar.Tab>
              ))}
            </Sidebar.Tabs>
            </div>
          </Sidebar>
        )}
      </Excalidraw>
      {exportDialog && excalidrawBox && createPortal(exportDialog, excalidrawBox)}
      {guideOpen &&
        excalidrawBox &&
        createPortal(
          <MathGuide
            onClose={() => {
              setGuideOpen(false)
              focusCanvas()
            }}
          />,
          excalidrawBox,
        )}
      {sheetPanel &&
        phone &&
        bottom.open &&
        excalidrawBox &&
        createPortal(
          <BottomSheet
            tabs={panelTabs.map(([tab, content]) => ({
              tab,
              name: words.panel.tabs[tab],
              face: <TabFace tab={tab} errors={sheetPanel.errors} />,
              content,
            }))}
            active={bottom.tab}
            compact={sheetPanel.compact ?? false}
            quickKeys={panelTop}
            offer={sheetPanel.offer}
            onTab={(tab) => showBottom({ open: true, tab })}
            onClose={() => showBottom({ open: false, tab: bottom.tab })}
          />,
          excalidrawBox,
        )}
    </div>
  )
}

/**
 * A tab trigger's face: its icon, its name (read on every tab; shown only on
 * the bottom sheet's active tab, the sidebar's tabs being icons only) and
 * Problems' badge.
 */
function TabFace({ tab, errors }: { tab: SheetPanelTab; errors: number }) {
  // Each tab's name (the table's `panel.tabs`): its tooltip, its accessible name, the
  // heading over its content in the sidebar (M4e), and the bottom sheet's active pill.
  const { panel } = useWords()
  return (
    <>
      <TabIcon tab={tab} />
      <span className="sheet-tab__label">{panel.tabs[tab]}</span>
      {tab === 'problems' && errors > 0 && (
        <span className="sheet-tab__badge" aria-hidden="true">
          {errors}
        </span>
      )}
    </>
  )
}

function isPanelTab(tab: string | undefined): tab is SheetPanelTab {
  return (SHEET_PANEL_TABS as readonly (string | undefined)[]).includes(tab)
}

/** Whether Excalidraw's open sidebar is the Sheet panel on `tab`. */
function isShowing(open: { name: string; tab?: string } | null, tab: SheetPanelTab): boolean {
  return open?.name === SHEET_PANEL && open.tab === tab
}

/**
 * A tab's icon (section 8, from M4d), drawn like Excalidraw's own: Format a
 * letter over a rule, Symbols π, Variables x =, Problems a warning sign,
 * Constants ∞, Formulas an open book (section 8a), Settings the sliders of
 * Math settings, Math assistant a speech bubble (0.7.0).
 */
function TabIcon({ tab }: { tab: SheetPanelTab }) {
  if (tab === 'settings') return <SettingsIcon />
  const paths: Record<Exclude<SheetPanelTab, 'settings'>, string> = {
    format: 'M7 16l5-11 5 11M8.8 12.2h6.4M5 20h14',
    symbols: 'M4 8.5c1-1.3 2-2 4-2h12M9 6.5c0 5-1 9-3 12M15 6.5v9c0 1.5.8 2.5 2.5 2.5',
    variables: 'M3.5 7l6 10M9.5 7l-6 10M13.5 10.5h7M13.5 14h7',
    problems: 'M12 4.5l8.5 15h-17zM12 10v4.5M12 17v.01',
    constants:
      'M12 12c-2-2.5-3.5-3.5-5.5-3.5a3.5 3.5 0 0 0 0 7c2 0 3.5-1 5.5-3.5s3.5-3.5 5.5-3.5a3.5 3.5 0 0 1 0 7c-2 0-3.5-1-5.5-3.5z',
    formulas: 'M12 7c-1.8-1.4-4.3-2-7.5-2v12.5c3.2 0 5.7.6 7.5 2 1.8-1.4 4.3-2 7.5-2V5c-3.2 0-5.7.6-7.5 2zM12 7v12.5',
    assistant: 'M6.5 5h11a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 1-2.5 2.5H12l-4.5 3.5V16h-1A2.5 2.5 0 0 1 4 13.5v-6A2.5 2.5 0 0 1 6.5 5z',
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[tab]} />
    </svg>
  )
}

/** One item, in the dropdown's own markup so it takes Excalidraw's styles. */
function MoreToolsItem({
  icon,
  label,
  shortcut,
  pressed,
  title,
  onSelect,
  children,
}: {
  icon: ReactNode
  label: string
  shortcut?: string
  pressed: boolean
  title: string
  onSelect: () => void
  children?: ReactNode
}) {
  const classes = ['dropdown-menu-item', 'dropdown-menu-item-base']
  if (pressed) classes.push('dropdown-menu-item--selected')
  return (
    <button type="button" className={classes.join(' ')} aria-pressed={pressed} title={title} onClick={onSelect}>
      <div className="dropdown-menu-item__icon" aria-hidden="true">
        {icon}
      </div>
      <div className="dropdown-menu-item__text">
        {label}
        {children}
      </div>
      {shortcut && <div className="dropdown-menu-item__shortcut">{shortcut}</div>}
    </button>
  )
}

/** Math settings' icon: three sliders, drawn like Excalidraw's own tool icons. */
function SettingsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7h9m4 0h3M4 12h3m4 0h9M4 17h11m4 0h1" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="17" r="2" />
    </svg>
  )
}

/**
 * Excalidraw's welcome screen, shown on an empty sheet (section 8, App chrome):
 * the app's quill and name, the hint for placing math, the ways on (Open… on
 * the web, Math guide, Help), and from 0.16.0 Excalidraw's three hints with
 * their hand-drawn arrows, in the app's words. Excalidraw draws the arrows only
 * in its computer layout, and hides them itself in a window too low for them.
 */
function SheetWelcome({ fileMenu, touch, onMathGuide }: { fileMenu?: FileMenu; touch: boolean; onMathGuide: () => void }) {
  const { welcome, menu } = useWords()
  return (
    <WelcomeScreen>
      <WelcomeScreen.Hints.MenuHint>{fileMenu ? welcome.menuHint : welcome.menuHintVault}</WelcomeScreen.Hints.MenuHint>
      <WelcomeScreen.Hints.ToolbarHint>{touch ? welcome.toolbarHintTouch : welcome.toolbarHint}</WelcomeScreen.Hints.ToolbarHint>
      <WelcomeScreen.Hints.HelpHint>{welcome.helpHint}</WelcomeScreen.Hints.HelpHint>
      <WelcomeScreen.Center>
        <WelcomeScreen.Center.Logo>
          <QuillIcon />
          <span className="sheet-welcome__name">Excalimathpad</span>
        </WelcomeScreen.Center.Logo>
        <WelcomeScreen.Center.Heading>{touch ? welcome.hintTouch : welcome.hint}</WelcomeScreen.Center.Heading>
        <WelcomeScreen.Center.Menu>
          {fileMenu && (
            <WelcomeScreen.Center.MenuItem onSelect={fileMenu.open} shortcut="Ctrl+O" icon={<OpenIcon />}>
              {welcome.open}
            </WelcomeScreen.Center.MenuItem>
          )}
          <WelcomeScreen.Center.MenuItem onSelect={onMathGuide} icon={<GuideIcon />} data-testid="welcome-math-guide">
            {menu.mathGuide}
          </WelcomeScreen.Center.MenuItem>
          <WelcomeScreen.Center.MenuItemHelp />
        </WelcomeScreen.Center.Menu>
      </WelcomeScreen.Center>
    </WelcomeScreen>
  )
}

/** The app icon's quill (`public/favicon.svg`), in one flat colour (`SheetCanvas.css`). */
function QuillIcon() {
  return (
    <svg className="sheet-welcome__quill" viewBox="0 0 512 512" aria-hidden="true" focusable="false">
      <path d="M142 325C106 296 112 246 130 212L162 274L138 197C147 175 161 154 178 134L222 180L193 118C262 50 366 12 464 30C466 104 414 172 352 228L228 260L334 245C282 298 220 346 160 338Q250 190 374 84Q226 172 142 325ZM138 332L160 346C141 377 124 407 110 436L62 480L82 419C98 389 117 360 138 332Z" />
    </svg>
  )
}

/** A folder, in the stroke of Excalidraw's own icons. */
function OpenIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M2.5 15V5A1.7 1.7 0 0 1 4.2 3.3H7.5L10 5.8H15.8A1.7 1.7 0 0 1 17.5 7.5V15A1.7 1.7 0 0 1 15.8 16.7H4.2A1.7 1.7 0 0 1 2.5 15Z" />
    </svg>
  )
}

/**
 * The ☰ menu: the app's file items first, then the Excalidraw items v1 keeps,
 * with Math guide just above Excalidraw's Help (M4d). Excalidraw's Open, Save
 * to… and Export image… are left out. Export… (section 11a, 0.14.0) is in
 * Print…'s place in both homes: the web's last file item, with Ctrl+Shift+E,
 * and in a vault the first item, with no key, on every device.
 */
function SheetMenu({
  fileMenu,
  exportChooser,
  onMathGuide,
  onMathSettings,
  language,
  onLanguage,
}: {
  fileMenu?: FileMenu
  exportChooser?: () => void
  onMathGuide: () => void
  /** Set while View mode is on: More tools is gone, so ☰ opens the Sheet panel. */
  onMathSettings?: () => void
  language: SheetLanguage
  onLanguage: (language: SheetLanguage) => void
}) {
  const { menu, tools } = useWords()
  return (
    <MainMenu>
      {!fileMenu && exportChooser && (
        <>
          <MainMenu.Item onSelect={exportChooser} data-testid="export-item">
            {menu.export}
          </MainMenu.Item>
          <MainMenu.Separator />
        </>
      )}
      {fileMenu && (
        <>
          <MainMenu.Item onSelect={fileMenu.open} shortcut="Ctrl+O">
            {menu.open}
          </MainMenu.Item>
          <MainMenu.Item onSelect={fileMenu.save} shortcut="Ctrl+S">
            {menu.save}
          </MainMenu.Item>
          <MainMenu.Item onSelect={fileMenu.saveAs} shortcut="Ctrl+Shift+S">
            {menu.saveAs}
          </MainMenu.Item>
          <MainMenu.Item onSelect={fileMenu.exportChooser} shortcut="Ctrl+Shift+E" data-testid="export-item">
            {menu.export}
          </MainMenu.Item>
          <MainMenu.Separator />
        </>
      )}
      {fileMenu && <MainMenu.DefaultItems.CommandPalette />}
      <MainMenu.DefaultItems.SearchMenu />
      {onMathSettings && (
        <MainMenu.Item onSelect={onMathSettings} data-testid="math-settings-item">
          {tools.mathSettings}
        </MainMenu.Item>
      )}
      <MainMenu.Item onSelect={onMathGuide} icon={<GuideIcon />} data-testid="math-guide-item">
        {menu.mathGuide}
      </MainMenu.Item>
      <MainMenu.DefaultItems.Help />
      <MainMenu.DefaultItems.ClearCanvas />
      <MainMenu.Separator />
      <MainMenu.DefaultItems.ToggleTheme allowSystemTheme={false} />
      <MainMenu.ItemCustom className="language-row" data-testid="language-row">
        <LanguageRow language={language} onLanguage={onLanguage} />
      </MainMenu.ItemCustom>
      {/* Excalidraw's twelve, below Language (section 8, Preferences). */}
      <MainMenu.DefaultItems.Preferences />
      <MainMenu.DefaultItems.ChangeCanvasBackground />
      {/* Text, not an item: it takes no focus and no click (section 12, Hosted build). */}
      <div className="build-stamp" data-testid="build-stamp" title={menu.buildStamp}>
        {__BUILD_STAMP__}
      </div>
    </MainMenu>
  )
}

/**
 * ☰ → Language (section 8, Language, 0.5.0): its label, in the language shown
 * (0.6.0), and a `<select>` of the two, each named in its own language.
 * A `<select>` isn't a field to Excalidraw's shortcuts, so no key on it
 * reaches them: Delete there would delete the selected element (section 14).
 */
function LanguageRow({ language, onLanguage }: { language: SheetLanguage; onLanguage: (language: SheetLanguage) => void }) {
  const { menu } = useWords()
  return (
    <label className="language-row__field" onKeyDown={(event) => event.stopPropagation()}>
      <LanguageIcon />
      <span className="language-row__label">{menu.language}</span>
      <select
        className="dropdown-select dropdown-select__language language-row__select"
        data-testid="language-select"
        value={language}
        onChange={({ target }) => {
          if (isSheetLanguage(target.value)) onLanguage(target.value)
        }}
      >
        {LANGUAGES.map(({ code, label }) => (
          <option key={code} value={code} lang={code}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Excalidraw's own `t`, as its public `useI18n` gives it. */
type ExcalidrawText = ReturnType<typeof useI18n>['t']

/**
 * Tells the canvas the language Excalidraw shows (its public `useI18n`), each
 * time it changes. Excalidraw keeps one language for every editor on the page
 * and changes it only once its texts have loaded; a tab whose own `langCode`
 * changed before that would keep its toolbar in the old language, since
 * Excalidraw draws its UI again only when its props or state change.
 *
 * It is also where the app's own words learn the language (0.6.0): the reader
 * (`src/text/words.ts`) is told it here, before paint, so the app's text
 * changes with Excalidraw's, in every tab of the window.
 */
function LanguageShown({ onShown }: { onShown: (langCode: string, text: ExcalidrawText) => void }) {
  const { langCode, t } = useI18n()
  useLayoutEffect(() => {
    if (isSheetLanguage(langCode)) showLanguage(langCode)
  }, [langCode])
  useEffect(() => onShown(langCode, t), [langCode, t, onShown])
  return null
}

/** The Language row's icon: a globe, drawn as Excalidraw's own menu icons are. */
function LanguageIcon() {
  return (
    <span className="language-row__icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M3.5 12h17M12 3.5c2.5 2.4 3.5 5.2 3.5 8.5s-1 6.1-3.5 8.5c-2.5-2.4-3.5-5.2-3.5-8.5s1-6.1 3.5-8.5z" />
      </svg>
    </span>
  )
}

/** The Math guide item's icon: an open book, drawn as Excalidraw's own menu icons are. */
function GuideIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 5.5c2.5-1 5.5-1 9 1 3.5-2 6.5-2 9-1v13c-2.5-1-5.5-1-9 1-3.5-2-6.5-2-9-1z" />
      <path d="M12 6.5v13" />
    </svg>
  )
}
