import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import App from '../App.tsx'
import { drawPicture } from './picture.ts'
import { fakeFileAccess, fakeRecovery } from '../test/files.ts'
import { doubleClickLine } from '../test/gestures.ts'
import { undoControls } from '../test/excalidraw.ts'
import { layOutBodies } from '../test/layout.ts'
import { sampleSheet } from '../test/sheets.ts'
import { en } from '../text/en.ts'
import { showLanguage } from '../text/words.ts'
import type { SavePicture } from './savePicture.ts'

/**
 * Export… on the web (docs/spec-v1.md section 11a, The chooser; section 13, Export), in the whole
 * app on the real Excalidraw, in every build since 0.14.0 (#491): ☰'s item in
 * Print…'s place, the chooser's rows and area line, Esc, ✕ and a click outside, the open line
 * ended first, Copy's one `image/png` item and its notices, Export pages…, nothing changed in the
 * sheet, and View mode. jsdom draws nothing, so the picture is a PNG at once here; the print run
 * draws it in Chromium. The vault's form is in `plugin/test/export.test.ts`.
 */

vi.mock('./picture.ts', async (actual) => ({
  ...(await actual<typeof import('./picture.ts')>()),
  drawPicture: vi.fn(() => Promise.resolve(new Blob(['png'], { type: 'image/png' }))),
}))

async function mount(elements = sampleSheet(), savePicture?: SavePicture) {
  const files = fakeFileAccess()
  render(<App files={files} recovery={fakeRecovery()} initialElements={elements} savePicture={savePicture} />)
  await screen.findByTestId('file-name')
  if (elements.length) await screen.findAllByRole('list', { name: 'Lines' })
  await waitFor(() => expect(document.title).toBe('Untitled'))
  return { files, ...undoControls(document) }
}

const container = () => document.querySelector<HTMLElement>('.excalidraw')!
const chooser = () => document.querySelector('.export-chooser [role="dialog"]')
const area = () => screen.getByTestId('export-area').textContent
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)))

/** ☰ → Export…, then waits for the chooser. */
async function fromMenu() {
  fireEvent.click(screen.getByTestId('main-menu-trigger'))
  fireEvent.click(await screen.findByTestId('export-item'))
  await waitFor(() => expect(chooser()).not.toBeNull())
}

/** A clipboard that takes what it is given, and Chromium's `ClipboardItem`'s shape. */
function standInForClipboard(write = vi.fn((_items: unknown[]) => Promise.resolve())) {
  class Item {
    readonly types: string[]
    readonly items: Record<string, Promise<Blob>>
    constructor(items: Record<string, Promise<Blob>>) {
      this.items = items
      this.types = Object.keys(items)
    }
  }
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write } })
  vi.stubGlobal('ClipboardItem', Item)
  onTestFinished(() => {
    vi.unstubAllGlobals()
    delete (navigator as { clipboard?: unknown }).clipboard
  })
  return write
}

