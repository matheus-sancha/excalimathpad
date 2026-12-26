import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SheetCanvas, type FileMenu } from './SheetCanvas.tsx'
import { createMathAnchorElements } from './mathAnchor.ts'
import { mountCanvas } from '../test/mount.tsx'

/**
 * Excalidraw's command palette against the installed package (docs/spec-v1.md section 8, Command
 * palette; ADR 0001): what it lists, what the app takes out of it, and that a vault has none.
 */

// Excalidraw offers Copy as PNG only where the clipboard can take one, and decides as it loads.
vi.hoisted(() => {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: () => Promise.resolve(), write: () => Promise.resolve() },
  })
  Object.assign(window, { ClipboardItem: class {} })
  // The palette scrolls to its chosen entry; jsdom has no layout.
  Element.prototype.scrollIntoView ??= () => {}
})

const menu = (): FileMenu => ({ open: vi.fn(), save: vi.fn(), saveAs: vi.fn(), exportChooser: vi.fn() })

const pressKey = () => fireEvent.keyDown(document.body, { key: '/', code: 'Slash', ctrlKey: true })
const entries = () => Array.from(document.querySelectorAll('.command-item .name'), (item) => item.textContent)

async function openPalette(fileMenu: FileMenu) {
  const { handle } = await mountCanvas((onReady) => (
    <SheetCanvas
      onReady={onReady}
      fileMenu={fileMenu}
      initialElements={createMathAnchorElements([{ id: 'm1', x: 100, y: 100, width: 300, height: 80, source: 'a = 1' }])}
    />
  ))
  pressKey()
  await waitFor(() => expect(entries()).not.toEqual([]))
  return handle
}

const choose = (label: string) =>
  act(async () => {
    fireEvent.click(screen.getByText(label, { selector: '.command-item .name *' }))
  })

describe('the command palette on the web', () => {
  it('opens on Ctrl+/ with the app’s own entries first', async () => {
    await openPalette(menu())
    expect(entries().slice(0, 7)).toEqual(['Add math', 'Math settings', 'Math guide', 'Open…', 'Save', 'Save as…', 'Export…'])
  })

  it('lists neither of Excalidraw’s commands that would lose the math, Save to… and Copy as PNG', async () => {
    const handle = await openPalette(menu())
    // Copy as SVG shows the clipboard's commands are offered here, so PNG's absence means something.
    expect(entries()).toContain('Copy to clipboard as SVG')
    expect(entries().filter((label) => /PNG|Save to|disk/i.test(label ?? ''))).toEqual([])
    expect(handle.api.getAppState().openDialog?.name).toBe('commandPalette')
  })

  it('opens the app’s Export… from Excalidraw’s Export image…, never its own dialog', async () => {
    const fileMenu = menu()
    const handle = await openPalette(fileMenu)
    await choose('Export image...')
    await waitFor(() => expect(fileMenu.exportChooser).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(handle.api.getAppState().openDialog).toBeNull())
  })

  it('starts placing from Add math, and saves the sheet from Save', async () => {
    const fileMenu = menu()
    const handle = await openPalette(fileMenu)
    await choose('Add math')
    await waitFor(() => expect(handle.api.getAppState().activeTool.type).toBe('custom'))
    pressKey()
    await waitFor(() => expect(entries()).not.toEqual([]))
    await choose('Save')
    await waitFor(() => expect(fileMenu.save).toHaveBeenCalledTimes(1))
  })
})

describe('in a vault', () => {
  it('opens nothing: the palette is Obsidian’s', async () => {
    const { handle } = await mountCanvas((onReady) => <SheetCanvas onReady={onReady} vault />)
    pressKey()
    expect(handle.api.getAppState().openDialog).toBeNull()
    expect(document.querySelector('.command-palette-dialog')).toBeNull()
  })
})
