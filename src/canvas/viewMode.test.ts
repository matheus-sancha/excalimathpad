import { describe, expect, it } from 'vitest'
import { inViewMode, watchViewMode } from './viewMode.ts'

function fakeApi(on: boolean) {
  let state = { viewModeEnabled: on }
  let listener: (elements: unknown, appState: { viewModeEnabled: boolean }) => void = () => {}
  const api = {
    getAppState: () => state,
    onChange: (callback: typeof listener) => {
      listener = callback
      return () => (listener = () => {})
    },
  } as unknown as Parameters<typeof watchViewMode>[0]
  return {
    api,
    set(next: boolean) {
      state = { viewModeEnabled: next }
      listener([], state)
    },
  }
}

describe('View mode, read from Excalidraw’s state (docs/spec-v1.md section 14)', () => {
  it('is on only while viewModeEnabled is', () => {
    expect(inViewMode(fakeApi(true).api)).toBe(true)
    expect(inViewMode(fakeApi(false).api)).toBe(false)
  })

  it('is reported at once, then only when it turns on or off', () => {
    const { api, set } = fakeApi(false)
    const seen: boolean[] = []
    const stop = watchViewMode(api, (on) => seen.push(on))
    set(false)
    set(true)
    set(true)
    set(false)
    stop()
    set(true)
    expect(seen).toEqual([false, true, false])
  })
})