describe('☰ → Export… (section 11a, The chooser)', () => {
  it('is the fourth item, in Print…’s place, with Ctrl+Shift+E; there is no Print… item', async () => {
    await mount()
    fireEvent.click(screen.getByTestId('main-menu-trigger'))
    const items = Array.from(document.querySelectorAll('.dropdown-menu .dropdown-menu-item__text'), (item) => item.textContent?.trim())
    expect(items.slice(0, 4)).toEqual(['Open…', 'Save', 'Save as…', 'Export…'])
    expect(items).not.toContain('Print…')
    expect(screen.getByTestId('export-item').querySelector('.dropdown-menu-item__shortcut')?.textContent).toBe('Ctrl+Shift+E')
  })

  it('opens the chooser: Picture with Copy and Save…, and Pages (PDF) with Export pages…', async () => {
    await mount()
    await fromMenu()
    expect(screen.getByRole('dialog', { name: 'Export' })).toBe(chooser())
    expect(screen.getByTestId('export-picture')).toHaveTextContent('Picture')
    expect(screen.getByTestId('export-copy')).toHaveTextContent('Copy')
    expect(screen.getByTestId('export-save')).toHaveTextContent('Save…')
    expect(screen.getByTestId('export-pages-row')).toHaveTextContent('Pages (PDF)')
    expect(screen.getByTestId('export-pages')).toHaveTextContent('Export pages…')
  })

  it('reads the area as it opens: the whole sheet with nothing selected, Copy and Save… enabled', async () => {
    await mount()
    await fromMenu()
    expect(area()).toBe('Of the whole sheet')
    expect(screen.getByTestId('export-copy')).toBeEnabled()
    expect(screen.getByTestId('export-save')).toBeEnabled()
  })

  it('on an empty sheet: The sheet is empty, with Copy and Save… dimmed, and Pages still there', async () => {
    await mount([])
    await fromMenu()
    expect(area()).toBe('The sheet is empty')
    expect(screen.getByTestId('export-copy')).toBeDisabled()
    expect(screen.getByTestId('export-save')).toBeDisabled()
    expect(screen.getByTestId('export-pages')).toBeEnabled()
  })

  it('ends an open line as Esc does first: what was typed is kept and the element stays selected, Of the selection', async () => {
    await mount()
    doubleClickLine('math-inputs', 1)
    const field = screen.getByRole('textbox', { name: 'Line source' })
    fireEvent.input(field, { target: { value: 'R = 47 kohm' } })

    fireEvent.keyDown(field, { key: 'E', ctrlKey: true, shiftKey: true })

    await waitFor(() => expect(chooser()).not.toBeNull())
    expect(screen.queryByRole('textbox', { name: 'Line source' })).toBeNull()
    expect(area()).toBe('Of the selection')
    expect(document.querySelector('[data-anchor-id="math-inputs"]')?.textContent).toContain('47')
    // Closing the chooser doesn't reopen the line.
    fireEvent.keyDown(chooser()!, { key: 'Escape' })
    await settle()
    expect(screen.queryByRole('textbox', { name: 'Line source' })).toBeNull()
  })

  it.each([
    ['Esc', () => fireEvent.keyDown(chooser()!, { key: 'Escape' })],
    ['✕', () => fireEvent.click(screen.getByRole('button', { name: 'Close' }))],
    [
      'a click outside',
      () => {
        const backdrop = document.querySelector('.export-chooser')!
        fireEvent.pointerDown(backdrop)
        fireEvent.click(backdrop)
      },
    ],
  ])('closes on %s, and leaves the selection as it was: Esc there reaches neither Excalidraw nor the sheet', async (_how, close) => {
    await mount()
    // A line opened and ended leaves its element selected.
    doubleClickLine('math-inputs', 1)
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Line source' }), { key: 'Escape' })
    await fromMenu()
    expect(area()).toBe('Of the selection')

    close()

    await waitFor(() => expect(chooser()).toBeNull())
    await settle()
    await fromMenu()
    expect(area()).toBe('Of the selection')
  })

  it('a click inside the dialog keeps it open', async () => {
    await mount()
    await fromMenu()
    fireEvent.pointerDown(screen.getByTestId('export-area'))
    fireEvent.click(screen.getByTestId('export-area'))
    expect(chooser()).not.toBeNull()
  })
})

