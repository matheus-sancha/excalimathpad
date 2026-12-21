import { readFileSync } from 'node:fs'
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { SheetCanvas } from './SheetCanvas.tsx'
import { EXPORT_CLASS, EXPORT_HIDDEN, VAULT_CLASS, VAULT_HIDDEN } from './vaultItems.ts'
import { confineKeys } from './vaultKeys.ts'
import { mountCanvas } from '../test/mount.tsx'

/**
 * Contract tests on the real Excalidraw 0.18.1 (ADR 0001; docs/spec-v1.md
 * section 14, Hidden items in the plugin). Excalidraw has no prop for Web
 * Embed, Mermaid to Excalidraw, Browse libraries or Copy to clipboard as SVG,
 * so `SheetCanvas.css` hides them by the selectors in `VAULT_HIDDEN`. jsdom
 * applies no stylesheet, so each test checks the selector picks exactly the
 * item, and that the CSS hides that selector under `VAULT_CLASS`. An upgrade
 * that renames one fails here first.
 */

// Excalidraw offers Copy as PNG and SVG only where the clipboard can take
// them, and decides as it loads; jsdom has no clipboard, so one is stubbed first.
// `write` is a spy, so a test can see whether Copy to clipboard as PNG reached the clipboard.
const clipboardWrite = vi.hoisted(() => {
  const write = vi.fn(() => Promise.resolve())
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: () => Promise.resolve(), write },
  })
  Object.assign(window, { ClipboardItem: class {} })
  return write
})

// The control below mounts the canvas without the app's swallow of Excalidraw's Copy as PNG key,
// to show the key does copy in this setup, so "its key copies nothing" isn't vacuous.
const swallow = vi.hoisted(() => ({ off: false }))
vi.mock('./vaultItems.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./vaultItems.ts')>()
  return { ...actual, swallowCopyAsPngKey: (root: HTMLElement) => (swallow.off ? () => {} : actual.swallowCopyAsPngKey(root)) }
})

const stops: (() => void)[] = []
afterEach(() => stops.splice(0).forEach((stop) => stop()))

async function mount(vault = true) {
  const { handle, view } = await mountCanvas((onReady) => (
    <SheetCanvas
      vault={vault}
      onReady={onReady}
      initialElements={[
        {
          id: 'box',
          type: 'rectangle',
          x: 100,
          y: 100,
          width: 80,
          height: 60,
          angle: 0,
          strokeColor: '#1e1e1e',
          backgroundColor: 'transparent',
          fillStyle: 'solid',
          strokeWidth: 2,
          strokeStyle: 'solid',
          roughness: 1,
          opacity: 100,
          groupIds: [],
          frameId: null,
          roundness: null,
          seed: 1,
          version: 1,
          versionNonce: 1,
          isDeleted: false,
          boundElements: null,
          updated: 1,
          link: null,
          locked: false,
          index: 'a0',
        } as never,
      ]}
    />
  ))
  return { ...handle, box: view.container.firstElementChild as HTMLElement }
}

// Read from disk: the tests' CSS handling hands an import nothing.
const css = readFileSync('src/canvas/SheetCanvas.css', 'utf8').replace(/\s+/g, ' ')
const hiddenByCss = (selector: string, under = VAULT_CLASS) => css.includes(`.${under} ${selector}`)
const labelOf = (item: Element) => item.textContent?.trim()

