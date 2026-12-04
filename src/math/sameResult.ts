import type { SheetLine } from './evaluate.ts'
import type { EngineMessage } from './messages.ts'

/**
 * Whether two runs of one line show the same (docs/spec-v1.md section 14, 0.5.0): the same kind
 * of result, and the same shown value, error or list; for a table or a plot, the same cells or
 * points. It is "changes a result" for both callers that run the sheet twice: a rename's form and
 * offer (`rename.ts`, section 4), and a proposal's line change, run as if applied (section 14,
 * 0.9.0: the rename form's comparison, not written twice; `src/assistant/check.ts`).
 *
 * `names` are made one: a rename passes its old and new name, so an error that names the renamed
 * name is the same error under either name, wherever in the line a syntax error stands. A line
 * change passes none.
 */
export function sameResult(names: readonly string[] = []): (a: SheetLine, b: SheetLine) => boolean {
  // Written with no lookbehind, which Obsidian's lint keeps out of the plugin's code (section 12a).
  const either = names.length === 0 ? null : new RegExp(`(^|[^\\w$])(?:${names.map(escapeRegExp).join('|')})(?![\\w$])`, 'g')
  // A message compares by its code and arguments, the names in them made one.
  // A syntax error counts its characters, which a longer name moves: math.js's `(char 12)`.
  const worded = (message: EngineMessage | null) => {
    if (message === null) return null
    const text = JSON.stringify(message)
    return (either ? text.replace(either, '$1\u0000') : text).replace(/ \(char \d+\)/g, '')
  }
  const shown = ({ result, table, plot }: SheetLine) =>
    JSON.stringify({
      result:
        result.kind === 'error'
          ? { kind: result.kind, message: worded(result.message) }
          : result.kind === 'list'
            ? { ...result, failed: worded(result.failed) }
            : result.kind === 'formula'
              ? // Section 9a: a formula compares as its text, its names made one.
                { kind: result.kind, text: either ? result.text.replace(either, '$1\u0000') : result.text }
              : result,
      table: table && {
        units: table.columns.map((column) => column.unit),
        rows: table.rows.map((row) => row.map((cell) => (cell.ok ? cell.text : { failed: worded(cell.message) }))),
      },
      plot: plot && {
        x: [plot.x.values, plot.x.unit, plot.x.domain],
        y: [plot.series.map((series) => series.values), plot.y.unit, plot.y.domain],
        marks: plot.marks.map((mark) => mark.x),
        failed: plot.failed.map((point) => [point.x, worded(point.message)]),
        dots: plot.dots.map((dot) => [dot.x, dot.y, dot.label]),
        circles: plot.circles.map((circle) => [circle.cx, circle.cy, circle.rx, circle.ry]),
        equal: plot.equal,
      },
    })
  return (a, b) => shown(a) === shown(b)
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
