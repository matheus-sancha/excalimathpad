import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'
import { createMathAnchorElements } from './canvas/mathAnchor.ts'
import { storagePreferencesMemory, type Preferences, type PreferencesMemory } from './canvas/preferences.ts'
import { en } from './text/en.ts'
import { fakeFileAccess, fakeRecovery } from './test/files.ts'
import { doubleClickLine } from './test/gestures.ts'
import { undoControls } from './test/excalidraw.ts'

/**
 * ☰ → Preferences and View mode in the web app (docs/spec-v1.md section 8,
 * Preferences; section 2, Invariants; section 13), against the real
 * Excalidraw. The plugin's memory is in `plugin/test/preferences.test.ts`.
 */

const sheet = () =>
  createMathAnchorElements([
    { id: 'inputs', x: 100, y: 100, width: 420, height: 72, source: 'R = 10 kohm\nI = 2 mA' },
    { id: 'locked', x: 100, y: 300, width: 420, height: 48, source: 'U = I * R', locked: true },
  ])

function fakeMemory(stored: Partial<Preferences> = {}) {
  const told: Preferences[] = []
  const memory: PreferencesMemory = {
    rememberedPreferences: () => stored,
    rememberPreferences: (preferences) => void told.push(preferences),
  }
  return { memory, told }
}

/** A `Storage` in memory, which lasts across mounts as browser storage lasts across reloads. */
function fakeStorage(): Storage {
  const items = new Map<string, string>()
  return {
    get length() {
      return items.size
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, value),
  }
}

async function mount(preferences?: PreferencesMemory) {
  const files = fakeFileAccess()
  render(<App files={files} recovery={fakeRecovery()} initialElements={sheet()} preferences={preferences} />)
  await screen.findByTestId('file-name')
  await screen.findAllByRole('list', { name: 'Lines' })
  await waitFor(() => expect(document.title).toBe('Untitled'))
  const container = () => document.querySelector<HTMLElement>('.excalidraw')!
  const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)))
  return {
    files,
    container,
    settle,
    ...undoControls(document),
    /** A key as Excalidraw hears it, on its container. */
    key: async (key: string, init: KeyboardEventInit = {}) => {
      act(() => {
        fireEvent.keyDown(container(), { key, ...init })
      })
      await settle()
    },
    /** Alt+R, Excalidraw's View mode key. */
    viewModeKey: async () => {
      act(() => {
        fireEvent.keyDown(container(), { key: 'r', code: 'KeyR', altKey: true })
      })
      await settle()
    },
    save: async () => {
      act(() => {
        container().dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true }))
      })
      await waitFor(() => expect(files.saveAs).toHaveBeenCalled())
      return files.disk.get('Untitled.excalimathpad')!
    },
  }
}

const field = () => screen.queryByRole<HTMLTextAreaElement>('textbox', { name: 'Line source' })
const placing = () => document.querySelector('[data-math-placing]') !== null
const labelOf = (item: Element) => item.querySelector('.dropdown-menu-item__text')?.textContent?.trim() ?? item.textContent?.trim()

/** Opens ☰ and its Preferences submenu; returns the submenu's entries. */
async function openPreferences() {
  fireEvent.click(document.querySelector('.main-menu-trigger')!)
  const trigger = await waitFor(() => {
    const found = [...document.querySelectorAll('.dropdown-menu-item, [role="menuitem"]')].find(
      (item) => labelOf(item) === 'Preferences',
    )
    expect(found).toBeDefined()
    return found as HTMLElement
  })
  fireEvent.click(trigger)
  return waitFor(() => {
    const submenu = document.querySelector('.excalidraw-main-menu-preferences-submenu')
    expect(submenu).not.toBeNull()
    return submenu!
  })
}

const entries = (submenu: Element) =>
  [...submenu.querySelectorAll('.dropdown-menu-item, [role="menuitem"], [role="menuitemcheckbox"], [role="group"], .dropdown-menu-item-base')]
    .filter((item) => !item.parentElement?.closest('.dropdown-menu-item, [role="menuitem"], [role="menuitemcheckbox"], .dropdown-menu-item-base'))
    .map(labelOf)