describe('Excalidraw’s items hidden in the plugin (section 8, Inside an Obsidian tab)', () => {
  it('marks the canvas’s box in a vault only', async () => {
    const { box } = await mount()
    expect(box).toHaveClass(VAULT_CLASS)
    act(() => {
      document.body.replaceChildren()
    })
    const web = await mount(false)
    expect(web.box).not.toHaveClass(VAULT_CLASS)
  })

  it('hides every selector it names', () => {
    for (const selector of Object.values(VAULT_HIDDEN)) expect(hiddenByCss(selector)).toBe(true)
    expect(css).toMatch(/display: none/)
  })

  it('Web Embed and Mermaid to Excalidraw, in More tools, and the Generate heading over them', async () => {
    await mount()
    fireEvent.click(await screen.findByTitle('More tools'))
    await waitFor(() => expect(document.querySelector('.math-tools button')).not.toBeNull())
    const items = Array.from(document.querySelectorAll(VAULT_HIDDEN.embedAndMermaid), labelOf)
    expect(items).toEqual(['Web Embed', 'Mermaid to Excalidraw'])
    const headings = Array.from(document.querySelectorAll(VAULT_HIDDEN.generateHeading), labelOf)
    expect(headings).toEqual(['Generate'])
    // The rest stays: Excalidraw's other tools, the canary's new ones among them, and the app's own items.
    const kept = Array.from(
      document.querySelectorAll('.App-toolbar__extra-tools-dropdown .dropdown-menu-item'),
    ).filter((item) => !item.matches(VAULT_HIDDEN.embedAndMermaid))
    expect(kept.map((item) => item.querySelector('.dropdown-menu-item__text')?.textContent)).toEqual([
      'Insert image',
      'Frame tool',
      'Draw to shape',
      'Laser pointer',
      'Bucket fill',
      'Lasso selection',
      'Add math',
    ])
  })

  // Section 8, The Excalidraw upgrade: the sticky note is a toolbar tool, key N,
  // in both homes; the other three new tools are in More tools above.
  it.each([true, false])('the sticky note in the toolbar, in a vault: %s', async (vault) => {
    await mount(vault)
    const note = document.querySelector<HTMLElement>('.App-toolbar [data-testid="toolbar-stickynote"]')
    expect(note).not.toBeNull()
    expect(hiddenByCss('[data-testid="toolbar-stickynote"]')).toBe(false)
    expect(note!.closest('label')?.title ?? note!.title).toMatch(/N/)
  })

  it('has no AI items in a vault', async () => {
    await mount()
    fireEvent.click(await screen.findByTitle('More tools'))
    expect(document.querySelector('[data-testid="toolbar-magicframe"]')).toBeNull()
  })

  // Section 12a, Data protection (0.7.0): `aiEnabled` is `false` in both homes, so the Math
  // assistant is the only AI in the app. Excalidraw draws Text to diagram and Magic frame in
  // More tools only for a host that adds their plugins, which the app never does, so the one
  // place the prop shows is a magic frame's own "Convert to code" button, under `aiEnabled`.
  it.each([
    ['a vault', true],
    ['the web app', false],
  ])('in %s, a magic frame has no Convert to code (aiEnabled is false)', async (_home, vault) => {
    const { api } = await mount(vault)
    act(() =>
      api.updateScene({
        elements: [
          ...api.getSceneElements(),
          { ...api.getSceneElements()[0], id: 'magic', type: 'magicframe', name: null, index: 'a1' } as never,
        ],
        appState: { selectedElementIds: { magic: true } },
      }),
    )
    await waitFor(() => expect(api.getAppState().selectedElementIds).toEqual({ magic: true }))
    expect(document.querySelector('[title="Convert to code"]')).toBeNull()
  })

  it('Browse libraries, in the library', async () => {
    const { api } = await mount()
    act(() => api.toggleSidebar({ name: 'default', tab: 'library', force: true }))
    await waitFor(() => expect(document.querySelector(VAULT_HIDDEN.browseLibraries)).not.toBeNull())
    expect(Array.from(document.querySelectorAll(VAULT_HIDDEN.browseLibraries), labelOf)).toEqual(['Browse libraries'])
  })

  it('Copy to clipboard as SVG, in the context menu (Copy to clipboard as PNG is Export’s, below)', async () => {
    await mount()
    // On the empty canvas: the menu that offers both copies with nothing selected.
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.interactive')!
    fireEvent.contextMenu(canvas, { clientX: 600, clientY: 500 })
    await waitFor(() => expect(document.querySelector('.context-menu')).not.toBeNull())
    expect(Array.from(document.querySelectorAll(VAULT_HIDDEN.copyAsSvg), labelOf)).toEqual(['Copy to clipboard as SVG'])
  })
})

/**
 * Section 11a, The chooser, and section 14, 0.14.0: Export. Excalidraw's Copy to clipboard as PNG
 * is hidden in both homes by the rule that hides Copy as SVG, under `EXPORT_CLASS`, and its key
 * (Shift+Alt+C in the pinned package) copies nothing; Export…'s Copy is the only PNG route. The
 * control is Excalidraw's key copying without the app's swallow.
 */
