import { Notice, Platform, TextFileView, TFile, type TAbstractFile, type WorkspaceLeaf } from 'obsidian'
import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import App, { type SheetCommands, type ToastAction } from '../src/App.tsx'
import type { ThemeMemory } from '../src/canvas/theme.ts'
import type { PreferencesMemory } from '../src/canvas/preferences.ts'
import { DEFAULT_LANGUAGE, type LanguageMemory } from '../src/canvas/language.ts'
import { readSheet, SHEET_EXTENSION } from '../src/file/sheetFormat.ts'
import { MESSAGES } from '../src/file/sheetSession.ts'
import type { VaultSheet } from '../src/file/vaultSheet.ts'
import type { PanelMemory } from '../src/panel/panelMemory.ts'
import type { FormulaStore } from '../src/file/formulaStore.ts'
import { wordsFor, type Words } from '../src/text/words.ts'
import { assistantPorts } from './assistant.ts'
import { pickVaultImage } from './ImagePicker.ts'
import { conflictBase, freeSheetPath } from './names.ts'
import { printInFrame } from './print.ts'
import { vaultPictureSave } from './picture.ts'

/** The view type registered for `.excalimathpad` files. */
export const VIEW_TYPE = 'excalimathpad-sheet'

/** The extension Obsidian registers, without its dot. */
export const SHEET_EXTENSION_NAME = SHEET_EXTENSION.slice(1)

/**
 * The plugin's words, in the language `data.json` holds now (section 8,
 * Language: In Obsidian). Read each time something is worded, so a notice
 * follows a choice in ☰ at once, and a sheet is named in it with no sheet tab
 * open. The notices are section 13's, In a vault (`vault` in `src/text/`).
 */
export function vaultWords(language: LanguageMemory): Words {
  return wordsFor(language.rememberedLanguage() ?? DEFAULT_LANGUAGE)
}

/**
 * Whether this device's JavaScript has regex lookbehind, which Excalidraw's
 * text wrapping builds at run time: iOS below 16.4 has none (section 12a).
 */
export function hasLookbehind(make: (source: string) => unknown = (source) => new RegExp(source)): boolean {
  try {
    make('(?<=a)b')
    return true
  } catch {
    return false
  }
}

/** What the plugin remembers in `data.json` for every sheet tab (section 12a, Data protection). */
export interface SheetMemory {
  panel: PanelMemory
  theme: ThemeMemory
  /** Nine of ☰ → Preferences (section 8, Preferences). */
  preferences: PreferencesMemory
  /** ☰ → Language (section 8, Language, 0.5.0). */
  language: LanguageMemory
  /** My formulas, a `formulas` key (section 8a, My formulas); unset in tests that need none. */
  formulas?: FormulaStore
  /** New sheet's route for a sheet already written (section 7, A sheet in a vault): Save as sheet… (#389). */
  newSheet?: (name: string, text: string) => Promise<void>
}

export interface SheetViewOptions {
  /** Tests stand in a device without lookbehind. */
  lookbehind?: () => boolean
  /** The clock a conflict copy is named by. */
  now?: () => Date
  /** Tests turn the Math assistant off, to see a tab without it; on in every build since 0.7.0. */
  assistant?: boolean
}

/**
 * A `.excalimathpad` file in its own tab (docs/spec-v1.md sections 7 and 12a):
 * the same `<App>` as the web, mounted on the view's `contentEl` with a vault
 * home, so its own listeners bind to this view and nothing else.
 *
 * - A device without lookbehind, a newer `format` and a file that isn't a
 *   sheet each show their message in the view, and nothing mounts or writes.
 * - **Autosave** (section 7, A sheet in a vault): a line commit or a scene
 *   change the file doesn't hold asks Obsidian to save (`requestSave`, 2 s);
 *   closing the tab, Obsidian quitting and "Save current file" save at once,
 *   committing an open line first. Only a change of the sheet's `saveKey`
 *   writes, so viewing never touches the file.
 * - **An outside change** (sync, git, another app, another tab) reloads an idle
 *   tab in place. A busy one (unwritten work or a line open) leaves the outside
 *   version in the file, writes its own beside it as a conflict copy that
 *   never overwrites a file, says so in a notice, then reloads.
 * - **A failed write** says so in a notice and leaves the work unwritten, so the
 *   next change or close writes again.
 */
export class SheetView extends TextFileView {
  private root: Root | null = null
  private readonly memory: SheetMemory
  /**
   * What Obsidian's Add math and Toggle Math settings do in this tab; null
   * until its canvas is up, and while it shows a message instead of a sheet.
   */
  commands: SheetCommands | null = null
  private readonly lookbehind: () => boolean
  private readonly now: () => Date
  private readonly assistant: boolean
  /** The sheet the app hands back once its canvas is up. */
  private sheet: VaultSheet | null = null
  /**
   * The file's text as this view last read or wrote it. An event carrying the
   * same text is this view's own write, or one it has already taken.
   */
  private known: string | null = null
  /** Set while an outside change is being taken in: no save may run meanwhile. */
  private reconciling = false
  /** The last save, queued after the one before it: one write at a time. */
  private saving: Promise<void> = Promise.resolve()
  /** Set while the file is being read for an outside change; `recheck` asks for one more read. */
  private checking = false
  private recheck = false

