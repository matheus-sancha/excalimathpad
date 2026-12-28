import { describe, expect, it } from 'vitest'
import { drawingCount, importClashes, keptBothTitle, lineCount, mergeImport, listedFormulaStore, ownFormulasOf, renameRefusal, sessionFormulaStore, type OwnFormula } from './formulaStore.ts'

/** My formulas' store (docs/spec-v1.md section 8a, My formulas), through a fake port. */

const entry = (title: string, source = 'F_b = 2 kN'): OwnFormula => ({ title, titleFormat: '', source, formats: '' })

/** A port that keeps the list as the web's IndexedDB or a vault's `data.json` would, or refuses. */
function fakePort(refuse: string | null = null) {
  let kept: unknown = undefined
  const store = listedFormulaStore(
    async () => kept,
    async (entries) => {
      if (refuse) throw new Error(refuse)
      kept = JSON.parse(JSON.stringify(entries))
    },
  )
  return { store, kept: () => kept }
}

describe('listedFormulaStore', () => {
  it('lists nothing before the first save, then each entry in order', async () => {
    const { store } = fakePort()
    expect(await store.list()).toEqual([])

    expect(await store.save(entry('Bolt preload'))).toEqual({ ok: true })
    expect(await store.save(entry('Pump head'))).toEqual({ ok: true })

    expect((await store.list()).map(({ title }) => title)).toEqual(['Bolt preload', 'Pump head'])
  })

  it('Replace swaps the old entry for the new one in its place', async () => {
    const { store } = fakePort()
    await store.save(entry('Bolt preload'))
    await store.save(entry('Pump head'))

    await store.replace(entry('Bolt preload', 'F_b = 3 kN'))

    expect(await store.list()).toEqual([entry('Bolt preload', 'F_b = 3 kN'), entry('Pump head')])
  })

  it('Keep both adds the copy as "(2)", then "(3)"', async () => {
    const { store } = fakePort()
    await store.save(entry('Bolt preload'))
    await store.save(entry(keptBothTitle('Bolt preload', await store.list())))
    await store.save(entry(keptBothTitle('Bolt preload', await store.list())))

    expect((await store.list()).map(({ title }) => title)).toEqual(['Bolt preload', 'Bolt preload (2)', 'Bolt preload (3)'])
  })

  it('a save that fails gives its reason, and keeps nothing', async () => {
    const { store, kept } = fakePort('QuotaExceededError')

    expect(await store.save(entry('Bolt preload'))).toEqual({ ok: false, reason: 'QuotaExceededError' })
    expect(kept()).toBeUndefined()
  })

  it('reads a list it cannot read as none, and drops an item that is no entry', async () => {
    expect(await listedFormulaStore(async () => 'nonsense', async () => {}).list()).toEqual([])
    expect(
      await listedFormulaStore(
        async () => {
          throw new Error('blocked')
        },
        async () => {},
      ).list(),
    ).toEqual([])
    expect(ownFormulasOf([entry('Kept'), { title: 3 }, { ...entry(''), title: '' }])).toEqual([entry('Kept')])
    expect(ownFormulasOf({})).toBeNull()
  })
})

describe('the rest', () => {
  it('a session store keeps entries for the page', async () => {
    const store = sessionFormulaStore()
    await store.save(entry('Bolt preload'))
    expect(await store.list()).toEqual([entry('Bolt preload')])
  })

  it('keeps an entry’s drawings through the port, drops one it can’t read, and counts them without bound text (#388)', async () => {
    const { store } = fakePort()
    const drawings = [
      { id: 'box', type: 'rectangle', x: 350, y: -20 },
      { id: 'label', type: 'text', x: 360, y: -10, containerId: 'box' },
      { id: 'arrow', type: 'arrow', x: 300, y: 40 },
    ]
    await store.save({ ...entry('Bolt preload'), drawings })
    const [kept] = await store.list()
    expect(kept.drawings).toEqual(drawings)
    expect(drawingCount(kept)).toBe(2)
    // A drawing a sheet doesn't keep (section 7) is dropped as it is read, wherever the entry came from.
    expect(ownFormulasOf([{ ...entry('Page'), drawings: [...drawings, { id: 'p', type: 'iframe', x: 0, y: 0 }] }])![0].drawings).toEqual(drawings)
    // An entry saved before drawings, or with none that can be read, has no key at all.
    expect(ownFormulasOf([{ ...entry('Old') }, { ...entry('Bad'), drawings: [{ id: 'x' }, 'no'] }])).toEqual([entry('Old'), entry('Bad')])
    expect(drawingCount(entry('Old'))).toBe(0)
  })

  it('counts every line as typed', () => {
    expect(lineCount(entry('One', 'a = 1'))).toBe(1)
    expect(lineCount(entry('Six', 'a = 1\nb = 2\n# c\n\nd = a + b\ne = d'))).toBe(6)
  })
})

