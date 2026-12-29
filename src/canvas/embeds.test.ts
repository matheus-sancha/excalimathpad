import { embeddableURLValidator } from '@excalidraw/element'
import { describe, expect, it } from 'vitest'
import { drawsEmbed, validateEmbed } from './embeds.ts'

const drawn = (link: string) => embeddableURLValidator(link, validateEmbed)

describe('the embeds the web app draws (section 12a, Data protection)', () => {
  it.each([
    'https://www.youtube.com/watch?v=abcdefghijk',
    'https://vimeo.com/123456',
    'https://www.figma.com/file/abc/x',
    'https://stackblitz.com/edit/a?embed=1',
  ])('%s: Excalidraw’s own list', (link) => {
    expect(validateEmbed(link)).toBeUndefined()
    expect(drawsEmbed(link)).toBe(true)
    expect(drawn(link)).toBe(true)
  })

  it.each([
    'https://x.com/a/status/1234567890',
    'https://twitter.com/a/status/1234567890',
    'https://www.reddit.com/r/a/comments/abc/def/',
    'https://x.com/a',
    'https://gist.github.com/a/abcdef',
    'https://gist.github.com/a',
    'HTTPS://X.COM/a/status/1234567890',
    'https://x.com/a/status&#38;#47;1234567890',
    // Excalidraw writes a page for these too: the second has a slash as HTML writes it.
    'https://stackblitz.com/x.com/a/status/1234567890',
    'https://stackblitz.com/x.com/a/status&#47;1234567890',
    // A site on the list, not over the web.
    'ftp://stackblitz.com/edit/a',
    'file://www.figma.com/file/abc/x',
  ])('%s: left as a link', (link) => {
    expect(drawn(link)).toBe(false)
    expect(drawsEmbed(link)).toBe(false)
  })

  // `drawsEmbed` answers alone at each drawing, whatever Excalidraw remembers.
  it.each(['https://example.com/a', 'https://example.com/x.com/a/status/1234567890', '/web/', 'about:blank', ''])('%s: on no list', (link) => {
    expect(drawn(link)).toBe(false)
    expect(drawsEmbed(link)).toBe(false)
  })
})
