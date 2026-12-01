import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import App from '../App.tsx'
import { createMathAnchorElements } from '../canvas/mathAnchor.ts'
import { fakeFileAccess, fakeRecovery } from '../test/files.ts'
import { en } from '../text/en.ts'
import { sessionSetupStore, type AssistantPorts } from './ports.ts'
import { setupText } from './setup.ts'

/**
 * Files in the real app, against the real Excalidraw (docs/spec-v1.md section 8, Attachments;
 * section 14, 0.10.0, The paperclip): the paperclip never takes the keyboard, so a line stays
 * open under it; and a file attached lives with its conversation only, never in the sheet
 * file, the recovery copy, the setup or the browser's storage, and goes when the sheet does.
 */
const w = en.assistant
const CANARY = 'attachment-canary-5b2c91'

function editorWidth(width: number) {
  const client = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => width })
  onTestFinished(() => void Object.defineProperty(Element.prototype, 'clientWidth', client))
}

async function start() {
  editorWidth(1440)
  const store = sessionSetupStore()
  const saved = setupText({ provider: 'anthropic', address: 'https://api.anthropic.com', model: 'claude-sonnet-5-5', key: 'sk-test-0000', hosts: [] })
  store.write(saved)
  const request = vi.fn<AssistantPorts['request']>(() => Promise.reject(new Error('no request is made')))
  const files = fakeFileAccess()
  const recovery = fakeRecovery()
  const panelMemory = { rememberedOpen: () => false, rememberOpen: () => {}, rememberedWidth: () => null, rememberWidth: () => {}, rememberedFormulaGroups: () => null, rememberFormulaGroups: () => {} }
  const elements = createMathAnchorElements([{ id: 'm1', x: 100, y: 100, width: 300, height: 72, source: 'a = 2\nb = a + 1', title: 'Pipe flow' }])
  render(<App files={files} recovery={recovery} initialElements={elements} panelMemory={panelMemory} assistant={{ request, store }} />)
  await screen.findByTestId('file-name')
  await screen.findAllByRole('list', { name: 'Lines' })
  fireEvent.click(await screen.findByTitle('More tools'))
  await waitFor(() => expect(document.querySelector('.math-tools button')).not.toBeNull())
  fireEvent.click(screen.getByRole('button', { name: /^Math assistant/ }))
  const tab = await screen.findByTestId('assistant-tab')
  return { tab, store, saved, request, files, recovery }
}

const lineField = () => screen.queryByRole<HTMLTextAreaElement>('textbox', { name: 'Line source' })
const chips = (tab: HTMLElement) => within(tab).queryAllByTestId('assistant-file').map((chip) => chip.textContent)

describe('the paperclip in the app', () => {
  it('opens the dialog with a line open, and the line stays open with the keyboard', async () => {
    const { tab } = await start()
    const excalidraw = document.querySelector<HTMLElement>('.excalidraw')!
    fireEvent.keyDown(excalidraw, { key: 'a', code: 'KeyA', ctrlKey: true })
    await waitFor(() => expect(document.querySelector('[data-math-selection]')).not.toBeNull())
    fireEvent.keyDown(excalidraw, { key: 'Enter', code: 'Enter' })
    await waitFor(() => expect(lineField()).not.toBeNull())
    act(() => lineField()!.focus())
    const clicked = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
    onTestFinished(() => clicked.mockRestore())

    const clip = within(tab).getByRole('button', { name: w.files.attach })
    expect(fireEvent.mouseDown(clip)).toBe(false)
    fireEvent.click(clip)

    expect(clicked).toHaveBeenCalledOnce()
    expect(lineField()).not.toBeNull()
    expect(document.activeElement).toBe(lineField())
  })
})

describe('where a file lives', () => {
  it('nowhere but its conversation: not the sheet file, the recovery copy, the setup or the browser’s storage; another sheet ends it', async () => {
    const { tab, store, saved, request, files, recovery } = await start()
    const file = (name: string, type: string) => new File([`${CANARY} ${name}`], `${CANARY}-${name}`, { type })
    fireEvent.change(within(tab).getByTestId('assistant-picker'), { target: { files: [file('photo.png', 'image/png'), file('calc.pdf', 'application/pdf')] } })
    await waitFor(() => expect(chips(tab)).toHaveLength(2))

    // Save the sheet: the file and the recovery copy hold no part of either.
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true }))
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    await waitFor(() => expect(files.disk.size + files.saveAs.mock.calls.length).toBeGreaterThan(0))
    expect(JSON.stringify([...files.disk, files.saveAs.mock.calls])).not.toContain(CANARY)
    expect(JSON.stringify([recovery.current(), recovery.write.mock.calls])).not.toContain(CANARY)
    // The setup, as it was saved; the browser's own storage.
    expect(store.read()).toBe(saved)
    const kept = Object.keys(window.localStorage).map((key) => `${key}=${window.localStorage.getItem(key)}`)
    expect(kept.join('\n')).not.toContain(CANARY)
    expect(request).not.toHaveBeenCalled()

    // Another sheet opened here ends the conversation, and its files with it.
    files.open.mockResolvedValue({ name: 'Other.excalidraw', text: JSON.stringify({ type: 'excalidraw', version: 2, elements: [], appState: {} }), handle: null })
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'o', ctrlKey: true, bubbles: true, cancelable: true }))
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    await waitFor(() => expect(screen.getByTestId('file-name')).toHaveTextContent('Other'))
    await waitFor(() => expect(chips(screen.getByTestId('assistant-tab'))).toEqual([]))
  })
})