describe('rename, remove and its Undo (section 8a, My formulas)', () => {
  it('renames in place, refusing an empty name or one already taken', async () => {
    const { store } = fakePort()
    await store.save(entry('Bolt preload'))
    await store.save(entry('Pump head'))
    const list = await store.list()

    expect(renameRefusal('Bolt preload', '  ', list)).toBe('empty')
    expect(renameRefusal('Bolt preload', 'Pump head', list)).toBe('taken')
    expect(renameRefusal('Bolt preload', 'Bolt preload', list)).toBeNull()
    expect(renameRefusal('Bolt preload', 'Bolt torque', list)).toBeNull()

    expect(await store.rename('Bolt preload', 'Bolt torque')).toEqual({ ok: true })
    expect((await store.list()).map(({ title }) => title)).toEqual(['Bolt torque', 'Pump head'])
  })

  it('removes an entry, and Undo puts it back in its place', async () => {
    const { store } = fakePort()
    for (const title of ['A', 'B', 'C']) await store.save(entry(title))

    await store.remove('B')
    expect((await store.list()).map(({ title }) => title)).toEqual(['A', 'C'])

    await store.restore(entry('B'), 1)
    expect((await store.list()).map(({ title }) => title)).toEqual(['A', 'B', 'C'])
  })

  it('an Undo after the name was taken again keeps both', async () => {
    const { store } = fakePort()
    await store.save(entry('A'))
    await store.remove('A')
    await store.save(entry('A', 'b = 2'))

    await store.restore(entry('A'), 0)
    expect((await store.list()).map(({ title }) => title)).toEqual(['A (2)', 'A'])
  })

  it('a rename or a remove that fails gives its reason', async () => {
    const { store } = fakePort('EACCES')
    expect(await store.rename('A', 'B')).toEqual({ ok: false, reason: 'EACCES' })
    expect(await store.remove('A')).toEqual({ ok: false, reason: 'EACCES' })
  })
})

describe('an import (section 8a, Add this sheet’s formulas, #390)', () => {
  const library = [entry('A', 'a = 1'), entry('B', 'b = 1'), entry('C', 'c = 1')]
  const sheet = [entry('B', 'b = 2'), entry('D', 'd = 2'), entry('C', 'c = 2')]
  const titled = (entries: readonly OwnFormula[]) => entries.map(({ title, source }) => `${title}: ${source}`)

  it('counts the names already kept', () => {
    expect(importClashes(library, sheet)).toBe(2)
    expect(importClashes([], sheet)).toBe(0)
  })

  it('Replace swaps each in its place, Keep both numbers it, Skip leaves it; a new name goes at the end', () => {
    expect(mergeImport(library, sheet, 'replace')).toEqual({
      entries: [entry('A', 'a = 1'), entry('B', 'b = 2'), entry('C', 'c = 2'), entry('D', 'd = 2')],
      added: 3,
    })
    expect(titled(mergeImport(library, sheet, 'keep').entries)).toEqual(['A: a = 1', 'B: b = 1', 'C: c = 1', 'B (2): b = 2', 'D: d = 2', 'C (2): c = 2'])
    expect(mergeImport(library, sheet, 'skip')).toEqual({ entries: [...library, entry('D', 'd = 2')], added: 1 })
  })

  it('keeps a name the sheet holds twice both times, numbered', () => {
    expect(titled(mergeImport([], [entry('E', 'e = 1'), entry('E', 'e = 2')], 'skip').entries)).toEqual(['E: e = 1', 'E (2): e = 2'])
  })

  it('writes once, or gives the reason and keeps nothing', async () => {
    const { store, kept } = fakePort()
    for (const each of library) await store.save(each)
    expect(await store.addAll(sheet, 'skip')).toEqual({ ok: true })
    expect(titled(kept() as OwnFormula[])).toEqual(['A: a = 1', 'B: b = 1', 'C: c = 1', 'D: d = 2'])
    const refusing = fakePort('QuotaExceededError')
    expect(await refusing.store.addAll(sheet, 'keep')).toEqual({ ok: false, reason: 'QuotaExceededError' })
    expect(refusing.kept()).toBeUndefined()
  })
})
