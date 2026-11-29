import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CaptureUpdateAction, newElementWith } from '@excalidraw/excalidraw'
import { SheetCanvas, type SheetCanvasHandle } from './SheetCanvas.tsx'
import {
  createMathAnchorElements,
  NO_TITLE_FORMAT,
  toMathAnchor,
  writeAnchorSource,
  writeAnchorSources,
  writeAnchorTitle,
  writeAnchorTitleFormat,
} from './mathAnchor.ts'
import { sceneLoaded, undoControls } from '../test/excalidraw.ts'
import { clickOnCanvas } from '../test/gestures.ts'
import { deselectAll } from './selection.ts'

/**
 * Contracts against the real, installed Excalidraw (ADR 0002): an upgrade that
 * changes how it records `customData` or carries it through a copy fails here.
 */
const SOURCE = 'R = 10 kohm\nI = 2 mA'

async function mount(moreAnchors: Parameters<typeof createMathAnchorElements>[0] = []) {
  let handle: SheetCanvasHandle | undefined
  const initialElements = createMathAnchorElements([
    { id: 'm1', x: 100, y: 100, width: 300, height: 80, source: SOURCE },
    ...moreAnchors,
  ])
  const view = render(
    <SheetCanvas initialElements={initialElements} onReady={(h) => (handle = h)} />,
  )
  await waitFor(() => expect(handle).toBeDefined())
  const { api, focusCanvas } = handle!
  await sceneLoaded(api)
  const container = view.container.querySelector<HTMLElement>('.excalidraw')!
  return {
    api,
    container,
    focusCanvas,
    ...undoControls(view.container),
    sourceOf: (id = 'm1') =>
      api.getSceneElementsIncludingDeleted().find((e) => e.id === id)?.customData?.source,
    write: (source: string, id = 'm1') => {
      let wrote = false
      act(() => {
        wrote = writeAnchorSource(api, id, source)
      })
      return wrote
    },
    select: () =>
      act(() => {
        api.updateScene({ appState: { selectedElementIds: { m1: true } } })
      }),
  }
}

describe('writeAnchorSource on real Excalidraw', () => {
  it('makes one write one undo step, and undo and redo restore the source', async () => {
    const { canUndo, undo, redo, sourceOf, write } = await mount()
    expect(canUndo()).toBe(false)

    expect(write('a = 1')).toBe(true)
    expect(sourceOf()).toBe('a = 1')
    expect(canUndo()).toBe(true)

    undo()
    await waitFor(() => expect(sourceOf()).toBe(SOURCE))
    expect(canUndo()).toBe(false)

    redo()
    await waitFor(() => expect(sourceOf()).toBe('a = 1'))
  })

  it('never merges writes: three writes are three steps, newest first', async () => {
    const { canUndo, undo, sourceOf, write } = await mount()
    write('one')
    write('two')
    write('three')

    undo()
    await waitFor(() => expect(sourceOf()).toBe('two'))
    undo()
    await waitFor(() => expect(sourceOf()).toBe('one'))
    undo()
    await waitFor(() => expect(sourceOf()).toBe(SOURCE))
    expect(canUndo()).toBe(false)
  })

  it('writes nothing and adds no step when the source is unchanged', async () => {
    const { api, canUndo, write } = await mount()
    const before = api.getSceneElements()[0].version

    expect(write(SOURCE)).toBe(false)

    expect(api.getSceneElements()[0].version).toBe(before)
    expect(canUndo()).toBe(false)
  })

  it('writes nothing to an anchor that is gone', async () => {
    const { api, canUndo, write } = await mount()

    expect(write('a = 1', 'nope')).toBe(false)

    expect(api.getSceneElements()).toHaveLength(1)
    expect(canUndo()).toBe(false)
  })

  it('keeps the source through a delete and its undo', async () => {
    const { api, container, undo, sourceOf, write, select, focusCanvas } = await mount()
    write('a = 1')
    select()
    focusCanvas()

    fireEvent.keyDown(container, { key: 'Delete', code: 'Delete' })
    await waitFor(() => expect(api.getSceneElements()).toHaveLength(0))

    undo()
    await waitFor(() => expect(api.getSceneElements()).toHaveLength(1))
    expect(sourceOf()).toBe('a = 1')
  })

  it('keeps a write and a move as separate steps, undone newest first', async () => {
    const { api, undo, sourceOf, write } = await mount()
    write('a = 1')
    act(() => {
      api.updateScene({
        elements: api.getSceneElementsIncludingDeleted().map((e) => newElementWith(e, { x: 300 })),
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      })
    })

    undo()
    await waitFor(() => expect(api.getSceneElements()[0].x).toBe(100))
    expect(sourceOf()).toBe('a = 1')

    undo()
    await waitFor(() => expect(sourceOf()).toBe(SOURCE))
  })
})

