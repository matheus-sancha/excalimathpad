import { describe, expect, it } from 'vitest'
import { keepsAll, keptElements, keptFiles } from './keptContent.ts'

const picture = { id: 'a', mimeType: 'image/png', dataURL: 'data:image/png;base64,AAAA', created: 1 }

describe('what a sheet keeps (spec section 7)', () => {
  it('keeps every drawing, an embed and a picture, and leaves out an element that is a page of its own', () => {
    const drawings = ['rectangle', 'diamond', 'ellipse', 'text', 'line', 'arrow', 'freedraw', 'image', 'frame', 'magicframe', 'embeddable', 'stickynote'].map(
      (type) => ({ type }),
    )
    expect(keptElements(drawings)).toEqual(drawings)
    expect(keptElements([drawings[0], { type: 'iframe' }, drawings[1]])).toEqual([drawings[0], drawings[1]])
  })

  it('leaves out what is not an element', () => {
    expect(keptElements([null, 'text', { type: 'text' }])).toEqual([{ type: 'text' }])
  })

  it.each([
    'data:image/svg+xml;base64,AAAA',
    // Other apps write these, and a browser shows the picture: it tells one by its data.
    'data:application/octet-stream;base64,AAAA',
    'data:;base64,AAAA',
    'data:,AAAA',
    'DATA:IMAGE/PNG;base64,AAAA',
    ' data:image/png;base64,AAAA',
    '\n\u0001data:image/png;base64,AAAA',
  ])('keeps a picture whose data is in the file: %s', (dataURL) => {
    const files = { a: picture, b: { ...picture, id: 'b', dataURL } }
    expect(keptFiles(files)).toEqual(files)
  })

  it.each([
    'https://example.com/a.png',
    'http://example.com/a.png',
    '//example.com/a.png',
    '/a.png',
    'a.png',
    'blob:https://example.com/1',
    'file:///a.png',
    'https://example.com/data:image/png;base64,AAAA',
    'metadata:image/png;base64,AAAA',
    // A no-break space, which a browser doesn't strip: it is the start of an address.
    '\u00a0data:image/png;base64,AAAA',
    '',
    7,
    null,
    undefined,
  ])('leaves out a picture that is only an address, or not one: %s', (dataURL) => {
    expect(keptFiles({ a: picture, b: { ...picture, id: 'b', dataURL } })).toEqual({ a: picture })
  })

  it('reads files that are missing or damaged as none', () => {
    for (const files of [undefined, null, 'files', 7]) expect(keptFiles(files)).toEqual({})
    expect(keptFiles({ a: null, b: 'x' })).toEqual({})
  })

  it('says whether everything is kept', () => {
    expect(keepsAll([{ type: 'text' }], { a: picture })).toBe(true)
    expect(keepsAll([{ type: 'text' }])).toBe(true)
    expect(keepsAll([{ type: 'iframe' }])).toBe(false)
    expect(keepsAll([], { a: { ...picture, dataURL: 'https://example.com/a.png' } })).toBe(false)
  })
})
