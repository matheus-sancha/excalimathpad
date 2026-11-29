import { act, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { runCommand, type Command, type WorkspaceLeaf } from './obsidian.ts'
import { DEFAULT_SETTINGS, writeSheet } from '../../src/file/sheetFormat.ts'
import { VIEW_MODE_NOTICE } from '../../src/canvas/viewMode.ts'
import { vaultWith, type Vault } from './harness.ts'

/**
 * ☰ → Preferences in the plugin (docs/spec-v1.md section 8, Preferences;
 * section 12a, Data protection): nine kept in `data.json`, never in the sheet
 * file, and View mode read-only for the Obsidian command too. Against the fake
 * `obsidian` and the real Excalidraw; a restart is a new plugin given the same
 * `data.json`.
 */

const A = 'Calcs/a.excalimathpad'
const B = 'Calcs/b.excalimathpad'

const sheetOf = (source: string) =>
  writeSheet(
    JSON.stringify({
      type: 'excalidraw',
      version: 2,
      elements: [{ id: 'calc', type: 'rectangle', x: 0, y: 0, width: 320, height: 80, customData: { kind: 'math', source } }],
      appState: {},
      files: {},
    }),
    DEFAULT_SETTINGS,
  )

const open: WorkspaceLeaf[] = []
afterEach(async () => {
  for (const leaf of open.splice(0)) await act(() => leaf.detach())
})

const setUp = (data: unknown = null) => vaultWith({ [A]: sheetOf('a = 2 m'), [B]: sheetOf('b = 3 s') }, data)

async function openTab(vault: Vault, path: string) {
  const leaf = await act(() => vault.open(path))
  open.push(leaf)
  await waitFor(() => expect(leaf.containerEl.querySelector('[data-anchor-id="calc"]')).not.toBeNull(), { timeout: 10_000 })
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
  return leaf
}

const excalidrawIn = (leaf: WorkspaceLeaf) => leaf.containerEl.querySelector<HTMLElement>('.excalidraw')!
/** One of Excalidraw's Alt shortcuts, on the tab's canvas. */
const altKey = (leaf: WorkspaceLeaf, letter: string) =>
  act(() => {
    fireEvent.keyDown(excalidrawIn(leaf), { key: letter, code: `Key${letter.toUpperCase()}`, altKey: true })
  })
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 50)))
const command = (vault: Vault, id: string) => vault.recorded.commands.find((c) => c.id === id) as Command
const isPlacingIn = (leaf: WorkspaceLeaf) => !!leaf.containerEl.querySelector('[data-math-placing]')

describe('the nine in data.json (section 8, Preferences; section 12a)', () => {
  it('remembers a change beside the rest, writes nothing to the sheet, and a second tab starts with it', async () => {
    const vault = await setUp({ theme: 'dark' })
    const first = await openTab(vault, A)
    expect(vault.recorded.dataJson).toEqual({ theme: 'dark' })

    await altKey(first, 's') // Snap to objects
    await settle()

    expect(vault.recorded.dataJson).toMatchObject({ theme: 'dark', preferences: { objectsSnapModeEnabled: true } })
    await act(() => (first.view as unknown as { save: () => Promise<void> }).save())
    expect(vault.app.vault.writes).toEqual([])

    const second = await openTab(vault, B)
    await altKey(second, 's') // back off: it started on
    await settle()
    expect(vault.recorded.dataJson).toMatchObject({ preferences: { objectsSnapModeEnabled: false } })
  })

  it('starts with them after a restart, and drops a value it doesn’t know', async () => {
    const vault = await setUp({ preferences: { showHints: false, minimapEnabled: 'yes', boxSelectionMode: 'overlap' } })
    const leaf = await openTab(vault, A)

    await altKey(leaf, 's')
    await settle()

    // One change reports the nine as the canvas holds them: the two kept from the restart among them.
    expect(vault.recorded.dataJson).toMatchObject({
      preferences: { showHints: false, boxSelectionMode: 'overlap', minimapEnabled: false, objectsSnapModeEnabled: true },
    })
  })
})

describe('View mode in a vault (section 8: read-only for the math too)', () => {
  it('is off at every start, and the command Add math places nothing while it is on', async () => {
    const vault = await setUp()
    const leaf = await openTab(vault, A)
    expect(leaf.containerEl.textContent).not.toContain(VIEW_MODE_NOTICE)

    await altKey(leaf, 'r')
    await settle()
    vault.app.workspace.setActiveLeaf(leaf)
    await act(() => runCommand(command(vault, 'add-math')))
    expect(isPlacingIn(leaf)).toBe(false)

    await altKey(leaf, 'r')
    await settle()
    await act(() => runCommand(command(vault, 'add-math')))
    expect(isPlacingIn(leaf)).toBe(true)
    expect(vault.recorded.dataJson).toBeNull()
  })
})
