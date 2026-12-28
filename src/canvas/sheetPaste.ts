import type { ClipboardData } from '@excalidraw/excalidraw/clipboard'
import { isKeptElement, isKeptFile, keptElements, keptFiles } from './keptContent.ts'

/**
 * What a paste on the canvas brings in (docs/spec-v1.md section 7, What a sheet keeps; section
 * 12a, Data protection): Excalidraw's `onPaste` hands over what it read, and `keepPasted` leaves
 * in it only what a sheet keeps.
 *
 * A copied piece of a web page names its pictures by their addresses, and Excalidraw would load
 * each and leave the text out. Here the text is pasted and the pictures are left out, in both
 * homes, so a paste makes no request. A picture copied by itself arrives with its data, as a
 * file, and is pasted as before.
 */

/** What the clipboard held besides what `onPaste` is handed. */
interface Copied {
  /** A picture's data, which Excalidraw then pastes in place of the page's piece. */
  file: boolean
  text: string
}

/**
 * By the event's clipboard, which the pop-out bridge's copy of the event shares
 * (`popoutBridge.ts`). Excalidraw reads the clipboard in steps, and a browser empties it once the
 * event has been heard, so by `onPaste` it can't be read any more.
 */
const copied = new WeakMap<DataTransfer, Copied>()

const copiedIn = (clipboard: DataTransfer): Copied => ({
  file: clipboard.files.length > 0,
  text: clipboard.getData('text/plain'),
})

/** Notes what each paste under `root` holds, before Excalidraw hears it; returns the function that stops. */
export function notePastes(root: HTMLElement): () => void {
  const onPaste = ({ clipboardData }: ClipboardEvent) => {
    if (clipboardData) copied.set(clipboardData, copiedIn(clipboardData))
  }
  root.addEventListener('paste', onPaste, true)
  return () => root.removeEventListener('paste', onPaste, true)
}

/** Leaves in `data` only what a sheet keeps. Returns what was left out, which the user is told: a picture, another part, or nothing. */
export function keepPasted(data: ClipboardData, event: ClipboardEvent | null): 'picture' | 'part' | null {
  let leftOut: 'picture' | 'part' | null = null
  if (data.elements) {
    if (!data.elements.every(isKeptElement)) leftOut = 'part'
    data.elements = keptElements(data.elements)
  }
  if (data.files) {
    if (!Object.values(data.files).every(isKeptFile)) leftOut = 'picture'
    data.files = keptFiles(data.files)
  }
  if (data.mixedContent?.some(({ type }) => type === 'imageUrl')) {
    const texts = data.mixedContent.filter(({ type }) => type === 'text')
    const clipboard = event?.clipboardData
    // The context menu's Paste is an event Excalidraw makes and never dispatches: it can still be read.
    const { file, text } = (clipboard && (copied.get(clipboard) ?? copiedIn(clipboard))) || { file: false, text: '' }
    data.mixedContent = texts
    if (!file) {
      leftOut = 'picture'
      // As the page's text alone would be pasted: its plain text, in one piece.
      data.mixedContent = undefined
      data.text = text.trim() || texts.map(({ value }) => value).join('\n')
    }
  }
  return leftOut
}
