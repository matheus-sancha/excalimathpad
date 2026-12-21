import { act, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SheetCanvas, type SheetCanvasHandle } from '../canvas/SheetCanvas.tsx'
import { createMathAnchorElements } from '../canvas/mathAnchor.ts'
import { useFileRoutes, type FileRouteHandlers } from '../canvas/fileRoutes.ts'
import { sceneLoaded } from '../test/excalidraw.ts'
import { DEFAULT_DISPLAY } from '../math/evaluate.ts'
import { AssistantTab } from './AssistantTab.tsx'
import { createConversation } from './conversation.ts'
import { sessionSetupStore } from './ports.ts'
import { setupText } from './setup.ts'
import type { AssistantSheet } from './sheet.ts'

/**
 * The contract with the installed Excalidraw for a file dropped on the Math assistant's tab
 * (ADR 0001; docs/spec-v1.md section 8, Attachments: Three ways in; section 14, 0.10.0;
 * `docs/research/attachment-hand-check.md`). Excalidraw's drop handler is a React prop on its
 * container, above the Sheet panel: a drop the tab's own listener stops never reaches it. The
 * control is a tab with no listener (the switch off), where a picture lands on the canvas and a
 * PDF opens Excalidraw's error. The app's file routes listen higher, in capture, and still take
 * a sheet file dropped there.
 */
const initialElements = createMathAnchorElements([{ id: 'm1', x: 100, y: 100, width: 300, height: 60, source: 'a = 1' }])

const empty: ReturnType<AssistantSheet['now']> = {
  listing: { kind: 'empty' },
  elements: [],
  scene: { anchors: [], texts: [] },
  names: new Map(),
  check: { blocks: [], settings: DEFAULT_DISPLAY },
}
const sheet: AssistantSheet = {
  now: () => empty,
  subscribe: () => () => {},
  leaveLine: () => {},
  jump: () => {},
  insert: () => Promise.resolve([]),
  apply: () => [],
  show: () => {},
}

function Routes({ handlers }: { handlers: FileRouteHandlers }) {
  useFileRoutes(handlers)
  return null
}

async function mount({ attachments, saved = true, routes = false }: { attachments: boolean; saved?: boolean; routes?: boolean }) {
  let handle: SheetCanvasHandle | null = null
  const store = sessionSetupStore()
  if (saved) {
    store.write(setupText({ provider: 'anthropic', address: 'https://api.anthropic.com', model: 'claude-sonnet-5-5', key: 'sk-test-0000', hosts: [] }))
  }
  const conversation = createConversation(Date.now, undefined, { create: () => 'blob:test', revoke: () => {} })
  const request = vi.fn(() => Promise.reject(new Error('no request is made')))
  const openDropped = vi.fn<FileRouteHandlers['openDropped']>()
  render(
    <>
      <SheetCanvas
        initialElements={initialElements}
        onReady={(ready) => (handle = ready)}
        sheetPanel={{
          errors: 0,
          variables: <p>Variables</p>,
          problemsTab: <p>Problems</p>,
          assistant: <AssistantTab ports={{ request, store }} conversation={conversation} sheet={sheet} attachments={attachments} />,
        }}
      />
      {routes && <Routes handlers={{ save: vi.fn(), saveAs: vi.fn(), open: vi.fn(), print: vi.fn(), exportChooser: vi.fn(), openDropped }} />}
    </>,
  )
  await waitFor(() => expect(handle).not.toBeNull())
  const canvas = handle! as SheetCanvasHandle
  await sceneLoaded(canvas.api)
  act(() => canvas.showSheetPanel({ open: true, tab: 'assistant' }))
  const tab = await screen.findByTestId('assistant-tab')
  return { api: canvas.api, tab, conversation, request, openDropped }
}

/** A drag event as Excalidraw reads it from a real DataTransfer (jsdom has no `DragEvent`). */
function dragEvent(type: string, file: File) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'shiftKey', { value: false })
  Object.defineProperty(event, 'dataTransfer', {
    value: {
      files: Object.assign([file], { item: (i: number) => [file][i] ?? null }),
      items: [{ kind: 'file', type: file.type, getAsFile: () => file }],
      types: ['Files'],
      getData: () => '',
      dropEffect: 'none',
    },
  })
  return event
}

