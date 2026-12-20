import { afterEach, describe, expect, it, vi } from 'vitest'
import { browserFileAccess, browserLaunchedFiles } from './fileAccess.ts'

/** The browser's file access where there is no Save picker (docs/spec-v1.md section 7): a download. */

afterEach(() => {
  vi.restoreAllMocks()
})

describe('with no Save picker', () => {
  it('Save as is a download named as suggested, My formulas’ Save as sheet… included (#389)', async () => {
    const clicked: { download: string; href: string }[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ download: this.download, href: this.href })
    })
    URL.createObjectURL = vi.fn(() => 'blob:sheet')
    URL.revokeObjectURL = vi.fn()
    // jsdom has no File System Access API, as Firefox and Safari don't.
    const files = browserFileAccess(window)

    expect(await files.saveAs('Minhas fórmulas.excalimathpad', '{}')).toEqual({ name: 'Minhas fórmulas.excalimathpad', handle: null })
    expect(clicked).toEqual([{ download: 'Minhas fórmulas.excalimathpad', href: 'blob:sheet' }])
  })
})

describe('the files Windows opens the installed app with (section 12, Opening files)', () => {
  it('is none without a launchQueue: a tab, another browser', () => {
    expect(browserLaunchedFiles({})).toBeUndefined()
  })

  it('reads the first launched file, keeping its handle', async () => {
    let consumer: ((params: { files?: readonly object[] }) => void) | null = null
    const target = { launchQueue: { setConsumer: (next: typeof consumer) => (consumer = next) } }
    const handle = (name: string, text: string) => ({ kind: 'file', name, getFile: async () => new File([text], name) })
    const first = handle('pump.excalimathpad', '{"a":1}')
    const opened: Array<() => Promise<unknown>> = []
    browserLaunchedFiles(target)!.onLaunch((pick) => opened.push(pick))

    consumer!({ files: [] })
    expect(opened).toHaveLength(0)
    consumer!({ files: [first, handle('other.excalimathpad', '{}')] })
    expect(opened).toHaveLength(1)
    await expect(opened[0]()).resolves.toEqual({ name: 'pump.excalimathpad', text: '{"a":1}', handle: first })
  })
})
