import { Notice, Platform, Plugin, TFolder, type TAbstractFile } from 'obsidian'
import { emptyScene } from '../src/canvas/sceneFile.ts'
import { DEFAULT_SETTINGS, writeSheet } from '../src/file/sheetFormat.ts'
import { isSheetTheme, type SheetTheme } from '../src/canvas/theme.ts'
import { cleanPreferences, samePreferences, type Preferences } from '../src/canvas/preferences.ts'
import { DEFAULT_LANGUAGE, isSheetLanguage, type SheetLanguage } from '../src/canvas/language.ts'
import type { SheetCommands } from '../src/App.tsx'
import { wordsFor, type Words } from '../src/text/words.ts'
import { formulaGroupsOf } from '../src/panel/panelMemory.ts'
import { listedFormulaStore, ownFormulasOf, type FormulaStore, type OwnFormula } from '../src/file/formulaStore.ts'
import { freeSheetPath } from './names.ts'
import { errorReason, SHEET_EXTENSION_NAME, SheetView, VIEW_TYPE, type SheetMemory } from './SheetView.ts'

/** What the plugin keeps in its `data.json` (docs/spec-v1.md section 12a, Data protection). */
interface PluginData {
  /** The Sheet panel's open state, as `PanelMemory` remembers it. */
  sheetPanel?: boolean
  /** The Sheet panel's width in px, as last dragged (section 8, Sheet panel, M4e). */
  sheetPanelWidth?: number
  /** The Formulas tab's open groups, by id (section 8a, The Formulas tab). */
  formulaGroups?: readonly string[]
  /** Light or dark, as last chosen with ☰ Dark mode (section 8, Inside an Obsidian tab). */
  theme?: SheetTheme
  /** Nine of ☰ → Preferences, as last set (section 8, Preferences). */
  preferences?: Partial<Preferences>
  /** Excalidraw's language, as last chosen with ☰ → Language (section 8, Language, 0.5.0). */
  language?: SheetLanguage
  /** My formulas, the user's own entries, in their order (section 8a, My formulas). */
  formulas?: readonly OwnFormula[]
}

/** The ribbon's and the folder menu's icon (Lucide, as Obsidian ships it). */
export const NEW_SHEET_ICON = 'calculator'

/** A command that acts on the active sheet tab. */
interface SheetCommand {
  id: string
  /** The key of its words in the table's `vault` group. */
  name: 'addMath' | 'toggleMathSettings' | 'openMathGuide' | 'print' | 'export'
  run: keyof SheetCommands
  /** Registered on a computer only. */
  computer?: true
}

/**
 * The commands that act on the active sheet tab, and are offered only while
 * one is active (docs/spec-v1.md section 8, Inside an Obsidian tab). None has
 * a default hotkey. Print… (M5, section 11) is registered on a computer only:
 * on a phone or tablet there is no such command. `name` is the key of its
 * words in the table's `vault` group, worded at `onload` (section 8, Language).
 * This is the form with Export's switch off.
 */
export const SHEET_COMMANDS: readonly SheetCommand[] = [
  { id: 'add-math', name: 'addMath', run: 'addMath' },
  { id: 'toggle-math-settings', name: 'toggleMathSettings', run: 'toggleMathSettings' },
  { id: 'open-math-guide', name: 'openMathGuide', run: 'openMathGuide' },
  { id: 'print', name: 'print', run: 'print', computer: true },
]

/**
 * The same with Export's switch on (section 11a, 0.14.0): "Export…" in "Print…"'s place, on
 * every device, opening the chooser. It keeps Print…'s id, `print`, so a hotkey someone gave
 * Print… carries over to Export… (Matheus's choice, 2026-12-21, section 14 As built #489).
 */
export const EXPORT_COMMANDS: readonly SheetCommand[] = [
  ...SHEET_COMMANDS.filter(({ id }) => id !== 'print'),
  { id: 'print', name: 'export', run: 'exportChooser' },
]

/** This build's commands, by Export's switch, read as the plugin loads. */
export const sheetCommands = (): readonly SheetCommand[] => (__EXPORT__ ? EXPORT_COMMANDS : SHEET_COMMANDS)

/**
 * The Obsidian plugin (docs/spec-v1.md section 12a, ADR 0006): one view type
 * for `.excalimathpad` files, and New sheet (section 7, A sheet in a vault).
 * `plugin/` is the only code that imports `obsidian`; the app itself is `src/`,
 * built a second time by `esbuild.plugin.mjs`. The other commands arrive with
 * the chrome (#137).
 */
export default class ExcalimathpadPlugin extends Plugin {
  private stored: PluginData = {}
  /** My formulas (section 8a), a `formulas` key here: every sheet tab is given this one store. */
  readonly formulas: FormulaStore = listedFormulaStore(
    async () => this.stored.formulas ?? [],
    // Written at once and waited for, so a save that fails shows its reason.
    (formulas) => this.keep({ formulas: [...formulas] }),
  )

