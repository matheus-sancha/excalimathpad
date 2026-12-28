import { describe, expect, it } from 'vitest'
import { keepPasted } from './sheetPaste.ts'
import { carrying, pasteEvent } from '../test/dataTransfer.ts'

/**
 * A paste that no listener heard first (docs/spec-v1.md section 7, What a sheet keeps): the
 * context menu's Paste, an event Excalidraw makes for itself. The others are
 * `keptContent.excalidraw.test.tsx`'s, on the real Excalidraw.
 */
const page = () => ({
  mixedContent: [
    { type: 'text' as const, value: 'One' },
    { type: 'imageUrl' as const, value: 'https://example.com/a.png' },
    { type: 'text' as const, value: 'Two' },
  ],
})

describe('the context menu’s Paste of a piece of a web page', () => {
  it('brings in the clipboard’s plain text', () => {
    const data = page()
    expect(keepPasted(data, pasteEvent(carrying({ 'text/plain': 'One, two' })) as ClipboardEvent)).toBe('picture')
    expect(data).toEqual({ mixedContent: undefined, text: 'One, two' })
  })

  it('brings in the page’s own text when the clipboard has no plain one', () => {
    const data = page()
    expect(keepPasted(data, null)).toBe('picture')
    expect(data).toEqual({ mixedContent: undefined, text: 'One\nTwo' })
  })

  it('leaves a copied picture to Excalidraw', () => {
    const data = page()
    const copied = carrying({}, [new File(['png'], 'image.png', { type: 'image/png' })])
    expect(keepPasted(data, pasteEvent(copied) as ClipboardEvent)).toBeNull()
    expect(data.mixedContent.map(({ type }) => type)).toEqual(['text', 'text'])
  })
})
