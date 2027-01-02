import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { convertToExcalidrawElements, serializeAsJSON } from '@excalidraw/excalidraw'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import type { BinaryFiles, LibraryItems } from '@excalidraw/excalidraw/types'
import { SheetCanvas } from './SheetCanvas.tsx'
import { loadScene, sceneFileFor } from './sceneFile.ts'
import { carrying, DragEventStub, pasteEvent, type DataTransferStub } from '../test/dataTransfer.ts'
import { mountCanvas } from '../test/mount.tsx'
import { wordsFor } from '../text/words.ts'

/**
 * What a sheet keeps (docs/spec-v1.md section 7), on the real Excalidraw at each way in: a file,
 * a paste, a drop and the library. My formulas is `ownDrawings.test.ts` and
 * `src/file/formulaStore.test.ts`; the rule itself `keptContent.test.ts`. That nothing is
 * requested from the web is the network-blocked run's to show.
 */
const words = wordsFor('en').canvas
const LIBRARY = 'application/vnd.excalidrawlib+json'
const PICTURE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

/** A rectangle, two pictures, one held and one only an address, and an element that is a page of its own. */
function content() {
  const drawn = convertToExcalidrawElements(
    [
      { type: 'rectangle', id: 'box', x: 0, y: 0, width: 100, height: 60 },
      { type: 'image', id: 'held', x: 200, y: 0, width: 40, height: 40, fileId: 'held' as never, status: 'saved' },
      { type: 'image', id: 'address', x: 300, y: 0, width: 40, height: 40, fileId: 'address' as never, status: 'saved' },
    ],
    { regenerateIds: false },
  )
  const page = { ...drawn[0], id: 'page', type: 'iframe', customData: { generationData: { status: 'done', html: '<p>A page</p>' } } }
  const file = (id: string, dataURL: string) => ({ id, mimeType: 'image/png', dataURL, created: 1 })
  return {
    elements: [...drawn, page] as ExcalidrawElement[],
    files: { held: file('held', PICTURE), address: file('address', 'https://example.com/a.png') } as unknown as BinaryFiles,
  }
}

const sceneText = () => {
  const { elements, files } = content()
  return JSON.stringify({ type: 'excalidraw', version: 2, elements, appState: {}, files })
}

async function mount({ toasts = false }: { toasts?: boolean } = {}) {
  const notify = vi.fn()
  const { handle } = await mountCanvas((onReady) => <SheetCanvas onReady={onReady} notify={toasts ? undefined : notify} />)
  const box = handle.root.querySelector<HTMLElement>('.excalidraw')!
  document.elementFromPoint = () => handle.root.querySelector('canvas')
  act(() => handle.focusCanvas())
  const { api } = handle
  return {
    api,
    handle,
    root: handle.root,
    notify,
    types: () => api.getSceneElements().map(({ type }) => type).sort(),
    fileIds: () => Object.keys(api.getFiles()).sort(),
    paste: async (clipboard: DataTransferStub) => {
      await act(async () => {
        box.dispatchEvent(pasteEvent(clipboard))
        clipboard.empty()
        await new Promise((resolve) => setTimeout(resolve, 50))
      })
    },
    drop: (transfer: DataTransferStub, target: Element = box, init: MouseEventInit = {}) => {
      act(() => void target.dispatchEvent(new DragEventStub('drop', { bubbles: true, cancelable: true, dataTransfer: transfer, ...init })))
    },
  }
}

const originalElementFromPoint = document.elementFromPoint

const later = (ms: number) => act(async () => void (await new Promise((resolve) => setTimeout(resolve, ms))))

const framesNow = () => [...document.querySelectorAll('iframe')].map((frame) => frame.getAttribute('src'))

afterEach(() => {
  const frames = framesNow()
  cleanup()
  vi.restoreAllMocks()
  document.elementFromPoint = originalElementFromPoint
  // The embeds a test draws are on YouTube.
  expect(frames.filter((src) => !src?.startsWith('https://www.youtube.com/'))).toEqual([])
})

const KEPT = ['image', 'image', 'rectangle']

