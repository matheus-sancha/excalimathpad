import { afterEach, describe, expect, it, vi } from 'vitest'
import { browserFileAccess, browserLaunchedFiles, browserPictureSave, fingerprint } from './fileAccess.ts'
import { showLanguage } from '../text/words.ts'

/**
 * The browser's file access (docs/spec-v1.md section 7): a download where there is no Save picker,
 * the files Windows opens the installed app with, and a picture's Save… (section 11a) through the
 * Save picker or a download.
 */

afterEach(() => {
  vi.restoreAllMocks()
  showLanguage('en')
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

describe('a save writes over only the file as it was read (section 7, Saving; #571)', () => {
  /** Chrome's file access, and a file on disk with what is written to it. */
  function onDisk(text: string | null) {
    const file = { text }
    const handle = {
      kind: 'file' as const,
      name: 'pump.excalimathpad',
      queryPermission: vi.fn(async () => 'granted'),
      getFile: async () => {
        if (file.text === null) throw new DOMException('gone', 'NotFoundError')
        return new File([file.text], 'pump.excalimathpad')
      },
      createWritable: async () => ({ write: async (data: string) => void (file.text = data), close: async () => {} }),
    }
    const files = browserFileAccess({ showOpenFilePicker: vi.fn(), showSaveFilePicker: vi.fn() } as unknown as Window)
    return { file, handle, files }
  }

  it('writes the file it read, and leaves one that has changed since', async () => {
    const { file, handle, files } = onDisk('as read')
    expect(await files.save(handle, 'mine', fingerprint('as read'))).toBe(true)
    expect(file.text).toBe('mine')

    file.text = 'by another program'
    expect(await files.save(handle, 'mine again', fingerprint('mine'))).toBe(false)
    expect(file.text).toBe('by another program')
    expect(await files.save(handle, 'mine again', null)).toBe(true)
    expect(file.text).toBe('mine again')
  })

  it('writes a file that is gone again', async () => {
    const { file, handle, files } = onDisk(null)
    expect(await files.save(handle, 'mine', fingerprint('as read'))).toBe(true)
    expect(file.text).toBe('mine')
  })

  it('tells apart texts that differ in one place, or only in length', () => {
    const texts = ['', 'a', 'b', 'ab', 'ba', 'a = 1', 'a = 2', 'a'.repeat(1000), 'a'.repeat(1001)]
    expect(new Set(texts.map(fingerprint)).size).toBe(texts.length)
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

/**
 * The web's Save… for a picture (section 11a, Copy and Save…; section 14, 0.14.0: Export): Chrome's
 * and Edge's Save picker, faked, with its own `id` and the PNG type, or a download where there is none.
 */
describe('a picture’s Save…', () => {
  /** A window with the File System Access API: its pickers, and the file a Save picker gives. */
  function withPicker(answer: 'file' | 'cancel' | { refusal: unknown } = 'file') {
    const written: unknown[] = []
    const showSaveFilePicker = vi.fn(async (_options: object) => {
      if (answer === 'cancel') throw new DOMException('The user aborted a request.', 'AbortError')
      if (typeof answer === 'object') throw answer.refusal
      return {
        kind: 'file',
        name: 'chosen.png',
        createWritable: async () => ({
          write: async (data: unknown) => void written.push(data),
          close: async () => void written.push('closed'),
        }),
      }
    })
    const target = { document, showOpenFilePicker: vi.fn(), showSaveFilePicker } as unknown as Window
    return { target, showSaveFilePicker, written }
  }
  const png = () => new Blob(['png'], { type: 'image/png' })

  it('opens the Save picker with the suggested name, its own id and the PNG type, and writes the PNG', async () => {
    const { target, showSaveFilePicker, written } = withPicker()
    const picture = png()

    await expect(browserPictureSave(target)(picture, 'pump-sizing.png')).resolves.toBeNull()

    expect(showSaveFilePicker).toHaveBeenCalledExactlyOnceWith({
      types: [{ description: 'PNG picture', accept: { 'image/png': ['.png'] } }],
      suggestedName: 'pump-sizing.png',
      id: 'picture',
    })
    expect(written).toEqual([picture, 'closed'])
  })

  it('names the type and suggests the name in the language shown when it opens', async () => {
    const { target, showSaveFilePicker } = withPicker()
    const save = browserPictureSave(target)
    showLanguage('pt-BR')

    await save(png(), 'Sem título.png')

    expect(showSaveFilePicker.mock.calls[0][0]).toMatchObject({
      types: [{ description: 'Imagem PNG' }],
      suggestedName: 'Sem título.png',
      id: 'picture',
    })
  })

  it('takes a cancelled picker as no failure: nothing is written and nothing thrown', async () => {
    const { target, written } = withPicker('cancel')
    await expect(browserPictureSave(target)(png(), 'pump-sizing.png')).resolves.toBeNull()
    expect(written).toEqual([])
  })

  it('throws any other failure, with the browser’s reason', async () => {
    const { target } = withPicker({ refusal: new DOMException('Must be handling a user gesture', 'SecurityError') })
    await expect(browserPictureSave(target)(png(), 'pump-sizing.png')).rejects.toThrow('Must be handling a user gesture')
  })

  it('is a download under the same name where there is no picker', async () => {
    const clicked: { download: string; href: string }[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ download: this.download, href: this.href })
    })
    const made: Blob[] = []
    URL.createObjectURL = vi.fn((blob: Blob) => (made.push(blob), 'blob:picture'))
    URL.revokeObjectURL = vi.fn()
    const picture = png()

    // jsdom has no File System Access API, as Firefox, Safari and a phone's browser don't.
    await expect(browserPictureSave(window)(picture, 'plan.png')).resolves.toBeNull()

    expect(clicked).toEqual([{ download: 'plan.png', href: 'blob:picture' }])
    expect(made).toEqual([picture])
  })
})
