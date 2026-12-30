import { normalizeLink } from '@excalidraw/excalidraw'
import { embeddableURLValidator, getEmbedLink } from '@excalidraw/element'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'

/**
 * Which of Excalidraw's embeds the web app draws (docs/spec-v1.md section 12a, Data protection): a
 * page of another site, on Excalidraw's own list, over `http` or `https`. X, Reddit and a gist are
 * left out: Excalidraw writes the page for those itself (`type: 'document'`), so it is no page of
 * another site. An embed that isn't drawn shows its address.
 *
 * `validateEmbed` is Excalidraw's `validateEmbeddable`, asked of a pasted or dropped address, of one
 * typed for an embed, and once for each embed on the sheet. Excalidraw keeps that last answer by the
 * element's id, whatever its address becomes and whichever sheet it is on. So a kept yes is asked
 * again at each drawing (`drawsEmbed`, in `SheetCanvas`'s `renderEmbeddable`), and a kept no is
 * forgotten once the embed's address is one that is drawn (`askEmbedsAgain`).
 */
const LEFT_OUT = ['x.com', 'twitter.com', 'reddit.com', 'gist.github.com']

/** Whether an embed of `link` is drawn. */
export function drawsEmbed(link: string): boolean {
  // Read as Excalidraw reads it when it draws.
  const address = normalizeLink(link)
  if (!/^https?:\/\//i.test(address)) return false
  const embed = getEmbedLink(address)
  if (!embed || embed.type === 'document') return false
  return embeddableURLValidator(embed.link, undefined) && !embeddableURLValidator(embed.link, LEFT_OUT)
}

/** `undefined` leaves the link to Excalidraw's own list. */
export function validateEmbed(link: string): boolean | undefined {
  return drawsEmbed(link) ? undefined : false
}

/** The answers Excalidraw keeps, by element id. Not public API: `keptContent.excalidraw.test.tsx` fails when they move. */
const keptAnswers = (api: ExcalidrawImperativeAPI) =>
  (api.selection as unknown as { app?: { embedsValidationStatus?: Map<string, boolean> } }).app?.embedsValidationStatus

/**
 * Has Excalidraw forget a kept no, and so ask again, wherever its answer would now be yes: after an
 * edit, an undo or another sheet. It is asked as Excalidraw asks, so the new answer stands. Returns
 * the function that stops.
 */
export function askEmbedsAgain(api: ExcalidrawImperativeAPI): () => void {
  return api.onChange((elements) => {
    const answers = keptAnswers(api)
    let ask = false
    for (const { type, id, link } of elements) {
      if (type === 'embeddable' && answers?.get(id) === false && embeddableURLValidator(link, validateEmbed)) ask = answers.delete(id)
    }
    // Excalidraw asks as it draws.
    if (ask) api.refresh()
  })
}