describe('a file', () => {
  it('opens with the drawings and the pictures the sheet holds', async () => {
    const { api, types, fileIds } = await mount()
    act(() => loadScene(api, JSON.parse(sceneText())))
    expect(types()).toEqual(KEPT)
    expect(fileIds()).toEqual(['held'])
    // What is saved next holds neither.
    const saved = JSON.parse(serializeAsJSON(api.getSceneElements(), api.getAppState(), api.getFiles(), 'local'))
    expect(Object.keys(saved.files)).toEqual(['held'])
  })

  it('says once that a part was left out, and nothing when all of it is kept', async () => {
    const { api, handle, notify } = await mount()
    const file = sceneFileFor(api, handle.partLeftOut)
    act(() => file.load({ elements: content().elements.slice(0, 1), files: {} }))
    expect(notify).not.toHaveBeenCalled()
    act(() => file.load(JSON.parse(sceneText())))
    expect(notify.mock.calls).toEqual([[words.partLeftOut]])
  })

  it('opens with files that are missing or damaged', async () => {
    const { api, types } = await mount()
    const { elements } = content()
    for (const files of [undefined, null, 'x', { a: null }]) {
      act(() => loadScene(api, { elements: [elements[0]], files } as never))
      expect(types()).toEqual(['rectangle'])
    }
  })
})

describe('a paste', () => {
  it.each(['excalidraw/clipboard', 'excalidraw'])('of %s brings in what a sheet keeps, and says a picture was left out', async (type) => {
    const { types, fileIds, paste, notify } = await mount()
    await paste(carrying({ 'text/plain': JSON.stringify({ type, ...content() }) }))
    await waitFor(() => expect(types()).toEqual(KEPT))
    expect(fileIds()).toEqual(['held'])
    expect(notify.mock.calls).toEqual([[words.pictureLeftOut]])
  })

  it('of elements another app wrote brings in no page of its own', async () => {
    const { types, paste, notify } = await mount()
    const elements = [
      { type: 'rectangle', x: 0, y: 0, width: 100, height: 60 },
      { type: 'iframe', x: 0, y: 0, width: 100, height: 60, customData: { generationData: { status: 'done', html: '<p>A page</p>' } } },
    ]
    await paste(carrying({ 'text/plain': JSON.stringify({ type: 'excalidraw-api/clipboard', elements }) }))
    await waitFor(() => expect(types()).toEqual(['rectangle']))
    expect(notify.mock.calls).toEqual([[words.partLeftOut]])
  })

  it('of a piece of a web page brings in its text and says a picture was left out', async () => {
    const { api, paste, notify } = await mount()
    await paste(
      carrying({ 'text/html': '<p>The <b>load</b> case</p><img src="https://example.com/a.png">', 'text/plain': 'The load case' }),
    )
    await waitFor(() => expect(api.getSceneElements()).toMatchObject([{ type: 'text', text: 'The load case' }]))
    expect(notify.mock.calls).toEqual([[words.pictureLeftOut]])
  })

  it('says so once Excalidraw’s own offer for the text has gone', async () => {
    // A wide window: jsdom's is 0 px, a phone's to Excalidraw, which makes no offer there.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1440, 900))
    const { api, paste } = await mount({ toasts: true })
    await paste(
      carrying({ 'text/html': '<p>One</p><p>Two</p><img src="https://example.com/a.png">', 'text/plain': 'One\nTwo' }),
    )
    // Split into separate text elements: there from the paste, and still there once ours would have come.
    await waitFor(() => expect(api.getAppState().toast?.action).toBeDefined())
    const offer = api.getAppState().toast
    await later(400)
    expect(api.getAppState().toast).toBe(offer)
    act(() => api.setToast(null))
    await waitFor(() => expect(api.getAppState().toast?.message).toBe(words.pictureLeftOut))
  })

  it('says so again, from the start, while the last message still shows', async () => {
    const { api, paste } = await mount({ toasts: true })
    const picture = () => paste(carrying({ 'text/html': '<img src="https://example.com/a.png">' }))
    await picture()
    await waitFor(() => expect(api.getAppState().toast?.message).toBe(words.pictureLeftOut))
    const first = api.getAppState().toast
    await picture()
    await waitFor(() => expect(api.getAppState().toast).not.toBe(first))
    expect(api.getAppState().toast).toEqual(first)
  })

  it('waits for the offer of a paste right after it too', async () => {
    const { api, paste } = await mount({ toasts: true })
    const offer = (message: string) => ({ message, action: { label: 'Split', onClick: () => {} }, duration: Infinity })
    act(() => api.setToast(offer('one') as never))
    await paste(carrying({ 'text/html': '<img src="https://example.com/a.png">' }))
    await later(400)
    // The next paste closes the first offer, and makes its own a moment later.
    act(() => api.setToast(null))
    act(() => api.setToast(offer('two') as never))
    await later(400)
    expect(api.getAppState().toast?.message).toBe('two')
    act(() => api.setToast(null))
    await waitFor(() => expect(api.getAppState().toast?.message).toBe(words.pictureLeftOut))
  })

  it('of a web page’s picture by its address alone brings in nothing, and says so', async () => {
    const { types, paste, notify } = await mount()
    await paste(carrying({ 'text/html': '<img src="https://example.com/a.png">' }))
    await waitFor(() => expect(notify.mock.calls).toEqual([[words.pictureLeftOut]]))
    expect(types()).toEqual([])
  })

  it.each(['https://x.com/a/status/1234567890', 'https://www.reddit.com/r/a/comments/abc/def/'])(
    'of %s, which the web app doesn’t embed, is one text',
    async (link) => {
      const { api, paste, notify } = await mount()
      await paste(carrying({ 'text/plain': link }))
      await waitFor(() => expect(api.getSceneElements()).toMatchObject([{ type: 'text', text: link }]))
      expect(notify).not.toHaveBeenCalled()
    },
  )

  it('of a picture copied by itself brings it in, with nothing to say', async () => {
    const { types, paste, notify } = await mount()
    const png = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])], 'image.png', { type: 'image/png' })
    await paste(carrying({ 'text/html': '<img src="https://example.com/a.png">' }, [png]))
    await waitFor(() => expect(types()).toEqual(['image']))
    expect(notify).not.toHaveBeenCalled()
  })

  it('of a page’s text without pictures is as it was', async () => {
    const { api, paste, notify } = await mount()
    await paste(carrying({ 'text/html': '<p>The <b>load</b> case</p>', 'text/plain': 'The load case' }))
    await waitFor(() => expect(api.getSceneElements()).toMatchObject([{ type: 'text', text: 'The load case' }]))
    expect(notify).not.toHaveBeenCalled()
  })
})