  constructor(leaf: WorkspaceLeaf, memory: SheetMemory, options: SheetViewOptions = {}) {
    super(leaf)
    this.memory = memory
    this.lookbehind = options.lookbehind ?? hasLookbehind
    this.now = options.now ?? (() => new Date())
    this.assistant = options.assistant ?? true
  }

  /** The plugin's words now: read at each notice, never kept. */
  private words(): Words {
    return vaultWords(this.memory.language)
  }

  getViewType(): string {
    return VIEW_TYPE
  }

  onload(): void {
    super.onload()
    // Obsidian doesn't document what a TextFileView does when its file changes
    // on disk, so the view hears it itself; `setViewData` below covers the other way.
    this.registerEvent(
      this.app.vault.on('modify', (file: TAbstractFile) => {
        if (file instanceof TFile && file.path === this.file?.path) void this.checkOutside()
      }),
    )
    this.registerEvent(this.app.workspace.on('quit', (tasks) => tasks.add(() => this.save())))
  }

  /** What a save writes: the sheet, an open line committed; the file's own text when it holds the sheet. */
  getViewData(): string {
    return this.sheet?.unwritten()?.text ?? this.data
  }

  setViewData(data: string, clear: boolean): void {
    // The same file, read again: maybe an outside change. Obsidian's text may be
    // from before this view's last write, or a write caught half-done (0.1.0's
    // beta), so only the file as it is once this view's writes finish counts.
    if (!clear && this.sheet) return void this.checkOutside()
    this.known = data
    this.data = data
    this.show(data)
  }

  clear(): void {
    this.unmount()
  }

  /**
   * Writes the sheet if, and only if, the file doesn't hold it. Saves run one
   * at a time, so a write never overtakes another and `known` is always the
   * text of the last write that finished or is running.
   */
  save(): Promise<void> {
    const run = this.saving.then(() => this.write())
    this.saving = run.catch(() => undefined)
    return run
  }

  private async write(): Promise<void> {
    const file = this.file
    const sheet = this.sheet
    if (!file || !sheet || this.reconciling) return
    const write = sheet.unwritten()
    // Nothing for a file that is gone from the vault: a write would bring it back.
    if (!write || !this.app.vault.getAbstractFileByPath(file.path)) return
    const before = { known: this.known, data: this.data }
    // Set first: the vault's `modify` event for this write can come before it resolves.
    this.known = write.text
    this.data = write.text
    try {
      await this.app.vault.modify(file, write.text)
    } catch (error) {
      this.known = before.known
      this.data = before.data
      new Notice(this.words().vault.writeFailed(file.name, errorReason(error)))
      return
    }
    sheet.written(write)
  }

  /**
   * Obsidian saves a view's file as it leaves it (`onUnloadFile`), but doesn't say that this
   * comes before the close. So the close writes what is left first, while the sheet is here
   * to be read: nothing, when the file has it all.
   */
  async onClose(): Promise<void> {
    try {
      await this.save()
    } finally {
      this.unmount()
      await super.onClose()
    }
  }

  /**
   * The file may have changed: reads it once this view's own writes have
   * finished, and takes it in only if it differs from what this view last
   * wrote or read. Calls that come during a read ask for one more read after
   * it, so the text taken is never older than the last call.
   */
  private async checkOutside(): Promise<void> {
    if (this.checking) {
      this.recheck = true
      return
    }
    this.checking = true
    try {
      do {
        this.recheck = false
        await this.saving
        const file = this.file
        if (!file) return
        let text: string
        try {
          text = await this.app.vault.read(file)
        } catch {
          return
        }
        if (!this.recheck) this.takeOutside(text)
      } while (this.recheck)
    } finally {
      this.checking = false
    }
  }

  /** The file now holds `text`, written by someone other than this view. */
  private takeOutside(text: string) {
    if (text === this.known) return
    this.known = text
    this.data = text
    const sheet = this.sheet
    if (!sheet || !sheet.busy()) return this.reload(text)
    // Synchronously, so a save requested before can't write over the outside version.
    this.reconciling = true
    const mine = sheet.unwritten()
    if (!mine) {
      this.reconciling = false
      return this.reload(text)
    }
    void this.keepBeside(mine.text).then((kept) => {
      this.reconciling = false
      if (kept) this.reload(text)
    })
  }

