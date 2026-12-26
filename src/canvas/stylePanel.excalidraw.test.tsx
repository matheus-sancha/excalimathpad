import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { convertToExcalidrawElements } from '@excalidraw/excalidraw'
import { SheetCanvas } from './SheetCanvas.tsx'
import { createMathAnchorElements } from './mathAnchor.ts'
import type { Preferences, PreferencesMemory } from './preferences.ts'
import { computerFormFactor } from './stylePanel.tsx'
import { mountCanvas } from '../test/mount.tsx'
import { clickOnCanvas } from '../test/gestures.ts'

/**
 * The style panel's buttons (docs/spec-v1.md section 8, Style panel buttons, 0.16.0) rest on
 * Excalidraw's own panel: its class, and its Duplicate and Delete found by their names. jsdom
 * applies no stylesheet, so what is hidden is the mark here, and the panel run looks at it.
 */
const scene = () => [
  ...createMathAnchorElements([{ id: 'm1', x: 100, y: 50, width: 400, height: 72, source: 'a = 1' }]),
  ...convertToExcalidrawElements(
    [{ type: 'rectangle', id: 'r1', x: 100, y: 350, width: 200, height: 100, backgroundColor: '#ffc9c9' }],
    { regenerateIds: false },
  ),
]
const onMath = { clientX: 200, clientY: 80 }
const onDrawing = { clientX: 200, clientY: 400 }

let box: DOMRect
beforeEach(() => {
  box = new DOMRect(0, 0, 1280, 800)
  const measure = HTMLElement.prototype.getBoundingClientRect
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('excalidraw-container') ? box : measure.call(this)
  })
})
afterEach(() => vi.restoreAllMocks())

function memory(kept: Partial<Preferences> = {}) {
  const remember = vi.fn<(preferences: Preferences) => void>()
  return { remember, port: { rememberedPreferences: () => kept, rememberPreferences: remember } satisfies PreferencesMemory }
}

async function mount(preferences?: PreferencesMemory) {
  const { handle } = await mountCanvas((onReady) => (
    <SheetCanvas initialElements={scene()} onReady={onReady} preferences={preferences} />
  ))
  return handle
}
const named = (name: string) => document.querySelector<HTMLElement>(`.style-panel-buttons [aria-label="${name}"]`)

describe('the style panel’s buttons', () => {
  it('start with the panel hidden, and the palette shows and hides it, remembered with the preferences', async () => {
    const { remember, port } = memory()
    const { root } = await mount(port)
    clickOnCanvas(onDrawing)
    expect(document.querySelector('.App-menu__left')).not.toBeNull()
    expect(root.dataset.stylePanel).toBe('closed')

    fireEvent.click(named('Style panel')!)
    expect(root.dataset.stylePanel).toBe('open')
    await waitFor(() => expect(remember).toHaveBeenLastCalledWith(expect.objectContaining({ stylePanelOpen: true })))

    fireEvent.click(named('Style panel')!)
    expect(root.dataset.stylePanel).toBe('closed')
    await waitFor(() => expect(remember).toHaveBeenLastCalledWith(expect.objectContaining({ stylePanelOpen: false })))
  })

  it('open with the panel shown when it was left so, and write nothing at the start', async () => {
    const { remember, port } = memory({ stylePanelOpen: true })
    const { root } = await mount(port)
    expect(root.dataset.stylePanel).toBe('open')
    expect(remember).not.toHaveBeenCalled()
  })

  it.each([
    ['a drawing', onDrawing],
    ['a math element', onMath],
  ])('duplicate and delete %s with the panel hidden, by Excalidraw’s own buttons', async (_what, point) => {
    const { api } = await mount()
    expect(named('Duplicate')).toBeNull()
    clickOnCanvas(point)

    fireEvent.click(named('Duplicate')!)
    await waitFor(() => expect(api.getSceneElements()).toHaveLength(3))

    fireEvent.click(named('Delete')!)
    await waitFor(() => expect(api.getSceneElements()).toHaveLength(2))
    expect(named('Delete')).toBeNull()
  })

  it('show the panel while a key has its colours open', async () => {
    const { api, root } = await mount()
    clickOnCanvas(onDrawing)
    act(() => api.updateScene({ appState: { openPopup: 'elementStroke' } }))
    await waitFor(() => expect(root.dataset.stylePanel).toBe('open'))
    act(() => api.updateScene({ appState: { openPopup: null } }))
    await waitFor(() => expect(root.dataset.stylePanel).toBe('closed'))
  })
})

describe('a computer’s narrow window or tab', () => {
  it('keeps the panel and its buttons, where a tablet keeps Excalidraw’s row', async () => {
    box = new DOMRect(0, 0, 930, 740)
    await mount()
    clickOnCanvas(onDrawing)
    expect(screen.getAllByLabelText('Style panel')).toHaveLength(1)
    expect(document.querySelector('.App-menu__left')).not.toBeNull()

    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    expect(computerFormFactor!(930, 740)).toBe('tablet')
    vi.unstubAllGlobals()
    expect(computerFormFactor!(400, 740)).toBe('phone')
  })
})
