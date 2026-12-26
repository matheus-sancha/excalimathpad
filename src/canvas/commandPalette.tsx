import { useEffect } from 'react'
import { CommandPalette } from '@excalidraw/excalidraw'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import { useWords } from '../text/words.ts'

/**
 * Excalidraw's command palette (Ctrl+/ or Ctrl+Shift+P), on the web only (docs/spec-v1.md
 * section 8, Command palette, 0.16.0): `SheetCanvas` draws it beside the web's file items. In a
 * vault the palette is Obsidian's.
 *
 * Excalidraw lists its own commands and gives no way to leave one out. Two of them would lose the
 * math: Save to… writes the scene without the sheet's block (ADR 0004), and Copy to clipboard as
 * PNG draws math as its empty box. Both are replaced, by the public `registerAction`, with actions
 * that are never available. Its Export image… opens the app's Export… instead.
 */
interface CommandPaletteProps {
  api: ExcalidrawImperativeAPI
  /** What the app's own entries do, as their ☰ and More tools items do. */
  commands: {
    addMath: () => void
    mathSettings: () => void
    mathGuide: () => void
    open: () => void
    save: () => void
    saveAs: () => void
    exportChooser: () => void
  }
}

/** Excalidraw's commands that would lose the math, by action name and label key. */
const PALETTE_REMOVED = { saveFileToDisk: 'exportDialog.disk_title', copyAsPng: 'labels.copyAsPng' } as const

/** The app's own entries' category: first in the list. */
const APP = 'Excalimathpad'

export function SheetCommandPalette({ api, commands }: CommandPaletteProps) {
  const { menu, tools } = useWords()

  useEffect(() => {
    for (const [name, label] of Object.entries(PALETTE_REMOVED) as [keyof typeof PALETTE_REMOVED, string][]) {
      api.registerAction({ name, label, trackEvent: false, predicate: () => false, perform: () => false })
    }
  }, [api])

  const { exportChooser } = commands
  useEffect(
    () =>
      api.onChange((_elements, appState) => {
        if (appState.openDialog?.name !== 'imageExport') return
        api.updateScene({ appState: { openDialog: null } })
        exportChooser()
      }),
    [api, exportChooser],
  )

  const command = (id: string, label: string, perform: () => void, more: { shortcut?: string; keywords?: string[]; viewMode?: boolean } = {}) => ({
    id: `excalimathpad-${id}`,
    label,
    category: APP,
    order: 0,
    perform,
    ...more,
  })

  return (
    <CommandPalette
      customCommandPaletteItems={[
        // Add math changes the sheet, so View mode doesn't list it.
        command('add-math', tools.addMath, commands.addMath, { shortcut: 'M', viewMode: false }),
        command('math-settings', tools.mathSettings, commands.mathSettings),
        command('math-guide', menu.mathGuide, commands.mathGuide),
        command('open', menu.open, commands.open, { shortcut: 'Ctrl+O' }),
        command('save', menu.save, commands.save, { shortcut: 'Ctrl+S' }),
        command('save-as', menu.saveAs, commands.saveAs, { shortcut: 'Ctrl+Shift+S' }),
        command('export', menu.export, commands.exportChooser, { shortcut: 'Ctrl+Shift+E', keywords: ['print', 'pdf', 'pages'] }),
      ]}
    />
  )
}
