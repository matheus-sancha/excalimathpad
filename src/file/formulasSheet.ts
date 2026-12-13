import { serializeAsJSON } from '@excalidraw/excalidraw'
import { estimatedHeight } from '../canvas/insertElements.ts'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { isMathAnchor } from '../canvas/mathAnchor.ts'
import { groupedDrawings, ownEntriesScene } from '../canvas/ownDrawings.ts'
import type { Words } from '../text/en.ts'
import type { OwnFormula } from './formulaStore.ts'
import { DEFAULT_SETTINGS, writeSheet } from './sheetFormat.ts'

/**
 * My formulas as an ordinary sheet (docs/spec-v1.md section 8a, My formulas, Save as sheet…,
 * #389): one titled math element per entry with its grouped drawings, laid out so none
 * overlaps another (`ownEntriesScene`), at format 1's current version with default settings.
 * `name` is the file's name without its extension, in the language shown (`text`):
 * `My formulas`, `Minhas fórmulas`. Each home writes it its own way: the web's Save picker or a
 * download, a vault's New sheet route. Pure but for the elements' fresh ids.
 */
export function formulasSheet(entries: readonly OwnFormula[], text: Words): { name: string; text: string } {
  const elements = ownEntriesScene(entries, (entry) => estimatedHeight({ source: entry.source, formats: entry.formats, title: entry.title }))
  return { name: text.panel.formulas.sheetName, text: writeSheet(serializeAsJSON(elements, {}, {}, 'local'), DEFAULT_SETTINGS) }
}

/**
 * A titled math element as an own entry (section 8a, My formulas): its title, title format,
 * lines and stored formats as its `customData` holds them, and the drawings grouped with it;
 * `'image'` when that group holds an image; null for anything else, or an element with no title.
 */
export function ownFormulaOf(element: ExcalidrawElement | undefined, scene: readonly ExcalidrawElement[]): OwnFormula | 'image' | null {
  if (!element || !isMathAnchor(element)) return null
  const { title, titleFormat, source, formats } = element.customData ?? {}
  if (typeof title !== 'string' || title.trim() === '') return null
  // Its group's drawings go with it; a group that holds an image is refused (#388).
  const drawings = groupedDrawings(element, scene)
  if (drawings === 'image') return 'image'
  return {
    title,
    titleFormat: typeof titleFormat === 'string' ? titleFormat : '',
    source: typeof source === 'string' ? source : '',
    formats: typeof formats === 'string' ? formats : '',
    ...(drawings.length > 0 ? { drawings } : {}),
  }
}

/**
 * The open sheet's formulas for Add this sheet's formulas (section 8a, My formulas, #390): every
 * titled math element in the scene's order, as Save would save it, and the titles of those
 * skipped because their group holds an image.
 */
export function sheetFormulas(scene: readonly ExcalidrawElement[]): { incoming: OwnFormula[]; skipped: string[] } {
  const incoming: OwnFormula[] = []
  const skipped: string[] = []
  for (const element of scene) {
    const own = ownFormulaOf(element, scene)
    if (own === 'image') skipped.push(String(element.customData?.title))
    else if (own) incoming.push(own)
  }
  return { incoming, skipped }
}
