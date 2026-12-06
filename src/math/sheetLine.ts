import type { MathNode } from 'mathjs'
import type { UnitSlot } from './display.ts'
import type { CommentFormat, LineFormat } from './lineForm.ts'
import type { EngineMessage } from './messages.ts'
import type { SolveDetails } from './solve.ts'
import type { Kind } from './unitSystems.ts'

/*
 * What the engine gives back (section 4): one `SheetLine` per line of the
 * sheet, and the shapes inside it, for the overlay, the panel and the
 * assistant. Types only, and the one message a line reads when the app failed
 * on it. `evaluate.ts` re-exports all of it.
 */

export type { SolveDetails }

/** What a line reads when the app itself failed on it (section 13, Unexpected failures). */
export const UNEXPECTED_LINE: EngineMessage = { code: 'unexpectedLine' }

/** The outcome of evaluating one line of a math element. */
export type LineResult =
  | { kind: 'empty' }
  | { kind: 'value'; text: string }
  /**
   * `unexpected` is set when the app itself failed on the line (section 4,
   * Unexpected failures): the failure's raw text and its stack, under the
   * message `UNEXPECTED_LINE`. A sheet's own error has none.
   */
  | { kind: 'error'; message: EngineMessage; unexpected?: { text: string; stack: string } }
  /**
   * A list (section 10): its one-row summary, `30 values, 12.04 … 33.18 m`,
   * as a code worded where it shows (`listSummary`, `textCounts`, or a large
   * matrix's `matrixSize`; #292). `failed` is the line's problem when points
   * failed, `1 of 30 points failed. At Q_s = 0 L/s: …`; the other points keep
   * their values.
   */
  | { kind: 'list'; summary: EngineMessage; failed: EngineMessage | null }
  /**
   * A solved value's roots (section 9, Roots), when it found several: up to
   * five written out, `0.07996, 0.1491, 0.2369 L / mol`, else a summary with
   * the count, `13 roots, 0.5236 … 38.22`.
   */
  | { kind: 'roots'; written: true; text: string }
  | { kind: 'roots'; written: false; summary: EngineMessage }
  /**
   * A formula result (section 9a, Formula results): the line still holds a symbol with no value,
   * once the formulas above are substituted in, so it shows as one fraction. `tex` is the
   * fraction typeset, `text` the same as math.js text; `symbols` are the symbols with no value it
   * still holds, in reading order, so `first` is the one a message names.
   *
   * `unit` is the unit beside it (#401): the line's `in`, else the sheet's unit for its kind, the
   * unit its value will show in; null for a pure number. `unitKind` is the kind the unit check
   * found, `dimensionless` for a pure number, null off the kinds list or when the check's run had
   * no value (a stand-in out of a function's domain).
   *
   * `breaks` is where a formula on its own row can break into lines (#404), null when it has no
   * sum to break.
   */
  | {
      kind: 'formula'
      tex: string
      text: string
      node: MathNode
      symbols: readonly string[]
      first: string | null
      unit: string | null
      unitKind: Kind | 'dimensionless' | null
      breaks: FormulaBreaks | null
    }

/**
 * A formula's break points, typeset (section 9a, In the result cell and print): the terms of its
 * numerator's sum, or of the whole formula when it has no bar (`denominator` null), each without
 * its sign; `root` when one square root holds it all.
 */
export interface FormulaBreaks {
  root: boolean
  terms: readonly { minus: boolean; tex: string }[]
  denominator: string | null
}

/**
 * A line as the grid shows it (docs/spec-v1.md section 4), with its cells' TeX.
 * A blank line or a bare `#` is a spacer row; a comment line is one text cell,
 * in its format (M4d); a line that doesn't parse shows its raw source, its `#`
 * part included.
 */
export type TypesetLine =
  | { kind: 'blank' }
  | { kind: 'comment'; text: string; format: CommentFormat }
  | {
      kind: 'math'
      name: string | null
      expression: string
      note: string | null
      /** Bold, underline and highlight colour, for the whole row. */
      format: LineFormat
      /** A solve line's guess or a range's step (section 4), set small and grey after the expression. */
      aside?: string
    }
  | { kind: 'unparsed'; source: string }
  /**
   * A symbols line (section 9a, The symbols line): a comment line's geometry, typeset as math,
   * with no result cell, and its trailing note after it, grey.
   */
  | { kind: 'symbols'; tex: string; note: string | null; declared: readonly DeclaredSymbol[] }

/**
 * A symbol as its symbols line declares it (section 9a, #401): its unit as typed, null for a pure
 * number, and that unit's kind (`dimensionless` for none, null off the kinds list).
 */
export interface DeclaredSymbol {
  name: string
  unit: string | null
  kind: Kind | 'dimensionless' | null
}

