/**
 * The sheet file's own part: the `excalimathpad` block next to Excalidraw's
 * scene JSON (ADR 0004, docs/spec-v1.md section 7). Pure, and free of
 * Excalidraw: the scene half is `src/canvas/sceneFile.ts`.
 */

/**
 * The format this app writes. A file with a higher one is refused. Format 2
 * (M4e) keeps a line's format beside it, in the anchor's `customData.formats`.
 * Format 3 (the Excalidraw upgrade, 0.8.0, #270) is every sheet the upgraded
 * Excalidraw saves: it can hold elements an older build would drop (a sticky
 * note), so an older build refuses it instead (section 7, The file).
 */
export const FORMAT = 3

/** The file extension of a sheet, and what Save as suggests. */
export const SHEET_EXTENSION = '.excalimathpad'

import { commitFormat, lineFormats, storeFormats, TEXT_COLORS, type TextColor } from '../math/lineForm.ts'

export type UnitSystemName = 'si-prefixed' | 'si-base' | 'uscs'

export interface SheetSettings {
  units: {
    system: UnitSystemName
    /** Kind → unit. Non-empty makes the system Custom. */
    custom: Record<string, string>
  }
  /** Significant digits, 2 to 15. */
  digits: number
  /** The colour of every result's number and unit (section 4, Colours and rules, M4c). */
  resultColor: TextColor
  page: { size: 'A4' | 'Letter'; orientation: 'portrait' | 'landscape' }
}

export const DEFAULT_SETTINGS: SheetSettings = {
  units: { system: 'si-prefixed', custom: {} },
  digits: 4,
  resultColor: 'blue',
  page: { size: 'A4', orientation: 'portrait' },
}

/** The file as parsed JSON: Excalidraw's keys plus, maybe, our block. */
export type SheetData = Record<string, unknown>

/**
 * One step from format `n` to `n + 1`, at index `n - 1`. Pure: it gets the whole
 * file, so a step can change elements as well as the block, and returns it with
 * `excalimathpad.format` raised by one.
 */
export type Migration = (data: SheetData) => SheetData

/**
 * Format 1 to 2 (section 7, The file, M4e): each line's format clause moves out
 * of the text of its math element's `source` into `customData.formats`, one
 * entry per line, so every line reads as it did. The math and the note stay as
 * they were typed; an element whose lines hold no clause is left untouched.
 */
export const moveFormatsOut: Migration = (data) => ({
  ...data,
  elements: (data.elements as unknown[]).map((element) => {
    const customData = isRecord(element) ? element.customData : undefined
    if (!isRecord(element) || !isRecord(customData) || customData.kind !== 'math') return element
    const { source, formats } = customData
    if (typeof source !== 'string') return element
    const lines = source.split(/\r?\n/)
    const moved = lines.map((line, index) => commitFormat(line, lineFormats(typeof formats === 'string' ? formats : '', lines.length)[index]))
    if (moved.every(({ text }, index) => text === lines[index])) return element
    return {
      ...element,
      customData: {
        ...customData,
        source: moved.map(({ text }) => text).join('\n'),
        formats: storeFormats(moved.map(({ stored }) => stored)),
      },
    }
  }),
  excalimathpad: { ...(data.excalimathpad as Record<string, unknown>), format: 2 },
})

/**
 * Format 2 to 3 (section 7, The file, from the Excalidraw upgrade): nothing in the
 * sheet changes. A sheet saved before the upgrade holds only what both Excalidraws
 * read, so it opens as it is, and the format rises so that its next save, which may
 * hold a sticky note, is refused by every build before the upgrade.
 */
export const raiseForTheUpgrade: Migration = (data) => ({
  ...data,
  excalimathpad: { ...(data.excalimathpad as Record<string, unknown>), format: 3 },
})

/** One step per format this app has left behind. */
export const MIGRATIONS: readonly Migration[] = [moveFormatsOut, raiseForTheUpgrade]