/** A file dragged onto `target` and held there: `dragenter`, then `dragover`. */
function dragOnto(target: Element, file: File) {
  const events = ['dragenter', 'dragover'].map((type) => dragEvent(type, file))
  act(() => {
    for (const event of events) target.dispatchEvent(event)
  })
  return { enter: events[0], over: events[1] }
}

/** A drop as the browser sends it: the drag onto `target`, then `drop`. */
function drop(target: Element, file: File) {
  const { over } = dragOnto(target, file)
  const event = dragEvent('drop', file)
  act(() => void target.dispatchEvent(event))
  return { over, drop: event }
}
/** Excalidraw's own overlay for a file dragged over its editor ("replace the scene"). */
const excalidrawOverlay = () => document.querySelector('.file-drop-overlay')

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 300)))
const png = () => new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])], 'photo.png', { type: 'image/png' })
const pdf = () => new File(['%PDF-1.4\n%%EOF\n'], 'notes.pdf', { type: 'application/pdf' })
const sceneFile = () =>
  new File([JSON.stringify({ type: 'excalidraw', version: 2, elements: [], appState: {}, files: {} })], 'other.excalimathpad', { type: 'application/json' })

describe('a file dropped on the Math assistant’s tab, against the installed Excalidraw', () => {
  it('the control: on a tab with no listener, a picture reaches Excalidraw’s drop and lands on the canvas', async () => {
    const { api, tab } = await mount({ attachments: false })
    expect(api.getSceneElements()).toHaveLength(1)

    drop(tab, png())

    await waitFor(() => expect(api.getSceneElements().map(({ type }) => type)).toContain('image'))
  })

  it('the control: on a tab with no listener, a PDF opens Excalidraw’s own error', async () => {
    const { api, tab } = await mount({ attachments: false })

    drop(tab, pdf())

    await waitFor(() => expect(api.getAppState().errorMessage).toBeTruthy())
  })

  it('the control: on a tab with no listener, a PDF dragged over it shows Excalidraw’s overlay', async () => {
    const { tab } = await mount({ attachments: false })

    dragOnto(tab, pdf())

    await waitFor(() => expect(excalidrawOverlay()).not.toBeNull())
  })

  it('the tab’s listener keeps Excalidraw’s overlay away while a PDF is dragged over it, and shows its own line', async () => {
    const { tab } = await mount({ attachments: true })

    dragOnto(tab, pdf())

    await settle()
    expect(excalidrawOverlay()).toBeNull()
    expect(screen.getByTestId('assistant-drop')).toHaveTextContent('Drop a picture or a PDF here')
  })

  it('the tab’s listener keeps a picture and a PDF off the canvas, and attaches them', async () => {
    const { api, tab, conversation, request } = await mount({ attachments: true })

    const picture = drop(tab, png())
    const document = drop(tab.querySelector('textarea')!, pdf())

    expect([picture.over, picture.drop, document.over, document.drop].map(({ defaultPrevented }) => defaultPrevented)).toEqual([true, true, true, true])
    await settle()
    expect(api.getSceneElements()).toHaveLength(1)
    expect(api.getAppState().errorMessage).toBeFalsy()
    expect(conversation.state().attached.map(({ name }) => name)).toEqual(['photo.png', 'notes.pdf'])
    expect(request).not.toHaveBeenCalled()
  })

  it('with no setup saved, a drop is still kept off the canvas, and nothing happens', async () => {
    const { api, tab, conversation } = await mount({ attachments: true, saved: false })

    expect(drop(tab, png()).drop.defaultPrevented).toBe(true)
    drop(tab, pdf())

    await settle()
    expect(api.getSceneElements()).toHaveLength(1)
    expect(api.getAppState().errorMessage).toBeFalsy()
    expect(conversation.state().attached).toEqual([])
  })

  it('a sheet file dropped on the tab still goes to the app’s file routes first', async () => {
    const { api, tab, conversation, openDropped } = await mount({ attachments: true, routes: true })
    const file = sceneFile()

    expect(drop(tab, file).drop.defaultPrevented).toBe(true)

    expect(openDropped).toHaveBeenCalledWith(file, expect.any(Promise))
    await settle()
    expect(conversation.state().attached).toEqual([])
    expect(api.getSceneElements()).toHaveLength(1)
  })
})
