import {
  isAssignmentNode,
  isBlockNode,
  isConstantNode,
  isFunctionAssignmentNode,
  isOperatorNode,
  isParenthesisNode,
  isSymbolNode,
  type MathNode,
  type Unit,
} from 'mathjs'
import type { DisplayUnit } from './display.ts'
import { display, isEngineFunction, math, parse, parseSheet, solver } from './engine.ts'
import { thrownMessage } from './functions.ts'
import type { EngineMessage } from './messages.ts'
import {
  hasTopLevelSemicolon,
  NO_FORMAT,
  readLine,
  splitDisplayUnit,
  withFormat,
  type CommentFormat,
  type FormatRule,
  type LineFormat,
} from './lineForm.ts'
import { IF_FN } from './conditionals.ts'
import type { CompiledSolve, SolveParts } from './solve.ts'
import { readSolve } from './solveLine.ts'
import { readRange } from './rangeLine.ts'
import { readTable } from './tableLine.ts'
import { readCircle, readPair, readPlot, type PlotClause } from './plotLine.ts'
import { UNEXPECTED_LINE } from './sheetLine.ts'

/*
 * Reading a line (ADR 0005): its comment and format clause first, then its
 * line form, then math.js's parse of what is left, once, before anything is
 * evaluated. `evaluateSheet` and a rename read lines through here, so both
 * take a line the same way.
 */

/**
 * What every line with code carries beside its form (ADR 0005, steps 2 and 3):
 * its note, its format and rules, the clause's first problem, and its trailing
 * `in <unit>`.
 */
interface LineParts {
  note: string | null
  format: LineFormat
  rules: readonly FormatRule[]
  formatError: EngineMessage | null
  /** The line's trailing `in <unit>`, read outside the sheet's scope, or null. */
  display: DisplayUnit | null
  /** That unit as typed. */
  displayText: string | null
}

/** A table's or a plot's argument: its expression parsed, and its own `in <unit>`. */
interface LineArg {
  node: MathNode
  display: DisplayUnit | null
  displayText: string | null
}

/**
 * A line of the sheet, parsed once before anything is evaluated. Exported for
 * a rename (`rename.ts`, section 14, 0.5.0), which reads a line's names from it.
 */
export type ParsedLine =
  /**
   * A blank line or a comment line: never evaluated, so its result is empty,
   * unless its clause has a problem, which is its error (section 3, M4d).
   */
  | { kind: 'blank'; comment: { text: string; format: CommentFormat } | null; formatError: EngineMessage | null }
  /** `defines` is a best guess from the raw text: the line did not parse. */
  | { kind: 'syntax-error'; message: EngineMessage; defines: readonly string[]; source: string }
  | (LineParts & {
      kind: 'parsed'
      node: MathNode
      defines: readonly string[]
      /** The unit names of a plain input, or null for any other line. */
      plainInputUnits: readonly string[] | null
    })
  /** A range line (section 10): `[name =] start .. end [step s]`. */
  | (LineParts & {
      kind: 'range'
      name: string | null
      start: MathNode
      end: MathNode
      step: MathNode | null
      defines: readonly string[]
      source: string
    })
  /** A table line (section 10): `table(arg, …)`, display only. */
  | (LineParts & { kind: 'table'; args: readonly LineArg[]; defines: readonly string[] })
  /** A plot line (section 10): `plot(x, y1, …)` and its clauses, display only. */
  | (LineParts & {
      kind: 'plot'
      args: readonly (LineArg & { text: string })[]
      clauses: readonly PlotClause[]
      /** The clauses' expressions, parsed: each mark, and each range's ends. */
      marks: readonly { node: MathNode; text: string }[]
      ranges: readonly { axis: 'x' | 'y'; start: MathNode; end: MathNode; text: string }[]
      /** Each `point` clause: its pair, null when the text isn't one (M4e). */
      points: readonly { pair: readonly [MathNode, MathNode] | null; text: string }[]
      /** Each `circle` clause: its centre (null for the origin) and radius (M4e). */
      circles: readonly { centre: readonly [MathNode, MathNode] | null; radius: MathNode; text: string }[]
      defines: readonly string[]
    })
  /**
   * A symbols line (section 9a, The symbols line): `symbols F, d` or `symbol F`. Each name is a
   * symbol from this line down, a name that stands for a quantity with no value yet.
   */
  | (LineParts & {
      kind: 'symbols'
      keyword: 'symbols' | 'symbol'
      names: readonly string[]
      /**
       * Each name's unit, from its `in <unit>` (#401), as typed, which sets only its kind; null for
       * a pure number. A unit that isn't one has no `unit`: the line's `unknownUnit`.
       */
      units: readonly ({ unit: Unit | null; text: string } | null)[]
      /** The first `in` whose target isn't a known unit: the line's error, its names still declared. */
      unknownUnit: string | null
      defines: readonly string[]
    })
  /** A solve line (section 9): it defines one name, a value or a solve function. */
  | (LineParts & {
      kind: 'solve'
      name: string
      params: readonly string[] | null
      parts: SolveParts
      solve: CompiledSolve
      defines: readonly string[]
    })