describe('Pick an area… (section 11a, An area; 0.14.1)', () => {
  const picker = () => screen.queryByTestId('export-area-picker')
  const pick = async () => {
    fireEvent.click(screen.getByTestId('export-pick-area'))
    await waitFor(() => expect(picker()).not.toBeNull())
  }
  /** jsdom lays nothing out: the picker is given the stage's size, so a drag inside it counts. */
  const drag = (from: [number, number], to: [number, number]) => {
    const node = picker()!
    node.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 800)
    fireEvent.pointerDown(node, { pointerId: 1, button: 0, clientX: from[0], clientY: from[1] })
    fireEvent.pointerMove(node, { pointerId: 1, clientX: to[0], clientY: to[1] })
    fireEvent.pointerUp(node, { pointerId: 1, clientX: to[0], clientY: to[1] })
  }
  /** What the last picture was asked to hold. */
  const lastSheet = () => vi.mocked(drawPicture).mock.lastCall![0].sheet()

  it('gives way to the sheet, then comes back with the area, which Copy pictures exactly', async () => {
    const write = standInForClipboard()
    const { canUndo } = await mount()
    await fromMenu()
    await pick()
    expect(chooser()).toBeNull()
    expect(picker()).toHaveTextContent('Drag over the area you want in the picture.')

    // From the bottom right up: the box is the same.
    drag([900, 700], [0, 0])

    expect(picker()).toBeNull()
    expect(area()).toBe('Of the area you picked')
    fireEvent.click(screen.getByTestId('export-copy'))
    expect(write).toHaveBeenCalledOnce()
    const sheet = lastSheet()
    expect(sheet.area).toMatchObject({ width: 900, height: 700 })
    expect(sheet.clip).toBeNull()
    await screen.findByText(en.export.copied)
    // It isn't Excalidraw's drag: nothing was drawn, moved or selected.
    expect(canUndo()).toBe(false)
    expect(document.title).toBe('Untitled')
  })

  it('leaves the selection out of it, and forgets the area once the chooser closes', async () => {
    standInForClipboard()
    await mount()
    doubleClickLine('math-inputs', 1)
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Line source' }), { key: 'Escape' })
    await fromMenu()
    expect(area()).toBe('Of the selection')
    await pick()
    drag([0, 0], [900, 700])
    expect(area()).toBe('Of the area you picked')
    fireEvent.keyDown(chooser()!, { key: 'Escape' })
    await waitFor(() => expect(chooser()).toBeNull())

    await fromMenu()

    expect(area()).toBe('Of the selection')
    fireEvent.click(screen.getByTestId('export-copy'))
    expect(lastSheet().area).toBeNull()
  })

  it('dims Copy and Save… over an area with nothing in it, and picks again', async () => {
    await mount()
    await fromMenu()
    await pick()
    // The canvas's far corner, clear of the sample's elements.
    drag([985, 785], [1000, 800])
    expect(area()).toBe('Nothing in the area you picked')
    expect(screen.getByTestId('export-copy')).toBeDisabled()
    expect(screen.getByTestId('export-save')).toBeDisabled()
    await pick()
    drag([0, 0], [900, 700])
    expect(area()).toBe('Of the area you picked')
    expect(screen.getByTestId('export-copy')).toBeEnabled()
  })

  it.each([
    ['Esc', () => fireEvent.keyDown(picker()!, { key: 'Escape' })],
    ['Cancel', () => fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))],
  ])('goes back to the chooser as it was on %s', async (_how, cancel) => {
    await mount()
    await fromMenu()
    await pick()
    cancel()
    expect(picker()).toBeNull()
    expect(area()).toBe('Of the whole sheet')
  })

  it('takes a click, or a drag under 8 px, as no area: the picker stays', async () => {
    await mount()
    await fromMenu()
    await pick()
    drag([300, 300], [300, 300])
    drag([300, 300], [600, 305])
    expect(picker()).not.toBeNull()
    expect(chooser()).toBeNull()
  })

  it('works in View mode', async () => {
    standInForClipboard()
    await mount()
    act(() => {
      fireEvent.keyDown(container(), { key: 'r', code: 'KeyR', altKey: true })
    })
    await waitFor(() => expect(document.querySelector('.excalidraw--view-mode')).not.toBeNull())
    await fromMenu()
    await pick()
    drag([0, 0], [900, 700])
    expect(area()).toBe('Of the area you picked')
    fireEvent.click(screen.getByTestId('export-copy'))
    expect(lastSheet().area).toMatchObject({ width: 900, height: 700 })
  })

  it('is dimmed on an empty sheet', async () => {
    await mount([])
    await fromMenu()
    expect(screen.getByTestId('export-pick-area')).toBeDisabled()
  })
})