  /**
   * Writes this tab's version beside the sheet, in its folder, under a name no
   * file has, and names it in a notice. False if it couldn't be written: the
   * work then stays in the tab, unwritten.
   */
  private async keepBeside(text: string): Promise<boolean> {
    const file = this.file
    if (!file) return false
    const vault = this.app.vault
    const base = conflictBase(file.basename, this.now(), this.words())
    const path = freeSheetPath(file.parent?.path ?? '/', base, (at) => vault.getAbstractFileByPath(at) !== null)
    const copy = path.slice(path.lastIndexOf('/') + 1)
    try {
      await vault.create(path, text)
    } catch (error) {
      new Notice(this.words().vault.writeFailed(copy, errorReason(error)))
      return false
    }
    new Notice(this.words().vault.conflict(file.basename, copy.slice(0, -SHEET_EXTENSION.length)))
    return true
  }

  /** Shows the file's new text: in place when it is a sheet and one is showing, else from scratch. */
  private reload(text: string) {
    const read = readSheet(text)
    if (read.kind === 'sheet' && this.sheet) this.sheet.reload({ scene: read.scene, settings: read.settings })
    else this.show(text)
  }

  private show(data: string) {
    this.unmount()
    const content = this.contentEl
    content.empty()
    content.addClass('excalimathpad-view')
    if (!this.lookbehind()) return this.say(this.words().vault.noLookbehind)
    const read = readSheet(data)
    if (read.kind !== 'sheet') return this.say(read.kind === 'newer' ? MESSAGES.newer : MESSAGES.notASheet)
    const host = content.createDiv({ cls: 'excalimathpad-view__app' })
    const first = { scene: read.scene, settings: read.settings }
    // Read at each mount: after Reload the sheet, the file as this view last wrote it.
    const sheetNow = () => {
      const now = readSheet(this.data)
      return now.kind === 'sheet' ? { scene: now.scene, settings: now.settings } : first
    }
    this.root = createRoot(host)
    this.root.render(
      createElement(App, {
        vault: {
          container: content,
          get sheet() {
            return sheetNow()
          },
          connect: (sheet) => {
            this.sheet = sheet
          },
          onUnwritten: () => this.requestSave(),
          pickImage: () => pickVaultImage(this.app, this.words().vault.pickImage),
          theme: this.memory.theme,
          preferences: this.memory.preferences,
          commands: (commands) => {
            this.commands = commands
          },
          onWindowMigrated: (listener) => content.onWindowMigrated(listener),
          // On a phone the Sheet panel is a bottom sheet (section 8, On a phone).
          phone: Platform.isPhone,
          device: Platform.isPhone ? 'phone' : Platform.isTablet ? 'tablet' : 'desktop',
          // On a phone the pinned Excalidraw draws no toast, so the app's show as Obsidian's
          // notice (section 8, On a phone), for as long as Excalidraw's would.
          ...(this.memory.newSheet ? { newSheet: this.memory.newSheet } : {}),
          notify: Platform.isPhone ? (message, action) => phoneNotice(content.ownerDocument, message, action) : undefined,
          // Export…'s notices are Obsidian's on every device (section 11a, After an action).
          notice: (message) => void new Notice(message, 6000),
          // Export…'s Save… (section 11a): into the attachment folder for the sheet this tab has
          // now, named by its file's name now, on every device.
          savePicture: vaultPictureSave(this.app, () => this.file?.path),
          fileName: () => this.file?.name ?? null,
          // Print… on a computer only (section 11, Changed on 2026-11-15), in
          // the window the view is in now: a pop-out prints its own sheet.
          print: Platform.isMobile
            ? undefined
            : (sheet, page) =>
                printInFrame({
                  doc: this.containerEl.doc,
                  sheet,
                  page,
                  name: this.file?.name ?? 'Untitled',
                  plain: this.file?.basename ?? 'Untitled',
                  text: this.words(),
                }),
        },
        panelMemory: this.memory.panel,
        language: this.memory.language,
        formulas: this.memory.formulas,
        // The Math assistant (section 8, Math assistant), on every device since 0.15.0; unset, App
        // shows no tab and no item.
        assistant: assistantPorts(this.assistant, this.app),
      }),
    )
  }

  private say(message: string) {
    this.contentEl.createDiv({ cls: 'excalimathpad-view__message', text: message })
  }

  private unmount() {
    this.root?.unmount()
    this.root = null
    this.sheet = null
    this.commands = null
  }
}

/** The error's own words, without a closing full stop (the notice adds its own). */
export function errorReason(error: unknown): string {
  const message = (error as { message?: unknown } | null)?.message
  return typeof message === 'string' && message ? message.replace(/\.$/, '') : String(error)
}

/**
 * One of the app's toasts as Obsidian's notice, on a phone (section 8, On a phone), for as long as
 * Excalidraw's would; with an action (a remove's Undo, section 8a), its button after the words,
 * which hides the notice once pressed.
 */
export function phoneNotice(doc: Document, message: string, action?: ToastAction) {
  if (!action) return void new Notice(message, 6000)
  const body = doc.createDocumentFragment()
  body.append(doc.createTextNode(`${message} `))
  const button = doc.createElement('button')
  button.textContent = action.label
  body.append(button)
  const shown = new Notice(body, 6000)
  button.addEventListener('click', (event) => {
    event.stopPropagation()
    action.run()
    shown.hide()
  })
}
