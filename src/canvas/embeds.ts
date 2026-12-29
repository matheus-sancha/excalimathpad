import { normalizeLink } from '@excalidraw/excalidraw'
import { embeddableURLValidator, getEmbedLink } from '@excalidraw/element'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'

/**
 * Which of Excalidraw's embeds the web app draws (docs/spec-v1.md section 12a, Data protection):
 * those of Excalidraw's own list, less X and Reddit. An embed is a page apart from the app's, and
 * Excalidraw draws a post from those two as part of it. An embed that isn't drawn shows its address.
 *
 * `validateEmbed` is Excalidraw's `validateEmbeddable`, asked of a pasted or dropped address, of one
 * typed for an embed, and once for each embed on the sheet. Excalidraw keeps that last answer by the
 * element's id, whatever its address becomes and whichever sheet it is on. So a kept yes is asked
 * again at each drawing (`drawsEmbed`, in `SheetCanvas`'s `renderEmbeddable`), and a kept no is
 * forgotten once the embed has another address (`askEmbedsAgain`).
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

/** The answers Excalidraw keeps, by element id. Not public API: `keptContent.excalidraw.test.tsx` fails when they move. */
const keptAnswers = (api: ExcalidrawImperativeAPI) =>
  (api.selection as unknown as { app?: { embedsValidationStatus?: Map<string, boolean> } }).app?.embedsValidationStatus

/** Has Excalidraw ask again about an embed it doesn't draw, once its address has changed: by an edit, an undo or another sheet. Returns the function that stops. */
export function askEmbedsAgain(api: ExcalidrawImperativeAPI): () => void {
  const addresses = new Map<string, string | null>()
  return api.onChange((elements) => {
    let ask = false
    for (const { type, id, link } of elements) {
      if (type !== 'embeddable' || addresses.get(id) === link) continue
      const answers = addresses.has(id) ? keptAnswers(api) : undefined
      addresses.set(id, link)
      if (answers?.get(id) === false) ask = answers.delete(id)
    }
    // Excalidraw asks as it draws.
    if (ask) api.refresh()
  })
}
