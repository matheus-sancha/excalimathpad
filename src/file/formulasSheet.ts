import { serializeAsJSON } from '@excalidraw/excalidraw'
import { estimatedHeight } from '../canvas/insertElements.ts'
import { ownEntriesScene } from '../canvas/ownDrawings.ts'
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