describe('Excalidraw’s Copy to clipboard as PNG (section 11a)', () => {
  const contextMenu = async () => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.interactive')!
    fireEvent.contextMenu(canvas, { clientX: 600, clientY: 500 })
    await waitFor(() => expect(document.querySelector('.context-menu')).not.toBeNull())
  }
  /** Shift+Alt+C as Excalidraw's `keyTest` reads it: the C key's code, with the box selected. */
  const copyKey = async (api: Awaited<ReturnType<typeof mount>>['api']) => {
    act(() => api.updateScene({ appState: { selectedElementIds: { box: true } } }))
    await waitFor(() => expect(api.getAppState().selectedElementIds).toEqual({ box: true }))
    clipboardWrite.mockClear()
    act(() => {
      fireEvent.keyDown(document.querySelector('.excalidraw')!, { key: 'Ç', code: 'KeyC', altKey: true, shiftKey: true })
    })
    // Excalidraw draws the PNG before it writes: give it the moment it takes.
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)))
  }

  it.each([true, false])('marks the canvas’s box in both homes, the CSS hiding the item under it (in a vault: %s)', async (vault) => {
    const { box } = await mount(vault)
    expect(box).toHaveClass(EXPORT_CLASS)
    for (const selector of Object.values(EXPORT_HIDDEN)) expect(hiddenByCss(selector, EXPORT_CLASS)).toBe(true)
    await contextMenu()
    // Its label, then its key as the pinned package shows it: the key `copyKey` presses.
    expect(Array.from(document.querySelectorAll(EXPORT_HIDDEN.copyAsPng), labelOf)).toEqual(['Copy to clipboard as PNGShift+Alt+C'])
  })

  it.each([true, false])('its key copies nothing (in a vault: %s)', async (vault) => {
    const { api } = await mount(vault)
    await copyKey(api)
    expect(clipboardWrite).not.toHaveBeenCalled()
  })

  it('without the app’s swallow, its key copies (the control)', async () => {
    swallow.off = true
    onTestFinished(() => {
      swallow.off = false
    })
    const { api } = await mount(false)
    await copyKey(api)
    await waitFor(() => expect(clipboardWrite).toHaveBeenCalled())
  })
})

describe('Excalidraw’s command palette and export keys in a vault (section 8)', () => {
  const press = (init: KeyboardEventInit) =>
    act(() => {
      fireEvent.keyDown(document.querySelector('.excalidraw')!, init)
    })

  it.each([
    ['Ctrl+/', { ctrlKey: true, key: '/' }],
    ['Ctrl+Shift+P', { ctrlKey: true, shiftKey: true, key: 'P' }],
  ])('%s opens no palette, without the confinement too: the package renders none', async (_name, init) => {
    const { api } = await mount()
    press(init)
    expect(api.getAppState().openDialog).toBeNull()
    stops.push(confineKeys(document.body))
    press(init)
    expect(api.getAppState().openDialog).toBeNull()
  })

  it('Ctrl+Shift+E opens no image export once confined (control: without, it does)', async () => {
    const { api } = await mount()
    stops.push(confineKeys(document.body))
    press({ ctrlKey: true, shiftKey: true, key: 'E' })
    expect(api.getAppState().openDialog).toBeNull()
    stops.shift()!()
    press({ ctrlKey: true, shiftKey: true, key: 'E' })
    expect(api.getAppState().openDialog).toEqual({ name: 'imageExport' })
  })

  it('Ctrl+P that Obsidian took shows no toast of Excalidraw’s (control: unconfined, it does)', async () => {
    const { api } = await mount()
    const obsidian = (event: KeyboardEvent) => event.preventDefault()
    window.addEventListener('keydown', obsidian, true)
    stops.push(() => window.removeEventListener('keydown', obsidian, true))
    press({ ctrlKey: true, key: 'p' })
    expect(api.getAppState().toast?.message).toMatch(/command palette/i)
    act(() => api.setToast(null))
    stops.push(confineKeys(document.body))
    press({ ctrlKey: true, key: 'p' })
    expect(api.getAppState().toast).toBeNull()
  })
})