describe('Copy (section 11a, Copy and Save…)', () => {
  it('puts one image/png item on the clipboard and nothing else, closes at once, then says Picture copied.', async () => {
    const write = standInForClipboard()
    await mount()
    await fromMenu()

    fireEvent.click(screen.getByTestId('export-copy'))

    // Inside the press's own handler, with the PNG still a promise.
    expect(write).toHaveBeenCalledOnce()
    expect(chooser()).toBeNull()
    const [items] = write.mock.calls[0] as unknown as [{ types: string[]; items: Record<string, Promise<Blob>> }[]]
    expect(items).toHaveLength(1)
    expect(items[0].types).toEqual(['image/png'])
    expect(items[0].items['image/png']).toBeInstanceOf(Promise)
    expect((await items[0].items['image/png']).type).toBe('image/png')
    expect(await screen.findByText(en.export.copied)).toBeInTheDocument()
  })

  it('adds no undo step and marks nothing dirty, as print does', async () => {
    standInForClipboard()
    const { canUndo } = await mount()
    expect(canUndo()).toBe(false)
    await fromMenu()
    fireEvent.click(screen.getByTestId('export-copy'))
    await screen.findByText(en.export.copied)
    await settle()
    expect(canUndo()).toBe(false)
    expect(document.title).toBe('Untitled')
    expect(screen.getByTestId('file-name')).toHaveTextContent(/^Untitled$/)
  })

  it('shows the clipboard’s refusal with its reason, and leaves the sheet as it was', async () => {
    standInForClipboard(vi.fn(() => Promise.reject(new DOMException('Document is not focused.', 'NotAllowedError'))))
    const { canUndo } = await mount()
    await fromMenu()
    fireEvent.click(screen.getByTestId('export-copy'))
    expect(await screen.findByText(en.export.copyFailed('Document is not focused'))).toBeInTheDocument()
    expect(canUndo()).toBe(false)
    expect(document.title).toBe('Untitled')
  })

  it('says nothing was copied when the picture couldn’t be made', async () => {
    vi.mocked(drawPicture).mockImplementationOnce(() => Promise.reject(new Error('No canvas')))
    standInForClipboard(vi.fn((items: unknown[]) => (items as { items: Record<string, Promise<Blob>> }[])[0].items['image/png'].then(() => {})))
    await mount()
    await fromMenu()
    fireEvent.click(screen.getByTestId('export-copy'))
    expect(await screen.findByText(en.export.notMade)).toBeInTheDocument()
  })

  it('works in View mode, as Print… does', async () => {
    const write = standInForClipboard()
    await mount()
    act(() => {
      fireEvent.keyDown(container(), { key: 'r', code: 'KeyR', altKey: true })
    })
    await settle()
    await fromMenu()
    fireEvent.click(screen.getByTestId('export-copy'))
    expect(write).toHaveBeenCalledOnce()
    expect(await screen.findByText(en.export.copied)).toBeInTheDocument()
  })
})

/**
 * Save… on the web (section 11a, Copy and Save…): the picture goes to the web's port (the Save
 * picker or a download, `src/file/fileAccess.test.ts`) as the sheet's name with `.png`; the picker
 * is the feedback, so a save or a cancel tells nothing, and only a failure has a notice.
 */
