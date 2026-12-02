import type { SheetLanguage } from './words.ts'

/**
 * The app's own grouped numbers (docs/spec-v1.md section 5, Separators, and section 8, Language;
 * section 14, 0.6.0): `10,000` in English and `10 000` in Português, with a narrow no-break space
 * (U+202F), in a limit's message and on a plot's ticks. A result never groups its thousands, in
 * either language, and `.` stays the decimal mark in both.
 */
export const GROUP_SEPARATOR: Readonly<Record<SheetLanguage, string>> = { en: ',', 'pt-BR': ' ' }

/** A whole number with its thousands grouped: `groupedNumber(10000, 'pt-BR')` is `10 000`. */
export function groupedNumber(n: number, language: SheetLanguage): string {
  return regroup(String(n), language)
}

/**
 * A number already written with English grouping (`toLocaleString('en-US')`'s `12,500.5`), its
 * thousands separator made the language's. Only the digits before a decimal mark are grouped.
 */
export function regroup(text: string, language: SheetLanguage): string {
  const [whole, ...rest] = text.replaceAll(',', '').split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, GROUP_SEPARATOR[language])
  return [grouped, ...rest].join('.')
}

/** The decimal mark of a size in the app's own words: `8.2 MB` in English, `8,2 MB` in Português. */
export const SIZE_DECIMAL: Readonly<Record<SheetLanguage, string>> = { en: '.', 'pt-BR': ',' }

/**
 * A file's size (docs/spec-v1.md section 13, Math assistant: Attachments): in MB with one
 * decimal, and in kB below 0.1 MB, with the decimal mark of the language. A megabyte is
 * 1,000,000 bytes and a kilobyte 1,000, as the caps are written. Both round up, so a file over
 * a cap never reads as the cap itself (5,000,001 bytes is `5.1 MB`, never `5.0 MB`).
 */
export function fileSize(bytes: number, language: SheetLanguage): string {
  const size = Math.max(0, bytes)
  if (size < 100_000) return `${Math.ceil(size / 1_000)} kB`
  const tenths = Math.ceil(size / 100_000)
  return `${regroup(String(Math.floor(tenths / 10)), language)}${SIZE_DECIMAL[language]}${tenths % 10} MB`
}

/** A cap, which is a whole number of megabytes: `5 MB`. */
export const megabytes = (bytes: number) => `${Math.round(bytes / 1_000_000)} MB`

/** Names in a sentence, with no serial comma: `a`, `a and b`, `a, b and c` (`and` is the language's word). */
export function listOf(names: readonly string[], and: string): string {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} ${and} ${names.at(-1)}`
}
