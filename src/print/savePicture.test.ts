import { afterEach, describe, expect, it, vi } from 'vitest'
import { pictureName, savePictureWith, type SavePicture } from './savePicture.ts'
import { showLanguage } from '../text/words.ts'

/**
 * Export…'s Save… (docs/spec-v1.md section 11a, Copy and Save…; section 13, Export): the picture's
 * name, and the notice after a home's save. The web's port is in `src/file/fileAccess.test.ts`, the
 * vault's in `plugin/test/export.test.ts`, the whole app's Save… in `ExportChooser.excalidraw.test.tsx`.
 */

const png = () => new Blob(['png'], { type: 'image/png' })

afterEach(() => showLanguage('en'))

describe('pictureName (section 11a, Copy and Save…)', () => {
  it('is the sheet’s name with .png, a plain drawing’s too', () => {
    expect(pictureName('pump-sizing.excalimathpad')).toBe('pump-sizing.png')
    expect(pictureName('plan.excalidraw')).toBe('plan.png')
    expect(pictureName('rev.2 pump.excalimathpad')).toBe('rev.2 pump.png')
  })

  it('is Untitled.png for an untitled sheet, in the language shown when it is asked', () => {
    expect(pictureName(null)).toBe('Untitled.png')
    showLanguage('pt-BR')
    expect(pictureName(null)).toBe('Sem título.png')
  })
})

describe('savePictureWith', () => {
  it('hands the home the PNG under its name, and tells the path a vault wrote', async () => {
    const picture = png()
    const save = vi.fn<SavePicture>(async () => 'Attachments/pump-sizing 1.png')
    const tell = vi.fn()

    await savePictureWith(save, Promise.resolve(picture), 'pump-sizing.png', tell)

    expect(save).toHaveBeenCalledExactlyOnceWith(picture, 'pump-sizing.png')
    expect(tell.mock.calls).toEqual([['Saved Attachments/pump-sizing 1.png']])
  })

  it('tells nothing when the home has nothing to say: the web’s picker, a download, a cancel', async () => {
    const tell = vi.fn()
    await savePictureWith(async () => null, Promise.resolve(png()), 'pump-sizing.png', tell)
    expect(tell).not.toHaveBeenCalled()
  })

  it('asks nothing of the home when the picture couldn’t be made, and says nothing was saved', async () => {
    const save = vi.fn<SavePicture>(async () => null)
    const tell = vi.fn()

    await savePictureWith(save, Promise.reject(new Error('no canvas')), 'pump-sizing.png', tell)

    expect(save).not.toHaveBeenCalled()
    expect(tell.mock.calls).toEqual([["The picture couldn't be made, so nothing was saved."]])
  })

  it('tells a failed write with the name and its reason, in the language shown', async () => {
    const tell = vi.fn()
    await savePictureWith(
      async () => {
        throw new Error('Disk full.')
      },
      Promise.resolve(png()),
      'pump-sizing.png',
      tell,
    )
    showLanguage('pt-BR')
    await savePictureWith(
      async () => {
        throw new DOMException('The request is not allowed', 'NotAllowedError')
      },
      Promise.resolve(png()),
      'bomba.png',
      tell,
    )

    expect(tell.mock.calls).toEqual([
      ["Couldn't save pump-sizing.png: Disk full"],
      ['Não foi possível salvar bomba.png: The request is not allowed'],
    ])
  })
})
