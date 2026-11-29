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