// Excalidraw changes an element without capturing it in its arrow-key nudge and
// its Link editor. Until the app records that change, a write lands in the scene
// but adds no step, or its undo takes earlier lines with it.
describe('a title’s format on real Excalidraw (M4c, #111)', () => {
  it('makes each press one undo step, storing only what differs, and adds no step to later writes', async () => {
    const { api, canUndo, undo, sourceOf } = await mount()
    const anchor = () => api.getSceneElements().find((element) => element.id === 'm1')!
    act(() => {
      writeAnchorTitle(api, 'm1', 'Pump @ 50 Hz')
    })
    act(() => {
      writeAnchorTitleFormat(api, 'm1', { ...NO_TITLE_FORMAT, size: 'L' })
    })
    act(() => {
      writeAnchorTitleFormat(api, 'm1', { ...NO_TITLE_FORMAT, size: 'L', align: 'centre' })
    })
    expect(anchor().customData?.titleFormat).toBe('centre L')
    expect(toMathAnchor(anchor()).titleFormat).toMatchObject({ bold: true, size: 'L', align: 'centre' })
    act(() => {
      writeAnchorSource(api, 'm1', 'a = 1')
    })

    undo()
    await waitFor(() => expect(sourceOf()).toBe(SOURCE))
    undo()
    await waitFor(() => expect(anchor().customData?.titleFormat).toBe('L'))
    undo()
    await waitFor(() => expect(anchor().customData).not.toHaveProperty('titleFormat'))
    expect(anchor().customData?.title).toBe('Pump @ 50 Hz')
    undo()
    await waitFor(() => expect(anchor().customData).not.toHaveProperty('title'))
    expect(canUndo()).toBe(false)
  })

  it('writes nothing for no change, and back to no format removes the key', async () => {
    const { api } = await mount()
    const anchor = () => api.getSceneElements().find((element) => element.id === 'm1')!
    let wrote = true
    act(() => {
      wrote = writeAnchorTitleFormat(api, 'm1', NO_TITLE_FORMAT)
    })
    expect(wrote).toBe(false)
    act(() => {
      writeAnchorTitleFormat(api, 'm1', { ...NO_TITLE_FORMAT, italic: true })
      writeAnchorTitleFormat(api, 'm1', NO_TITLE_FORMAT)
    })
    expect(anchor().customData).not.toHaveProperty('titleFormat')
  })
})