describe('a drop', () => {
  const svg = (scene: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg"><!-- payload-type:application/vnd.excalidraw+json --><!-- payload-version:2 --><!-- payload-start -->${btoa(
      JSON.stringify({ version: '1', encoding: 'bstring', compressed: false, encoded: scene }),
    )}<!-- payload-end --></svg>`

  it.each([
    ['a drawing under another name', () => new File([sceneText()], 'drawing.txt', { type: 'text/plain' })],
    ['a picture that carries its drawing', () => new File([svg(sceneText())], 'drawing.svg', { type: 'image/svg+xml' })],
  ])('of %s brings in what a sheet keeps, and says a part was left out', async (_name, file) => {
    const { types, fileIds, drop, notify } = await mount()
    drop(carrying({}, [file()]))
    await waitFor(() => expect(types()).toEqual(KEPT))
    expect(fileIds()).toEqual(['held'])
    expect(notify.mock.calls).toEqual([[words.partLeftOut]])
  })

  it('with Shift adds it beside what is there', async () => {
    const { types, drop } = await mount()
    drop(carrying({}, [new File([sceneText()], 'drawing.txt')]), undefined, { shiftKey: true })
    await waitFor(() => expect(types()).toEqual(KEPT))
    drop(carrying({}, [new File([sceneText()], 'drawing.txt')]), undefined, { shiftKey: true })
    await waitFor(() => expect(types()).toEqual(['image', 'image', 'image', 'image', 'rectangle', 'rectangle']))
  })

  it('of a drawing with nothing to leave out, or a picture, is as it was', async () => {
    const { api, types, drop, notify } = await mount()
    const elements = content().elements.slice(0, 1)
    drop(carrying({}, [new File([JSON.stringify({ type: 'excalidraw', elements, appState: { viewBackgroundColor: '#ffec99' }, files: {} })], 'a.txt')]))
    await waitFor(() => expect(types()).toEqual(['rectangle']))
    expect(api.getAppState().viewBackgroundColor).toBe('#ffec99')
    drop(carrying({}, [new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])], 'photo.png', { type: 'image/png' })]))
    await waitFor(() => expect(types()).toEqual(['image', 'rectangle']))
    expect(notify).not.toHaveBeenCalled()
  })

  it('of a picture puts it where it was dropped', async () => {
    const { api, drop } = await mount()
    const png = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])], 'photo.png', { type: 'image/png' })
    drop(carrying({}, [png]), undefined, { clientX: 700, clientY: 500 })
    await waitFor(() => expect(api.getSceneElements()).toHaveLength(1))
    const [{ x, y, width, height }] = api.getSceneElements()
    expect([x + width / 2, y + height / 2]).toEqual([700, 500])
  })

  it('on the Math assistant’s tab is the tab’s, untouched', async () => {
    const { root, drop } = await mount()
    const tab = document.createElement('div')
    tab.className = 'assistant-tab'
    root.append(tab)
    const heard = vi.fn()
    tab.addEventListener('drop', heard)
    const carried = carrying({}, [new File([sceneText()], 'drawing.txt')])
    drop(carried, tab)
    expect(heard).toHaveBeenCalledOnce()
    expect(heard.mock.calls[0][0].dataTransfer).toBe(carried)
    tab.remove()
  })

  const library = (more: object = { libraryItems: [{ id: 'item', status: 'unpublished', created: 1, elements: content().elements }] }) =>
    JSON.stringify({ type: 'excalidrawlib', version: 2, ...more })

  it('of library items brings in what a sheet keeps', async () => {
    const { types, drop } = await mount()
    drop(carrying({ [LIBRARY]: library() }))
    await waitFor(() => expect(types()).toEqual(KEPT))
  })

  // Version 1 has its items under `library`, which Excalidraw reads wherever `libraryItems` is empty.
  it.each([undefined, false, 0, ''])('of library items as version 1 has them, beside libraryItems %j', async (libraryItems) => {
    const { types, drop } = await mount()
    drop(carrying({ [LIBRARY]: library({ libraryItems, library: [content().elements] }) }))
    await waitFor(() => expect(types()).toEqual(KEPT))
  })

  it.each([
    ['library items', () => carrying({ [LIBRARY]: library({ libraryItems: 5, library: [content().elements] }) })],
    ['a library file', () => carrying({}, [new File([library({ version: 3 })], 'a.excalidrawlib')])],
    ['a drawing', () => carrying({}, [new File(['{"type":"excalidraw","elements":[null]}'], 'a', { type: 'application/vnd.excalidraw+json' })])],
  ])('of %s that can’t be read puts nothing of it on the canvas', async (_name, carried) => {
    const { root, types, drop } = await mount()
    const heard = vi.fn((event: Event) => {
      const { dataTransfer } = event as DragEvent
      return dataTransfer!.getData(LIBRARY) || dataTransfer!.files[0]
    })
    root.addEventListener('drop', heard)
    drop(carried())
    await waitFor(() => expect(heard).toHaveBeenCalledOnce())
    const went = heard.mock.results[0].value as string | File
    expect(typeof went === 'string' ? went : await went.text()).toBe('{}')
    await screen.findByRole('dialog')
    expect(types()).toEqual([])
  })

  it('of a library file adds what a sheet keeps to the library', async () => {
    const { api, drop, notify } = await mount()
    drop(carrying({}, [new File([library()], 'shapes.excalidrawlib')]))
    await waitFor(async () => {
      const items = await api.updateLibrary({ libraryItems: (now) => now })
      expect(items.map(({ elements }) => elements.map(({ type }) => type).sort())).toEqual([KEPT])
    })
    expect(notify.mock.calls).toEqual([[words.partLeftOut]])
  })

  it('of text is Excalidraw’s own, untouched', async () => {
    const { drop, root } = await mount()
    const heard = vi.fn()
    root.addEventListener('drop', heard)
    drop(carrying({ 'text/plain': 'Some text' }))
    expect(heard).toHaveBeenCalledOnce()
  })
})

describe('the library', () => {
  it('keeps what a sheet keeps, however an item came into it, and says a part was left out', async () => {
    const { api, notify } = await mount()
    const { elements } = content()
    const items = [
      { id: 'mixed', status: 'unpublished', created: 1, elements },
      { id: 'page', status: 'unpublished', created: 1, elements: elements.slice(3) },
    ] as unknown as LibraryItems
    await act(async () => void (await api.updateLibrary({ libraryItems: items, merge: false })))
    await waitFor(async () => {
      const now = await api.updateLibrary({ libraryItems: (kept) => kept })
      expect(now.map(({ id, elements }) => [id, elements.map(({ type }) => type).sort()])).toEqual([['mixed', KEPT]])
    })
    expect(notify.mock.calls).toEqual([[words.partLeftOut]])
  })
})

describe('an embed (section 12a, Data protection)', () => {
  const YOUTUBE = 'https://www.youtube.com/watch?v=abcdefghijk'
  const DRAWN = 'https://www.youtube.com/embed/abcdefghijk?enablejsapi=1'
  /** A sheet with one embed, always under the same id. */
  const embed = (link: string | null) => {
    const [box] = content().elements
    return { elements: [{ ...box, type: 'embeddable', id: 'embed', link }], files: {} } as never
  }

  it('is drawn when it is one the web app draws, and never in a vault', async () => {
    const { api } = await mount()
    act(() => loadScene(api, embed(YOUTUBE)))
    await waitFor(() => expect(framesNow()).toEqual([DRAWN]))
    cleanup()

    const { handle } = await mountCanvas((onReady) => <SheetCanvas onReady={onReady} embeds={false} />)
    for (const link of [YOUTUBE, 'https://x.com/a/status/1234567890', YOUTUBE]) {
      act(() => loadScene(handle.api, embed(link)))
      await later(50)
      expect(framesNow()).toEqual([])
    }
  })

  it.each(['https://x.com/a/status/1234567890', 'https://gist.github.com/a/abcdef', 'https://example.com/a', '/web/', null])(
    'to %s isn’t drawn, and doesn’t change what the next sheet draws under its id',
    async (link) => {
      const { api, root } = await mount()
      // Every frame there ever was, also one that has gone again.
      const frames: (string | null)[] = []
      const watch = new MutationObserver((changes) => {
        for (const node of changes.flatMap(({ addedNodes }) => [...addedNodes])) {
          if (node instanceof Element) frames.push(...[node, ...node.querySelectorAll('*')].filter((one) => one.matches('iframe')).map((one) => one.getAttribute('src')))
        }
      })
      watch.observe(document, { childList: true, subtree: true })
      for (const times of [1, 2]) {
        act(() => loadScene(api, embed(link)))
        await later(50)
        expect(framesNow()).toEqual([])
        // Excalidraw writes the address on the canvas the first time; where a frame was, it is the app's.
        if (link && times === 2) expect(root).toHaveTextContent(link)
        act(() => loadScene(api, embed(YOUTUBE)))
        await waitFor(() => expect(framesNow()).toEqual([DRAWN]))
      }
      watch.disconnect()
      expect(frames).toEqual([DRAWN, DRAWN])
    },
  )

  /** The address field of the embed on the sheet, with `value` typed in it. */
  const typeAddress = async ({ api, root }: Awaited<ReturnType<typeof mount>>, value: string) => {
    act(() => api.updateScene({ appState: { selectedElementIds: { embed: true }, showHyperlinkPopup: 'editor' } }))
    const field = await waitFor(() => root.querySelector<HTMLInputElement>('.excalidraw-hyperlinkContainer-input')!)
    fireEvent.change(field, { target: { value } })
    return field
  }

  it('whose address is changed to one that isn’t drawn is drawn again when its sheet is opened again', async () => {
    const canvas = await mount()
    const { api } = canvas
    act(() => loadScene(api, embed(YOUTUBE)))
    await waitFor(() => expect(framesNow()).toEqual([DRAWN]))
    fireEvent.keyDown(await typeAddress(canvas, 'https://x.com/a/status/1234567890'), { key: 'Enter' })
    await waitFor(() => expect(framesNow()).toEqual([]))
    expect(api.getSceneElements()).toMatchObject([{ link: 'https://x.com/a/status/1234567890' }])
    act(() => loadScene(api, embed(YOUTUBE)))
    await waitFor(() => expect(framesNow()).toEqual([DRAWN]))
  })

  // Excalidraw enters the field's text as the field goes, after the other sheet has come.
  it.each(['https://', 'https://x.com/a/status/1234567890'])('is drawn on the next sheet when %s was typed for it and not entered', async (typed) => {
    const canvas = await mount()
    const { api } = canvas
    act(() => loadScene(api, embed(YOUTUBE)))
    await waitFor(() => expect(framesNow()).toEqual([DRAWN]))
    await typeAddress(canvas, typed)
    act(() => loadScene(api, embed(YOUTUBE)))
    await later(50)
    expect(framesNow()).toEqual([DRAWN])
    expect(api.getSceneElements()).toMatchObject([{ link: YOUTUBE }])
  })

  // Excalidraw's own list reads the address as it is written, the app as it is drawn.
  it('that Excalidraw’s own list refuses isn’t asked about again and again', async () => {
    const { api } = await mount()
    const refresh = vi.spyOn(api, 'refresh')
    act(() => loadScene(api, embed('www.youtube.com/watch?v=abcdefghijk')))
    await later(100)
    expect(framesNow()).toEqual([])
    expect(refresh).not.toHaveBeenCalled()
  })
})
