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
    'https://gist.github.com/a/abcdef',
  ])('%s: Excalidraw’s own list', (link) => {
    expect(validateEmbed(link)).toBeUndefined()
    expect(drawsEmbed(link)).toBe(true)
    expect(drawn(link)).toBe(true)
  })

  it.each([
    'https://x.com/a/status/1234567890',
    'https://twitter.com/a/status/1234567890',
    'https://www.reddit.com/r/a/comments/abc/def/',
    // Whatever the letters, and however the address is written.
    'HTTPS://X.COM/a/status/1234567890',
    'https://x.com/a/st&#38;#38;#97;tus/1234567890',
    'https://x.com/a',
    // Another site's address, which Excalidraw reads as a post.
    'https://stackblitz.com/x.com/a/status/1234567890',
    'https://stackblitz.com/x&#46;com/a/status/1234567890',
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