// docs/spec-v1.md sections 7 and 14 (M4e, #195): a line's format is stored
// beside its source, as a string, and the two change in one write.
describe('a line’s format beside its source on real Excalidraw (M4e, #195)', () => {
  const FORMATS = '@bold\n@text-red if I > 1 mA'

  it('writes source and formats in one write: one undo step, undone and redone together', async () => {
    const { api, canUndo, undo, redo, sourceOf } = await mount()
    const data = () => api.getSceneElements().find((element) => element.id === 'm1')!.customData
    let wrote = false
    act(() => {
      wrote = writeAnchorSource(api, 'm1', 'R = 10 kohm\nI = 4 mA', FORMATS)
    })
    expect(wrote).toBe(true)
    expect(data()).toEqual({ kind: 'math', source: 'R = 10 kohm\nI = 4 mA', formats: FORMATS })
    expect(toMathAnchor(api.getSceneElements()[0]).formats).toBe(FORMATS)

    undo()
    await waitFor(() => expect(sourceOf()).toBe(SOURCE))
    expect(data()).not.toHaveProperty('formats')
    expect(canUndo()).toBe(false)

    redo()
    await waitFor(() => expect(sourceOf()).toBe('R = 10 kohm\nI = 4 mA'))
    expect(data()?.formats).toBe(FORMATS)
  })

  it('a format alone is one step, and it adds no step to later writes of the anchor', async () => {
    const { api, canUndo, undo, sourceOf, write } = await mount()
    const formats = () => api.getSceneElements().find((element) => element.id === 'm1')!.customData?.formats as unknown
    act(() => {
      writeAnchorSource(api, 'm1', SOURCE, FORMATS)
    })
    // A source write that says nothing of the formats keeps them.
    write('a = 1\nb = 2')
    expect(formats()).toBe(FORMATS)
    act(() => {
      writeAnchorTitle(api, 'm1', 'Inputs')
    })

    undo()
    await waitFor(() => expect(api.getSceneElements()[0].customData).not.toHaveProperty('title'))
    undo()
    await waitFor(() => expect(sourceOf()).toBe(SOURCE))
    expect(formats()).toBe(FORMATS)
    undo()
    await waitFor(() => expect(formats()).toBeUndefined())
    // A nested object here would have left an empty step behind (#111).
    expect(canUndo()).toBe(false)
  })

  it('writes nothing for no change, and no format at all stores no key', async () => {
    const { api, canUndo } = await mount()
    const data = () => api.getSceneElements().find((element) => element.id === 'm1')!.customData
    let wrote = true
    act(() => {
      wrote = writeAnchorSource(api, 'm1', SOURCE, '')
    })
    expect(wrote).toBe(false)
    expect(canUndo()).toBe(false)

    act(() => {
      writeAnchorSource(api, 'm1', SOURCE, FORMATS)
    })
    act(() => {
      wrote = writeAnchorSource(api, 'm1', SOURCE, FORMATS)
    })
    expect(wrote).toBe(false)
    act(() => {
      writeAnchorSource(api, 'm1', SOURCE, '')
    })
    expect(data()).toEqual({ kind: 'math', source: SOURCE })
  })

  it('reads anything but a string as no format', async () => {
    const { api } = await mount()
    const [anchor] = api.getSceneElements()
    expect(toMathAnchor(anchor).formats).toBe('')
    expect(toMathAnchor(newElementWith(anchor, { customData: { ...anchor.customData, formats: ['@bold'] } })).formats).toBe('')
  })
})