/**
 * A block's source split into lines, exactly as `evaluateSheet` splits it:
 * there is one result per element of this array.
 */
export function splitLines(source: string): string[] {
  return source.split(/\r?\n/)
}

/** A table's or a plot's argument: an unknown `in <unit>` stays math.js's own conversion. */
function readArg({ expression, displayUnit }: { expression: string; displayUnit: string | null }): LineArg {
  const target = displayUnit === null ? null : display.readTarget(displayUnit)
  return {
    node: parseSheet(target === null && displayUnit !== null ? `${expression} in ${displayUnit}` : expression),
    display: target,
    displayText: target === null ? null : displayUnit,
  }
}

/**
 * Reads the line's comment and format clause first (ADR 0005), then parses only
 * its code: a note or a format never reaches math.js, so neither changes a result.
 */
function parseLine(text: string): ParsedLine {
  const form = readLine(text)
  if (form.kind === 'blank') return { kind: 'blank', comment: null, formatError: null }
  if (form.kind === 'comment') {
    return { kind: 'blank', comment: { text: form.text, format: form.format }, formatError: form.formatError }
  }
  /** A line form whose parts didn't parse: it shows as its text and defines what it names. */
  const unparsed = (error: unknown, defines: readonly string[]): ParsedLine => ({
    kind: 'syntax-error',
    message: thrownMessage(error),
    defines,
    source: text,
  })
  // Section 9a: a symbols line, read after the comment and the format and before the display
  // unit, so an `in` on it belongs to the symbol before it.
  const declared = SYMBOLS_ON ? readSymbols(form.code) : null
  if (declared !== null) {
    const wrong = declared.names.find((name) => !isAssignableName(name))
    if (wrong !== undefined) {
      return { kind: 'syntax-error', message: { code: 'renameNotAName', name: wrong }, defines: [], source: text }
    }
    // Each `in` is read as a math line's is, so `L in in` is L in inches (section 9a).
    const targets = declared.units.map((unit) => (unit === null ? null : { text: unit, target: display.readTarget(unit) }))
    const unknown = targets.find((entry) => entry !== null && entry.target?.kind !== 'unit')
    // A trailing note draws after the declaration; a format clause, whatever it holds, is the
    // line's error (every word makes a new format, so one still `NO_FORMAT` had none).
    const formatted = form.format !== NO_FORMAT || form.rules.length > 0 || form.formatError !== null
    return {
      kind: 'symbols',
      keyword: declared.keyword,
      names: declared.names,
      units: targets.map((entry) =>
        entry === null ? null : { unit: entry.target?.kind === 'unit' ? entry.target.unit : null, text: entry.text },
      ),
      unknownUnit: unknown ? (unknown.target?.kind === 'unknown' ? unknown.target.name : unknown.text) : null,
      defines: declared.names,
      note: form.note,
      format: NO_FORMAT,
      rules: [],
      formatError: formatted ? { code: 'symbolsNoFormat' } : null,
      display: null,
      displayText: null,
    }
  }
  // A trailing `in <unit>` comes off only when its target is a pure unit
  // expression; otherwise the conversion stays math.js's own (ADR 0005).
  // Step 6, one statement: math.js would run `x1 = 5; y1 = x1 * 2` as a block,
  // both names reaching the lines below. Read first, so no line form hides it.
  if (hasTopLevelSemicolon(form.code)) {
    return { kind: 'syntax-error', message: { code: 'oneStatement' }, defines: statementNames(form.code), source: text }
  }
  const target = form.displayUnit === null ? null : display.readTarget(form.displayUnit)
  const line = target === null ? form.code : form.expression
  const common: LineParts = {
    note: form.note,
    format: form.format,
    rules: form.rules,
    formatError: form.formatError,
    display: target,
    displayText: target === null ? null : form.displayUnit,
  }
  const plotForm = readPlot(line)
  if (plotForm) {
    try {
      return {
        kind: 'plot',
        args: plotForm.args.map((arg) => ({ ...readArg(arg), text: arg.expression })),
        clauses: plotForm.clauses,
        marks: plotForm.clauses.flatMap((clause) =>
          clause.kind === 'mark' ? [{ node: parseSheet(clause.expression), text: clause.expression }] : [],
        ),
        ranges: plotForm.clauses.flatMap((clause) =>
          clause.kind === 'range'
            ? [{ axis: clause.axis, start: parseSheet(clause.start), end: parseSheet(clause.end), text: `${clause.start} .. ${clause.end}` }]
            : [],
        ),
        points: plotForm.clauses.flatMap((clause) => {
          if (clause.kind !== 'point') return []
          const pair = readPair(clause.expression)
          return [{ pair: pair && ([parseSheet(pair[0]), parseSheet(pair[1])] as const), text: clause.expression }]
        }),
        circles: plotForm.clauses.flatMap((clause) => {
          if (clause.kind !== 'circle') return []
          const { centre, radius } = readCircle(clause.expression)
          return [
            {
              centre: centre && ([parseSheet(centre[0]), parseSheet(centre[1])] as const),
              radius: parseSheet(radius),
              text: clause.expression,
            },
          ]
        }),
        defines: [],
        ...common,
      }
    } catch (error) {
      return unparsed(error, [])
    }
  }
  const tableForm = readTable(line)
  if (tableForm) {
    try {
      return { kind: 'table', args: tableForm.args.map(readArg), defines: [], ...common }
    } catch (error) {
      return unparsed(error, [])
    }
  }
  const range = readSolve(line) === null ? readRange(line) : null
  if (range) {
    const defines = range.name === null ? [] : [range.name]
    try {
      return {
        kind: 'range',
        name: range.name,
        start: parseSheet(range.start),
        end: parseSheet(range.end),
        step: range.step === null ? null : parseSheet(range.step),
        defines,
        ...common,
        source: line,
      }
    } catch (error) {
      return unparsed(error, defines)
    }
  }
  const solve = readSolve(line)
  if (solve?.kind === 'malformed') {
    return { kind: 'syntax-error', message: solve.message, defines: [solve.name], source: text }
  }
  if (solve) {
    try {
      const parts: SolveParts = {
        unknown: solve.unknown,
        lhs: parseSheet(solve.lhs),
        rhs: parseSheet(solve.rhs),
        guess: solve.guess === null ? null : parseSheet(solve.guess),
        range: solve.range === null ? null : { from: parseSheet(solve.range.from), to: parseSheet(solve.range.to) },
        lhsText: solve.lhs,
        rhsText: solve.rhs,
        guessText: solve.guess,
        rangeText: solve.range,
      }
      return {
        kind: 'solve',
        name: solve.name,
        params: solve.params,
        parts,
        solve: solver.compile(parts),
        defines: [solve.name],
        ...common,
      }
    } catch (error) {
      return unparsed(error, [solve.name])
    }
  }
  try {
    const node = parseSheet(line)
    return { kind: 'parsed', node, defines: definedNames(node), plainInputUnits: plainInputUnits(node), ...common }
  } catch (error) {
    const target = ASSIGNMENT_TARGET.exec(line)?.[1]
    return unparsed(error, target === undefined ? [] : [target])
  }
}

