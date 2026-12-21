import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyPicture } from './copyPicture.ts'
import { showLanguage } from '../text/words.ts'

/**
 * Export…'s Copy (docs/spec-v1.md section 11a, Copy and Save…; section 13, Export): one
 * `image/png` item on the given window's clipboard, written at once with the picture still a
 * promise, and the one notice that follows. The whole app's Copy is in `ExportChooser.excalidraw.test.tsx`.
 */

class Item {
  readonly items: Record<string, Promise<Blob>>
  constructor(items: Record<string, Promise<Blob>>) {
    this.items = items
  }
}

/** A window of its own, as a pop-out is: its own clipboard and its own `ClipboardItem`. */
const windowWith = (write: (items: Item[]) => Promise<void>) =>
  ({ navigator: { clipboard: { write } }, ClipboardItem: Item }) as unknown as Window

const png = () => new Blob(['png'], { type: 'image/png' })

afterEach(() => showLanguage('en'))

describe('copyPicture', () => {
  it('writes one image/png item at once, on that window’s clipboard, before the picture is made', async () => {
    const write = vi.fn((_items: Item[]) => Promise.resolve())
    let make!: (blob: Blob) => void
    const picture = new Promise<Blob>((resolve) => (make = resolve))
    const told: string[] = []

    const done = copyPicture(windowWith(write), picture, (message) => told.push(message))

    expect(write).toHaveBeenCalledOnce()
    const [items] = write.mock.calls[0]
    expect(items).toHaveLength(1)
    expect(items[0]).toBeInstanceOf(Item)
    expect(Object.keys(items[0].items)).toEqual(['image/png'])
    expect(items[0].items['image/png']).toBe(picture)
    make(png())
    await done
    expect(told).toEqual(['Picture copied.'])
  })

  it('tells the clipboard’s refusal with its reason, its full stop dropped', async () => {
    const told: string[] = []
    await copyPicture(
      windowWith(() => Promise.reject(new DOMException('Document is not focused.', 'NotAllowedError'))),
      Promise.resolve(png()),
      (message) => told.push(message),
    )
    expect(told).toEqual(["Couldn't copy the picture: Document is not focused"])
  })

  it('tells that nothing was copied when the picture couldn’t be made, whatever the clipboard said', async () => {
    const told: string[] = []
    const failed = Promise.reject(new Error('No canvas of 0 × 0 px'))
    await copyPicture(windowWith((items) => items[0].items['image/png'].then(() => {})), failed, (message) => told.push(message))
    expect(told).toEqual(["The picture couldn't be made, so nothing was copied."])
  })

  it('tells the reason where the window has no clipboard to write a picture to', async () => {
    const told: string[] = []
    await copyPicture({ navigator: {} } as Window, Promise.resolve(png()), (message) => told.push(message))
    expect(told).toEqual(["Couldn't copy the picture: this window can't write a picture to the clipboard"])
  })

  it('words its notices in the language shown', async () => {
    showLanguage('pt-BR')
    const told: string[] = []
    await copyPicture(windowWith(() => Promise.resolve()), Promise.resolve(png()), (message) => told.push(message))
    await copyPicture(windowWith(() => Promise.reject(new Error('Negado.'))), Promise.resolve(png()), (message) => told.push(message))
    await copyPicture(windowWith(() => Promise.reject(new Error('x'))), Promise.reject(new Error('y')), (message) => told.push(message))
    await copyPicture({ navigator: {} } as Window, Promise.resolve(png()), (message) => told.push(message))
    expect(told).toEqual([
      'Imagem copiada.',
      'Não foi possível copiar a imagem: Negado',
      'Não foi possível gerar a imagem, então nada foi copiado.',
      'Não foi possível copiar a imagem: esta janela não pode gravar uma imagem na área de transferência',
    ])
  })
})