describe('writeAnchorSource after a change Excalidraw did not capture', () => {
  async function mountSelected() {
    const mounted = await mount()
    mounted.select()
    mounted.focusCanvas()
    return mounted
  }

  function nudge(container: HTMLElement) {
    fireEvent.keyDown(container, { key: 'ArrowRight', code: 'ArrowRight' })
    fireEvent.keyUp(container, { key: 'ArrowRight', code: 'ArrowRight' })
  }

  it('takes one step for the write after a nudge, and one for the nudge', async () => {
    const { api, container, canUndo, undo, redo, sourceOf, write } = await mountSelected()
    nudge(container)
    expect(api.getSceneElements()[0].x).toBe(101)
    // The nudge alone is on no stack: this is what the write has to cope with.
    expect(canUndo()).toBe(false)

    write('a = 1')

    undo()
    await waitFor(() => expect(sourceOf()).toBe(SOURCE))
    expect(api.getSceneElements()[0].x).toBe(101)

    undo()
    await waitFor(() => expect(api.getSceneElements()[0].x).toBe(100))
    expect(canUndo()).toBe(false)

    redo()
    await waitFor(() => expect(api.getSceneElements()[0].x).toBe(101))
    expect(sourceOf()).toBe(SOURCE)
    redo()
    await waitFor(() => expect(sourceOf()).toBe('a = 1'))
  })

  // What `writeAnchorSource` is for: Excalidraw's own captured write carries a pending change along.
  it('control: one captured write after a nudge is one step, which undo takes with the nudge', async () => {
    const { api, container, canUndo, undo, sourceOf } = await mountSelected()
    nudge(container)
    act(() => {
      api.updateScene({
        elements: api
          .getSceneElementsIncludingDeleted()
          .map((e) => newElementWith(e, { customData: { ...e.customData, source: 'a = 1' } })),
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      })
    })

    undo()
    await waitFor(() => expect(sourceOf()).toBe(SOURCE))
    expect(api.getSceneElements()[0].x).toBe(100)
    expect(canUndo()).toBe(false)
  })

  it('adds no step, and one to the version, when nothing is pending', async () => {
    const { api, canUndo, undo, sourceOf, write } = await mountSelected()
    const before = api.getSceneElements()[0].version

    write('a = 1')

    // One for the capture that looks for a pending change, one for the write.
    expect(api.getSceneElements()[0].version).toBe(before + 2)
    undo()
    await waitFor(() => expect(sourceOf()).toBe(SOURCE))
    expect(canUndo()).toBe(false)
  })

  it('keeps lines on either side of a nudge as separate steps', async () => {
    const { api, container, undo, sourceOf, write } = await mountSelected()
    write('one')
    nudge(container)
    write('two')

    undo()
    await waitFor(() => expect(sourceOf()).toBe('one'))
    expect(api.getSceneElements()[0].x).toBe(101)
  })

  // The Link editor's path: a change made with no capture. Its UI needs a real
  // browser; the check by hand is on PR #47.
  it('takes one step for the write after an uncaptured link', async () => {
    const { api, undo, sourceOf, write } = await mountSelected()
    act(() => {
      api.updateScene({
        elements: api
          .getSceneElementsIncludingDeleted()
          .map((e) => newElementWith(e, { link: 'https://example.com' })),
      })
    })

    write('a = 1')

    undo()
    await waitFor(() => expect(sourceOf()).toBe(SOURCE))
    expect(api.getSceneElements()[0].link).toBe('https://example.com')

    undo()
    await waitFor(() => expect(api.getSceneElements()[0].link).toBeNull())
  })

  // Spec section 6. Only the written anchor is recorded, and Excalidraw's undo
  // folds the other's nudge into its captured copy, so no undo reaches it.
  it('splits a nudge of two anchors: the other stays moved', async () => {
    const { api, container, canUndo, undo, sourceOf, write, focusCanvas } = await mount([
      { id: 'm2', x: 100, y: 300, width: 300, height: 80, source: 'b = 2' },
    ])
    const xOf = (id: string) => api.getSceneElements().find((e) => e.id === id)?.x
    act(() => {
      api.updateScene({ appState: { selectedElementIds: { m1: true, m2: true } } })
    })
    focusCanvas()
    nudge(container)
    expect([xOf('m1'), xOf('m2')]).toEqual([101, 101])

    write('a = 1')

    undo()
    await waitFor(() => expect(sourceOf()).toBe(SOURCE))
    expect([xOf('m1'), xOf('m2')]).toEqual([101, 101])

    undo()
    await waitFor(() => expect(xOf('m1')).toBe(100))
    expect(xOf('m2')).toBe(101)
    expect(canUndo()).toBe(false)
  })

  it('ends with the version ahead of where it started', async () => {
    const { api, container, write } = await mountSelected()
    nudge(container)
    const before = api.getSceneElements()[0].version

    write('a = 1')

    expect(api.getSceneElements()[0].version).toBeGreaterThan(before)
  })
})

/**
 * A rename's write (docs/spec-v1.md section 14, 0.5.0; section 6, A rename):
 * every changed anchor in one `updateScene`, so one undo step. Section 17's
 * item for 0.5.0, a nudge or a Link edit pending on one of them, is measured here.
 */