export type ReadSheet =
  /** `scene` is Excalidraw's part, ready for its `restore`. */
  | { kind: 'sheet'; scene: SheetData; settings: SheetSettings }
  | { kind: 'newer' }
  | { kind: 'not-a-sheet' }

/**
 * Reads a file's text. Never throws: anything that isn't a sheet or an
 * Excalidraw drawing is `not-a-sheet`, one too damaged to restore included, and a
 * format above `FORMAT` is `newer`.
 * A drawing with no block opens as format 1 with default settings.
 */
export function readSheet(
  text: string,
  migrations: readonly Migration[] = MIGRATIONS,
  current: number = FORMAT,
): ReadSheet {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { kind: 'not-a-sheet' }
  }
  if (!isRecord(data) || data.type !== 'excalidraw' || !isRestorable(data)) {
    return { kind: 'not-a-sheet' }
  }

  let sheet: SheetData = data
  const block = data.excalimathpad
  if (block === undefined) {
    sheet = { ...data, excalimathpad: { format: 1 } }
  } else if (!isRecord(block) || !isFormat(block.format)) {
    return { kind: 'not-a-sheet' }
  } else if (block.format > current) {
    return { kind: 'newer' }
  }

  for (let format = formatOf(sheet); format < current; format++) {
    const step = migrations[format - 1]
    if (!step) return { kind: 'not-a-sheet' }
    sheet = step(sheet)
  }

  const { excalimathpad, ...scene } = sheet
  const settings = isRecord(excalimathpad) ? excalimathpad.settings : undefined
  return { kind: 'sheet', scene, settings: readSettings(settings) }
}

/**
 * Whether Excalidraw's restore can read the scene. It mends or drops most of what is damaged,
 * and throws on the rest: checked here, before anything of the open sheet is replaced.
 */
function isRestorable({ elements, appState }: SheetData): boolean {
  return Array.isArray(elements) && elements.every(isElement) && isAppState(appState)
}

/** `name` is a frame's, which Excalidraw draws as it is. */
function isElement(value: unknown): boolean {
  return isRecord(value) && isListOrNone(value.boundElements) && isTextOrNone(value.name)
}

function isListOrNone(value: unknown): boolean {
  return value === undefined || value === null || (Array.isArray(value) && value.every(isRecord))
}

function isTextOrNone(value: unknown): boolean {
  return value === undefined || value === null || typeof value === 'string'
}

function isAppState(value: unknown): boolean {
  return value === undefined || value === null || (isRecord(value) && value.activeTool !== null)
}

/**
 * Adds the block to Excalidraw's own serialized scene. Keeps Excalidraw's keys
 * as they are, so a renamed file still opens as a drawing.
 */
export function writeSheet(sceneJson: string, settings: SheetSettings): string {
  const scene = JSON.parse(sceneJson) as SheetData
  return JSON.stringify(
    { ...scene, excalimathpad: { format: FORMAT, settings } },
    null,
    2,
  )
}

/** A setting missing from a file, or one this app can't read, takes its default. */
export function readSettings(value: unknown): SheetSettings {
  const settings = isRecord(value) ? value : {}
  const units = isRecord(settings.units) ? settings.units : {}
  const page = isRecord(settings.page) ? settings.page : {}
  const defaults = DEFAULT_SETTINGS
  return {
    units: {
      system: oneOf(units.system, ['si-prefixed', 'si-base', 'uscs'], defaults.units.system),
      custom: readCustom(units.custom),
    },
    digits:
      Number.isInteger(settings.digits) &&
      (settings.digits as number) >= 2 &&
      (settings.digits as number) <= 15
        ? (settings.digits as number)
        : defaults.digits,
    resultColor: oneOf(settings.resultColor, TEXT_COLORS, defaults.resultColor),
    page: {
      size: oneOf(page.size, ['A4', 'Letter'], defaults.page.size),
      orientation: oneOf(page.orientation, ['portrait', 'landscape'], defaults.page.orientation),
    },
  }
}

function readCustom(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  )
}

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback
}

function formatOf(data: SheetData): number {
  return (data.excalimathpad as { format: number }).format
}

function isFormat(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
