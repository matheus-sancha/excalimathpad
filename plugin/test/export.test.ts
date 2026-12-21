import { act, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { isOffered, notices, Platform, type Command, type WorkspaceLeaf } from './obsidian.ts'
import { DEFAULT_SETTINGS, writeSheet } from '../../src/file/sheetFormat.ts'
import { doubleClickLine } from '../../src/test/gestures.ts'
import { EXPORT_COMMANDS } from '../main.ts'
import { drawPicture } from '../../src/print/picture.ts'
import { vaultWith, type Vault } from './harness.ts'

/**
 * Export… in a vault (docs/spec-v1.md section 11a, The chooser: In a vault, On a phone or a tablet;
 * section 8, Inside an Obsidian tab), with Export's switch on, as the tests' build has it: the
 * "Export…" command on every device in "Print…"'s place, the first ☰ item, Ctrl+Shift+E in a focused
 * sheet tab, the chooser with no Pages row on Obsidian's mobile app, Copy's notice as Obsidian's, and
 * Save… into the attachment folder (`plugin/picture.ts`).
 * The switch-off form (Print…) is in `tab.test.ts`. Against the fake `obsidian` and the real Excalidraw.
 */

// The picture itself is drawn in Chromium by the print run; here it is a PNG at once.
vi.mock('../../src/print/picture.ts', async (actual) => ({
  ...(await actual<typeof import('../../src/print/picture.ts')>()),
  drawPicture: vi.fn(() => Promise.resolve(new Blob(['png'], { type: 'image/png' }))),
}))

const A = 'Calcs/a.excalimathpad'

const sheet = writeSheet(
  JSON.stringify({
    type: 'excalidraw',
    version: 2,
    elements: [{ id: 'calc', type: 'rectangle', x: 0, y: 0, width: 320, height: 80, customData: { kind: 'math', source: 'a = 2 m' } }],
    appState: {},
    files: {},
  }),
  DEFAULT_SETTINGS,
)

const open: WorkspaceLeaf[] = []
afterEach(async () => {
  for (const leaf of open.splice(0)) await act(() => leaf.detach())
})

async function openTab(vault: Vault) {
  const leaf = await act(() => vault.open(A))
  open.push(leaf)
  await waitFor(() => expect(leaf.containerEl.querySelector('[data-anchor-id="calc"]')).not.toBeNull(), { timeout: 10_000 })
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
  return leaf
}

const command = (vault: Vault, id: string) => vault.recorded.commands.find((c) => c.id === id) as Command
const chooserIn = (leaf: WorkspaceLeaf) => leaf.containerEl.querySelector('.export-chooser [role="dialog"]')

/** Obsidian's mobile app: `Platform.isMobile`, for this test. */
function onMobile() {
  Platform.isMobile = true
  onTestFinished(() => {
    Platform.isMobile = false
  })
}

describe('the "Export…" command (section 11a, In a vault)', () => {
  it('takes "Print…"’s place and its id, so a hotkey given Print… carries over, with no hotkey of its own, and is offered only with a sheet tab active', async () => {
    const vault = await vaultWith({ [A]: sheet })
    expect(vault.recorded.commands.map((c) => [c.id, c.name])).toEqual([
      ['new-sheet', 'New sheet'],
      ['add-math', 'Add math'],
      ['toggle-math-settings', 'Toggle Math settings'],
      ['open-math-guide', 'Open Math guide'],
      ['print', 'Export…'],
    ])
    expect(EXPORT_COMMANDS.map((c) => c.id)).toEqual(['add-math', 'toggle-math-settings', 'open-math-guide', 'print'])
    expect(vault.recorded.commands.every((c) => c.hotkeys === undefined)).toBe(true)
    expect(isOffered(command(vault, 'print'))).toBe(false)
    const leaf = await openTab(vault)
    expect(isOffered(command(vault, 'print'))).toBe(true)

    act(() => {
      command(vault, 'print').checkCallback!(false)
    })

    await waitFor(() => expect(chooserIn(leaf)).not.toBeNull())
  })

  it('is worded in the language data.json holds at load', async () => {
    const vault = await vaultWith({ [A]: sheet }, { language: 'pt-BR' })
    expect(vault.recorded.commands.at(-1)?.name).toBe('Exportar…')
  })

  it('is registered on a phone or a tablet too, where "Print…" never was, and ☰ has it', async () => {
    onMobile()
    const vault = await vaultWith({ [A]: sheet })
    expect(vault.recorded.commands.map((c) => [c.id, c.name])).toContainEqual(['print', 'Export…'])
    expect(vault.recorded.commands.map((c) => c.name)).not.toContain('Print…')
    const leaf = await openTab(vault)
    fireEvent.click(leaf.containerEl.querySelector<HTMLElement>('[data-testid="main-menu-trigger"]')!)
    await waitFor(() => expect(leaf.containerEl.querySelector('[data-testid="export-item"]')).not.toBeNull())
    expect(leaf.containerEl.querySelector('[data-testid="print-item"]')).toBeNull()
  })
})

describe('the chooser in a vault (section 11a, The chooser)', () => {
  it('is the first ☰ item, with no key, then a separator; on a computer it has Picture and Pages', async () => {
    const vault = await vaultWith({ [A]: sheet })
    const leaf = await openTab(vault)
    fireEvent.click(leaf.containerEl.querySelector<HTMLElement>('[data-testid="main-menu-trigger"]')!)
    const first = await waitFor(() => {
      const item = leaf.containerEl.querySelector('.dropdown-menu-container > *')
      expect(item).not.toBeNull()
      return item!
    })
    expect(first.matches('[data-testid="export-item"]')).toBe(true)
    expect(first.textContent?.trim()).toBe('Export…')
    expect(first.querySelector('.dropdown-menu-item__shortcut')).toBeNull()
    // Excalidraw's separator: a 1 px line with no class.
    expect((first.nextElementSibling as HTMLElement | null)?.style.height).toBe('1px')

    fireEvent.click(first)

    await waitFor(() => expect(chooserIn(leaf)).not.toBeNull())
    expect(leaf.containerEl.querySelector('[data-testid="export-picture"]')).not.toBeNull()
    expect(leaf.containerEl.querySelector('[data-testid="export-pages"]')?.textContent).toBe('Export pages…')
  })

  it('has no Pages row on Obsidian’s mobile app (Platform.isMobile): Picture only', async () => {
    onMobile()
    const vault = await vaultWith({ [A]: sheet })
    const leaf = await openTab(vault)

    act(() => {
      command(vault, 'print').checkCallback!(false)
    })

    await waitFor(() => expect(chooserIn(leaf)).not.toBeNull())
    expect(leaf.containerEl.querySelector('[data-testid="export-picture"]')).not.toBeNull()
    expect(leaf.containerEl.querySelector('[data-testid="export-pages-row"]')).toBeNull()
  })

  it('opens on Ctrl+Shift+E inside a focused sheet tab, ending the open line first', async () => {
    const vault = await vaultWith({ [A]: sheet })
    const leaf = await openTab(vault)
    doubleClickLine('calc', 1)
    const field = await waitFor(() => {
      const found = leaf.containerEl.querySelector<HTMLTextAreaElement>('.math-element__field')
      expect(found).not.toBeNull()
      return found!
    })

    fireEvent.keyDown(field, { key: 'E', code: 'KeyE', ctrlKey: true, shiftKey: true })

    await waitFor(() => expect(chooserIn(leaf)).not.toBeNull())
    expect(leaf.containerEl.querySelector('.math-element__field')).toBeNull()
    // The element stays selected, as Esc leaves it, so the picture is of the selection.
    expect(leaf.containerEl.querySelector('[data-testid="export-area"]')?.textContent).toBe('Of the selection')
    expect(leaf.containerEl.querySelector('.ImageExportModal')).toBeNull()
  })

  it('Copy ends with Obsidian’s notice, on a computer too', async () => {
    const write = vi.fn((_items: unknown[]) => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write } })
    vi.stubGlobal(
      'ClipboardItem',
      class {
        readonly items: Record<string, unknown>
        constructor(items: Record<string, unknown>) {
          this.items = items
        }
      },
    )
    onTestFinished(() => {
      vi.unstubAllGlobals()
      delete (navigator as { clipboard?: unknown }).clipboard
    })
    const vault = await vaultWith({ [A]: sheet })
    const leaf = await openTab(vault)
    act(() => {
      command(vault, 'print').checkCallback!(false)
    })
    await waitFor(() => expect(chooserIn(leaf)).not.toBeNull())
    notices.length = 0

    fireEvent.click(leaf.containerEl.querySelector('[data-testid="export-copy"]')!)

    expect(chooserIn(leaf)).toBeNull()
    await waitFor(() => expect(notices).toEqual(['Picture copied.']))
    expect(write).toHaveBeenCalledOnce()
  })
})