  async onload() {
    this.stored = readData(await this.loadData())
    const memory: SheetMemory = {
      panel: {
        rememberedOpen: () => this.stored.sheetPanel ?? null,
        rememberOpen: (open) => this.remember({ sheetPanel: open }),
        rememberedWidth: () => this.stored.sheetPanelWidth ?? null,
        rememberWidth: (width) => this.remember({ sheetPanelWidth: width }),
        rememberedFormulaGroups: () => this.stored.formulaGroups ?? null,
        rememberFormulaGroups: (groups) => this.remember({ formulaGroups: [...groups] }),
      },
      theme: {
        rememberedTheme: () => this.stored.theme ?? null,
        rememberTheme: (theme) => this.remember({ theme }),
      },
      preferences: {
        rememberedPreferences: () => this.stored.preferences ?? {},
        rememberPreferences: (preferences) => this.remember({ preferences }),
      },
      language: {
        rememberedLanguage: () => this.stored.language ?? null,
        rememberLanguage: (language) => this.remember({ language }),
      },
      formulas: this.formulas,
      newSheet: (name, text) => this.createSheet(name, text),
    }
    this.registerView(VIEW_TYPE, (leaf) => new SheetView(leaf, memory))
    this.registerExtensions([SHEET_EXTENSION_NAME], VIEW_TYPE)

    // Registered once, in the language `data.json` holds at load: the palette,
    // the ribbon and the folder item change after a restart (section 8, Language).
    const { vault: text } = this.words()
    this.addCommand({ id: 'new-sheet', name: text.newSheet, callback: () => void this.newSheet() })
    for (const command of sheetCommands()) {
      if (command.computer && Platform.isMobile) continue
      this.addCommand({
        id: command.id,
        name: text[command.name],
        checkCallback: (checking) => {
          const run = this.app.workspace.getActiveViewOfType(SheetView)?.commands?.[command.run]
          if (!run) return false
          if (!checking) run()
          return true
        },
      })
    }
    this.addRibbonIcon(NEW_SHEET_ICON, text.newSheet, () => void this.newSheet())
    this.registerEvent(
      this.app.workspace.on('file-menu', (menu, file: TAbstractFile) => {
        if (!(file instanceof TFolder)) return
        menu.addItem((item) =>
          item
            .setTitle(text.newSheet)
            .setIcon(NEW_SHEET_ICON)
            .onClick(() => void this.newSheet(file)),
        )
      }),
    )
  }

  /** The plugin's words in the language `data.json` holds now. */
  private words(): Words {
    return wordsFor(this.stored.language ?? DEFAULT_LANGUAGE)
  }

  /** Writes `change` into `data.json` and waits for it; nothing is changed if the write fails. */
  private async keep(change: PluginData) {
    const next = { ...this.stored, ...change }
    await this.saveData(next)
    this.stored = next
  }

  /** Writes `change` into `data.json`, if it changes anything. */
  private remember(change: PluginData) {
    const next = { ...this.stored, ...change }
    if (
      next.sheetPanel === this.stored.sheetPanel &&
      next.sheetPanelWidth === this.stored.sheetPanelWidth &&
      sameList(next.formulaGroups, this.stored.formulaGroups) &&
      next.theme === this.stored.theme &&
      next.language === this.stored.language &&
      next.formulas === this.stored.formulas &&
      sameStored(next.preferences, this.stored.preferences)
    ) {
      return
    }
    this.stored = next
    void this.saveData(this.stored)
  }

  /**
   * Creates an empty sheet (format 1, default settings) and opens it in a new
   * tab, on the welcome screen. It goes in `folder` (a folder's menu), else
   * where Obsidian's *Default location for new notes* puts a note. It is named
   * `Untitled`, then `Untitled 1`, `Untitled 2`… (`Sem título`… in Português:
   * the language at creation), never over a file.
   */
  async newSheet(folder?: TFolder) {
    await this.createSheet(this.words().vault.untitled, writeSheet(emptyScene(), DEFAULT_SETTINGS), folder)
  }

  /**
   * New sheet's route for a sheet already written (section 7, A sheet in a vault): `text` as
   * `name`, numbered when taken (`My formulas 1`…), in `folder` or where Obsidian's *Default
   * location for new notes* puts a note, opened in a new tab. My formulas' Save as sheet… takes
   * it too (section 8a, #389). A failure is a notice.
   */
  async createSheet(name: string, text: string, folder?: TFolder) {
    const { vault, workspace, fileManager } = this.app
    const parent = folder ?? fileManager.getNewFileParent(workspace.getActiveFile()?.path ?? '')
    const path = freeSheetPath(parent.path, name, (at) => vault.getAbstractFileByPath(at) !== null)
    let file
    try {
      file = await vault.create(path, text)
    } catch (error) {
      // Worded again: the language may have changed while the file was being created.
      new Notice(this.words().vault.createFailed(path.slice(path.lastIndexOf('/') + 1), errorReason(error)))
      return
    }
    await workspace.getLeaf('tab').openFile(file)
  }
}

/** `data.json` as read: anything that isn't ours is dropped. */
function readData(value: unknown): PluginData {
  if (typeof value !== 'object' || value === null) return {}
  const { sheetPanel, sheetPanelWidth, formulaGroups, theme, language, preferences, formulas } = value as Record<string, unknown>
  const groups = formulaGroupsOf(formulaGroups)
  const own = ownFormulasOf(formulas)
  const kept = cleanPreferences(preferences)
  return {
    ...(typeof sheetPanel === 'boolean' && { sheetPanel }),
    ...(typeof sheetPanelWidth === 'number' && Number.isFinite(sheetPanelWidth) && { sheetPanelWidth }),
    ...(groups && { formulaGroups: groups }),
    ...(isSheetTheme(theme) && { theme }),
    ...(Object.keys(kept).length > 0 && { preferences: kept }),
    ...(isSheetLanguage(language) && { language }),
    ...(own && own.length > 0 && { formulas: own }),
  }
}

/** Two stored sets of preferences hold the same values; a set is complete once remembered. */
function sameStored(a: Partial<Preferences> | undefined, b: Partial<Preferences> | undefined): boolean {
  if (!a || !b) return a === b
  return samePreferences(a as Preferences, b as Preferences) && Object.keys(a).length === Object.keys(b).length
}

/** Whether two remembered lists hold the same items in the same order (or are both unset). */
function sameList(a: readonly string[] | undefined, b: readonly string[] | undefined): boolean {
  return a === b || (a !== undefined && b !== undefined && a.length === b.length && a.every((item, i) => item === b[i]))
}