describe('writeAnchorSources on real Excalidraw (0.5.0, #261)', () => {
  const MORE = [
    { id: 'm2', x: 100, y: 300, width: 300, height: 80, source: 'U = R * I', formats: '@bold if R > 1 ohm' },
    { id: 'm3', x: 100, y: 500, width: 300, height: 80, source: 'P = U * I' },
  ]
  const RENAMED = [
    { anchorId: 'm1', source: 'R_1 = 10 kohm\nI = 2 mA' },
    { anchorId: 'm2', source: 'U = R_1 * I', formats: '@bold if R_1 > 1 ohm' },
    // Named in the write, with the lines it already has: it is left out.
    { anchorId: 'm3', source: 'P = U * I' },
  ]

  async function mountThree() {
    const mounted = await mount(MORE)
    const { api } = mounted
    const of = (id: string) => api.getSceneElementsIncludingDeleted().find((e) => e.id === id)!
    return {
      ...mounted,
      of,
      xOf: (id: string) => of(id).x,
      formatsOf: (id: string) => of(id).customData?.formats as string | undefined,
      rename: () => {
        let wrote: string[] = []
        act(() => {
          wrote = writeAnchorSources(api, RENAMED)
        })
        return wrote
      },
      nudge: (ids: string[]) => {
        act(() => {
          api.updateScene({ appState: { selectedElementIds: Object.fromEntries(ids.map((id) => [id, true as const])) } })
        })
        mounted.focusCanvas()
        fireEvent.keyDown(mounted.container, { key: 'ArrowRight', code: 'ArrowRight' })
        fireEvent.keyUp(mounted.container, { key: 'ArrowRight', code: 'ArrowRight' })
      },
    }
  }

  it('writes every changed anchor as one undo step, source and formats together', async () => {
    const { canUndo, undo, redo, sourceOf, formatsOf, of, rename } = await mountThree()
    const untouched = of('m3').version

    expect(rename()).toEqual(['m1', 'm2'])

    expect([sourceOf('m1'), sourceOf('m2'), formatsOf('m2')]).toEqual(['R_1 = 10 kohm\nI = 2 mA', 'U = R_1 * I', '@bold if R_1 > 1 ohm'])
    expect(of('m3').version).toBe(untouched)

    undo()
    await waitFor(() => expect(sourceOf('m1')).toBe(SOURCE))
    expect([sourceOf('m2'), formatsOf('m2')]).toEqual(['U = R * I', '@bold if R > 1 ohm'])
    expect(canUndo()).toBe(false)

    redo()
    await waitFor(() => expect(sourceOf('m1')).toBe('R_1 = 10 kohm\nI = 2 mA'))
    expect([sourceOf('m2'), formatsOf('m2')]).toEqual(['U = R_1 * I', '@bold if R_1 > 1 ohm'])
  })

  it('writes nothing and adds no step when no anchor changes, or none is there', async () => {
    const { api, canUndo, of } = await mountThree()
    const before = of('m1').version
    let wrote: string[] = ['?']

    act(() => {
      wrote = writeAnchorSources(api, [
        { anchorId: 'm1', source: SOURCE },
        { anchorId: 'nope', source: 'a = 1' },
      ])
    })

    expect(wrote).toEqual([])
    expect(of('m1').version).toBe(before)
    expect(canUndo()).toBe(false)
  })

  it('keeps a line written before it as its own step, undone after the rename', async () => {
    const { canUndo, undo, sourceOf, write, rename } = await mountThree()
    write('P = U * I # power', 'm3')

    rename()

    undo()
    await waitFor(() => expect(sourceOf('m1')).toBe(SOURCE))
    expect(sourceOf('m2')).toBe('U = R * I')
    expect(sourceOf('m3')).toBe('P = U * I # power')
    undo()
    await waitFor(() => expect(sourceOf('m3')).toBe('P = U * I'))
    expect(canUndo()).toBe(false)
  })

  it('after a nudge of one of them: the rename is one step, and the nudge its own before it', async () => {
    const { canUndo, undo, redo, sourceOf, xOf, rename, nudge } = await mountThree()
    nudge(['m2'])
    expect(xOf('m2')).toBe(101)
    expect(canUndo()).toBe(false)

    rename()

    undo()
    await waitFor(() => expect(sourceOf('m1')).toBe(SOURCE))
    expect(sourceOf('m2')).toBe('U = R * I')
    expect(xOf('m2')).toBe(101)

    undo()
    await waitFor(() => expect(xOf('m2')).toBe(100))
    expect(canUndo()).toBe(false)

    redo()
    await waitFor(() => expect(xOf('m2')).toBe(101))
    expect(sourceOf('m2')).toBe('U = R * I')
    redo()
    await waitFor(() => expect(sourceOf('m2')).toBe('U = R_1 * I'))
    expect(sourceOf('m1')).toBe('R_1 = 10 kohm\nI = 2 mA')
  })

  it('after a nudge of two of them: one step each for the two nudges, newest first, then nothing', async () => {
    const { canUndo, undo, sourceOf, xOf, rename, nudge } = await mountThree()
    nudge(['m1', 'm2'])
    expect([xOf('m1'), xOf('m2')]).toEqual([101, 101])

    rename()

    undo()
    await waitFor(() => expect(sourceOf('m1')).toBe(SOURCE))
    expect(sourceOf('m2')).toBe('U = R * I')
    expect([xOf('m1'), xOf('m2')]).toEqual([101, 101])

    undo()
    await waitFor(() => expect(xOf('m2')).toBe(100))
    expect(xOf('m1')).toBe(101)
    undo()
    await waitFor(() => expect(xOf('m1')).toBe(100))
    expect(canUndo()).toBe(false)
  })

  it('after a nudge that also moved an anchor it doesn’t write: that one stays moved, as for a line', async () => {
    const { canUndo, undo, sourceOf, xOf, rename, nudge } = await mountThree()
    nudge(['m2', 'm3'])

    rename()

    undo()
    await waitFor(() => expect(sourceOf('m1')).toBe(SOURCE))
    undo()
    await waitFor(() => expect(xOf('m2')).toBe(100))
    expect(xOf('m3')).toBe(101)
    expect(canUndo()).toBe(false)
  })

  it('after an uncaptured link on one of them: the rename is one step, and the link its own before it', async () => {
    const { api, canUndo, undo, sourceOf, of, rename } = await mountThree()
    act(() => {
      api.updateScene({
        elements: api
          .getSceneElementsIncludingDeleted()
          .map((e) => (e.id === 'm1' ? newElementWith(e, { link: 'https://example.com' }) : e)),
      })
    })

    rename()

    undo()
    await waitFor(() => expect(sourceOf('m1')).toBe(SOURCE))
    expect(sourceOf('m2')).toBe('U = R * I')
    expect(of('m1').link).toBe('https://example.com')
    undo()
    await waitFor(() => expect(of('m1').link).toBeNull())
    expect(canUndo()).toBe(false)
  })
})