describe('Save… (section 11a, Copy and Save…)', () => {
  const port = (answer: () => Promise<null> = async () => null) => vi.fn<SavePicture>(answer)

  it('hands the drawn PNG to the web’s port as Untitled.png, closes at once, and tells nothing', async () => {
    const save = port()
    const { canUndo } = await mount(sampleSheet(), save)
    await fromMenu()

    fireEvent.click(screen.getByTestId('export-save'))

    expect(chooser()).toBeNull()
    await waitFor(() => expect(save).toHaveBeenCalledOnce())
    const [png, name] = save.mock.calls[0]
    expect(png.type).toBe('image/png')
    expect(name).toBe('Untitled.png')
    await settle()
    expect(document.querySelector('.Toast')).toBeNull()
    // Nothing changes in the sheet, as print.
    expect(canUndo()).toBe(false)
    expect(screen.getByTestId('file-name')).toHaveTextContent(/^Untitled$/)
  })

  it('names the picture in the language shown at export: Sem título.png', async () => {
    const save = port()
    await mount(sampleSheet(), save)
    act(() => showLanguage('pt-BR'))
    onTestFinished(() => showLanguage('en'))
    fireEvent.click(screen.getByTestId('main-menu-trigger'))
    fireEvent.click(await screen.findByTestId('export-item'))
    await waitFor(() => expect(chooser()).not.toBeNull())

    fireEvent.click(screen.getByTestId('export-save'))

    await waitFor(() => expect(save).toHaveBeenCalledOnce())
    expect(save.mock.calls[0][1]).toBe('Sem título.png')
  })

  it('names it from the sheet’s file, a plain drawing’s too: plan.png from plan.excalidraw', async () => {
    const save = port()
    const { files } = await mount(sampleSheet(), save)
    const drawing = { type: 'excalidraw', version: 2, elements: [{ id: 'box', type: 'rectangle', x: 0, y: 0, width: 80, height: 40 }], appState: {}, files: {} }
    files.open.mockResolvedValue({ name: 'plan.excalidraw', text: JSON.stringify(drawing), handle: null })
    fireEvent.keyDown(container(), { key: 'o', ctrlKey: true })
    await waitFor(() => expect(screen.getByTestId('file-name')).toHaveTextContent(/^plan/))
    await fromMenu()

    fireEvent.click(screen.getByTestId('export-save'))

    await waitFor(() => expect(save).toHaveBeenCalledOnce())
    expect(save.mock.calls[0][1]).toBe('plan.png')
  })

  it('shows a failed write with the picture’s name and its reason, and leaves the sheet as it was', async () => {
    const save = port(() => Promise.reject(new DOMException('The request is not allowed.', 'NotAllowedError')))
    const { canUndo } = await mount(sampleSheet(), save)
    await fromMenu()

    fireEvent.click(screen.getByTestId('export-save'))

    expect(await screen.findByText("Couldn't save Untitled.png: The request is not allowed")).toBeInTheDocument()
    expect(canUndo()).toBe(false)
    expect(document.title).toBe('Untitled')
  })

  it('closes at once in a home with no port, saving nothing', async () => {
    await mount(sampleSheet())
    await fromMenu()

    fireEvent.click(screen.getByTestId('export-save'))

    expect(chooser()).toBeNull()
    await settle()
    expect(document.querySelector('.Toast')).toBeNull()
  })

  it('says nothing was saved when the picture couldn’t be made, and opens no picker', async () => {
    vi.mocked(drawPicture).mockImplementationOnce(() => Promise.reject(new Error('No canvas')))
    const save = port()
    await mount(sampleSheet(), save)
    await fromMenu()

    fireEvent.click(screen.getByTestId('export-save'))

    expect(await screen.findByText(en.export.notMadeSave)).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()
  })
})

describe('Export pages… (section 11a: section 11’s Print… exactly)', () => {
  it('prints the pages, closing the chooser at once', async () => {
    Object.defineProperty(document, 'adoptedStyleSheets', { value: [], writable: true, configurable: true })
    onTestFinished(() => {
      delete (document as { adoptedStyleSheets?: unknown }).adoptedStyleSheets
    })
    onTestFinished(layOutBodies(() => ({ width: 300, height: 96 })))
    const pages: number[] = []
    const print = vi.spyOn(window, 'print').mockImplementation(() => void pages.push(document.querySelectorAll('.print-view__page').length))
    onTestFinished(() => print.mockRestore())
    await mount()
    await fromMenu()

    fireEvent.click(screen.getByTestId('export-pages'))

    expect(chooser()).toBeNull()
    await waitFor(() => expect(print).toHaveBeenCalledOnce())
    expect(pages).toEqual([1])
    expect(document.title).toBe('Untitled')
  })

  it('Ctrl+P still goes straight to the pages, with no chooser', async () => {
    Object.defineProperty(document, 'adoptedStyleSheets', { value: [], writable: true, configurable: true })
    onTestFinished(() => {
      delete (document as { adoptedStyleSheets?: unknown }).adoptedStyleSheets
    })
    onTestFinished(layOutBodies(() => ({ width: 300, height: 96 })))
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    onTestFinished(() => print.mockRestore())
    await mount()

    fireEvent.keyDown(container(), { key: 'p', ctrlKey: true })

    await waitFor(() => expect(print).toHaveBeenCalledOnce())
    expect(chooser()).toBeNull()
  })
})

describe('in every build since 0.14.0 (#491: Export’s switch removed)', () => {
  it('the browser’s own Print line names Export…, and the canvas’s box hides Excalidraw’s PNG copy', async () => {
    await mount()
    expect(document.documentElement.style.getPropertyValue('--math-print-line')).toBe(JSON.stringify(en.print.browserLine))
    expect(container().closest('.sheet-canvas--export')).not.toBeNull()
  })
})