/**
 * Save… in a vault (section 11a, Copy and Save…; section 12a, Reach): the picture is written where
 * Obsidian's "Default location for new attachments" says for the open sheet, as `<sheet's name>.png`,
 * a taken name numbered and the folder made, never over a file; then Obsidian's notice names the
 * path. The sheet stays in front: nothing opens. A failed write leaves no file and says why.
 */
describe('Save… in a vault (section 11a, Copy and Save…)', () => {
  async function saveFrom(vault: Vault, leaf: WorkspaceLeaf) {
    act(() => {
      command(vault, 'print').checkCallback!(false)
    })
    await waitFor(() => expect(chooserIn(leaf)).not.toBeNull())
    notices.length = 0
    fireEvent.click(leaf.containerEl.querySelector('[data-testid="export-save"]')!)
    expect(chooserIn(leaf)).toBeNull()
    await waitFor(() => expect(notices).toHaveLength(1))
    return notices[0]
  }
  const bytes = (data: ArrayBuffer) => new TextDecoder().decode(data)

  it('writes <sheet>.png in the attachment folder for the open sheet, making it, and names the path', async () => {
    const vault = await vaultWith({ [A]: sheet })
    vault.app.fileManager.attachmentFolder = 'Attachments'
    const leaf = await openTab(vault)
    const leaves = vault.app.workspace.leaves.length

    const notice = await saveFrom(vault, leaf)

    expect(notice).toBe('Saved Attachments/a.png')
    expect(vault.app.fileManager.madeFolders).toEqual(['Attachments'])
    expect(vault.app.vault.binaryCreates.map(({ path, data }) => [path, bytes(data)])).toEqual([['Attachments/a.png', 'png']])
    // The sheet stays in front: nothing opened, and the sheet itself wasn't written.
    expect(vault.app.workspace.leaves.length).toBe(leaves)
    expect(vault.app.workspace.activeLeaf).toBe(leaf)
    expect(vault.app.vault.writes).toEqual([])
  })

  it('numbers a taken name, so a save never overwrites a file', async () => {
    const vault = await vaultWith({ [A]: sheet, 'Attachments/a.png': new ArrayBuffer(3) })
    vault.app.fileManager.attachmentFolder = 'Attachments'
    const leaf = await openTab(vault)

    expect(await saveFrom(vault, leaf)).toBe('Saved Attachments/a 1.png')
    expect(await saveFrom(vault, leaf)).toBe('Saved Attachments/a 2.png')

    expect(vault.app.fileManager.madeFolders).toEqual([])
    expect(vault.app.vault.binaryCreates.map(({ path }) => path)).toEqual(['Attachments/a 1.png', 'Attachments/a 2.png'])
    expect(vault.app.vault.binaries.get('Attachments/a.png')?.byteLength).toBe(3)
  })

  it('follows the setting for the sheet: its own folder, or a folder under it', async () => {
    const vault = await vaultWith({ [A]: sheet })
    const leaf = await openTab(vault)

    vault.app.fileManager.attachmentFolder = './'
    expect(await saveFrom(vault, leaf)).toBe('Saved Calcs/a.png')
    vault.app.fileManager.attachmentFolder = './Pictures'
    expect(await saveFrom(vault, leaf)).toBe('Saved Calcs/Pictures/a.png')
    expect(vault.app.fileManager.madeFolders).toEqual(['Calcs/Pictures'])
  })

  it('is worded in the language shown, on a phone too: Salva em …', async () => {
    onMobile()
    const vault = await vaultWith({ [A]: sheet }, { language: 'pt-BR' })
    const leaf = await openTab(vault)
    expect(await saveFrom(vault, leaf)).toBe('Salva em a.png')
  })

  it('leaves no file when the write fails, and says why with the picture’s name', async () => {
    const vault = await vaultWith({ [A]: sheet })
    vault.app.fileManager.attachmentFolder = 'Attachments'
    const leaf = await openTab(vault)
    vault.app.vault.failNext = new Error('Disk full.')

    expect(await saveFrom(vault, leaf)).toBe("Couldn't save a.png: Disk full")

    expect(vault.app.vault.binaryCreates).toEqual([])
    expect(vault.app.vault.getFiles().map(({ path }) => path)).toEqual([A])
  })

  it('asks the vault for nothing when the picture couldn’t be made: no folder and no file', async () => {
    const vault = await vaultWith({ [A]: sheet })
    vault.app.fileManager.attachmentFolder = 'Attachments'
    const leaf = await openTab(vault)
    vi.mocked(drawPicture).mockRejectedValueOnce(new Error('no canvas'))

    expect(await saveFrom(vault, leaf)).toBe("The picture couldn't be made, so nothing was saved.")

    expect(vault.app.fileManager.madeFolders).toEqual([])
    expect(vault.app.vault.binaryCreates).toEqual([])
  })
})
