import type { BinaryFiles, LibraryItems } from '@excalidraw/excalidraw/types'

/**
 * What a sheet keeps of the content that comes into it (docs/spec-v1.md section 7, What a sheet
 * keeps): drawings and math, and the pictures whose data it holds. The one rule for every way
 * in: a file (`sceneFile.ts`), a paste (`sheetPaste.ts`), a drop (`sheetDrop.ts`), the library
 * (`SheetCanvas.tsx`) and My formulas (`ownDrawings.ts`, `src/file/formulaStore.ts`). Pure, and
 * free of Excalidraw, so each of them can ask it before Excalidraw sees the content.
 */

/**
 * Whether a sheet keeps `element`: anything but Excalidraw's `iframe`, a page of its own that
 * its AI items make, which the app turns off (section 12a, Data protection). An embed, a link to
 * a site, is another type (`embeddable`), and what it may load is `validateEmbeddable`'s.
 */
export function isKeptElement(element: unknown): boolean {
  return typeof element === 'object' && element !== null && (element as { type?: unknown }).type !== 'iframe'
}

/**
 * Whether a sheet keeps `file`, an entry of a scene's `files`: a picture's own data (a `data:`
 * address, whatever type it names, as a browser tells a picture by its data), never where it is.
 * Before the address, only what a browser strips there: spaces and control characters.
 */
export function isKeptFile(file: unknown): boolean {
  const dataURL = (file as { dataURL?: unknown } | null | undefined)?.dataURL
  return typeof dataURL === 'string' && /^[\0- ]*data:/i.test(dataURL)
}

/** The elements a sheet keeps, in their order. */
export function keptElements<T>(elements: readonly T[]): T[] {
  return elements.filter(isKeptElement)
}

/** The files a sheet keeps, of a scene's `files` as it was read; none when there are none. */
export function keptFiles(files: unknown): BinaryFiles {
  if (typeof files !== 'object' || files === null) return {}
  return Object.fromEntries(Object.entries(files).filter(([, file]) => isKeptFile(file)))
}

/** Whether a sheet keeps every one of these elements and files. */
export function keepsAll(elements: readonly unknown[], files?: unknown): boolean {
  return elements.every(isKeptElement) && Object.values(files ?? {}).every(isKeptFile)
}

/** The library with only what a sheet keeps, an item left with nothing taken out; null when it holds nothing else already. */
export function keptLibrary(items: LibraryItems): LibraryItems | null {
  if (items.every(({ elements }) => keepsAll(elements))) return null
  return items.map((item) => ({ ...item, elements: keptElements(item.elements) })).filter(({ elements }) => elements.length > 0)
}
