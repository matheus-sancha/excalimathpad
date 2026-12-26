import { act, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { notices, TFile, TFolder, type WorkspaceLeaf } from './obsidian.ts'
import { DEFAULT_SETTINGS, FORMAT, readSheet } from '../../src/file/sheetFormat.ts'
import { en } from '../../src/text/en.ts'
import { ptBR } from '../../src/text/ptBR.ts'
import { NEW_SHEET_ICON } from '../main.ts'
import { conflictBase, freeSheetPath } from '../names.ts'
import { SheetView } from '../SheetView.ts'
import { vaultWith, type Vault } from './harness.ts'

/** New sheet (docs/spec-v1.md section 7, A sheet in a vault): the command, the ribbon and a folder's menu. */

let vault: Vault

beforeEach(() => {
  notices.length = 0
})

afterEach(async () => {
  for (const leaf of [...vault.app.workspace.leaves]) await act(() => leaf.detach())
})

const NEW_SHEET = en.vault.newSheet
const command = () => vault.recorded.commands.find(({ id }) => id === 'new-sheet')!
const created = () => vault.app.vault.creates.map(({ path }) => path)
const lastLeaf = (): WorkspaceLeaf => vault.app.workspace.leaves.at(-1)!

describe('the command, the ribbon and the folder menu', () => {
  it('registers the command New sheet, with no default hotkey, and a ribbon icon', async () => {
    vault = await vaultWith({})
    // The tab's own commands are tab.test.ts's.
    expect(vault.recorded.commands[0]).toEqual(expect.objectContaining({ id: 'new-sheet', name: 'New sheet' }))
    expect(command()).not.toHaveProperty('hotkeys')
    expect(vault.recorded.ribbon.map(({ icon, title }) => ({ icon, title }))).toEqual([
      { icon: NEW_SHEET_ICON, title: 'New sheet' },
    ])
  })

  it('makes an empty sheet in a new tab, on the welcome screen', async () => {
    vault = await vaultWith({})
    await act(async () => command().callback!())
    expect(created()).toEqual(['Untitled.excalimathpad'])
    const read = readSheet(vault.app.vault.creates[0].data)
    expect(read).toMatchObject({ kind: 'sheet', settings: DEFAULT_SETTINGS })
    expect(read.kind === 'sheet' && read.scene.elements).toEqual([])
    expect(JSON.parse(vault.app.vault.creates[0].data).excalimathpad.format).toBe(FORMAT)
    expect(vault.app.workspace.leafRequests.at(-1)).toBe('tab')
    expect(lastLeaf().view).toBeInstanceOf(SheetView)
    expect((lastLeaf().view as unknown as SheetView).file?.path).toBe('Untitled.excalimathpad')
    expect(await screen.findByText(en.welcome.hint, {}, { timeout: 10_000 })).toBeInTheDocument()
    // ☰ has no file items here, so its hint names none, and there is no Open… (0.16.0).
    expect(screen.getByText(en.welcome.menuHintVault)).toBeInTheDocument()
    expect(screen.queryByText(en.welcome.open)).toBeNull()
  })

  it('names the next ones Untitled 1, Untitled 2…, never over a file', async () => {
    vault = await vaultWith({ 'Untitled.excalimathpad': '{}', 'Untitled 2.excalimathpad': '{}' })
    await act(async () => command().callback!())
    await act(async () => command().callback!())
    expect(created()).toEqual(['Untitled 1.excalimathpad', 'Untitled 3.excalimathpad'])
    expect(vault.app.vault.files.get('Untitled.excalimathpad')).toBe('{}')
  })

  it("follows Obsidian's Default location for new notes", async () => {
    vault = await vaultWith({})
    vault.app.vault.addFolder('Calcs/2026')
    vault.app.fileManager.newFileFolder = 'Calcs/2026'
    await act(async () => command().callback!())
    expect(created()).toEqual(['Calcs/2026/Untitled.excalimathpad'])
  })

  it('the ribbon icon is New sheet too', async () => {
    vault = await vaultWith({})
    await act(async () => vault.recorded.ribbon[0].click(new MouseEvent('click')))
    expect(created()).toEqual(['Untitled.excalimathpad'])
  })

  it("a folder's menu has New sheet, which puts it in that folder", async () => {
    vault = await vaultWith({ 'Projects/Pumps/notes.md': '# notes' })
    const menu = vault.app.workspace.fileMenu(new TFolder('Projects/Pumps'))
    const items = menu.items.filter(({ title }) => title === NEW_SHEET)
    expect(items).toHaveLength(1)
    expect(items[0].icon).toBe(NEW_SHEET_ICON)
    await act(async () => items[0].press())
    expect(created()).toEqual(['Projects/Pumps/Untitled.excalimathpad'])
  })

  it("a file's menu has no New sheet", async () => {
    vault = await vaultWith({ 'notes.md': '# notes' })
    const menu = vault.app.workspace.fileMenu(new TFile('notes.md'))
    expect(menu.items.map(({ title }) => title)).not.toContain(NEW_SHEET)
  })

  it('a new sheet, opened and closed untouched, is never written again', async () => {
    vault = await vaultWith({})
    await act(async () => command().callback!())
    await screen.findByText(en.welcome.hint, {}, { timeout: 10_000 })
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    await act(() => lastLeaf().detach())
    expect(vault.app.vault.writes).toEqual([])
  })

  it('a create that fails says so, and opens nothing', async () => {
    vault = await vaultWith({})
    vault.app.vault.failNext = new Error('Disk full.')
    await act(async () => command().callback!())
    expect(notices).toEqual(["Couldn't create Untitled.excalimathpad: Disk full."])
    await waitFor(() => expect(vault.app.workspace.leaves).toEqual([]))
  })
})

describe('in Português (section 8, Language: In Obsidian)', () => {
  const PT = { language: 'pt-BR' }

  it('registers the command, the ribbon and the folder item in the language data.json holds at load', async () => {
    vault = await vaultWith({ 'Projects/notes.md': '# notes' }, PT)
    expect(command().name).toBe('Nova folha')
    expect(vault.recorded.ribbon.map(({ title }) => title)).toEqual(['Nova folha'])
    const menu = vault.app.workspace.fileMenu(new TFolder('Projects'))
    expect(menu.items.map(({ title }) => title)).toEqual(['Nova folha'])
  })

  it('names new sheets Sem título, Sem título 1…, and a file that exists keeps its name', async () => {
    vault = await vaultWith({ 'Untitled.excalimathpad': '{}' }, PT)
    await act(async () => command().callback!())
    await act(async () => command().callback!())
    expect(created()).toEqual(['Sem título.excalimathpad', 'Sem título 1.excalimathpad'])
    expect(vault.app.vault.files.get('Untitled.excalimathpad')).toBe('{}')
  })

  it("a create that fails says so in Português, with Obsidian's reason as it arrives", async () => {
    vault = await vaultWith({}, PT)
    vault.app.vault.failNext = new Error('Disk full.')
    await act(async () => command().callback!())
    expect(notices).toEqual([ptBR.vault.createFailed('Sem título.excalimathpad', 'Disk full')])
    expect(notices[0]).toBe('Não foi possível criar Sem título.excalimathpad: Disk full.')
  })
})

describe('the names (plugin/names.ts)', () => {
  it('finds the first free name in a folder, the root included', () => {
    const taken = new Set(['A/Untitled.excalimathpad', 'Untitled.excalimathpad', 'Untitled 1.excalimathpad'])
    const has = (path: string) => taken.has(path)
    expect(freeSheetPath('/', 'Untitled', has)).toBe('Untitled 2.excalimathpad')
    expect(freeSheetPath('A', 'Untitled', has)).toBe('A/Untitled 1.excalimathpad')
    expect(freeSheetPath('B', 'Untitled', has)).toBe('B/Untitled.excalimathpad')
  })

  it('names a conflict copy by local date and time, to the minute', () => {
    expect(conflictBase('pump-sizing', new Date(2026, 10, 14, 15, 32, 59), en)).toBe(
      'pump-sizing (conflict 2026-11-14 1532)',
    )
    expect(conflictBase('a', new Date(2027, 0, 2, 3, 4), en)).toBe('a (conflict 2027-01-02 0304)')
  })

  it('names a conflict copy in Português as (conflito …)', () => {
    expect(conflictBase('pump-sizing', new Date(2026, 10, 14, 15, 32), ptBR)).toBe(
      'pump-sizing (conflito 2026-11-14 1532)',
    )
  })
})
