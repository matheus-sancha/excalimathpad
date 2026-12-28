import { normalizeLink } from '@excalidraw/excalidraw'
import { embeddableURLValidator, getEmbedLink } from '@excalidraw/element'

/**
 * Which of Excalidraw's embeds the web app draws (docs/spec-v1.md section 12a, Data protection):
 * those of Excalidraw's own list, less X and Reddit. An embed is a page apart from the app's, and
 * Excalidraw draws a post from those two as part of it. An embed that isn't drawn shows its address.
 *
 * It is asked twice. `validateEmbed` is Excalidraw's `validateEmbeddable`, whose answer Excalidraw
 * keeps by the element's id, also when another sheet has an element with that id. So
 * `drawsEmbed` is asked again each time one is drawn (`SheetCanvas`'s `renderEmbeddable`).
 */
const LEFT_OUT = ['x.com', 'twitter.com', 'reddit.com']

/** Whether an embed of `link` is drawn. */
export function drawsEmbed(link: string): boolean {
  // Read as Excalidraw reads it when it draws.
  const address = normalizeLink(link)
  const embed = getEmbedLink(address)
  if (!embed) return false
  // A page Excalidraw writes itself, such as a gist's: drawn only when it is kept apart from the app.
  if (embed.type === 'document') return embeddableURLValidator(address, undefined) && !embed.sandbox?.allowSameOrigin
  return embeddableURLValidator(embed.link, undefined) && !embeddableURLValidator(embed.link, LEFT_OUT)
}

/** `undefined` leaves the link to Excalidraw's own list. */
export function validateEmbed(link: string): boolean | undefined {
  return drawsEmbed(link) ? undefined : false
}
