import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App, notices, obsidian, Platform, type WorkspaceLeaf } from './obsidian.ts'
import { assistantPorts, SETUP_ENTRY } from '../assistant.ts'
import { SheetView, VIEW_TYPE } from '../SheetView.ts'
import { pumpSheet, vaultWith } from './harness.ts'
import { setupText } from '../../src/assistant/setup.ts'

/**
 * The Math assistant's ports in a vault (docs/spec-v1.md section 14, 0.7.0):
 * passed only in a build with the switch on, and on a phone or a tablet only
 * with the phone chat's switch on too (0.15.0, #553); without them there is no
 * tab and no More tools item.
 */
const PUMP = 'Calcs/pump-sizing.excalimathpad'
const open: WorkspaceLeaf[] = []

afterEach(async () => {
  for (const leaf of open.splice(0)) await act(() => leaf.detach())
  Platform.isMobile = false
  Platform.isTablet = false
  obsidian.apiVersion = '1.15.1'
  vi.restoreAllMocks()
})

describe('the ports the view passes', () => {
  it('are none with the switch off, and none on a phone or a tablet with the phone chat’s off', () => {
    const app = new App()
    expect(assistantPorts(false, false, app as never, true)).toBeUndefined()
    expect(assistantPorts(false, true, app as never, true)).toBeUndefined()
    expect(assistantPorts(true, true, app as never, false)).toBeUndefined()
    expect(app.secretStorage.calls).toEqual([])
  })

  it('are the computer’s on a phone or a tablet with the phone chat on, and a computer never reads that switch', () => {
    const app = new App()
    const computer = assistantPorts(true, false, app as never, false)!
    const mobile = assistantPorts(true, true, app as never, true)!
    expect(mobile.store).toBe(computer.store)
    expect(mobile.request).toBeTypeOf('function')
  })

  it('with the switch on, on a computer: a request through the window’s own fetch, as it was asked', async () => {
    const answer = new Response('data: [DONE]\n\n', { status: 200 })
    const fetched = vi.fn<typeof window.fetch>(() => Promise.resolve(answer))
    vi.stubGlobal('fetch', fetched)
    const ports = assistantPorts(true, false, new App() as never)!
    // Nothing is asked for by making the ports.
    expect(fetched).not.toHaveBeenCalled()

    const { signal } = new AbortController()
    const init = { method: 'POST' as const, headers: { authorization: 'Bearer canary' }, body: '{}', signal }
    await expect(ports.request('https://api.example.com/v1/chat/completions', init)).resolves.toBe(answer)
    expect(fetched.mock.calls).toEqual([['https://api.example.com/v1/chat/completions', init]])
    vi.unstubAllGlobals()
  })
})

/**
 * The setup's store in a vault (section 12a, Storage only in the vault, with
 * one exception): one entry of Obsidian's secret storage, behind 1.11.4.
 */
describe('the setup’s store in a vault', () => {
  it('is one entry, excalimathpad-assistant, in Obsidian’s secret storage', () => {
    const app = new App()
    const store = assistantPorts(true, false, app as never)!.store!
    // Making the ports reads and writes nothing.
    expect(app.secretStorage.calls).toEqual([])
    expect(store.read()).toBeNull()
    store.write('{"provider":"anthropic"}')
    expect([...app.secretStorage.secrets]).toEqual([['excalimathpad-assistant', '{"provider":"anthropic"}']])
    expect(store.read()).toBe('{"provider":"anthropic"}')
    expect(SETUP_ENTRY).toBe('excalimathpad-assistant')
  })

  it('has no delete: Forget this setup writes the entry empty, which reads as no setup', () => {
    const app = new App()
    const store = assistantPorts(true, false, app as never)!.store!
    store.write('{"provider":"anthropic"}')
    store.remove()
    expect([...app.secretStorage.secrets]).toEqual([['excalimathpad-assistant', '']])
    expect(store.read()).toBeNull()
  })

  it('is the same store for every sheet tab of one Obsidian, and another for another', () => {
    const app = new App()
    expect(assistantPorts(true, false, app as never)!.store).toBe(assistantPorts(true, false, app as never)!.store)
    expect(assistantPorts(true, false, new App() as never)!.store).not.toBe(assistantPorts(true, false, app as never)!.store)
  })

  it('lets the storage’s own error through, for the card to say', () => {
    const app = new App()
    const store = assistantPorts(true, false, app as never)!.store!
    app.secretStorage.failNext = new Error('The keychain is locked')
    expect(() => store.write('{}')).toThrow('The keychain is locked')
  })

  it('on an Obsidian older than 1.11.4 there is no store, and the storage is never called', () => {
    obsidian.apiVersion = '1.11.3'
    const app = new App()
    const ports = assistantPorts(true, false, app as never)!
    expect(ports.store).toBeNull()
    expect(app.secretStorage.calls).toEqual([])
  })
})

