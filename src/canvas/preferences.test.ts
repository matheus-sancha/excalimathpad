import { describe, expect, it } from 'vitest'
import { restoreAppState } from '@excalidraw/excalidraw'
import type { AppState } from '@excalidraw/excalidraw/types'
import {
  cleanPreferences,
  preferencesAppState,
  readPreferences,
  samePreferences,
  storagePreferencesMemory,
  type Preferences,
} from './preferences.ts'

const defaults = restoreAppState(null, null)

const changed: Preferences = {
  boxSelectionMode: 'overlap',
  inputDevice: 'mouse',
  toolLocked: true,
  objectsSnapModeEnabled: true,
  minimapEnabled: true,
  statsOpen: true,
  bindingPreference: 'disabled',
  isMidpointSnappingEnabled: false,
  showHints: false,
  splitOnPaste: true,
  stylePanelOpen: true,
}

describe('the eleven preferences (docs/spec-v1.md section 8, Preferences)', () => {
  it('are read where Excalidraw’s entries read them: Tool lock in the active tool, the properties in stats', () => {
    const read = readPreferences({ ...defaults, ...preferencesAppState(changed, defaults) } as AppState, true)
    expect(read).toEqual(changed)
  })

  it('give back only those remembered, keeping the rest of the active tool and of stats', () => {
    const state = preferencesAppState({ toolLocked: true, statsOpen: true }, defaults)
    expect(state).toEqual({
      activeTool: { ...defaults.activeTool, locked: true },
      stats: { ...defaults.stats, open: true },
    })
    // The style panel is the app's own: nothing of it goes into Excalidraw's state.
    expect(preferencesAppState({ stylePanelOpen: true }, defaults)).toEqual({})
    expect(preferencesAppState({}, defaults)).toEqual({})
  })

  it('compare value by value', () => {
    expect(samePreferences(changed, { ...changed })).toBe(true)
    expect(samePreferences(changed, { ...changed, showHints: true })).toBe(false)
  })

  it('keep from a stored value only the choices each can take, and nothing of Zen mode, View mode or the grid', () => {
    expect(
      cleanPreferences({
        ...changed,
        minimapEnabled: 'yes',
        inputDevice: 'pen',
        zenModeEnabled: true,
        viewModeEnabled: true,
        gridModeEnabled: true,
      }),
    ).toEqual({
      boxSelectionMode: 'overlap',
      toolLocked: true,
      objectsSnapModeEnabled: true,
      statsOpen: true,
      bindingPreference: 'disabled',
      isMidpointSnappingEnabled: false,
      showHints: false,
      splitOnPaste: true,
      stylePanelOpen: true,
    })
    expect(cleanPreferences(null)).toEqual({})
    expect(cleanPreferences('overlap')).toEqual({})
  })
})

describe('storagePreferencesMemory (the web’s, per browser)', () => {
  const storage = () => {
    const items = new Map<string, string>()
    return {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    } as unknown as Storage
  }

  it('keeps the nine under one key and reads them back', () => {
    const kept = storage()
    const memory = storagePreferencesMemory(() => kept)
    expect(memory.rememberedPreferences()).toEqual({})
    memory.rememberPreferences(changed)
    expect(kept.getItem('excalimathpad.preferences')).toBe(JSON.stringify(changed))
    expect(memory.rememberedPreferences()).toEqual(changed)
  })

  it('starts with none when storage is missing, throws, or holds something else', () => {
    expect(storagePreferencesMemory(() => null).rememberedPreferences()).toEqual({})
    const throwing = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } } as unknown as Storage
    const memory = storagePreferencesMemory(() => throwing)
    expect(memory.rememberedPreferences()).toEqual({})
    expect(() => memory.rememberPreferences(changed)).not.toThrow()
    const odd = storage()
    odd.setItem('excalimathpad.preferences', 'not json')
    expect(storagePreferencesMemory(() => odd).rememberedPreferences()).toEqual({})
  })
})
