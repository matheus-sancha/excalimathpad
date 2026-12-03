/**
 * The one walk over a line's code that the line forms share (ADR 0005): each
 * character outside a string, with its bracket depth. Pure text, no math.js.
 *
 * Two quote rules, kept apart on purpose:
 * - `double`: only `"` opens a string. The line forms' own readers (range,
 *   solve, table, plot) use it.
 * - `code`: math.js's strings, `"` or `'`, but a `'` after a value is its
 *   transpose (`A'`), so it opens a string only where a value can't end. The
 *   comment, the format clause, the display unit and the one-statement check
 *   use it.
 * Inside a string, `\` escapes the next character.
 */
export type QuoteRule = 'double' | 'code'

/** What is left open when the walk ends: the string's quote, and whether its last `\` escaped nothing. */
export interface ScanEnd {
  open: string | null
  escaped: boolean
}

/**
 * Calls `visit` with each character outside a string, from `from`, and the
 * bracket depth before it: a bracket counts once it has been visited, so an
 * opening one is seen at the depth outside it and a closing one at the depth
 * inside. Quote characters that open or close a string aren't visited.
 * `visit` returns true to stop the walk there.
 */
export function scanCode(
  text: string,
  rule: QuoteRule,
  visit: (char: string, index: number, depth: number) => boolean | void,
  from = 0,
): ScanEnd {
  let depth = 0
  let open: string | null = null
  let escaped = false
  for (let i = from; i < text.length; i++) {
    const char = text[i]
    if (open !== null) {
      if (char === '\\') escaped = ++i >= text.length
      else if (char === open) open = null
      continue
    }
    if (char === '"' || (rule === 'code' && char === "'" && !endsValue(text, i))) {
      open = char
      continue
    }
    if (visit(char, i, depth) === true) break
    if ('([{'.includes(char)) depth++
    else if (')]}'.includes(char)) depth--
  }
  return { open, escaped }
}

/** True when the text before `index` ends a value: a name, number, `)`, `]` or `'`. */
function endsValue(line: string, index: number): boolean {
  const before = line.slice(0, index).trimEnd()
  return /[\w)\]'.]$/.test(before)
}
