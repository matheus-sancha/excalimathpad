import { afterEach, describe, expect, it, vi } from 'vitest'
import { keyboardHeight, keyboardTop, onKeyboard, onScreenKeyboard } from './keyboard.ts'

const root = document.documentElement
const keyboard = (height: string | null) => {
  if (height === null) root.style.removeProperty('--keyboard-height')
  else root.style.setProperty('--keyboard-height', height)
}

afterEach(() => {
  keyboard(null)
  vi.unstubAllGlobals()
})

describe('the on-screen keyboard’s top (section 8, On a phone)', () => {
  it('is the window’s bottom with no keyboard, the variable absent or 0', () => {
    vi.stubGlobal('innerHeight', 844)
    expect(keyboardHeight(window)).toBe(0)
    expect(keyboardTop(window)).toBe(844)

    keyboard('0px')
    expect(keyboardTop(window)).toBe(844)
  })

  it('is Obsidian’s keyboard where the visual viewport doesn’t shrink', () => {
    vi.stubGlobal('innerHeight', 954)
    vi.stubGlobal('visualViewport', { offsetTop: 0, height: 954 })
    keyboard('484px')

    expect(keyboardHeight(window)).toBe(484)
    expect(keyboardTop(window)).toBe(470)
  })

  it('is the visual viewport’s bottom where only that shows a keyboard', () => {
    vi.stubGlobal('innerHeight', 844)
    vi.stubGlobal('visualViewport', { offsetTop: 20, height: 480 })

    expect(keyboardTop(window)).toBe(500)
  })

  it('counts a keyboard both show once', () => {
    vi.stubGlobal('innerHeight', 844)
    vi.stubGlobal('visualViewport', { offsetTop: 0, height: 508 })
    keyboard('336px')

    expect(keyboardTop(window)).toBe(508)
  })
})

describe('onKeyboard', () => {
  it('tells of Obsidian’s events, its variable, and the viewport and the window resizing, until stopped', async () => {
    const viewport = new EventTarget()
    vi.stubGlobal('visualViewport', viewport)
    const listener = vi.fn()
    const stop = onKeyboard(window, document.body, listener)
    const told = async (change: () => void) => {
      listener.mockClear()
      change()
      await Promise.resolve()
      return listener.mock.calls.length
    }
    const changes = [
      () => window.dispatchEvent(new Event('keyboardWillShow')),
      () => window.dispatchEvent(new Event('keyboardWillHide')),
      () => window.dispatchEvent(new Event('resize')),
      () => viewport.dispatchEvent(new Event('resize')),
      () => viewport.dispatchEvent(new Event('scroll')),
    ]
    for (const change of changes) expect(await told(change)).toBe(1)
    expect(await told(() => keyboard('300px'))).toBe(1)

    stop()
    for (const change of changes) expect(await told(change)).toBe(0)
    expect(await told(() => keyboard('0px'))).toBe(0)
  })
})

describe('onScreenKeyboard', () => {
  it('is up by either of Obsidian’s two words on it, and down once both have gone', async () => {
    const said: boolean[] = []
    const stop = onScreenKeyboard(window, (up) => said.push(up))
    expect(said).toEqual([false])

    window.dispatchEvent(new Event('keyboardWillShow'))
    expect(said.at(-1)).toBe(true)
    keyboard('336px')
    window.dispatchEvent(new Event('keyboardWillHide'))
    expect(said.at(-1)).toBe(true)
    keyboard('0px')
    await vi.waitFor(() => expect(said.at(-1)).toBe(false))

    stop()
    const { length } = said
    window.dispatchEvent(new Event('keyboardWillShow'))
    expect(said).toHaveLength(length)
  })
})