describe('the Math assistant in a sheet tab', () => {
  let vault: Awaited<ReturnType<typeof vaultWith>>
  async function openPump(assistant: boolean | undefined, phoneChat?: boolean) {
    vault = await vaultWith({ [PUMP]: pumpSheet() })
    const memory = {
      panel: { rememberedOpen: () => null, rememberOpen: () => {}, rememberedWidth: () => null, rememberWidth: () => {}, rememberedFormulaGroups: () => null, rememberFormulaGroups: () => {} },
      theme: { rememberedTheme: () => null, rememberTheme: () => {} },
      language: { rememberedLanguage: () => null, rememberLanguage: () => {} },
      preferences: { rememberedPreferences: () => ({}), rememberPreferences: () => {} },
    }
    if (assistant !== undefined) {
      vault.app.views.set(VIEW_TYPE, (leaf) => new SheetView(leaf as never, memory, { assistant, phoneChat }) as never)
    }
    const leaf = await act(() => vault.open(PUMP))
    open.push(leaf)
    await waitFor(() => expect(screen.queryAllByRole('list', { name: 'Lines' })).toHaveLength(1), { timeout: 10_000 })
    fireEvent.click(await screen.findByTitle('More tools'))
    await waitFor(() => expect(document.querySelector('.math-tools button')).not.toBeNull())
    return Array.from(document.querySelectorAll('.math-tools .dropdown-menu-item__text'), (item) => item.textContent)
  }

  it('is on in every build since 0.7.0 (#314): its More tools item on a computer', async () => {
    expect(await openPump(undefined)).toEqual(['Add math', 'Math settings', 'Math assistant'])
  })

  it('has none on a computer with the switch off', async () => {
    expect(await openPump(false)).toEqual(['Add math', 'Math settings'])
  })

  it('has its item on a computer with the switch on', async () => {
    expect(await openPump(true)).toEqual(['Add math', 'Math settings', 'Math assistant'])
  })

  it('has none on a tablet with the phone chat’s switch off, as in a release build', async () => {
    Platform.isMobile = true
    Platform.isTablet = true
    expect(await openPump(true, false)).toEqual(['Add math', 'Math settings'])
  })

  it('has its item and its tab on a tablet with the phone chat on, and an old Obsidian says it needs 1.11.4 there too', async () => {
    Platform.isMobile = true
    Platform.isTablet = true
    obsidian.apiVersion = '1.11.3'
    expect(await openPump(true, true)).toEqual(['Add math', 'Math settings', 'Math assistant'])
    expect(await openTab()).toHaveTextContent(/^The Math assistant needs Obsidian 1\.11\.4 or later\.$/)
    expect(vault.app.secretStorage.calls).toEqual([])
  })

  /** The tab, opened from its More tools item. */
  async function openTab() {
    fireEvent.click(screen.getByRole('button', { name: /^Math assistant/ }))
    return screen.findByTestId('assistant-tab')
  }

  it('on an Obsidian older than 1.11.4 the tab says it needs 1.11.4, and the storage is never called', async () => {
    obsidian.apiVersion = '1.11.3'
    await openPump(true)
    const tab = await openTab()
    expect(tab).toHaveTextContent(/^The Math assistant needs Obsidian 1\.11\.4 or later\.$/)
    expect(tab.querySelector('input, select, button')).toBeNull()
    expect(vault.app.secretStorage.calls).toEqual([])
    // The rest of the plugin works as before.
    expect(screen.queryAllByRole('list', { name: 'Lines' })).toHaveLength(1)
  })

  it('a canary key saved through the card shows nowhere but the secret storage’s entry', async () => {
    const CANARY = 'sk-canary-9f3c7e21d8b64a05-a1B2'
    const logged: unknown[][] = []
    for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(console, method).mockImplementation((...said: unknown[]) => void logged.push(said))
    }
    const fetched = vi.fn<typeof window.fetch>(() => Promise.reject(new Error('no request is made')))
    vi.stubGlobal('fetch', fetched)
    await openPump(true)
    const tab = await openTab()
    // In Obsidian the card says where the key is kept.
    expect(tab).toHaveTextContent("Kept on this device only, in Obsidian's keychain.")

    fireEvent.change(within(tab).getByLabelText('API key', { selector: 'input' }), { target: { value: CANARY } })
    fireEvent.click(within(tab).getByRole('button', { name: 'Show the key' }))
    fireEvent.click(within(tab).getByRole('button', { name: 'Save' }))
    // Saved, the tab holds the conversation; the key button opens the card again.
    fireEvent.click(await within(tab).findByRole('button', { name: 'Provider and key' }))
    await within(tab).findByText('Saved key ending a1B2')

    // The one entry, and the one place the key is.
    const { secrets } = vault.app.secretStorage
    expect([...secrets.keys()]).toEqual(['excalimathpad-assistant'])
    expect(JSON.parse(secrets.get('excalimathpad-assistant')!)).toMatchObject({ provider: 'anthropic', key: CANARY })
    expect(fetched).not.toHaveBeenCalled()

    // Close the sheet tab: its last save, and the plugin's memory, are written.
    const fields = () => Array.from(document.querySelectorAll('input, textarea'), (field) => (field as HTMLInputElement).value)
    expect(document.documentElement.outerHTML + fields().join('\n')).not.toContain(CANARY)
    for (const leaf of open.splice(0)) await act(() => leaf.detach())
    await act(() => vault.app.workspace.quit())
    const written = JSON.stringify({
      data: (vault.recorded as unknown as { dataJson: unknown }).dataJson,
      writes: vault.app.vault.writes,
      creates: vault.app.vault.creates,
      notices,
    })
    expect(written).not.toContain(CANARY)
    expect(JSON.stringify(logged.map((said) => said.map(String)))).not.toContain(CANARY)
    vi.unstubAllGlobals()

    // Another sheet tab of the same Obsidian reads the same setup; Remove writes the entry
    // again without the key, and Forget this setup writes it empty.
    const leaf = await act(() => vault.open(PUMP))
    open.push(leaf)
    await waitFor(() => expect(screen.queryAllByRole('list', { name: 'Lines' })).toHaveLength(1), { timeout: 10_000 })
    fireEvent.click(await screen.findByTitle('More tools'))
    await waitFor(() => expect(document.querySelector('.math-tools button')).not.toBeNull())
    const again = await openTab()
    fireEvent.click(within(again).getByRole('button', { name: 'Provider and key' }))
    expect(within(again).getByText('Saved key ending a1B2')).toBeInTheDocument()
    fireEvent.click(within(again).getByRole('button', { name: 'Remove' }))
    expect(secrets.get('excalimathpad-assistant')).not.toContain(CANARY)
    expect(JSON.parse(secrets.get('excalimathpad-assistant')!)).toMatchObject({ provider: 'anthropic', key: '' })
    expect(again).toHaveTextContent('Key removed from this device.')
    fireEvent.click(within(again).getByRole('button', { name: 'Forget this setup' }))
    expect([...secrets]).toEqual([['excalimathpad-assistant', '']])
  })

  /**
   * Where a file lives (section 8, Attachments; section 12a, Reach): in memory with its
   * conversation, and never in the sheet, the vault, the setup or `data.json`.
   */
  it('a file attached by the paperclip, a drop and a paste is written to none of the sheet, the vault, the setup or data.json', async () => {
    const CANARY = 'attachment-canary-7d1e40'
    const fetched = vi.fn<typeof window.fetch>(() => Promise.reject(new Error('no request is made')))
    vi.stubGlobal('fetch', fetched)
    await openPump(true)
    const saved = setupText({ provider: 'anthropic', address: 'https://api.anthropic.com', model: 'claude-sonnet-5-5', key: 'sk-test-0000', hosts: [] })
    vault.app.secretStorage.setSecret('excalimathpad-assistant', saved)
    const tab = await openTab()
    const before = { files: [...vault.app.vault.files.keys()], calls: vault.app.secretStorage.calls.length }

    const bytes = (name: string, type: string) => new File([`${CANARY} ${name}`], `${CANARY}-${name}`, { type })
    fireEvent.change(within(tab).getByTestId('assistant-picker'), { target: { files: [bytes('photo.png', 'image/png')] } })
    const dropped = new Event('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(dropped, 'dataTransfer', { value: { files: [bytes('calc.pdf', 'application/pdf')], types: ['Files'] } })
    act(() => void tab.dispatchEvent(dropped))
    fireEvent.paste(within(tab).getByRole('textbox', { name: 'Ask about this sheet' }), {
      clipboardData: { types: ['Files'], files: [bytes('screen.png', 'image/png')] },
    })
    await waitFor(() => expect(within(tab).getAllByTestId('assistant-file')).toHaveLength(3))
    expect(within(tab).getAllByTestId('assistant-file').map((chip) => chip.textContent)).toEqual([
      `1 · ${CANARY}-photo.png · 1 kB✕`,
      `2 · ${CANARY}-calc.pdf · 1 kB✕`,
      '3 · Pasted picture · 1 kB✕',
    ])

    // Close the sheet tab and quit: its last save and the plugin's memory are written.
    for (const leaf of open.splice(0)) await act(() => leaf.detach())
    await act(() => vault.app.workspace.quit())
    // The sheet, and the vault: no file added, and nothing written holds the files.
    expect(vault.app.vault.files.get(PUMP)).not.toContain(CANARY)
    expect([...vault.app.vault.files.keys()]).toEqual(before.files)
    expect(JSON.stringify({ writes: vault.app.vault.writes, creates: vault.app.vault.creates })).not.toContain(CANARY)
    // The setup: its one entry as it was saved, never written again.
    expect([...vault.app.secretStorage.secrets]).toEqual([['excalimathpad-assistant', saved]])
    expect(vault.app.secretStorage.calls.slice(before.calls).filter((call) => call.startsWith('setSecret'))).toEqual([])
    // Any store: the plugin's data.json.
    expect(JSON.stringify((vault.recorded as unknown as { dataJson: unknown }).dataJson ?? null)).not.toContain(CANARY)
    expect(fetched).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