async function choose(label: string) {
  const submenu = await openPreferences()
  const entry = [...submenu.querySelectorAll<HTMLElement>('.dropdown-menu-item, [role="menuitemcheckbox"], [role="menuitem"]')].find(
    (item) => labelOf(item) === label,
  )
  expect(entry, label).toBeDefined()
  fireEvent.click(entry!)
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)))
  if (document.querySelector('.main-menu-trigger[aria-expanded="true"], .dropdown-menu')) {
    fireEvent.keyDown(document.querySelector('.excalidraw')!, { key: 'Escape' })
  }
}

describe('☰ → Preferences (section 8)', () => {
  it('sits just below Language and holds Excalidraw’s twelve entries', async () => {
    await mount()
    const submenu = await openPreferences()

    const menu = [...document.querySelectorAll('.dropdown-menu-container > .dropdown-menu-item, .dropdown-menu-container > .dropdown-menu-item-base, .dropdown-menu-container > [role="menuitem"]')].map(labelOf)
    // Dark mode, then the Language row, then Preferences (section 8, Preferences).
    expect(menu[menu.indexOf('Dark mode') + 1]).toMatch(/^Language/)
    expect(menu[menu.indexOf('Dark mode') + 2]).toBe('Preferences')
    // Minimap is offered only where Excalidraw draws its footer and the editor is tall
    // enough for the map; jsdom's has no height. The follow run sees all twelve in Chromium.
    expect(entries(submenu)).toEqual([
      'Select on',
      'Input',
      'Tool lock',
      'Snap to objects',
      'Toggle grid',
      'Zen mode',
      'View mode',
      'Canvas & Shape properties',
      'Arrow binding',
      'Snap to midpoints',
      'Toolbar hints',
    ])
  })
})

describe('the memory (section 8, Preferences: nine per device, never in the file)', () => {
  it('starts with the remembered nine, and with Zen mode and View mode off', async () => {
    const { memory, told } = fakeMemory({ minimapEnabled: true, showHints: false, toolLocked: true, boxSelectionMode: 'overlap' })
    await mount(memory)
    expect(screen.queryByText(en.panel.viewMode)).toBeNull()
    expect(document.querySelector('.App-toolbar.zen-mode')).toBeNull()

    // One change reports all nine as Excalidraw holds them: the four given at start among them.
    await choose('Snap to objects')
    expect(told.at(-1)).toMatchObject({
      minimapEnabled: true,
      showHints: false,
      toolLocked: true,
      boxSelectionMode: 'overlap',
      objectsSnapModeEnabled: true,
    })
  })

  it('remembers a change, adds no undo step, keeps the sheet clean and writes none into the file', async () => {
    const { memory, told } = fakeMemory()
    const { canUndo, save } = await mount(memory)

    await choose('Snap to midpoints')

    expect(told.at(-1)?.isMidpointSnappingEnabled).toBe(false)
    expect(canUndo()).toBe(false)
    expect(document.title).toBe('Untitled')
    const file = await save()
    expect(file).not.toMatch(/minimapEnabled|showHints|objectsSnapModeEnabled|bindingPreference/)
  })

  it('the grid is the file’s: saved with the sheet, and not remembered per device', async () => {
    const { memory, told } = fakeMemory()
    const { save } = await mount(memory)

    await choose('Toggle grid')

    expect(told).toEqual([])
    expect(JSON.parse(await save()).appState.gridModeEnabled).toBe(true)
  })

  it('on the web, comes back after a reload from browser storage', async () => {
    const storage = fakeStorage()
    await mount(storagePreferencesMemory(() => storage))
    await choose('Snap to objects')
    expect(storage.getItem('excalimathpad.preferences')).toContain('"objectsSnapModeEnabled":true')
    cleanup()

    const { memory, told } = fakeMemory()
    const reloaded = storagePreferencesMemory(() => storage)
    await mount({ rememberedPreferences: reloaded.rememberedPreferences, rememberPreferences: memory.rememberPreferences })
    await choose('Snap to midpoints')
    expect(told.at(-1)).toMatchObject({ objectsSnapModeEnabled: true, isMidpointSnappingEnabled: false })
  })
})

