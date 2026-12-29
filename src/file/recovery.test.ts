import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, it } from 'vitest'
import { fakeBrowser } from '../test/files.ts'
import { indexedDbFormulas, indexedDbRecovery, type RecoveryCopy } from './recovery.ts'

const copy = (text: string, name: string | null = 'pump.excalimathpad'): RecoveryCopy => ({
  text,
  name,
  handle: null,
})

describe('indexedDbRecovery', () => {
  it('reads nothing before the first write', async () => {
    expect(await indexedDbRecovery('t', new IDBFactory()).read()).toBeNull()
  })

  it('holds one copy: a write replaces the last one', async () => {
    const store = indexedDbRecovery('t', new IDBFactory())

    await store.write(copy('one'))
    await store.write(copy('two', null))

    expect(await store.read()).toEqual(copy('two', null))
  })

  it('keeps the copy across a new connection, as after a reload', async () => {
    const factory = new IDBFactory()
    await indexedDbRecovery('t', factory).write(copy('kept'))

    expect(await indexedDbRecovery('t', factory).read()).toEqual(copy('kept'))
  })

  it('stores the file handle as it is', async () => {
    const store = indexedDbRecovery('t', new IDBFactory())
    // A real handle only exists in a browser; any cloneable object stands in.
    const handle = { kind: 'file', name: 'pump.excalimathpad' } as never

    await store.write({ ...copy('x'), handle })

    expect((await store.read())?.handle).toEqual(handle)
  })

  it('clears the copy', async () => {
    const store = indexedDbRecovery('t', new IDBFactory())
    await store.write(copy('gone'))

    await store.clear()

    expect(await store.read()).toBeNull()
  })
})

describe('a copy for each window (section 7, Saving; #571)', () => {
  /** What 0.16.0 stored: one copy under `current`, with no time. */
  const oldCopy = (factory: IDBFactory, name = 't') =>
    new Promise<void>((resolve, reject) => {
      const request = factory.open(name, 2)
      request.onupgradeneeded = () => ['recovery', 'formulas'].forEach((store) => request.result.createObjectStore(store))
      request.onerror = () => reject(request.error ?? new Error('no database'))
      request.onsuccess = () => {
        const transaction = request.result.transaction('recovery', 'readwrite')
        transaction.objectStore('recovery').put(copy('from 0.16.0'), 'current')
        transaction.oncomplete = () => {
          request.result.close()
          resolve()
        }
      }
    })

  it('still offers the copy 0.16.0 left, after the newer ones, once', async () => {
    const browser = fakeBrowser()
    await oldCopy(browser.factory)
    const crashed = browser.openPage()
    await crashed.recovery.write(copy('newer'))
    crashed.crash()

    const [one, two, three] = [browser.openPage(), browser.openPage(), browser.openPage()]
    expect((await one.recovery.read())?.text).toBe('newer')
    expect((await two.recovery.read())?.text).toBe('from 0.16.0')
    expect(await three.recovery.read()).toBeNull()
    // It is an ordinary copy of its window now.
    two.crash()
    expect((await three.recovery.read())?.text).toBe('from 0.16.0')
  })

  it('writes and drops only its own window’s copy', async () => {
    const browser = fakeBrowser()
    const [one, two] = [browser.openPage().recovery, browser.openPage().recovery]
    await one.write(copy('one'))
    await two.write(copy('two'))
    await two.write(copy('two again'))
    expect((await browser.copies()).sort()).toEqual(['one', 'two again'])

    await two.clear()
    expect(await browser.copies()).toEqual(['one'])
    expect(await two.read()).toBeNull()
    expect((await one.read())?.text).toBe('one')
  })

  it('offers every copy in a browser without locks', async () => {
    const factory = new IDBFactory()
    await indexedDbRecovery('t', factory, undefined).write(copy('kept'))
    expect((await indexedDbRecovery('t', factory, undefined).read())?.text).toBe('kept')
  })
})

describe('indexedDbFormulas (section 8a, My formulas)', () => {
  const entry = (title: string, source = 'a = 2 m') => ({ title, titleFormat: '', source, formats: '' })

  it('keeps the list beside the recovery copy, across a new connection', async () => {
    const factory = new IDBFactory()
    await indexedDbRecovery('t', factory).write(copy('kept'))
    const store = indexedDbFormulas('t', factory)

    expect(await store.list()).toEqual([])
    expect(await store.save(entry('Bolt preload'))).toEqual({ ok: true })
    expect(await store.save(entry('Pump head'))).toEqual({ ok: true })

    expect(await indexedDbFormulas('t', factory).list()).toEqual([entry('Bolt preload'), entry('Pump head')])
    expect(await indexedDbRecovery('t', factory).read()).toEqual(copy('kept'))
  })

  it('replaces an entry in its place', async () => {
    const store = indexedDbFormulas('t', new IDBFactory())
    await store.save(entry('Bolt preload'))
    await store.save(entry('Pump head'))

    await store.replace(entry('Bolt preload', 'F_b = 3 kN'))

    expect((await store.list()).map(({ title, source }) => [title, source])).toEqual([
      ['Bolt preload', 'F_b = 3 kN'],
      ['Pump head', 'a = 2 m'],
    ])
  })

  it('opens a database from before 0.12.0 with its recovery copy kept', async () => {
    const factory = new IDBFactory()
    await new Promise<void>((resolve, reject) => {
      const request = factory.open('t', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('recovery')
      request.onsuccess = () => {
        const db = request.result
        const transaction = db.transaction('recovery', 'readwrite')
        transaction.objectStore('recovery').put(copy('old'), 'current')
        transaction.oncomplete = () => {
          db.close()
          resolve()
        }
      }
      request.onerror = () => reject(request.error)
    })

    expect(await indexedDbRecovery('t', factory).read()).toEqual(copy('old'))
    expect(await indexedDbFormulas('t', factory).list()).toEqual([])
  })
})