// docs/spec-v1.md section 17, Verify first.
describe('a copied anchor keeps its source', () => {
  const originalElementFromPoint = document.elementFromPoint

  afterEach(() => {
    document.elementFromPoint = originalElementFromPoint
  })

  it('through Ctrl+D, under a new id, and each then edits alone', async () => {
    const { api, container, sourceOf, select, write, focusCanvas } = await mount()
    select()
    focusCanvas()

    fireEvent.keyDown(container, { key: 'd', code: 'KeyD', ctrlKey: true })
    await waitFor(() => expect(api.getSceneElements()).toHaveLength(2))

    const copy = api.getSceneElements().find((e) => e.id !== 'm1')!
    expect(copy.customData).toEqual({ kind: 'math', source: SOURCE })

    write('changed', copy.id)
    expect(sourceOf(copy.id)).toBe('changed')
    expect(sourceOf('m1')).toBe(SOURCE)
  })

  // Section 3, Where a line's format lives (M4e): the element carries every line's format.
  it('and every line’s format, through Ctrl+D', async () => {
    const { api, container, select, focusCanvas } = await mount()
    act(() => {
      writeAnchorSource(api, 'm1', SOURCE, '@bold\n@text-red if I > 1 mA')
    })
    select()
    focusCanvas()

    fireEvent.keyDown(container, { key: 'd', code: 'KeyD', ctrlKey: true })
    await waitFor(() => expect(api.getSceneElements()).toHaveLength(2))

    const copy = api.getSceneElements().find((e) => e.id !== 'm1')!
    expect(copy.customData).toEqual({ kind: 'math', source: SOURCE, formats: '@bold\n@text-red if I > 1 mA' })
    expect(toMathAnchor(copy).formats).toBe('@bold\n@text-red if I > 1 mA')
  })

  it('and every line’s format, through copy and paste', async () => {
    const { api, container, select, focusCanvas } = await mount()
    act(() => {
      writeAnchorSource(api, 'm1', SOURCE, '@bold\n@text-red if I > 1 mA')
    })
    document.elementFromPoint = () => container.querySelector('canvas')
    select()
    focusCanvas()

    await copyAndPaste()

    await waitFor(() => expect(api.getSceneElements()).toHaveLength(2))
    const copy = api.getSceneElements().find((e) => e.id !== 'm1')!
    expect(copy.customData).toEqual({ kind: 'math', source: SOURCE, formats: '@bold\n@text-red if I > 1 mA' })
  })

  it('through copy and paste, under a new id', async () => {
    const { api, container, select, focusCanvas } = await mount()
    // jsdom has no layout. Excalidraw pastes only with the canvas under the cursor.
    document.elementFromPoint = () => container.querySelector('canvas')
    select()
    focusCanvas()

    await copyAndPaste()

    await waitFor(() => expect(api.getSceneElements()).toHaveLength(2))
    const copy = api.getSceneElements().find((e) => e.id !== 'm1')!
    expect(copy.customData).toEqual({ kind: 'math', source: SOURCE })
  })

  /** A copy and a paste as the browser sends them, over one clipboard. */
  async function copyAndPaste() {
    const clipboard = new Map<string, string>()
    const clipboardData = {
      setData: (type: string, value: string) => void clipboard.set(type, value),
      getData: (type: string) => clipboard.get(type) ?? '',
      get types() {
        return [...clipboard.keys()]
      },
      files: [],
      // Since the canary Excalidraw reads a paste from the clipboard's items, as a browser lists them.
      get items() {
        return [...clipboard.keys()].map((type) => ({
          kind: 'string',
          type,
          getAsString: (done: (value: string) => void) => done(clipboard.get(type) ?? ''),
        }))
      },
    }
    const clipboardEvent = (type: string) =>
      Object.defineProperty(new Event(type, { bubbles: true, cancelable: true }), 'clipboardData', {
        value: clipboardData,
      })

    await act(async () => {
      document.dispatchEvent(clipboardEvent('copy'))
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    await act(async () => {
      document.dispatchEvent(clipboardEvent('paste'))
      await new Promise((resolve) => setTimeout(resolve, 200))
    })
  }
})

// docs/spec-v1.md section 14: `#ffffff01` counts as not transparent for hit-testing.
describe('the anchor fill takes clicks inside', () => {
  async function mountWith(backgroundColor: string) {
    let handle: SheetCanvasHandle | undefined
    const [anchor] = createMathAnchorElements([{ id: 'm1', x: 100, y: 100, width: 300, height: 80 }])
    render(
      <SheetCanvas
        initialElements={[{ ...anchor, backgroundColor }]}
        onReady={(h) => (handle = h)}
      />,
    )
    await waitFor(() => expect(handle).toBeDefined())
    await sceneLoaded(handle!.api)
    return () => Object.keys(handle!.api.getAppState().selectedElementIds)
  }

  it('creates anchors with the solid #ffffff01 fill', () => {
    const [anchor] = createMathAnchorElements([{ id: 'm1', x: 0, y: 0, width: 10, height: 10 }])
    expect(anchor).toMatchObject({ backgroundColor: '#ffffff01', fillStyle: 'solid' })
  })

  it('a press inside an unselected anchor selects it', async () => {
    const selected = await mountWith('#ffffff01')

    clickOnCanvas({ clientX: 250, clientY: 140 })

    expect(selected()).toEqual(['m1'])
  })

  // The control: why the anchor isn't transparent (ADR 0002).
  it('a transparent one is selected only on its stroke', async () => {
    const selected = await mountWith('transparent')

    clickOnCanvas({ clientX: 250, clientY: 140 })
    expect(selected()).toEqual([])

    clickOnCanvas({ clientX: 100, clientY: 140 })
    expect(selected()).toEqual(['m1'])
  })
})

describe('deselectAll on real Excalidraw', () => {
  it('clears the selection and adds no undo step', async () => {
    const { api, select, write, undo, sourceOf } = await mount()
    select()
    write('changed')

    act(() => deselectAll(api))
    expect(api.getAppState().selectedElementIds).toEqual({})

    undo()
    await waitFor(() => expect(sourceOf()).toBe(SOURCE))
  })
})
