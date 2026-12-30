import { loadLibraryFromBlob, loadSceneOrLibraryFromBlob, serializeAsJSON, serializeLibraryAsJSON } from '@excalidraw/excalidraw'
import { keepsAll, keptElements, keptFiles, keptLibrary } from './keptContent.ts'

/**
 * What a drop on the canvas brings in (docs/spec-v1.md section 7, What a sheet keeps). The app's
 * own file routes go by a file's name (`fileRoutes.ts`); Excalidraw goes by what a file holds, so
 * a picture that carries its scene (Excalidraw's Embed scene), or a drawing under any other name,
 * still comes in through Excalidraw's own drop. `keepDropped` holds such a drop back, reads what
 * it carries with Excalidraw's own readers, and drops it again in the same place with only what a
 * sheet keeps. A drop that carries nothing else arrives as it was.
 *
 * It is a React handler on the capture phase, on the box around Excalidraw: Excalidraw's is a
 * React prop too, and hears a drop on its dialogs, which are drawn elsewhere in the page.
 */

/** The type of library items dragged as text, and of a library file. */
const LIBRARY = 'application/vnd.excalidrawlib+json'

/** The types Excalidraw reads a scene from; it works the type out itself, so each is tried. */
const READ_AS = ['image/png', 'image/svg+xml', 'application/json']

/** The Math assistant's tab takes its own drops (`src/assistant/tabDrop.ts`): none reaches Excalidraw. */
const ASSISTANT_TAB = '.assistant-tab'

/** Drops made here, which go on to Excalidraw. */
const checked = new WeakSet<Event>()

/** What goes on of a file or a text, and whether something of it was left out. */
interface Kept<T> {
  kept: T
  leftOut: boolean
}

/** Holds `event` back when it carries a file or library items, and drops what a sheet keeps of it; `leftOut` tells the user when that isn't all. */
export function keepDropped(event: DragEvent, leftOut: () => void): void {
  const transfer = event.dataTransfer
  const target = event.target as Element | null
  const view = target?.ownerDocument.defaultView
  if (!transfer || !target || !view || checked.has(event) || target.closest(ASSISTANT_TAB)) return
  const files = Array.from(transfer.files)
  if (files.length === 0 && !transfer.getData(LIBRARY)) return
  event.preventDefault()
  event.stopPropagation()

  // Only during the event: the browser empties it afterwards.
  const texts = Array.from(transfer.types)
    .filter((type) => type !== 'Files')
    .map((type) => [type, transfer.getData(type)] as const)
  const { clientX, clientY, shiftKey, ctrlKey, altKey, metaKey } = event
  const keptTexts = Promise.all(texts.map(([type, text]) => keptText(type, text)))
  void Promise.all([keptTexts, Promise.all(files.map(keptFile))]).then(([texts, files]) => {
    // Its window's own, as the browser would make them: a sheet tab may be in a pop-out window.
    const carried = new view.DataTransfer()
    for (const { kept } of texts) carried.setData(...kept)
    for (const { kept } of files) carried.items.add(kept)
    const drop = new view.DragEvent('drop', {
      bubbles: true,
      cancelable: true,
      composed: true,
      dataTransfer: carried,
      clientX,
      clientY,
      shiftKey,
      ctrlKey,
      altKey,
      metaKey,
    })
    checked.add(drop)
    target.dispatchEvent(drop)
    if ([...texts, ...files].some((one) => one.leftOut)) leftOut()
  })
}

async function keptText(type: string, text: string): Promise<Kept<[type: string, text: string]>> {
  if (type !== LIBRARY) return { kept: [type, text], leftOut: false }
  const { kept, leftOut } = await keptContent(new Blob([text]), true)
  return { kept: [type, kept ?? text], leftOut }
}

async function keptFile(file: File): Promise<Kept<File>> {
  const saysDrawing = /\.excali\w+$/i.test(file.name) || file.type.startsWith('application/vnd.excalidraw')
  const { kept, leftOut } = await keptContent(file, saysDrawing)
  // No extension: the app's file routes would take it for a sheet to open.
  return { kept: kept === null ? file : new File([kept], 'drawing', { type: 'application/json' }), leftOut }
}

/** Goes on in place of a drawing or a library that can't be read, so Excalidraw says that it can't. */
const UNREADABLE: Kept<string> = { kept: '{}', leftOut: false }

/**
 * What a sheet keeps of the scene or the library `blob` holds, as its JSON; null when all of it
 * is kept, or `blob` holds neither. One that `saysDrawing` and can't be read, or that can't be
 * written again without what is left out, doesn't go on.
 */
async function keptContent(blob: Blob, saysDrawing: boolean): Promise<Kept<string | null>> {
  let wasRead = false
  for (const type of READ_AS) {
    const typed = new Blob([blob], { type })
    const read = await loadSceneOrLibraryFromBlob(typed, null, null).catch(() => null)
    if (!read) continue
    wasRead = true
    try {
      const kept = read.type === LIBRARY ? keptLibraryText(await loadLibraryFromBlob(typed)) : keptScene(read.data)
      if (kept !== null) return { kept, leftOut: true }
    } catch {
      return UNREADABLE
    }
  }
  return saysDrawing && !wasRead ? UNREADABLE : { kept: null, leftOut: false }
}

type Scene = Extract<Awaited<ReturnType<typeof loadSceneOrLibraryFromBlob>>, { type: 'application/vnd.excalidraw+json' }>['data']

function keptScene({ elements, appState, files }: Scene): string | null {
  return keepsAll(elements, files) ? null : serializeAsJSON(keptElements(elements), appState, keptFiles(files), 'local')
}

function keptLibraryText(items: Awaited<ReturnType<typeof loadLibraryFromBlob>>): string | null {
  const kept = keptLibrary(items)
  return kept && serializeLibraryAsJSON(kept)
}
