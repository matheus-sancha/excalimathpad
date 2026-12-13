import { fireEvent, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { keptBothTitle, renameRefusal, type OwnFormula } from '../../src/file/formulaStore.ts'
import { phoneNotice } from '../SheetView.ts'
import { hiddenNotices, shownNotices } from './obsidian.ts'
import { vaultWith } from './harness.ts'

/**
 * My formulas in a vault (docs/spec-v1.md section 8a, My formulas; section 12a, Data
 * protection): a `formulas` key in the plugin's `data.json`, beside the rest of its memory,
 * against the fake `obsidian`. A restart is a new plugin given the same `data.json`.
 */

const entry = (title: string, source = 'F_b = 2 kN'): OwnFormula => ({ title, titleFormat: '', source, formats: '' })

describe('My formulas in data.json (section 8a)', () => {
  it('saves beside what data.json holds, and a restart lists it', async () => {
    const vault = await vaultWith({}, { theme: 'dark' })
    expect(await vault.plugin.formulas.list()).toEqual([])

    expect(await vault.plugin.formulas.save(entry('Bolt preload'))).toEqual({ ok: true })
    expect(vault.recorded.dataJson).toEqual({ theme: 'dark', formulas: [entry('Bolt preload')] })

    const again = await vaultWith({}, vault.recorded.dataJson)
    expect(await again.plugin.formulas.list()).toEqual([entry('Bolt preload')])
  })

  it('Replace swaps the entry in its place; Keep both adds "(2)", then "(3)"', async () => {
    const vault = await vaultWith({}, { formulas: [entry('Bolt preload'), entry('Pump head')] })
    const store = vault.plugin.formulas

    await store.replace(entry('Bolt preload', 'F_b = 3 kN'))
    await store.save(entry(keptBothTitle('Bolt preload', await store.list())))
    await store.save(entry(keptBothTitle('Bolt preload', await store.list())))

    expect((vault.recorded.dataJson as { formulas: OwnFormula[] }).formulas.map(({ title, source }) => `${title}: ${source}`)).toEqual([
      'Bolt preload: F_b = 3 kN',
      'Pump head: F_b = 2 kN',
      'Bolt preload (2): F_b = 2 kN',
      'Bolt preload (3): F_b = 2 kN',
    ])
  })

  it('a save that fails gives its reason, and data.json and the list stay as they were', async () => {
    const vault = await vaultWith({}, { formulas: [entry('Bolt preload')] })
    vault.plugin.saveData = () => Promise.reject(new Error('EACCES: permission denied'))

    expect(await vault.plugin.formulas.save(entry('Pump head'))).toEqual({ ok: false, reason: 'EACCES: permission denied' })
    expect(await vault.plugin.formulas.list()).toEqual([entry('Bolt preload')])
  })

  it('drops a formulas key that is not a list, and an item that is no entry', async () => {
    expect(await (await vaultWith({}, { formulas: 'nonsense' })).plugin.formulas.list()).toEqual([])
    expect(await (await vaultWith({}, { formulas: [entry('Kept'), { title: 4 }] })).plugin.formulas.list()).toEqual([entry('Kept')])
  })
})

describe('rename, remove and its Undo in data.json (section 8a, #386)', () => {
  it('renames in place, removes, and Undo puts the entry back in its place', async () => {
    const vault = await vaultWith({}, { theme: 'dark', formulas: [entry('A'), entry('B'), entry('C')] })
    const store = vault.plugin.formulas
    const kept = () => (vault.recorded.dataJson as { formulas: OwnFormula[] }).formulas.map(({ title }) => title)

    await store.rename('A', 'Z')
    expect(kept()).toEqual(['Z', 'B', 'C'])
    await store.remove('B')
    expect(kept()).toEqual(['Z', 'C'])
    await store.restore(entry('B'), 1)
    expect(kept()).toEqual(['Z', 'B', 'C'])
    expect((vault.recorded.dataJson as { theme: string }).theme).toBe('dark')
  })

  it('a refused rename writes nothing: the caller checks it first', async () => {
    const vault = await vaultWith({}, { formulas: [entry('A'), entry('B')] })
    expect(renameRefusal('A', 'B', await vault.plugin.formulas.list())).toBe('taken')
    expect(renameRefusal('A', '', await vault.plugin.formulas.list())).toBe('empty')
  })
})

describe('a toast with Undo on a phone (section 8, On a phone; section 8a)', () => {
  it('is a notice with its button after the words, which runs the action and hides the notice', () => {
    const run = vi.fn()
    shownNotices.length = 0
    phoneNotice(document, 'Removed Bolt preload.', { label: 'Undo', run })
    const shown = shownNotices.at(-1)!
    expect(shown.noticeEl).toHaveTextContent('Removed Bolt preload. Undo')
    fireEvent.click(within(shown.noticeEl).getByRole('button', { name: 'Undo' }))
    expect(run).toHaveBeenCalledOnce()
    expect(hiddenNotices.at(-1)).toBe('Removed Bolt preload. Undo')
  })
})