/**
 * A line as `evaluateSheet` reads it: its text with its stored clause joined
 * (ADR 0005, step 2), then every line form. Never throws: a parse that threw
 * is a line that didn't parse, which defines what its text assigns, with the
 * failure beside it (section 4, Unexpected failures).
 */
export function readStoredLine(shown: string, stored: string): { line: ParsedLine; failure?: { error: unknown } } {
  const text = withFormat(shown, stored)
  try {
    const line = parseLine(text)
    // A line that didn't parse shows as its text, which doesn't hold a stored format.
    return { line: line.kind === 'syntax-error' ? { ...line, source: shown } : line }
  } catch (error) {
    let defines: string[] = []
    try {
      defines = statementNames(text)
    } catch {
      // The names are lost with the parse.
    }
    return { line: { kind: 'syntax-error', message: UNEXPECTED_LINE, defines, source: shown }, failure: { error } }
  }
}

/**
 * One line as the engine reads it, for a rename (section 14, 0.5.0): the same
 * line forms, parsed by the same parser, so what a rename takes for a use is
 * what `evaluateSheet` reads. `stored` is the line's stored clause.
 */
export function readSheetLine(shown: string, stored = ''): ParsedLine {
  return readStoredLine(shown, stored).line
}

/** A rule's condition, parsed as `evaluateSheet` parses it before it runs the rule; it throws as that parse does. */
export function parseCondition(condition: string): MathNode {
  return parseSheet(condition)
}

