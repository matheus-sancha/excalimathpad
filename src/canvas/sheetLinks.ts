import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'

/**
 * A link on an element, opened (docs/spec-v1.md section 8, Links on the sheet). Excalidraw offers
 * two places, the icon on the canvas and the popup's address, and both ask `onLinkOpen`; the app
 * answers every one of them itself:
 *
 * - a link to an element or a group of the sheet moves the view to it;
 * - `http:` and `https:` open in a new window, which gets no hold of the app's;
 * - anything else isn't opened, and the user is told. So the app's own window never goes away
 *   from the sheet.
 */
export type SheetLink = { to: 'element'; target: string } | { to: 'web'; address: string } | { to: 'nowhere' }

/** Where `link` leads, for a sheet that holds `elements`, in the app's own `page`. */
export function sheetLink(
  link: string,
  elements: readonly Pick<ExcalidrawElement, 'id' | 'groupIds'>[],
  page: Pick<Location, 'protocol' | 'host'>,
): SheetLink {
  let url: URL
  try {
    url = new URL(link)
  } catch {
    return { to: 'nowhere' }
  }
  // Excalidraw's Copy link to object: the page's own address with the element's or the group's id.
  const id = url.searchParams.get('element')
  if (id !== null) {
    // The id holds in the other home too, whose page has another address.
    if (elements.some((element) => element.id === id || element.groupIds.includes(id))) return { to: 'element', target: id }
    // Its element is gone: Excalidraw says so when given the whole link.
    if (url.protocol === page.protocol && url.host === page.host) return { to: 'element', target: link }
  }
  return url.protocol === 'http:' || url.protocol === 'https:' ? { to: 'web', address: url.href } : { to: 'nowhere' }
}

/** Opens `link`, from the canvas that fills `root`; `refused` tells the user that it isn't opened. */
export function openSheetLink(
  link: string,
  { api, root, refused }: { api: Pick<ExcalidrawImperativeAPI, 'getSceneElements' | 'setViewport'>; root: HTMLElement; refused: () => void },
): void {
  const found = sheetLink(link, api.getSceneElements(), window.location)
  if (found.to === 'element') api.setViewport({ target: found.target, fit: 'none', animation: true })
  else if (found.to === 'web') root.ownerDocument.defaultView?.open(found.address, '_blank', 'noopener,noreferrer')
  else refused()
}

/** The popup's address, Excalidraw's own `<a>`. */
const POPUP_LINK = '.excalidraw-hyperlinkContainer-link'

/** The popup's address pressed with the middle button, which Excalidraw leaves to the browser; returns the function that stops. */
export function takeMiddleClicks(root: HTMLElement, open: (link: string) => void): () => void {
  const onAuxClick = (event: MouseEvent) => {
    const address = event.button === 1 && (event.target as Element | null)?.closest?.(POPUP_LINK)
    if (!address) return
    event.preventDefault()
    open(address.getAttribute('href') ?? '')
  }
  root.addEventListener('auxclick', onAuxClick, true)
  return () => root.removeEventListener('auxclick', onAuxClick, true)
}