describe('View mode (section 8: read-only for the math too)', () => {
  it('turns on with Alt+R: the panel says so, Settings is dimmed, and M, Add math and a locked element’s line do nothing', async () => {
    const { viewModeKey, key } = await mount()
    // Opened first: View mode takes Excalidraw's toolbar away, More tools with it.
    fireEvent.click(await screen.findByTitle('More tools'))
    fireEvent.click(await screen.findByRole('button', { name: /Math settings/ }))
    await viewModeKey()

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(en.panel.viewMode))
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Settings' }))
    await waitFor(() => expect(document.querySelector('fieldset.sheet-settings')).toBeDisabled())
    // Every control in it is disabled with it: a change reaches nothing.
    expect(screen.getByRole('combobox', { name: /Unit system/ })).toBeDisabled()

    await key('m')
    expect(placing()).toBe(false)
    doubleClickLine('locked', 1)
    expect(field()).toBeNull()
  })

  it('☰ offers Math settings while it is on, since More tools is gone: the panel opens to read', async () => {
    const { viewModeKey } = await mount()
    const mathSettingsItem = () => document.querySelector('[data-testid="math-settings-item"]')
    fireEvent.click(document.querySelector('.main-menu-trigger')!)
    expect(mathSettingsItem()).toBeNull()
    fireEvent.click(document.querySelector('.main-menu-trigger')!)

    await viewModeKey()
    expect(screen.queryByTitle('More tools')).toBeNull()
    fireEvent.click(document.querySelector('.main-menu-trigger')!)
    fireEvent.click(await waitFor(() => mathSettingsItem() as HTMLElement))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(en.panel.viewMode))
  })

  it('Alt+R again turns it off, and everything works again', async () => {
    const { viewModeKey, key } = await mount()
    await viewModeKey()
    await viewModeKey()

    expect(screen.queryByText(en.panel.viewMode)).toBeNull()
    doubleClickLine('locked', 1)
    expect(field()?.value).toBe('U = I * R')
    fireEvent.keyDown(field()!, { key: 'Escape' })
    await key('m')
    expect(placing()).toBe(true)
  })
})

describe('Zen mode (section 8: it changes nothing of the math)', () => {
  it('a line opens and takes typing, and M places', async () => {
    const { container, settle, key } = await mount()
    act(() => {
      fireEvent.keyDown(container(), { key: 'z', code: 'KeyZ', altKey: true })
    })
    await settle()
    expect(document.querySelector('.App-toolbar.zen-mode')).not.toBeNull()

    doubleClickLine('inputs', 2)
    expect(field()?.value).toBe('I = 2 mA')
    fireEvent.input(field()!, { target: { value: 'I = 3 mA' } })
    expect(field()?.value).toBe('I = 3 mA')
    fireEvent.keyDown(field()!, { key: 'Escape' })
    await key('Escape')
    await key('m')
    expect(placing()).toBe(true)
  })
})

describe('a key on a focused Preferences entry (section 8)', () => {
  it('never reaches the canvas: M places nothing', async () => {
    await mount()
    const submenu = await openPreferences()
    const entry = submenu.querySelector<HTMLElement>('[role="menuitemcheckbox"], .dropdown-menu-item')!
    entry.focus()

    act(() => {
      fireEvent.keyDown(entry, { key: 'm' })
    })

    expect(placing()).toBe(false)
  })

  it('nor do Excalidraw’s own letter keys: R picks no rectangle', async () => {
    await mount()
    const submenu = await openPreferences()
    const entry = submenu.querySelector<HTMLElement>('[role="menuitemcheckbox"], .dropdown-menu-item')!
    entry.focus()

    act(() => {
      fireEvent.keyDown(entry, { key: 'r', code: 'KeyR' })
    })
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)))

    const rectangle = () => document.querySelector('[data-testid="toolbar-rectangle"]')!.getAttribute('aria-pressed') === 'true' || document.querySelector('[data-testid="toolbar-rectangle"]')!.classList.contains('active') || !!document.querySelector<HTMLInputElement>('[data-testid="toolbar-rectangle"] input, input[data-testid="toolbar-rectangle"]')?.checked
    expect(rectangle()).toBe(false)

    // The control: the same key on the canvas picks it.
    fireEvent.keyDown(document.querySelector('.excalidraw')!, { key: 'Escape' })
    fireEvent.keyDown(document.querySelector('.excalidraw')!, { key: 'Escape' })
    act(() => {
      fireEvent.keyDown(document.querySelector('.excalidraw')!, { key: 'r', code: 'KeyR' })
    })
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)))
    expect(rectangle()).toBe(true)
  })
})