/**
 * Whether text is a name a line can assign (section 4, Renaming a name): a
 * word the parser reads as one name on the left of `=`. So `2x`, `a b`, `x.y`
 * and `true` are not, and a unit's or a built-in's name is (`m`, `in`, `pi`).
 */
export function isAssignableName(text: string): boolean {
  if (!/^[A-Za-z_]\w*$/.test(text)) return false
  try {
    const node = parse(`${text} = 1`)
    return isAssignmentNode(node) && !node.index && node.name === text
  } catch {
    return false
  }
}

/** The words a line can't assign (section 3): the line forms' own, and `if`. */
export function isReservedName(name: string): boolean {
  return RESERVED.includes(name) || name === IF_FN
}

/**
 * Why a symbols line can't declare a name (section 9a, The symbols line), or null when it can:
 * a line form's keyword, or a function's name (`if` among them). A unit, a constant or a
 * built-in value can be declared, and wins.
 */
export function declarationRefusal(name: string): EngineMessage | null {
  if (RESERVED.includes(name)) return { code: 'symbolIsLineForm', name }
  if (name === IF_FN || isEngineFunction(name)) return { code: 'symbolIsFunction', name }
  return null
}

/**
 * Whether formulas with symbols are on (section 9a): `__SYMBOLS__`, set by both builds from
 * `featureSwitches.ts`, off in a release build until the symbols release (section 12a, Releases).
 * Node running the TypeScript as it is (the sweep's child) has no define, and runs as the tests do.
 */
export const SYMBOLS_ON: boolean = typeof __SYMBOLS__ === 'undefined' || __SYMBOLS__

/** The keyword, then a name: anything else starting with the word is math.js's, as before. */
const SYMBOLS_LINE = /^\s*(symbols?)\s+(?=[A-Za-z_])/

/**
 * A symbols line's keyword, and its names and units as typed between the commas: each part's
 * `in <unit>` comes off as a math line's does (`splitDisplayUnit`). Null for any other line.
 */