/** One line of the sheet: what it computes and how it shows. */
export interface SheetLine {
  result: LineResult
  typeset: TypesetLine
  /**
   * The line's warnings (section 5, Warnings), as codes worded by section 13.
   * They never change the result, and an error line keeps them too.
   */
  warnings: readonly EngineMessage[]
  /**
   * What the line defines, for the Variables tab (section 8): each name with
   * its value in the sheet's system and Digits, even where the result cell
   * stays empty (a plain input), a function's parameters, or `error`; a symbols
   * line's symbols, and a formula line's formula (section 9a).
   */
  variables: readonly SheetVariable[]
  /**
   * The result's unit slot (section 5): the chosen unit as typed after `in`,
   * and what the list offers. Null where the line has no value to show a
   * unit for: a function, an error, a matrix, a string.
   */
  unitSlot: (UnitSlot & { chosen: string | null }) | null
  /**
   * How the solve behind the result went, for the hover (section 4, Solve
   * details): on a solve line's value, and on a line that is just one call to
   * a solve function. Null everywhere else. Never saved.
   */
  solveDetails: SolveDetails | null
  /**
   * A list result's hover (section 10): the first and last few points, each
   * with its index, `1: 12.04 m`, a gap marked `…`, one row each; a failed
   * point's row is its message. Null on any other line.
   */
  listPreview: readonly PreviewRow[] | null
  /** A table line's table (section 10), drawn under the line. Null on any other line. */
  table: TableView | null
  /** A plot line's chart (section 10), drawn under the line. Null on any other line. */
  plot: PlotView | null
  /**
   * Whether each of the line's rules, in the order typed, is true for the
   * line's own row (section 3, A rule): on a list, at every point; never on a
   * table, whose own row keeps its plain format. Empty for a line with none.
   * The Format tab names the rule that sets a property (M4d).
   */
  ruleTruth: readonly boolean[]
  /** Each rule's live state, in the order typed, for the Rules list (section 4, M4d). */
  ruleStates: readonly RuleState[]
}

/**
 * A rule's live state (section 4, Rules list): true or false on a single
 * value, overridden when every property it sets is won by a true rule above,
 * how many points or rows it holds on a list or a table, or the warning that
 * skipped it.
 */
export type RuleState =
  | { kind: 'true' | 'false' | 'overridden' }
  | { kind: 'count'; count: number; of: number; unit: 'points' | 'rows' }
  | { kind: 'warning'; message: EngineMessage }

/** A table as the grid draws it: its columns, then every row, one cell per column. */
export interface TableView {
  columns: readonly TableColumn[]
  rows: readonly (readonly TableCell[])[]
  /** Each row's format from the line's rules (section 10, M4c), or null when no rule is true there. */
  rowFormats: readonly (LineFormat | null)[]
}

export interface TableColumn {
  /** The argument's expression, typeset. */
  header: string
  /** The column's unit as a result writes it (`L / s`); empty for plain numbers. */
  unit: string
  /** The header's unit slot: the column's chosen unit and the list it offers. Null for a column of plain numbers. */
  slot: (UnitSlot & { chosen: string | null }) | null
}

/**
 * A plot as the overlay draws it (section 10, Plots): plain numbers in each
 * axis's unit, null where a point failed, and its settings from the clauses.
 */
export interface PlotView {
  x: PlotAxis & { values: readonly (number | null)[] }
  y: PlotAxis
  series: readonly { name: string; tex: string; values: readonly (number | null)[] }[]
  /** `mark` clauses: a guide at x, a dot where it meets each curve, its label at the top. */
  marks: readonly { x: number; label: string }[]
  /** Points where a series failed: a red × on the x axis, with the message on hover. */
  failed: readonly { x: number; message: EngineMessage }[]
  /**
   * Labelled dots (M4e): `plot(x, y)` of two single values, then each `point`
   * clause, in the axes' units, each with its coordinates' label and its
   * legend row.
   */
  dots: readonly {
    x: number
    y: number
    label: string
    name: string
    tex: string
    /**
     * A plot of two single values' one dot (#292): its legend row names y against x, worded
     * where it shows (`against`, `againstTex`): each side as typed and its TeX. Its `name` and
     * `tex` are then empty. Null for a `point`, named by its own text.
     */
    against: { y: string; x: string; yTex: string; xTex: string } | null
  }[]
  /** Circles (M4e): the centre, and the radius along each axis, in the axes' units. */
  circles: readonly { cx: number; cy: number; rx: number; ry: number; name: string; tex: string }[]
  /**
   * Equal scales (M4e, from `equal` or a circle): how many of the y axis's
   * units make one of the x axis's (1 when they share a unit). Null without.
   */
  equal: number | null
  labelsDirect: boolean
  points: boolean
  width: number
  height: number
  title: string | null
}

export interface PlotAxis {
  /** The automatic title, `Q_s [L/s]`. */
  label: string
  /** The unit as a result writes it; empty for plain numbers. */
  unit: string
  log: boolean
  /** An axis range clause, in the axis's unit; null fits the data. */
  domain: readonly [number, number] | null
}

/** A cell: its number in the column's unit and the table's form, or a failed point's message. */
export type TableCell = { ok: true; text: string } | { ok: false; message: EngineMessage }

/** A row of a list's hover: its text, or a failed point's message (`3: failed: …`). */
export type PreviewRow = string | EngineMessage

export type SheetVariable =
  | { name: string; kind: 'value'; text: string }
  | { name: string; kind: 'function'; params: readonly string[]; solve: boolean }
  | { name: string; kind: 'error' }
  /** A list, by its summary (section 8). */
  | { name: string; kind: 'list'; summary: EngineMessage }
  /** A symbol, on its symbols line (section 9a, Everywhere else): its unit as declared, null for a pure number. */
  | { name: string; kind: 'symbol'; unit: string | null }
  /**
   * A formula (section 9a, Everywhere else): typeset as its result cell shows it, and as math.js
   * text, with the unit beside it; also where the cell stays empty, a formula that reads as its
   * own equation.
   */
  | { name: string; kind: 'formula'; tex: string; text: string; unit: string | null }

/** One math element's source, as the sheet sees it. */
export interface SheetBlock {
  id: string
  source: string
  /**
   * Each line's stored clause, as `customData.formats` holds them (section 7,
   * M4e): the engine reads a line's format from here, after any clause typed
   * in the line's text (ADR 0005, step 2).
   */
  formats?: string
}
