import { act, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from '@excalidraw/excalidraw'
import { SheetCanvas } from './SheetCanvas.tsx'
import { sheetLink } from './sheetLinks.ts'
import { mountCanvas } from '../test/mount.tsx'
import { wordsFor } from '../text/words.ts'

/** Links on the sheet (docs/spec-v1.md section 8): where each leads, and Excalidraw's popup through the app. */
const elements = [
  { id: 'box', groupIds: ['pair'] },
  { id: 'ring', groupIds: ['pair'] },
]
const web = { protocol: 'https:', host: 'sheets.example' }
const vault = { protocol: 'app:', host: 'obsidian.md' }
const to = (link: string, page = web) => sheetLink(link, elements, page)

describe('where a link leads', () => {
  it.each([
    ['https://example.com/a?b=1#c', 'https://example.com/a?b=1#c'],
    ['http://example.com', 'http://example.com/'],
    // Naming the app's own address doesn't make it the app's.
    ['https://example.com/?from=https://sheets.example', 'https://example.com/?from=https://sheets.example'],
    ['https://sheets.example/', 'https://sheets.example/'],
    ['https://example.com/?element=other', 'https://example.com/?element=other'],
  ])('%s opens on the web', (link, address) => {
    expect(to(link)).toEqual({ to: 'web', address })
  })

  it.each([
    ['https://sheets.example/?element=box', 'box'],
    ['https://sheets.example/?element=pair', 'pair'],
    // Made in the other home.
    ['app://obsidian.md/index.html?element=box', 'box'],
    // The element is gone, which Excalidraw says when given the link.
    ['https://sheets.example/?element=gone', 'https://sheets.example/?element=gone'],
  ])('%s leads to the element', (link, target) => {
    expect(to(link)).toEqual({ to: 'element', target })
  })

  it('in a vault, the site at Obsidian’s own name opens on the web', () => {
    const site = 'https://obsidian.md/?element=gone'
    expect(to(site, vault)).toEqual({ to: 'web', address: site })
    const gone = 'app://obsidian.md/index.html?element=gone'
    expect(to(gone, vault)).toEqual({ to: 'element', target: gone })
  })

  it.each(['mailto:a@example.com', 'obsidian://open?file=a', 'file:///a.txt', 'about:blank', 'data:text/html,a', 'example.com', '/a', ''])(
    '%s opens nowhere',
    (link) => {
      expect(to(link)).toEqual({ to: 'nowhere' })
    },
  )
})

describe('the popup’s address on the real Excalidraw', () => {
  const opened = vi.fn<typeof window.open>(() => null)
  beforeEach(() => {
    opened.mockClear()
    vi.stubGlobal('open', opened)
  })
  afterEach(() => vi.unstubAllGlobals())

  async function popup(link: string) {
    const notify = vi.fn()
    const initialElements = convertToExcalidrawElements(
      [
        { type: 'rectangle', id: 'box', x: 0, y: 0, width: 100, height: 60 },
        { type: 'rectangle', id: 'far', x: 5000, y: 4000, width: 100, height: 60 },
      ],
      { regenerateIds: false },
    )
    const { handle } = await mountCanvas((onReady) => <SheetCanvas initialElements={initialElements} onReady={onReady} notify={notify} />)
    const { api } = handle
    act(() =>
      api.updateScene({
        elements: api.getSceneElements().map((element) => (element.id === 'box' ? newElementWith(element, { link }) : element)),
        appState: { selectedElementIds: { box: true }, showHyperlinkPopup: 'info' },
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      }),
    )
    const address = await waitFor(() => {
      const found = handle.root.querySelector<HTMLElement>('.excalidraw-hyperlinkContainer-link')
      expect(found).not.toBeNull()
      return found!
    })
    return { api, address, notify }
  }

  it('opens a web address in a new window with no hold of the app’s, by a click and by the middle button', async () => {
    const { address, notify } = await popup('https://example.com/a')
    // `false`: the browser doesn't follow the address itself.
    expect(fireEvent.click(address)).toBe(false)
    const middle = new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true })
    act(() => void address.dispatchEvent(middle))
    expect(middle.defaultPrevented).toBe(true)
    const call = ['https://example.com/a', '_blank', 'noopener,noreferrer']
    expect(opened.mock.calls).toEqual([call, call])
    expect(notify).not.toHaveBeenCalled()
  })

  it('opens nothing for another kind of link, and says so', async () => {
    const { address, notify } = await popup('mailto:a@example.com')
    expect(fireEvent.click(address)).toBe(false)
    expect(opened).not.toHaveBeenCalled()
    expect(notify.mock.calls).toEqual([[wordsFor('en').canvas.linkNotOpened]])
  })

  it('moves the view to an element of the sheet', async () => {
    const { api, address, notify } = await popup(`${window.location.origin}/?element=far`)
    const before = api.getAppState().scrollX
    expect(fireEvent.click(address)).toBe(false)
    await waitFor(() => expect(api.getAppState().scrollX).toBeLessThan(before - 4000))
    expect(opened).not.toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
  })
})