function readSymbols(code: string): { keyword: 'symbols' | 'symbol'; names: string[]; units: (string | null)[] } | null {
  const match = SYMBOLS_LINE.exec(code)
  if (match === null) return null
  const parts = code
    .slice(match[0].length)
    .split(',')
    .map((part) => splitDisplayUnit(part.trim()))
  return {
    keyword: match[1] as 'symbols' | 'symbol',
    names: parts.map((part) => part.expression.trim()),
    units: parts.map((part) => part.displayUnit),
  }
}

/** Every name a line split by `;` assigns, or its first target if it doesn't parse. */
function statementNames(code: string): string[] {
  try {
    return definedNames(parse(code))
  } catch {
    const target = ASSIGNMENT_TARGET.exec(code)?.[1]
    return target === undefined ? [] : [target]
  }
}

// `name = ...` or `name(args) = ...` (not `==`), for lines that do not parse.
const ASSIGNMENT_TARGET = /^\s*([A-Za-z_]\w*)\s*(?:\([^)]*\))?\s*=(?!=)/

/** Names that start a line form (ADR 0005): assigning to one is an error. `symbols` and `symbol` from 9a. */
export const RESERVED = ['table', 'plot', 'solve', ...(SYMBOLS_ON ? ['symbols', 'symbol'] : [])]

/** The function a line defines, if it is a definition. */
export function functionDefinitions(node: MathNode) {
  return isFunctionAssignmentNode(node) ? [node] : []
}

/**
 * The names a statement assigns: `x = ...`, `f(x) = ...`, or, on a line
 * split by a `;` (its error, section 3), every statement's, so each fails.
 */
export function definedNames(node: MathNode): string[] {
  if (isBlockNode(node)) return node.blocks.flatMap((block) => definedNames(block.node))
  if (isFunctionAssignmentNode(node)) return [node.name]
  // `A[1] = 5` and `a.b = 2` change an existing value; they define nothing.
  if (isAssignmentNode(node)) return node.index ? [] : [node.name]
  return []
}

/**
 * The unit names on the right of a plain input (`D = 102.3 mm`): a literal
 * number with an optional sign and unit. Null for any other line. A name that a
 * line above assigned isn't a unit on that line, so the caller checks the scope.
 */
function plainInputUnits(node: MathNode): readonly string[] | null {
  return isAssignmentNode(node) && !node.index ? literalUnits(node.value) : null
}

function literalUnits(node: MathNode): readonly string[] | null {
  if (isConstantNode(node)) return []
  if (isParenthesisNode(node)) return literalUnits(node.content)
  if (!isOperatorNode(node)) return null
  if (node.fn === 'unaryMinus' || node.fn === 'unaryPlus') return literalUnits(node.args[0])
  if (node.fn !== 'multiply' && node.fn !== 'divide') return null
  const left = literalUnits(node.args[0])
  const right = unitNames(node.args[1])
  return left && right && [...left, ...right]
}

/** The names in a pure unit expression (`m`, `kg/m^3`), or null if it isn't one. */
function unitNames(node: MathNode): readonly string[] | null {
  if (isSymbolNode(node)) {
    // math.js resolves a name in its namespace before trying it as a unit.
    return math.Unit.isValuelessUnit(node.name) && !(node.name in math) ? [node.name] : null
  }
  if (isParenthesisNode(node)) return unitNames(node.content)
  if (!isOperatorNode(node)) return null
  if (node.fn === 'pow') {
    return isUnitExponent(node.args[1]) ? unitNames(node.args[0]) : null
  }
  if (node.fn !== 'multiply' && node.fn !== 'divide') return null
  const left = unitNames(node.args[0])
  const right = unitNames(node.args[1])
  return left && right && [...left, ...right]
}

function isUnitExponent(node: MathNode): boolean {
  if (isConstantNode(node)) return true
  return isOperatorNode(node) && node.fn === 'unaryMinus' && isConstantNode(node.args[0])
}
