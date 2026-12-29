import {
  isAssignmentNode,
  isFunctionAssignmentNode,
  isFunctionNode,
  isOperatorNode,
  isSymbolNode,
  type MathNode,
  type Unit,
} from 'mathjs'
import { breakPoints, createBridge, MAX_NODES } from './bridge.ts'
import { SHORT_CONSTANTS } from './constants.ts'
import type { DisplaySettings, DisplayUnit, ShownUnit } from './display.ts'
import {
  DEFAULT_DISPLAY,
  display,
  ENGINE_FACTS,
  ENGINE_NAMES,
  forget,
  type Formula,
  type Past,
  math,
  parse,
  parseSheet,
  resolve,
  ranges,
  setMessageSettings,
  temperatures,
  SheetScope,
} from './engine.ts'
import { createCalls, isSheetFunction, messageOf, SheetError, thrownMessage } from './functions.ts'
import type { EngineMessage, PointAt, ValueKind } from './messages.ts'
import { applyFormatWord, NO_FORMAT, lineFormats, type FormatRule, type FormatWord, type LineFormat } from './lineForm.ts'
import { leadingNumber, tableColumn } from './numbers.ts'
import { LayeredScope, type SolveDetails, type SolveText } from './solve.ts'
import { PLOT_SIZES, SQUARE_SIZES, type PlotClause } from './plotLine.ts'
import { indexParts, withoutIndexes } from './indexes.ts'
import { IF_FN } from './conditionals.ts'
import { AGGREGATES, isSheetList, listSummary, MAX_POINTS, SheetList, type Point } from './lists.ts'
import { codeText, LimitError, matrixSize, tooManyValues, wordLimit } from './limits.ts'
import { lineTex, nameTex, rangeTex, solveTex, textTex, unitTex, type Names } from './typeset.ts'
import { hasOffset, hold, takeTemperatureWarning } from './temperature.ts'
import { bodyNames, lineWarnings, solveWarnings, usedNames } from './warnings.ts'
import {
  declarationRefusal,
  definedNames,
  functionDefinitions,
  readStoredLine,
  RESERVED,
  splitLines,
  type ParsedLine,
} from './parseLine.ts'
import {
  UNEXPECTED_LINE,
  type LineResult,
  type PlotView,
  type PreviewRow,
  type RuleState,
  type SheetBlock,
  type SheetLine,
  type SheetVariable,
  type TableCell,
  type TableColumn,
  type TableView,
  type TypesetLine,
} from './sheetLine.ts'

/*
 * The engine's entry: `evaluateSheet` runs the sheet's lines in reading order
 * and gives each its result and typeset form (section 4). The engine is in
 * four files: `engine.ts` sets up math.js once and answers what it knows of a
 * name or a unit; `parseLine.ts` reads a line before anything runs;
 * `sheetLine.ts` holds the shapes a run gives back; this file runs them. The
 * rest of the app imports all of it from here.
 */

export {
  DEFAULT_DISPLAY,
  engineFunctionNames,
  isDisplayUnit,
  knownName,
  listConstants,
  typesetResult,
  typesetUnit,
  type ConstantRow,
  type ConstantRowGroup,
} from './engine.ts'
export { declarationRefusal, isAssignableName, isReservedName, parseCondition, readSheetLine, splitLines, type ParsedLine } from './parseLine.ts'
export * from './sheetLine.ts'

/** A matrix or a math.js range of up to this many values is shown whole (section 10, M4e). */
const MAX_SHOWN_WHOLE = 20

/** A solved value writes out this many roots at most; more show a summary (section 9, Roots). */
const MAX_WRITTEN_ROOTS = 5

/** Formula results (section 9a; ADR 0009): math.js substitutes, the bridge writes one fraction. */
const bridge = createBridge(math, parse)

/** How a formula ran: its value, or what it threw. */
interface Ran {
  value?: unknown
  error?: Error
}

/**
 * Evaluates the whole sheet: every block's lines, one math.js statement per
 * line, in the order the blocks are given (the caller passes them in reading
 * order). All lines share one scope, so a line sees every name assigned above
 * it, in its own block or an earlier one, and nothing below it. A later
 * assignment silently redefines a name for the lines after it. Assignment is
 * plain `=`.
 *
 * Each call starts from a fresh scope: the results are a pure function of
 * the ordered sources, and nothing a line does outlives the call.
 *
 * Every route we know of for a line to change the shared engine is closed
 * (math.js 15.2, probed by review; each route has a test):
 * - `createUnit`, `config`, `import` and the parser functions are disabled
 *   in the namespace;
 * - `typed` is shadowed in each run's scope;
 * - parsed Nodes (`simplifyCore` / `simplifyConstant`) evaluate against the
 *   namespace, not the sheet scope, so the real `typed`'s mutators are
 *   disabled too;
 * - the unit system results format in is fixed to SI, so units a line reads
 *   do not change how other results are shown (#25).
 *
 * Never throws: a line that fails becomes an `error` result, and later lines
 * still evaluate without whatever the failed line would have assigned. A
 * failed redefinition removes the name's earlier value too, so nothing below
 * silently uses a stale one.
 * Using a name that is only assigned further down, or whose own assignment
 * failed, says so instead of math.js's bare "Undefined symbol".
 *
 * Each line also gets its typeset form (docs/spec-v1.md section 4), from the
 * same parse. A name shows as a sheet name from the line that assigns it down,
 * so a variable `L` above isn't typeset as the litre, and `5 L` above it still
 * is.
 *
 * Returns exactly one `SheetLine` (result and typeset form) per line of each
 * block's source, keyed by block id. Ids are expected to be unique.
 */
export function evaluateSheet(
  blocks: readonly SheetBlock[],
  settings: DisplaySettings = DEFAULT_DISPLAY,
): ReadonlyMap<string, SheetLine[]> {
  setMessageSettings(settings)
  // A parse that threw (section 4, Unexpected failures): the line stands in as
  // one that defines what its text assigns, and its guard below rethrows this.
  const parseFailures = new Map<ParsedLine, unknown>()
  const parse = (shown: string, stored: string): ParsedLine => {
    const { line, failure } = readStoredLine(shown, stored)
    if (failure !== undefined) parseFailures.set(line, failure.error)
    return line
  }
  const sheet = blocks.map(({ id, source, formats = '' }) => {
    const sources = splitLines(source)
    const stored = lineFormats(formats, sources.length)
    return { id, sources, lines: sources.map((text, index) => parse(text, stored[index])) }
  })

  // Where each name is assigned, as positions in reading order.
  const definedAt = new Map<string, number[]>()
  let position = 0
  for (const { lines } of sheet) {
    for (const line of lines) {
      if (line.kind !== 'blank') {
        for (const name of line.defines) {
          definedAt.set(name, [...(definedAt.get(name) ?? []), position])
        }
      }
      position++
    }
  }

  // Section 9a: the declared symbols with no value at the line being read, and each formula a
  // line above assigned (its fraction, which `resolve` substitutes). Both empty on a sheet with no
  // symbols line. math.js reads such a name through the scope, never as a unit or a constant.
  const symbols = new Set<string>()
  const formulas = new Map<string, Formula<MathNode>>()
  const scope = new SheetScope(new Set([...definedAt.keys()].filter((name) => SHORT_CONSTANTS.has(name))), {
    has: (name, past) => (past === null ? symbols.has(name) || formulas.has(name) : past.formulas.has(name)),
    read: (name, past) => readStanding(name, ((past as Past<MathNode> | null)?.formulas ?? formulas).get(name)),
  })
  // Each function the sheet defines is wrapped, to word its errors (section 13).
  const calls = createCalls(
    (value) => display.show(value, null, settings),
    (name) => scope.peek(name),
  )
  // How a solve writes values in its messages and details.
  const solveText: SolveText = {
    show: (value, unit) => display.show(value, unit, settings),
    exact: (value, unit) => display.show(value, unit, { ...settings, digits: 13 }),
  }
  // The latest solve to converge, for the hover of a line that calls a solve function.
  let lastSolve: SolveDetails | null = null
  // Names whose latest assignment so far failed.
  const failed = new Set<string>()
  // Names assigned on or above the line being read, for typesetting.
  const assigned = new Set<string>()
  const names: Names = { ...ENGINE_NAMES, isSheetName: (name) => assigned.has(name) }
  const results = new Map<string, SheetLine[]>()
  // The slot and solve details of the line being evaluated, set by `evaluateLine`.
  let slot: SheetLine['unitSlot'] = null
  let details: SolveDetails | null = null
  let preview: readonly PreviewRow[] | null = null
  // The value the line being evaluated computed, for its rules.
  let lineValue: unknown = undefined
  let table: TableView | null = null
  let plot: PlotView | null = null
  // Warnings the line found as it ran (#401): a later value's kind, a formula's `in`.
  let ranWarnings: EngineMessage[] = []
  // The display unit each list was given on the line that defined it, for table columns.
  const listUnits = new Map<string, { unit: ShownUnit; text: string }>()
  // The formula line being read holds this symbol first (section 9a), for a rule that reads `result`.
  let lineSymbol: string | null = null
  // The formula the line being read assigns, as the Variables tab lists it (section 9a, #405).
  let lineFormula: { tex: string; text: string; unit: string | null } | null = null
  // How each formula read through the scope ran, on the line being read.
  const formulaValues = new Map<Formula<MathNode>, Ran>()
  // How each formula ran with the symbols' stand-ins (`formulaLine`), until a declared name changes.
  const checked = new Map<Formula<MathNode>, Ran>()
  // The names a symbols line above declared, which win silently from there down (section 5,
  // Warnings), until a line fails to assign one: then it falls back as any failed name does.
  const declared = new Set<string>()
  // Each declared name's unit as its symbols line gave it (#401): null for a pure number. A later
  // value of another kind is a warning; a formula's stand-in for it is of this kind.
  const declaredUnits = new Map<string, { unit: Unit; text: string } | null>()
  // Every sheet name in the order it first appears, which orders a formula's products and symbols.
  const order = [...definedAt.keys()]
  position = 0
  for (const { id, lines, sources } of sheet) {
    results.set(
      id,
      lines.map((line, index): SheetLine => {
        const here = position
        try {
          if (parseFailures.has(line)) throw parseFailures.get(line)
          return readLine(line)
        } catch (error) {
          // Section 4, Unexpected failures: a throw from outside a line's own
          // handling, its parse included, is that line's error and the app's
          // fault, not the sheet's. The lines below still run.
          position = here + 1
          if (line.kind !== 'blank') {
            for (const name of line.defines) if (!scope.holds(name)) failed.add(name)
          }
          return {
            result: {
              kind: 'error',
              message: UNEXPECTED_LINE,
              unexpected: {
                text: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
                stack: error instanceof Error ? (error.stack ?? '') : '',
              },
            },
            typeset: { kind: 'unparsed', source: sources[index] },
            warnings: [],
            variables: line.kind === 'blank' ? [] : line.defines.map((name): SheetVariable => ({ name, kind: 'error' })),
            unitSlot: null,
            solveDetails: null,
            listPreview: null,
            table: null,
            plot: null,
            ruleTruth: [],
            ruleStates: [],
          }
        }
      }),
    )
  }
  return results

  /** One line, start to finish: its warnings, result, typeset form, rules and variables. */
  function readLine(line: ParsedLine): SheetLine {
    // Read before the line runs: what the scope holds above it.
    const warnings = warningsOf(line, position)
    if (line.kind !== 'blank') line.defines.forEach((name) => assigned.add(name))
    slot = null
    details = null
    preview = null
    table = null
    plot = null
    lineValue = undefined
    lineSymbol = null
    lineFormula = null
    ranWarnings = []
    takeTemperatureWarning()
    const result = evaluateLine(line)
    warnings.push(...ranWarnings)
    let typeset = typesetLine(line, names)
    const ruled = runRules(line, result, position - 1)
    if (ruled !== null) {
      if (typeset.kind === 'math') typeset = { ...typeset, format: ruled.format }
      warnings.push(...ruled.warnings)
      if (ruled.counts.length > 0 && preview !== null) preview = [...preview, ...ruled.counts]
    }
    // The line's first one about a temperature, or its rules'.
    const temperature = takeTemperatureWarning()
    if (temperature !== null) warnings.push(temperature)
    return {
      result,
      typeset,
      warnings,
      variables: variablesOf(line),
      unitSlot: slot,
      solveDetails: result.kind === 'value' || result.kind === 'roots' ? details : null,
      listPreview: result.kind === 'list' ? preview : null,
      table,
      plot,
      ruleTruth: ruled?.truth ?? [],
      ruleStates: ruled?.states ?? [],
    }
  }

  /**
   * A line's rules (section 3, A rule; section 10, per point), run after the
   * line, in a layer over the scope with `result` bound, so nothing a
   * condition does reaches the next line. The first true rule wins for each
   * of bold, underline, highlight and text colour; with none, the plain
   * format. A condition that can't be decided is a warning, once per rule,
   * and the rule is skipped. A line whose own result is an error runs none.
   * Null when the line has no rules.
   */
  function runRules(
    line: ParsedLine,
    result: LineResult,
    here: number,
  ): { format: LineFormat; warnings: EngineMessage[]; counts: EngineMessage[]; truth: boolean[]; states: RuleState[] } | null {
    if (line.kind === 'blank' || line.kind === 'syntax-error' || line.rules.length === 0) return null
    formulaValues.clear()
    const none = () => line.rules.map(() => false)
    if (result.kind === 'error') {
      return { format: line.format, warnings: [], counts: [], truth: none(), states: none().map(() => ({ kind: 'false' })) }
    }
    const warnings: EngineMessage[] = []
    const warned = new Set<string>()
    // The first warning that skipped each rule: its row shows it (section 4, Rules list).
    const skippedFor: (EngineMessage | null)[] = line.rules.map(() => null)
    const warn = (rule: FormatRule, message: EngineMessage) => {
      const warning: EngineMessage = { code: 'rule', condition: rule.condition, inner: message }
      const key = JSON.stringify(warning)
      if (!warned.has(key)) {
        warned.add(key)
        warnings.push(warning)
      }
      const index = line.rules.indexOf(rule)
      skippedFor[index] ??= message
    }
    const counted = (counts: readonly number[], of: number, unit: 'points' | 'rows') =>
      counts.map((count, index): RuleState => {
        const message = skippedFor[index]
        return message === null ? { kind: 'count', count, of, unit } : { kind: 'warning', message }
      })
    const conditions = line.rules.map((rule) => {
      try {
        if (rule.condition === '') throw new SheetError({ code: 'notTrueOrFalse' })
        const node = parseSheet(rule.condition)
        if (isAssignmentNode(node) || isFunctionAssignmentNode(node)) throw new SheetError({ code: 'ruleAssigns' })
        // Section 9a: a condition that names a symbol or a formula is the rule's warning.
        needValues(node, ['result'])
        return { rule, node, code: node.compile(), usesResult: usedNames(node).includes('result'), skipped: false }
      } catch (error) {
        warn(rule, thrownMessage(error))
        return null
      }
    })
    /** One condition at one point: true, false, or skipped with its warning. */
    const decide = (index: number, own: Map<string, unknown>): boolean => {
      const condition = conditions[index]
      if (condition === null || condition.skipped) return false
      try {
        const value: unknown = condition.code.evaluate(new LayeredScope(scope, own))
        if (typeof value === 'boolean') return value
        throw new SheetError({ code: 'notTrueOrFalse' })
      } catch (error) {
        const raw = messageOf(error, condition.node, (name) => own.get(name) ?? scope.peek(name))
        // Section 13: units of different kinds in a comparison read as the sheet
        // words it. math.js's own wording, pinned by a test.
        const units = raw.code === 'mathjs' && /^Cannot compare units|actual: Unit/.test(raw.text)
        warn(condition.rule, explain(units ? { code: 'unitsDoNotMatch' } : raw, here, definedAt, failed))
        condition.skipped = true
        return false
      }
    }
    const skip = (index: number, message: EngineMessage) => {
      const condition = conditions[index]
      if (condition === null || condition.skipped) return
      warn(condition.rule, message)
      condition.skipped = true
    }
    /** The lists a condition names, each bound to its `i`-th point; null where a point failed. */
    const pointOf = (index: number, i: number, length: number, extra?: [string, Point]): Map<string, unknown> | null => {
      const condition = conditions[index]
      const own = new Map<string, unknown>()
      if (extra !== undefined) {
        if (!extra[1].ok) return null
        own.set(extra[0], extra[1].value)
      }
      if (condition === null) return own
      for (const name of listsIn(condition.node, own)) {
        const list = scope.peek(name) as SheetList
        if (list.length !== length) {
          skip(index, { code: 'ruleListLength', name, length: list.length, lineLength: length })
          return null
        }
        const point = list.points[i]
        if (!point.ok) return null
        own.set(name, point.value)
      }
      return own
    }
    const truths = (decided: (index: number) => boolean) => line.rules.map((_, index) => decided(index))

    if (line.kind === 'table' && table !== null) {
      // A table row whose point is true takes the format; the line's own row keeps its plain format.
      const view: TableView = table
      conditions.forEach((condition, index) => {
        if (condition?.usesResult) skip(index, { code: 'ruleTableResult' })
      })
      const length = view.rows.length
      const rowCounts = line.rules.map(() => 0)
      table = {
        ...view,
        rowFormats: Array.from({ length }, (_, i) => {
          const truth = truths((index) => {
            const own = pointOf(index, i, length)
            return own !== null && decide(index, own)
          })
          truth.forEach((isTrue, index) => {
            if (isTrue) rowCounts[index]++
          })
          return truth.some(Boolean) ? resolveRules(NO_FORMAT, line.rules, truth) : null
        }),
      }
      return { format: line.format, warnings, counts: [], truth: none(), states: counted(rowCounts, length, 'rows') }
    }

    const value = lineValue
    if (isSheetList(value)) {
      // Per point; the one-row summary, or roots written out, only if every point is true.
      const length = value.length
      const counts = line.rules.map(() => 0)
      line.rules.forEach((_, index) => {
        for (let i = 0; i < length; i++) {
          const own = pointOf(index, i, length, ['result', value.points[i]])
          if (own !== null && decide(index, own)) counts[index]++
        }
      })
      const truth = counts.map((count, index) => count === length && !conditions[index]?.skipped)
      const shown = line.rules.flatMap((rule, index) =>
        conditions[index] === null || conditions[index].skipped
          ? []
          : [{ code: 'ruleCount', rule: rule.text, count: counts[index], of: length } satisfies EngineMessage],
      )
      return {
        format: resolveRules(line.format, line.rules, truth),
        warnings,
        counts: shown,
        truth,
        states: counted(counts, length, 'points'),
      }
    }

    const single = value !== undefined && typeof value !== 'function'
    const truth = truths((index) => {
      if (!single && conditions[index]?.usesResult) {
        // On a formula line, `result` is the formula (section 9a).
        const formula = lineSymbol === null ? null : { name: line.defines[0] ?? 'result', symbol: lineSymbol }
        skip(index, formula === null ? { code: 'ruleNeedsValue' } : { code: 'formulaNeedsValue', ...formula })
        return false
      }
      return decide(index, single ? new Map<string, unknown>([['result', value]]) : new Map<string, unknown>())
    })
    const overridden = overriddenRules(line.rules, truth)
    const states = truth.map((isTrue, index): RuleState => {
      const message = skippedFor[index]
      if (message !== null) return { kind: 'warning', message }
      return { kind: !isTrue ? 'false' : overridden[index] ? 'overridden' : 'true' }
    })
    return { format: resolveRules(line.format, line.rules, truth), warnings, counts: [], truth, states }
  }

  /** Read right after the line ran: a failed line has removed its names. */
  function variablesOf(line: ParsedLine): SheetVariable[] {
    if (line.kind === 'blank') return []
    // Section 9a, Everywhere else: a symbol by its declared unit; a line that could declare none
    // failed each of its names.
    if (line.kind === 'symbols') {
      return line.names.map((name, i): SheetVariable => {
        if (failed.has(name)) return { name, kind: 'error' }
        // A unit that isn't one declares a pure number.
        const unit = line.units[i]
        return { name, kind: 'symbol', unit: unit?.unit ? unit.text : null }
      })
    }
    return line.defines.map((name): SheetVariable => {
      // A formula's name holds no value: its row is the formula.
      if (lineFormula !== null && formulas.has(name)) return { name, kind: 'formula', ...lineFormula }
      if (line.kind === 'syntax-error' || failed.has(name) || !scope.holds(name)) {
        return { name, kind: 'error' }
      }
      const value = scope.peek(name)
      if (isSheetList(value)) {
        // A list whose values can't be shown (#179) is an error here, as one such value is below.
        try {
          return { name, kind: 'list', summary: summaryOf(value, null) }
        } catch {
          return { name, kind: 'error' }
        }
      }
      if (isSheetFunction(value)) {
        const { params, solve } = value.sheetFunction
        return { name, kind: 'function', params, solve: solve === true }
      }
      if (typeof value === 'function') return { name, kind: 'function', params: [], solve: false }
      try {
        const large = largeMatrix(value, null)
        if (large !== null) return { name, kind: 'list', summary: large.summary }
        return { name, kind: 'value', text: display.show(value, null, settings) }
      } catch {
        return { name, kind: 'error' }
      }
    })
  }

  function warningsOf(line: ParsedLine, here: number): EngineMessage[] {
    const at = (name: string) => definedAt.get(name) ?? []
    const facts = {
      ...ENGINE_FACTS,
      isShortConstant: (name: string) => SHORT_CONSTANTS.has(name),
      inScope: (name: string) => scope.holds(name),
      isSheetFunction: (name: string) => typeof scope.peek(name) === 'function',
      definedAbove: (name: string) => at(name).some((position) => position < here),
      definedBelow: (name: string) => at(name).some((position) => position > here),
      failed: (name: string) => failed.has(name),
      declared: (name: string) => declared.has(name),
    }
    if (line.kind === 'parsed') return lineWarnings(line.node, facts)
    if (line.kind === 'solve') {
      const { name, params, parts } = line
      return solveWarnings({ name, params, ...parts }, facts)
    }
    return []
  }

  function evaluateLine(line: ParsedLine): LineResult {
    const here = position++
    formulaValues.clear()
    if (line.kind !== 'blank' && line.defines.some((name) => declared.has(name))) checked.clear()
    // A comment line's clause problem (section 3, M4d): it defines nothing, so nothing below fails.
    if (line.kind === 'blank') return line.formatError === null ? { kind: 'empty' } : { kind: 'error', message: line.formatError }
    const fail = (message: EngineMessage): LineResult => {
      for (const name of line.defines) {
        failed.add(name)
        forget(scope, name)
        symbols.delete(name)
        if (declared.delete(name)) checked.clear()
        declaredUnits.delete(name)
        formulas.delete(name)
      }
      return { kind: 'error', message }
    }
    if (line.kind === 'syntax-error') return fail(line.message)
    // Section 9a: each name is a symbol from here down, with no value, until a line assigns it. A
    // name it can't declare fails them all; a format on it is reported once they are declared.
    if (line.kind === 'symbols') {
      const refused = line.names.map(declarationRefusal).find((message) => message !== null)
      if (refused) return fail(refused)
      checked.clear()
      line.names.forEach((name, i) => {
        symbols.add(name)
        declared.add(name)
        const unit = line.units[i]
        declaredUnits.set(name, unit?.unit ? { unit: unit.unit, text: unit.text } : null)
        formulas.delete(name)
        failed.delete(name)
        forget(scope, name)
      })
      if (line.unknownUnit !== null) return { kind: 'error', message: { code: 'unknownUnit', name: line.unknownUnit } }
      return line.formatError === null ? { kind: 'empty' } : { kind: 'error', message: line.formatError }
    }
    const reserved = line.defines.find((name) => RESERVED.includes(name))
    if (reserved !== undefined) return fail({ code: 'lineFormName', name: reserved })
    if (line.defines.includes(IF_FN)) return fail({ code: 'ifIsFunction' })
    // `in <unit>` belongs on the line that calls a function (section 3).
    const definesFunction =
      line.kind === 'solve' ? line.params !== null : line.kind === 'parsed' && isFunctionAssignmentNode(line.node)
    if (line.display !== null && definesFunction) {
      return fail({ code: 'functionDisplayUnit' })
    }
    try {
      // Asked before the line runs: the line itself may assign one of these names.
      const isPlain = (line.kind === 'parsed' && line.plainInputUnits?.every((name) => !scope.holds(name))) || false
      lastSolve = null
      if (line.kind === 'plot') {
        if (line.display !== null) throw new SheetError({ code: 'plotUnits' })
        const unknown = line.clauses.find((clause) => clause.kind === 'unknown')
        if (unknown?.kind === 'unknown') throw new SheetError({ code: 'unknownPlotSetting', text: unknown.text })
        const built = runPlot(line)
        plot = built.view
        if (line.formatError !== null) return { kind: 'error', message: line.formatError }
        return built.failed === null ? { kind: 'empty' } : { kind: 'error', message: built.failed }
      }
      if (line.kind === 'table') {
        if (line.display !== null) throw new SheetError({ code: 'tableUnits' })
        const built = runTable(line)
        table = built.view
        if (line.formatError !== null) return { kind: 'error', message: line.formatError }
        // Points that failed in a column the table worked out itself are its line's error;
        // a list named from above already shows its own.
        return built.failed === null ? { kind: 'empty' } : { kind: 'error', message: built.failed }
      }
      // Section 9a: with a symbols line above, the formulas above are substituted in first, and a
      // line that still holds a symbol with no value is a formula.
      let code = line.kind === 'parsed' ? line.node : null
      if (line.kind === 'parsed' && (symbols.size > 0 || formulas.size > 0)) {
        const { node, free, called } = substitute(line.node)
        // A symbol before `(` is a call, as a value is (section 9a; ADR 0005).
        if (called !== null) return fail({ code: 'symbolNotFunction', name: called })
        if (free.length > 0) return formulaLine(line, node, free, here, fail)
        code = node
      }
      const value: unknown =
        line.kind === 'solve' ? runSolve(line) : line.kind === 'range' ? runRange(line) : runCode(code!)
      lineValue = value
      if (line.kind === 'solve' || (line.kind === 'parsed' && isSolveCall(line.node))) details = lastSolve
      line.defines.forEach((name) => {
        failed.delete(name)
        symbols.delete(name)
        formulas.delete(name)
        if (declaredUnits.has(name)) checkDeclared(name, scope.peek(name))
      })
      // Reported after the line ran, so its value still reaches the lines
      // below, as for an unknown display unit (section 3).
      if (line.formatError !== null) {
        return { kind: 'error', message: line.formatError }
      }
      if (line.display?.kind === 'unknown') {
        return { kind: 'error', message: { code: 'unknownUnit', name: line.display.name } }
      }
      // Comment-only lines evaluate to nothing. A plain input without a display
      // unit and a line whose value is a function leave the result cell empty,
      // though the value still reaches the lines below (section 3).
      if (value === undefined || typeof value === 'function') return { kind: 'empty' }
      // Section 5: a text has no unit. Its value still reaches the lines below.
      if (line.display !== null && isText(value)) {
        return { kind: 'error', message: { code: 'textNoUnit', unit: line.displayText ?? '' } }
      }
      try {
        const unit = shownUnit(line.display)
        for (const name of line.defines) {
          if (isSheetList(scope.peek(name)) && unit !== null && line.displayText !== null) {
            listUnits.set(name, { unit, text: line.displayText })
          } else listUnits.delete(name)
        }
        if (isSheetList(value) && line.kind === 'solve') {
          // Section 9, Roots: written out up to five, the unit once, in the last root's slot.
          const roots = value.values() ?? []
          const written = roots.length <= MAX_WRITTEN_ROOTS
          if (written) {
            const offered = display.slot(roots[roots.length - 1], settings)
            slot = offered && { ...offered, chosen: line.displayText }
          }
          return written
            ? { kind: 'roots', written, text: rootsWritten(value, unit) }
            : { kind: 'roots', written, summary: summaryOf(value, unit, 'roots') }
        }
        if (isSheetList(value)) {
          warnIfUnsure(value.points, unit)
          preview = previewOf(value, unit)
          return { kind: 'list', summary: summaryOf(value, unit), failed: failureOf(value) }
        }
        // Section 10: a matrix past 20 values is a one-row summary, as a list is.
        const large = largeMatrix(value, unit)
        if (large !== null) {
          preview = large.preview
          return { kind: 'list', summary: large.summary, failed: null }
        }
        temperatures.warnIfUnsure(value, unit)
        const text = display.show(value, unit, settings)
        const offered = display.slot(value, settings)
        slot = offered && { ...offered, chosen: line.displayText }
        if (isPlain && line.display === null) return { kind: 'empty' }
        return { kind: 'value', text }
      } catch (error) {
        // The value is assigned: only its showing failed.
        return { kind: 'error', message: thrownMessage(error) }
      }
    } catch (error) {
      const node =
        line.kind === 'solve'
          ? line.parts.lhs
          : line.kind === 'range'
            ? line.start
            : line.kind === 'table' || line.kind === 'plot'
              ? (line.args[0]?.node ?? new math.ConstantNode(0))
              : line.node
      // A call the limit refused is named as typed (section 13).
      const message = error instanceof LimitError ? wordLimit(error, node, scope) : messageOf(error, node, (name) => scope.peek(name))
      return fail(explain(message, here, definedAt, failed))
    }
  }

  /**
   * A line's node, the symbols with no value it holds, through the formulas above too, and the
   * first one it calls like a function. While it holds one, the formulas are substituted in
   * (section 9a: math.js `resolve`); else the line reads their values through the scope. A
   * function's definition and an indexed assignment are left as they are: their names are read
   * through the scope when they run.
   */
  function substitute(node: MathNode): { node: MathNode; free: string[]; called: string | null } {
    if (isFunctionAssignmentNode(node) || (isAssignmentNode(node) && node.index)) return { node, free: [], called: null }
    const expression = isAssignmentNode(node) ? node.value : node
    let called: string | null = null
    expression.traverse((part, path, parent) => {
      if (isSymbolNode(part) && symbols.has(part.name) && path === 'fn' && isFunctionNode(parent)) called ??= part.name
    })
    const typed = usedNames(expression)
    const free = [...new Set(typed.flatMap((name) => (symbols.has(name) ? [name] : freeIn(formulas.get(name)))))]
    if (called !== null || free.length === 0) return { node, free, called }
    const written = { nodes: 0 }
    const above = new Map(typed.flatMap((name) => (formulas.has(name) ? [[name, expanded(name, written)] as const] : [])))
    const resolved = temperatures.inKelvin(above.size === 0 ? expression : resolve(expression, above), (name) => scope.has(name))
    if (resolved === expression) return { node, free, called }
    return { node: isAssignmentNode(node) ? new math.AssignmentNode(new math.SymbolNode(node.name), resolved) : resolved, free, called }
  }

  /** The symbols a formula still waits for: its own that have no value now. */
  function freeIn(formula: Formula<MathNode> | undefined, seen = new Set<Formula<MathNode>>()): string[] {
    if (formula === undefined || seen.has(formula)) return []
    seen.add(formula)
    return usedNames(formula.node)
      .filter((name) => formula.past.symbols.has(name))
      .flatMap((name) => (symbols.has(name) ? [name] : freeIn(formulas.get(name), seen)))
  }

  /**
   * A formula above as this line can write it. A name that has meant something else since its
   * line stands as the value it had there, `(20 mm)`. One that can't be written (a function, a
   * list, a unit's name the sheet has taken) is the error of a formula with no value. `size` counts
   * the nodes written for one line, so formulas that double each other stop at the bridge's bound.
   */
  function expanded(name: string, size: { nodes: number }, inside: readonly string[] = []): MathNode {
    const { node, past } = formulas.get(name)!
    if (inside.includes(name)) throw new SheetError({ code: 'endlessRecursion', name })
    const changed = () => new SheetError({ code: 'formulaNeedsValue', name, symbol: inOrder(freeIn(formulas.get(name)))[0] })
    return node.transform((part, path, parent) => {
      if (++size.nodes > MAX_NODES) throw new SheetError({ code: 'formulaTooLarge' })
      if (!isSymbolNode(part)) return part
      if (past.symbols.has(part.name)) return formulas.has(part.name) ? expanded(part.name, size, [...inside, name]) : part
      if (means(part.name, past)) return part
      const value = past.values.get(part.name)
      const written = path === 'fn' && isFunctionNode(parent) ? null : literal(value)
      if (written === null) throw changed()
      return written
    })
  }

  /**
   * Whether a name still means what it did at a line above, what a function reads included. `seen`
   * holds the names already looked at: each is read once, however many functions use it.
   */
  function means(name: string, past: Past, seen = new Set<string>()): boolean {
    if (seen.has(name) || past.symbols.has(name)) return true
    seen.add(name)
    if (symbols.has(name) || formulas.get(name) !== past.formulas.get(name)) return false
    if (scope.holds(name) !== past.values.has(name)) return false
    const value = scope.holds(name) ? scope.peek(name) : undefined
    if (!Object.is(value, past.values.get(name))) return false
    return !isSheetFunction(value) || (value.sheetFunction.uses ?? []).every((used) => means(used, past, seen))
  }

  /** A number or a quantity as a node, exact to 15 digits; null for any other value. */
  function literal(value: unknown): MathNode | null {
    if (typeof value !== 'number' && !(math.isUnit(value) && typeof value.value === 'number')) return null
    const node = parseSheet(`(${math.format(value, { precision: 15 })})`)
    return usedNames(node).some((name) => scope.has(name)) ? null : node
  }

  /** Names in the sheet's order, each once (section 9a). */
  function inOrder(names: readonly string[]): string[] {
    const rank = (name: string) => order.indexOf(name)
    return [...new Set(names)].sort((a, b) => rank(a) - rank(b))
  }

  /** The symbols with no value a node holds, in the sheet's order (section 9a). */
  function symbolsIn(node: MathNode): string[] {
    return inOrder(usedNames(node).filter((name) => symbols.has(name)))
  }

  /**
   * Outside the subset (section 9a, Formula results): the first name in a node, as typed, that
   * has no value here. A formula is named with its first symbol with no value, a symbol used
   * directly by itself, and a symbol before `(` as the call it is. Null when every name has a
   * value. `bound` are the node's own names (a solve's unknown, a rule's `result`).
   */
  function needsValue(node: MathNode, bound: readonly string[] = []): EngineMessage | null {
    let found: EngineMessage | null = null
    node.traverse((part, path, parent) => {
      if (found !== null || !isSymbolNode(part) || bound.includes(part.name)) return
      const { name } = part
      const formula = formulas.get(name)
      if (symbols.has(name)) {
        found = path === 'fn' && isFunctionNode(parent) ? { code: 'symbolNotFunction', name } : { code: 'symbolNeedsValue', name }
      } else if (formula !== undefined) {
        const symbol = inOrder(freeIn(formula)).at(0)
        if (symbol !== undefined) found = { code: 'formulaNeedsValue', name, symbol }
      }
    })
    return found
  }

  /** Throws what `needsValue` finds: the error of a line that needs these names' values. */
  function needValues(node: MathNode, bound?: readonly string[]): void {
    const message = needsValue(node, bound)
    if (message !== null) throw new SheetError(message)
  }

  /**
   * What math.js gets for a name with no value of its own (section 9a), wherever a line reads it:
   * in a function's body, a rule's condition, a solve. A symbol is the line's error, and so is a
   * formula that still holds one. A formula whose symbols all have a value is its number: its line
   * run as typed, as if the symbols had had their values, with its other names as they were there.
   */
  function readStanding(name: string, formula: Formula<MathNode> | undefined): unknown {
    if (formula === undefined) throw new SheetError({ code: 'symbolNeedsValue', name })
    if (!formulaValues.has(formula)) {
      const symbol = inOrder(freeIn(formula)).at(0)
      if (symbol !== undefined) throw new SheetError({ code: 'formulaNeedsValue', name, symbol })
      const standIns = standInsOf(formula)
      if (standIns.size > 0) formulaValues.set(formula, runFormula(name, formula, standIns, new Map()))
    }
    return resultOf(runFormula(name, formula, new Map(), formulaValues))
  }

  function resultOf({ value, error }: Ran): unknown {
    if (error !== undefined) throw error
    return value
  }

  /**
   * How a formula runs as typed, after the formulas it uses: one at a time, not one inside the
   * other, so a long chain doesn't fill the stack. `standIns` are for the symbols among their names
   * that have no value; `done` holds how each has run with them. One that reads itself never ends.
   */
  function runFormula(name: string, formula: Formula<MathNode>, standIns: ReadonlyMap<string, unknown>, done: Map<Formula<MathNode>, Ran>): Ran {
    const open = new Set<Formula<MathNode>>()
    const waiting: [string, Formula<MathNode>][] = done.has(formula) ? [] : [[name, formula]]
    while (waiting.length > 0) {
      const [own, one] = waiting.at(-1)!
      const uses = usedNames(one.typed).flatMap((used): [string, Formula<MathNode>][] => {
        const above = formulaAt(used, one.past)
        return above === undefined ? [] : [[used, above]]
      })
      const missing = uses.filter(([, above]) => !done.has(above))
      if (!done.has(one)) {
        open.add(one)
        done.set(one, { error: new SheetError({ code: 'endlessRecursion', name: own }) })
      }
      if (missing.length > 0) {
        waiting.push(...missing)
        continue
      }
      waiting.pop()
      // Two of the formulas above may have asked for it.
      if (!open.delete(one)) continue
      try {
        const given = new Map(uses.map(([used, above]) => [used, resultOf(done.get(above)!)]))
        for (const [symbol, value] of standIns) if (one.past.symbols.has(symbol)) given.set(symbol, value)
        done.set(one, { value: scope.asOf(one.past, () => runCode(one.typed, given)) })
      } catch (error) {
        done.set(one, { error: error as Error })
      }
    }
    return done.get(formula)!
  }

  /** The formula a name stands for on a line above: a symbol of that line may have become one since. */
  function formulaAt(name: string, past: Past<MathNode>): Formula<MathNode> | undefined {
    if (past.symbols.has(name)) return formulas.get(name)
    return past.formulas.get(name)
  }

  /**
   * The symbols that are in a formula as typed and that the bridge cancelled, `x*y/x`, so it
   * doesn't wait for them. Any value does for them, and this one makes no `x - 1` zero.
   */
  function standInsOf(formula: Formula<MathNode>): Map<string, unknown> {
    const found = new Map<string, unknown>()
    const seen = new Set<Formula<MathNode>>()
    const look = (one: Formula<MathNode>) => {
      if (seen.has(one)) return
      seen.add(one)
      for (const name of usedNames(one.typed)) {
        if (one.past.symbols.has(name) && symbols.has(name)) found.set(name, standIn(name, Math.E))
        const used = formulaAt(name, one.past)
        if (used !== undefined) look(used)
      }
    }
    look(formula)
    return found
  }

  /**
   * A formula line (section 9a, Formula results): any other name with no value is still the
   * line's error, read by running the formula with each symbol at 1; then the bridge writes it as
   * one fraction, which is the line's result and what the name it assigns stands for below. A
   * formula that typesets as the line's own right side shows nothing.
   */
  function formulaLine(
    line: Extract<ParsedLine, { kind: 'parsed' }>,
    node: MathNode,
    free: readonly string[],
    here: number,
    fail: (message: EngineMessage) => LineResult,
  ): LineResult {
    const expression = isAssignmentNode(node) ? node.value : node
    // The unit check (section 9a, Every formula is checked for units): each symbol stands in as one
    // of its declared kind's unit in the sheet's system, a pure number as 1. Only a name with no
    // value or a unit error fails the line: the stand-ins' domain, a comparison or a zero never do.
    // The formulas above run as typed with them, so a mean of temperatures is still one.
    let probe: unknown
    try {
      const typed = isAssignmentNode(line.node) ? line.node.value : line.node
      const standIns = new Map([...symbols].map((name) => [name, standIn(name)]))
      const given = usedNames(typed).flatMap((name): [string, unknown][] => {
        const formula = formulas.get(name)
        return symbols.has(name) ? [[name, standIns.get(name)]] : formula === undefined ? [] : [[name, resultOf(runFormula(name, formula, standIns, checked))]]
      })
      probe = runCode(typed, new Map(given))
    } catch (error) {
      const message = messageOf(error, expression, (name) => scope.peek(name))
      // A temperature where only a difference has a meaning (section 5), whatever the symbols are.
      if (message.code.startsWith('temperature')) return fail(message)
      if (message.code === 'mathjs' && UNDEFINED_NAME.test(message.text)) return fail(explain(message, here, definedAt, failed))
      // A value before `(` is a call here too, not a function to keep whole.
      if (message.code === 'valueNotFunction') return fail(message)
      if (isUnitError(error)) return fail({ code: 'unitsDoNotMatch' })
    }
    // Its warnings name values: they are for the line that has them.
    takeTemperatureWarning()
    const combined = bridge.combine(expression, { symbols, order })
    if (!combined.ok) {
      if (combined.reason === 'tooLarge') return fail({ code: 'formulaTooLarge' })
      // Outside the subset: the line names the formula or the symbol that needs a value, as typed.
      const typed = isAssignmentNode(line.node) ? line.node.value : line.node
      return fail(needsValue(typed) ?? { code: 'symbolNeedsValue', name: free[0] })
    }
    const past: Past<MathNode> = { values: new Map(scope), formulas: new Map(formulas), symbols: new Set(symbols) }
    // Its formulas read the name as a symbol until now.
    if (line.defines.some((name) => declared.has(name))) checked.clear()
    for (const name of line.defines) {
      formulas.set(name, { node: combined.node, typed: isAssignmentNode(line.node) ? line.node.value : line.node, past })
      failed.delete(name)
      symbols.delete(name)
      forget(scope, name)
    }
    // Its kind, from the check's run; undefined when that run had no quantity (a domain, a matrix).
    const dimensions = math.isUnit(probe) ? probe.dimensions : typeof probe === 'number' || math.isComplex(probe) ? null : undefined
    // The unit beside it: the line's `in`, else the sheet's unit for its kind. An unknown `in` is none.
    const chosen = line.display !== null && line.display.kind !== 'unknown' ? line.displayText : null
    const unit = chosen ?? (dimensions === undefined ? null : display.sheetUnit(dimensions, settings))
    const tex = lineTex(combined.node, names).expression
    // The Variables tab lists it also where the line's cell shows an error or stays empty (#405).
    lineFormula = { tex, text: combined.node.toString(), unit }
    if (line.formatError !== null) return { kind: 'error', message: line.formatError }
    if (line.display?.kind === 'unknown') return { kind: 'error', message: { code: 'unknownUnit', name: line.display.name } }
    const unitKind = dimensions === undefined ? null : display.kindOf(dimensions)
    if (dimensions !== undefined) {
      slot = { ...display.nameSlot(dimensions), chosen: line.displayText }
      // Section 9a: `in <unit>` on a formula line is a kind check, a warning that gives its unit.
      const wanted = line.display?.kind === 'unit' ? line.display.unit.dimensions : line.display?.kind === 'percent' ? null : undefined
      if (wanted !== undefined && !sameDimensions(wanted, dimensions)) {
        ranWarnings.push({ code: 'formulaIsIn', name: line.defines[0] ?? null, unit: formulaUnit(probe, dimensions) })
      }
    }
    // `p r / t` reads as its own equation too: the bridge writes every product with `*`.
    // A product inside a product too (`2 a c`): `transform` doesn't go into a node it replaced.
    const explicit = (node: MathNode): MathNode =>
      node.transform((part) =>
        isOperatorNode(part) && part.implicit ? new math.OperatorNode(part.op, part.fn, part.args.map(explicit)) : part,
      )
    const own = explicit(isAssignmentNode(line.node) ? line.node.value : line.node)
    const held = symbolsIn(combined.node)
    lineSymbol = held[0] ?? null
    if (lineTex(own, names).expression === tex) return { kind: 'empty' }
    const texOf = (part: MathNode): string => lineTex(part, names).expression
    const points = breakPoints(combined.node)
    return {
      kind: 'formula',
      ...lineFormula,
      node: combined.node,
      symbols: held,
      first: held[0] ?? null,
      unit,
      unitKind,
      breaks: points && {
        root: points.root,
        terms: points.terms.map(({ minus, node, bracket }) => ({
          minus,
          tex: bracket ? `\\left(${texOf(node)}\\right)` : texOf(node),
        })),
        denominator: points.denominator && texOf(points.denominator),
      },
    }
  }

  /** A symbol's stand-in for the unit check: one of its declared kind's unit in the sheet's system. */
  function standIn(name: string, size = 1): unknown {
    const declaredUnit = declaredUnits.get(name)
    const text = declaredUnit ? display.sheetUnit(declaredUnit.unit.dimensions, settings) : null
    const target = text === null ? null : display.readTarget(text)
    if (target?.kind !== 'unit') return size
    return math.multiply(size, hasOffset(target.unit) ? temperatures.plainUnit(target.unit) : target.unit)
  }

  /**
   * A formula's unit for its kind warning, in the sheet's system: a kind's own unit (`Pa`), else
   * its stand-ins' units composed (`N/m`); null for a pure number.
   */
  function formulaUnit(probe: unknown, dimensions: readonly number[] | null): string | null {
    if (display.kindOf(dimensions) !== null || !math.isUnit(probe)) return display.sheetUnit(dimensions, settings)
    return probe.formatUnits().replace(/ \/ /g, '/')
  }

  /** Section 9a: a later value of another kind than its symbol was declared is a warning (#401). */
  function checkDeclared(name: string, value: unknown): void {
    const dimensions = math.isUnit(value) ? value.dimensions : typeof value === 'number' ? null : undefined
    if (dimensions === undefined) return
    const declaredUnit = declaredUnits.get(name) ?? null
    if (sameDimensions(declaredUnit?.unit.dimensions ?? null, dimensions)) return
    ranWarnings.push({
      code: 'declaredAs',
      name,
      kind: display.kindOf(declaredUnit?.unit.dimensions ?? null),
      unit: declaredUnit?.text ?? null,
    })
  }

  function runCode(node: MathNode, given: ReadonlyMap<string, unknown> = new Map()): unknown {
    // Section 10: a function body can't reach a list from outside.
    for (const { params, expr } of functionDefinitions(node)) {
      const outside = bodyNames(expr).find((name) => !params.includes(name) && isSheetList(scope.peek(name)))
      if (outside !== undefined) throw new SheetError({ code: 'passAsArgument', name: outside })
    }
    const bound = new Map(given)
    const folded = foldAggregates(node, bound)
    const assigned = isAssignmentNode(folded) && !folded.index ? folded : null
    const expression = assigned ? assigned.value : folded
    if (listsIn(expression, bound).length > 0 && !isFunctionAssignmentNode(folded)) {
      const list = iterate(expression, bound)
      if (assigned) scope.set(assigned.name, list)
      return list
    }
    let value: unknown
    if (bound.size === 0) value = folded.compile().evaluate(scope)
    else {
      const local = new LayeredScope(scope, bound)
      value = folded.compile().evaluate(local)
      for (const name of definedNames(folded)) scope.set(name, local.get(name))
    }
    for (const definition of functionDefinitions(node)) {
      const { name, params, expr } = definition
      const fn = scope.peek(name) as (...args: unknown[]) => unknown
      scope.set(name, calls.wrap({ name, params, uses: bodyNames(expr).filter((used) => !params.includes(used)) }, expr, fn))
    }
    return hold(value)
  }

  /**
   * A solve line (section 9). The value form solves here, once per run. The
   * function form defines a function that solves at each call, with its
   * parameters over the scope as it is at the call (late binding); its errors
   * land on the calling line, through the wrapper.
   */
  function runSolve(line: Extract<ParsedLine, { kind: 'solve' }>): unknown {
    const { name, params, solve, parts } = line
    if (params === null) {
      // Section 9, Roots: a range search never runs once per point.
      const clause = parts.range === null ? [] : [parts.range.from, parts.range.to]
      for (const node of [parts.lhs, parts.rhs, ...clause]) {
        // Section 9a: a solve over a symbol or a formula with no value is the line's error.
        needValues(node, [parts.unknown])
        const list = listsIn(node).find((name) => name !== parts.unknown)
        if (list !== undefined) {
          throw new SheetError({ code: 'rangeSolveList', name: list })
        }
      }
      const { value, details } = solve.run(scope, solveText)
      lastSolve = details
      scope.set(name, value)
      return value
    }
    const fn = (...args: unknown[]) => {
      const own = new Map(params.map((param, i) => [param, args[i]]))
      const { value, details } = solve.run(new LayeredScope(scope, own), solveText)
      lastSolve = details
      return value
    }
    const read = [parts.lhs, parts.rhs, parts.guess, parts.range?.from, parts.range?.to].flatMap((node) => (node ? bodyNames(node) : []))
    const uses = read.filter((used) => used !== parts.unknown && !params.includes(used))
    const wrapped = calls.wrap({ name, params, solve: true, uses }, line.parts.lhs, fn)
    scope.set(name, wrapped)
    return wrapped
  }

  /** A range line (section 10): its list, assigned to its name if it has one. */
  function runRange(line: Extract<ParsedLine, { kind: 'range' }>): SheetList {
    const at = (node: MathNode): unknown => {
      needValues(node)
      const value: unknown = node.compile().evaluate(scope)
      if (isSheetList(value)) throw new SheetError({ code: 'rangeSingleValues' })
      return value
    }
    const list = ranges.range(at(line.start), at(line.end), line.step === null ? null : at(line.step), line.name)
    if (line.name !== null) scope.set(line.name, list)
    return list
  }

  /**
   * A table line (section 10): each argument a column, a list run point by
   * point, a single value filling its column. Lists must have one length, and
   * at least one argument must be a list.
   */
  function runTable(line: Extract<ParsedLine, { kind: 'table' }>): { view: TableView; failed: EngineMessage | null } {
    if (line.args.length === 0) throw new SheetError({ code: 'tableNeedsList' })
    // Section 9a, Tables and plots: an argument that is still a formula is the line's error.
    line.args.forEach((arg) => needValues(arg.node))
    const columns = line.args.map((arg) => ({
      arg,
      value: argValue(arg.node),
      name: isSymbolNode(arg.node) ? arg.node.name : arg.node.toString(),
    }))
    const listed = columns.filter((column) => isSheetList(column.value))
    if (listed.length === 0) throw new SheetError({ code: 'tableNeedsList' })
    const length = (listed[0].value as SheetList).length
    const other = listed.find((column) => (column.value as SheetList).length !== length)
    if (other) {
      throw new SheetError({ code: 'lengthsDiffer', a: listed[0].name, aLength: length, b: other.name, bLength: (other.value as SheetList).length })
    }
    const built = columns.map(({ arg, value }) => buildColumn(arg, pointsOf(value, length)))
    const own = columns.find(
      ({ arg, value }) => isSheetList(value) && !isSymbolNode(arg.node) && failureOf(value) !== null,
    )
    return {
      view: {
        columns: built.map(({ column }) => column),
        rows: Array.from({ length }, (_, i) => built.map(({ cells }) => cells[i])),
        rowFormats: Array.from({ length }, () => null),
      },
      failed: own ? failureOf(own.value as SheetList) : null,
    }
  }

  /**
   * A plot line (section 10, Plots): x and each y as for a table's columns,
   * one kind on y in the first series' unit, the clauses' marks and ranges in
   * the axes' units. A failed point is a gap and a × on the x axis; a series
   * whose every point failed is the line's error.
   */
  function runPlot(line: Extract<ParsedLine, { kind: 'plot' }>): { view: PlotView; failed: EngineMessage | null } {
    if (line.args.length < 2) throw new SheetError({ code: 'plotNeedsY' })
    line.args.forEach((arg) => needValues(arg.node))
    const values = line.args.map((arg) => argValue(arg.node))
    const [xArg, ...yArgs] = line.args
    const xList = values[0]
    // Two single values are one labelled dot (M4e); any other single x is still an error.
    const single = line.args.length === 2 && !isSheetList(xList) && !isSheetList(values[1])
    if (!isSheetList(xList) && !single) throw new SheetError({ code: 'xMustBeList', text: xArg.text })
    const length = isSheetList(xList) ? xList.length : 1
    values.forEach((value, i) => {
      if (isSheetList(value) && value.length !== length) {
        throw new SheetError({ code: 'lengthsDiffer', a: xArg.text, aLength: length, b: line.args[i].text, bLength: value.length })
      }
    })

    // Each series' kind: one per plot (section 10).
    const ys = yArgs.map((arg, i) => ({ arg, points: pointsOf(values[i + 1], length) }))
    if (!single) {
      const xs = xList as SheetList
      ys.forEach(({ arg, points }) => {
        if (points.every((point) => !point.ok)) {
          const first = firstFailure(new SheetList(points, { name: xArg.text, list: xs }))
          if (first !== null) throw new SheetError({ code: 'everyPointFailed', name: arg.text, at: first.at, inner: first.message })
        }
      })
    }
    const kinds = ys.map(({ points }) => kindName(points.find((point) => point.ok)!))
    const other = kinds.findIndex((kind) => JSON.stringify(kind) !== JSON.stringify(kinds[0]))
    if (other !== -1) {
      throw new SheetError({ code: 'mixedKinds', a: ys[0].arg.text, aKind: kinds[0], b: ys[other].arg.text, bKind: kinds[other] })
    }

    const xPoints = pointsOf(xList, length)
    const xAxis = axisUnit(xArg, xPoints, single)
    const yAxis = axisUnit(ys[0].arg, ys.flatMap(({ points }) => points), single)
    const numbers = (points: readonly Point[], unit: ShownUnit | null) =>
      points.map((point) => (point.ok ? numberIn(point.value, unit) : null))
    const x = single ? [] : numbers(xPoints, xAxis.unit)
    const series = single
      ? []
      : ys.map(({ arg, points }) => ({
          name: arg.text,
          tex: tableHeaderTex(arg.node, names),
          values: numbers(points, yAxis.unit),
        }))

    const failed: { x: number; message: EngineMessage }[] = []
    let firstFailed: EngineMessage | null | undefined = null
    if (!single) {
      const xs = xList as SheetList
      ys.forEach(({ points }) =>
        points.forEach((point, i) => {
          const at = x[i]
          if (!point.ok && at !== null) failed.push({ x: at, message: point.message })
        }),
      )
      firstFailed = ys
        .map(({ points }) => new SheetList(points, { name: xArg.text, list: xs }))
        .map(failureOf)
        .find((message) => message !== null)
    }

    const has = (kind: PlotClause['kind']) => line.clauses.some((clause) => clause.kind === kind)
    const logOn = (axis: 'x' | 'y') =>
      line.clauses.some((clause) => clause.kind === 'log' && clause.axis === axis)
    for (const [axis, data] of [
      ['x', x],
      ['y', series.flatMap((s) => s.values)],
    ] as const) {
      if (logOn(axis) && data.some((v) => v !== null && v <= 0)) throw new SheetError({ code: 'logNeedsPositive', axis })
    }
    const domain = (axis: 'x' | 'y'): readonly [number, number] | null => {
      const range = line.ranges.find((r) => r.axis === axis)
      if (!range) return null
      const unit = axis === 'x' ? xAxis : yAxis
      const end = (node: MathNode) => {
        const value = valueOf(node)
        const n = numberIn(value, unit.unit, unit.reference)
        if (n === null) throw new SheetError({ code: 'axisRangeKind', axis, range: range.text })
        return n
      }
      return [end(range.start), end(range.end)]
    }
    const marks = line.marks.map(({ node, text }) => {
      const value = valueOf(node)
      const n = numberIn(value, xAxis.unit, xAxis.reference)
      if (n === null || isSheetList(value)) throw new SheetError({ code: 'markKind', text })
      return { x: n, label: `${text} = ${display.show(value, xAxis.unit, settings)}` }
    })

    // Equal scales (M4e): from `equal` or a circle, on x and y of one kind.
    const equal = has('equal') || line.circles.length > 0
    if (equal && !sameKind(xAxis.reference, yAxis.reference)) throw new SheetError({ code: 'equalKinds' })
    if (equal && line.ranges.some((r) => r.axis === 'x') && line.ranges.some((r) => r.axis === 'y')) {
      throw new SheetError({ code: 'equalRanges' })
    }
    /** One value of a clause, or null when it is a list or not of `axis`'s kind. */
    const single1 = (node: MathNode, axis: typeof xAxis, span = false): { value: unknown; n: number } | null => {
      if (listsIn(node).length > 0) return null
      let value = valueOf(node)
      if (isSheetList(value)) return null
      if (span) value = temperatures.asStep(value)
      const n = numberIn(value, span ? spanUnit(axis.unit) : axis.unit, axis.reference)
      return n === null || !Number.isFinite(n) ? null : { value, n }
    }
    const pointLabel = (vx: unknown, vy: unknown): string => {
      const part = (value: unknown, unit: ShownUnit | null) => {
        const shown = display.show(value, unit, settings)
        const split = leadingNumber(shown)
        const minus = (text: string) => text.replace(/^-/, '\u2212')
        return split ? { number: minus(split.number), unit: split.rest.trim(), whole: minus(shown) } : { number: shown, unit: '', whole: shown }
      }
      const a = part(vx, xAxis.unit)
      const b = part(vy, yAxis.unit)
      if (a.unit === b.unit) return `(${a.number}, ${b.number})${a.unit === '' ? '' : ` ${a.unit}`}`
      return `(${a.whole}, ${b.whole})`
    }
    const dots: PlotView['dots'][number][] = []
    if (single) {
      const at = { x: numberIn(values[0], xAxis.unit), y: numberIn(values[1], yAxis.unit) }
      if (at.x === null || !Number.isFinite(at.x)) throw new SheetError({ code: 'xMustBeList', text: xArg.text })
      if (at.y === null || !Number.isFinite(at.y)) throw new SheetError({ code: 'plotNeedsY' })
      dots.push({
        x: at.x,
        y: at.y,
        label: pointLabel(values[0], values[1]),
        name: '',
        tex: '',
        against: {
          y: ys[0].arg.text,
          x: xArg.text,
          yTex: tableHeaderTex(ys[0].arg.node, names),
          xTex: tableHeaderTex(xArg.node, names),
        },
      })
    }
    for (const { pair, text } of line.points) {
      const wrong = () => new SheetError({ code: 'pointShape', text })
      if (pair === null) throw wrong()
      const px = single1(pair[0], xAxis)
      const py = single1(pair[1], yAxis)
      if (px === null || py === null) throw wrong()
      dots.push({
        x: px.n,
        y: py.n,
        label: pointLabel(px.value, py.value),
        name: text,
        tex: `\\left(${tableHeaderTex(pair[0], names)},\\;${tableHeaderTex(pair[1], names)}\\right)`,
        against: null,
      })
    }
    const circles = line.circles.map(({ centre, radius, text }) => {
      let cx = 0
      let cy = 0
      if (centre !== null) {
        const a = single1(centre[0], xAxis)
        const b = single1(centre[1], yAxis)
        if (a === null || b === null) throw new SheetError({ code: 'circleCentre', text })
        cx = a.n
        cy = b.n
      }
      const r = single1(radius, xAxis, true)
      const ry = r && numberIn(r.value, spanUnit(yAxis.unit), yAxis.reference)
      if (r === null || ry === null || !(r.n > 0) || !(ry > 0)) {
        throw new SheetError({ code: 'circleRadius', text })
      }
      const centreTex = centre === null ? '' : `\\left(${tableHeaderTex(centre[0], names)},\\;${tableHeaderTex(centre[1], names)}\\right)\\;`
      return { cx, cy, rx: r.n, ry, name: `circle ${text}`, tex: `\\text{circle }${centreTex}${tableHeaderTex(radius, names)}` }
    })
    const size = line.clauses.find((clause) => clause.kind === 'size')
    const sized = size?.kind === 'size' ? size.size : 'M'
    const title = line.clauses.find((clause) => clause.kind === 'title')
    const bracket = (unit: string) => (unit === '' ? '' : ` [${unit.replace(/ \/ /g, '/')}]`)
    const yLabel = single ? ys[0].arg.text : series.map((s) => s.name).join(', ')
    return {
      view: {
        x: { label: `${xArg.text}${bracket(xAxis.text)}`, unit: xAxis.text, log: logOn('x'), domain: domain('x'), values: x },
        y: {
          label: `${yLabel}${bracket(yAxis.text)}`,
          unit: yAxis.text,
          log: logOn('y'),
          domain: domain('y'),
        },
        series,
        marks,
        failed,
        dots,
        circles,
        equal: equal ? yUnitsPerX(xAxis, yAxis, [...circles.map((c) => c.rx), ...dots.map((d) => d.x), ...x]) : null,
        labelsDirect: has('labels-direct'),
        points: has('points'),
        ...(equal ? { width: SQUARE_SIZES[sized], height: SQUARE_SIZES[sized] } : PLOT_SIZES[sized]),
        title: title?.kind === 'title' ? title.text : null,
      },
      failed: firstFailed ?? null,
    }
  }

  /**
   * How many of the y axis's units make one of the x axis's, for equal scales
   * (section 10, M4e): read off one non-zero x value, in each axis's unit.
   */
  function yUnitsPerX(xAxis: { unit: ShownUnit | null }, yAxis: { unit: ShownUnit | null }, xs: readonly (number | null)[]): number {
    const at = xs.find((n) => n !== null && n !== 0 && Number.isFinite(n))
    if (at === undefined || at === null) return 1
    const [xUnit, yUnit] = [spanUnit(xAxis.unit), spanUnit(yAxis.unit)]
    const value = xUnit === null ? at : xUnit === 'percent' ? at / 100 : math.unit(at, xUnit.formatUnits())
    const inY = numberIn(value, yUnit)
    return inY === null || !Number.isFinite(inY) || inY === 0 ? 1 : inY / at
  }

  /** An axis's unit for a length on it, which in °C is a difference: K. */
  function spanUnit(unit: ShownUnit | null): ShownUnit | null {
    return unit !== null && unit !== 'percent' && hasOffset(unit) ? temperatures.plainUnit(unit) : unit
  }

  /** Warns of a value shown in °C or °F that may be meant the other way (section 5, Temperatures). */
  function warnIfUnsure(points: readonly Point[], unit: ShownUnit | null): void {
    for (const point of points) if (point.ok) temperatures.warnIfUnsure(point.value, unit)
  }

  /**
   * A table column's or a plot axis's unit: its argument's `in`, else its list
   * line's, else (`single`) the one unit a single value carries, else the one
   * the system picks for its largest value.
   */
  function columnUnit(
    arg: { node: MathNode; display: DisplayUnit | null },
    ok: readonly Extract<Point, { ok: true }>[],
    single = false,
  ): ShownUnit | null {
    const named = isSymbolNode(arg.node) ? listUnits.get(arg.node.name) : undefined
    let unit = shownUnit(arg.display) ?? named?.unit ?? null
    // A single value's axis takes the one unit it carries, as `dx = 0.08 mm` was typed (M4e).
    const own = single ? ok[0]?.value : undefined
    if (unit === null && math.isUnit(own) && own.units.length === 1 && own.units[0].power === 1) {
      unit = readUnit(own.formatUnits())
    }
    if (unit === null && ok.length > 0) {
      const largest = ok.reduce((a, b) => (magnitude(b.value) > magnitude(a.value) ? b : a))
      unit = readUnit(unitPart(display.show(largest.value, null, settings)))
    }
    return unit
  }

  /** An axis's unit, its text as a result writes it, and the value its kind is read from. */
  function axisUnit(
    arg: { node: MathNode; display: DisplayUnit | null },
    points: readonly Point[],
    single = false,
  ): { unit: ShownUnit | null; text: string; reference: unknown } {
    const ok = points.filter((point): point is Extract<Point, { ok: true }> => point.ok)
    const unit = columnUnit(arg, ok, single)
    warnIfUnsure(ok, unit)
    const sample = ok[0]?.value
    const text = sample === undefined ? '' : unitPart(display.show(sample, unit, settings))
    return { unit, text, reference: sample }
  }

  /** A value as a plain number in `unit` (null for none); null if it isn't of `reference`'s kind. */
  function numberIn(value: unknown, unit: ShownUnit | null, reference?: unknown): number | null {
    if (reference !== undefined && !sameKind(value, reference)) return null
    if (typeof value === 'number') return unit === 'percent' ? value * 100 : value
    if (!math.isUnit(value) || value.value === null) return null
    if (unit === null || unit === 'percent') {
      return value.dimensions.every((d) => d === 0) ? value.toNumber('') * (unit === 'percent' ? 100 : 1) : value.value
    }
    try {
      return temperatures.toUnit(value, unit).toNumber(unit.formatUnits())
    } catch {
      return null
    }
  }

  function sameKind(a: unknown, b: unknown): boolean {
    const dims = (v: unknown) =>
      math.isUnit(v) && !v.dimensions.every((d) => d === 0) ? v.dimensions.join(',') : typeof v === 'number' || math.isUnit(v) ? '' : null
    return dims(a) !== null && dims(a) === dims(b)
  }

  /** A value's kind, for the one-kind message: a length, a power (section 13). */
  function kindName(point: Point): ValueKind {
    if (!point.ok) return 'failed'
    const slot = display.slot(point.value, settings)
    if (slot === null) return 'value'
    if (slot.kind === 'dimensionless') return 'number'
    if (slot.kind === null) {
      return math.isUnit(point.value) ? { units: point.value.toSI().formatUnits() } : 'value'
    }
    return { kind: slot.kind }
  }

  /** A column's unit, header and cells, in its argument's unit, else its list's, else the sheet's system. */
  function buildColumn(
    arg: Extract<ParsedLine, { kind: 'table' }>['args'][number],
    points: readonly Point[],
  ): { column: TableColumn; cells: TableCell[] } {
    const header = tableHeaderTex(arg.node, names)
    const ok = points.filter((point): point is Extract<Point, { ok: true }> => point.ok)
    // One unit for the whole column.
    const unit = columnUnit(arg, ok)
    warnIfUnsure(ok, unit)
    const texts = points.map((point) => (point.ok ? display.show(point.value, unit, settings) : null))
    const first = texts.find((text) => text !== null) ?? ''
    const unitText = unitPart(first)
    const numbers = tableColumn(
      texts.filter((text): text is string => text !== null).map((text) => leadingNumber(text)?.number ?? text),
      settings.digits,
    )
    let k = 0
    const cells = points.map((point): TableCell => (point.ok ? { ok: true, text: numbers[k++] } : point))
    // The header's slot offers the first value in each unit; only an `in` on the argument counts as chosen.
    const offered = ok.length > 0 && unitText !== '' ? display.slot(ok[0].value, settings) : null
    return { column: { header, unit: unitText, slot: offered && { ...offered, chosen: arg.displayText } }, cells }
  }

  function magnitude(value: unknown): number {
    if (typeof value === 'number') return Math.abs(value)
    if (math.isUnit(value) && value.value !== null) return Math.abs(value.value)
    return 0
  }

  /** A table's or a plot's argument: run point by point when it names a list, else one value. */
  function argValue(node: MathNode): unknown {
    return listsIn(node).length > 0 ? iterate(node, new Map()) : valueOf(node)
  }

  /** A node's value where a line reads it by itself. */
  function valueOf(node: MathNode): unknown {
    return hold(node.compile().evaluate(scope) as unknown)
  }

  /** The names in a node that hold a list here, in order, each once. */
  function listsIn(node: MathNode, bound?: ReadonlyMap<string, unknown>): string[] {
    return [...new Set(usedNames(withoutIndexes(node, math)))].filter((name) => !bound?.has(name) && isSheetList(scope.peek(name)))
  }

  /**
   * An expression run once per point (section 10, iterating line): each list
   * name bound to its i-th value, lists paired point by point. A point whose
   * input failed, or whose run throws, fails alone.
   */
  function iterate(line: MathNode, outer: ReadonlyMap<string, unknown>): SheetList {
    const bound = new Map(outer)
    const expression = foldIndexes(line, bound)
    const names = listsIn(expression, bound)
    const lists = names.map((name) => scope.peek(name) as SheetList)
    const length = lists[0].length
    const other = lists.findIndex((list) => list.length !== length)
    if (other !== -1) {
      throw new SheetError({ code: 'lengthsDiffer', a: names[0], aLength: length, b: names[other], bLength: lists[other].length })
    }
    const code = expression.compile()
    const points: Point[] = []
    for (let i = 0; i < length; i++) {
      const own = new Map(bound)
      let input: Point | null = null
      lists.forEach((list, k) => {
        const point = list.points[i]
        if (!point.ok) input ??= point
        else own.set(names[k], point.value)
      })
      if (input !== null) {
        points.push(input)
        continue
      }
      const local = new LayeredScope(scope, own)
      try {
        const value: unknown = code.evaluate(local)
        // Section 10: a list times a matrix would hold a matrix at every point.
        const size = matrixSize(math, value)
        if (size !== null && size.reduce((total, n) => total * n, 1) * length > MAX_POINTS) throw tooManyValues(codeText(line))
        points.push({ ok: true, value: hold(value) })
      } catch (error) {
        points.push({ ok: false, message: messageOf(error, expression, (name) => local.get(name)) })
      }
    }
    return new SheetList(points, { name: names[0], list: lists[0] })
  }

  /**
   * An index on a whole list (section 3, An index), worked out before a line
   * runs once per point: the list's name is bound to each point inside the
   * run, and `Q_s[2] + Q_s` still means the second value of the whole list.
   */
  function foldIndexes(node: MathNode, bound: Map<string, unknown>): MathNode {
    return node.transform((child) => {
      const parts = indexParts(child)
      if (parts === null || !isSymbolNode(parts.object)) return child
      const name = parts.object.name
      if (bound.has(name) || !isSheetList(scope.peek(name))) return child
      const key = `__indexed${bound.size}`
      bound.set(key, child.compile().evaluate(new LayeredScope(scope, new Map(bound))))
      return new math.SymbolNode(key)
    })
  }

  /**
   * Aggregates over a list (section 10): `max(H_s)` takes the whole list. Each
   * such call is worked out first and stands in the node as a bound name, so
   * the rest of the line sees one value. A failed point fails the aggregate.
   */
  function foldAggregates(node: MathNode, bound: Map<string, unknown>): MathNode {
    return node.transform((child) => {
      if (!isFunctionNode(child) || !isSymbolNode(child.fn)) return child
      const name = child.fn.name
      if (!(AGGREGATES as readonly string[]).includes(name) || scope.holds(name)) return child
      if (!child.args.some((arg) => listsIn(arg).length > 0)) return child
      const values = child.args.flatMap((arg) => {
        if (listsIn(arg).length === 0) return [arg.compile().evaluate(scope) as unknown]
        const items = iterate(arg, new Map()).values()
        if (items === null) throw new SheetError({ code: 'hasFailedPoint', name: isSymbolNode(arg) ? arg.name : arg.toString() })
        return items
      })
      const key = `__aggregate${bound.size}`
      // The function a line calls, which takes temperatures in kelvin and holds the limit.
      const aggregate = (math as unknown as { expression: { mathWithTransform: Record<string, (...args: unknown[]) => unknown> } }).expression.mathWithTransform[name]
      bound.set(key, name === 'count' ? values.length : aggregate(...values))
      return new math.SymbolNode(key)
    })
  }

  /** A list's summary in the sheet's number form, in `unit` if the line chose one. */
  function summaryOf(list: SheetList, unit: ShownUnit | null, noun: 'values' | 'roots' = 'values'): EngineMessage {
    return listSummary(
      list,
      (value) => display.show(value, unit, settings),
      (value, like) => display.show(value, readUnit(like) ?? unit, settings),
      noun,
    )
  }

  /**
   * A matrix or a math.js range of more than 20 values, as it is shown
   * (section 10, M4e): a row of values reads as a list does, `2000 values,
   * 1 … 2000`; a matrix by its size, `100 × 100 matrix`. Its hover is the
   * first and last few values or rows, with their index. Null for anything
   * shown whole.
   */
  function largeMatrix(value: unknown, unit: ShownUnit | null): { summary: EngineMessage; preview: readonly PreviewRow[] } | null {
    const size = matrixSize(math, value)
    if (size === null || size.reduce((total, n) => total * n, 1) <= MAX_SHOWN_WHOLE) return null
    const rows = (math.isMatrix(value) ? value.toArray() : value) as unknown[]
    if (size.length === 1) {
      const list = new SheetList(rows.map((entry) => ({ ok: true, value: entry })))
      return { summary: summaryOf(list, unit), preview: previewOf(list, unit) }
    }
    const cell = (entry: unknown): string => (Array.isArray(entry) ? `[${ends(entry, cell).join(', ')}]` : display.show(entry, unit, settings))
    const preview = ends(rows, (row, i) => `${i + 1}: ${cell(row)}`)
    return { summary: { code: 'matrixSize', size }, preview }
  }

  /** Three from each end with `…` between, or all of up to seven. */
  function ends<T>(items: readonly T[], write: (item: T, index: number) => string): string[] {
    const n = items.length
    if (n <= 7) return items.map(write)
    return [...[0, 1, 2].map((i) => write(items[i], i)), '…', ...[n - 3, n - 2, n - 1].map((i) => write(items[i], i))]
  }

  /** A solved value's roots: written out, `1, 2, 3 m`, the unit once; or a summary with the count. */
  /** Up to five roots written out, the unit once, after the last: `0.07996, 0.1491, 0.2369 L / mol`. */
  function rootsWritten(list: SheetList, unit: ShownUnit | null): string {
    const values = list.values() ?? []
    const last = display.show(values[values.length - 1], unit, settings)
    const lastUnit = unitPart(last)
    const shownIn = readUnit(lastUnit) ?? unit
    const numbers = values.slice(0, -1).map((value) => {
      const text = display.show(value, shownIn, settings)
      const split = leadingNumber(text)
      return split !== null && split.rest.trim() === lastUnit ? split.number : text
    })
    return [...numbers, last].join(', ')
  }

  /** The hover of a list's summary: three points from each end, with their index. */
  function previewOf(list: SheetList, unit: ShownUnit | null): PreviewRow[] {
    const row = (i: number): PreviewRow => {
      const point = list.points[i]
      return point.ok ? `${i + 1}: ${display.show(point.value, unit, settings)}` : { code: 'previewFailed', index: i + 1, inner: point.message }
    }
    const n = list.length
    if (n <= 7) return list.points.map((_, i) => row(i))
    return [row(0), row(1), row(2), '…', row(n - 3), row(n - 2), row(n - 1)]
  }

  /** One value of a list in the unit its summary ends with, so `0 L/s` reads as the list does. */
  function likeList(list: SheetList, value: unknown): string {
    const last = [...list.points].reverse().find((point) => point.ok)
    if (!last?.ok) return display.show(value, null, settings)
    return display.show(value, readUnit(unitPart(display.show(last.value, null, settings))), settings)
  }

  /** `1 of 30 points failed. At Q_s = 0 L/s: …`, or null when none did. */
  function failureOf(list: SheetList): EngineMessage | null {
    const first = firstFailure(list)
    if (first === null) return null
    const failed = list.points.filter((point) => !point.ok).length
    return { code: 'pointsFailed', failed, of: list.length, at: first.at, inner: first.message }
  }

  /** A list's first failed point: where it is (`Q_s = 0 L/s`, or its index) and its message; null when none failed. */
  function firstFailure(list: SheetList): { at: PointAt; message: EngineMessage } | null {
    const i = list.points.findIndex((point) => !point.ok)
    if (i === -1) return null
    const point = list.points[i] as Extract<Point, { ok: false }>
    const origin = list.origin
    const input = origin?.list.points[i]
    const at: PointAt = origin && input?.ok ? { name: origin.name, value: likeList(origin.list, input.value) } : { index: i + 1 }
    return { at, message: point.message }
  }

  /** `f_d = f(Re_d, eps/D)` or `f(…)`: the line is just one call to a solve function. */
  function isSolveCall(node: MathNode): boolean {
    const call = isAssignmentNode(node) && !node.index ? node.value : node
    if (!isFunctionNode(call) || !isSymbolNode(call.fn)) return false
    const fn = scope.peek(call.fn.name)
    return isSheetFunction(fn) && fn.sheetFunction.solve === true
  }
}

/** A text, or a list with a text among its points (section 3, Conditionals and text). */
function isText(value: unknown): boolean {
  if (typeof value === 'string') return true
  return isSheetList(value) && value.points.some((point) => point.ok && typeof point.value === 'string')
}

/** A line's or an argument's `in <unit>` as the formatter takes it; null without one or for an unknown unit. */
function shownUnit(chosen: DisplayUnit | null): ShownUnit | null {
  return chosen?.kind === 'unit' ? chosen.unit : chosen?.kind === 'percent' ? 'percent' : null
}

/** The unit part of a shown value, `kN` of `12.5 kN`; empty for a plain number. */
function unitPart(shown: string): string {
  return leadingNumber(shown)?.rest.trim() ?? ''
}

/** A unit's text read as a display unit, or null when it isn't one (an empty text included). */
function readUnit(text: string): ShownUnit | null {
  const target = text === '' ? null : display.readTarget(text)
  return target?.kind === 'unit' ? target.unit : null
}

/** A column's points: a list's own, or one value at every point. */
function pointsOf(value: unknown, length: number): Point[] {
  return isSheetList(value) ? [...value.points] : Array.from({ length }, () => ({ ok: true as const, value }))
}

/** The property a format word sets. */
const property = (word: FormatWord) => (word.kind === 'highlight' ? 'color' : word.kind === 'text' ? 'textColor' : word.kind)

/**
 * The plain format with the first true rule applied for each property it sets
 * (section 3, A rule). A joined word sets each of its properties, the last
 * part winning where it names one twice.
 */
function resolveRules(plain: LineFormat, rules: readonly FormatRule[], truth: readonly boolean[]): LineFormat {
  const decided = new Set<string>()
  let format = plain
  rules.forEach((rule, index) => {
    if (!truth[index]) return
    const open = rule.words.filter((word) => !decided.has(property(word)))
    format = open.reduce(applyFormatWord, format)
    rule.words.forEach((word) => decided.add(property(word)))
  })
  return format
}

/** Which true rules set nothing of their own: every property they set is won by a true rule above. */
function overriddenRules(rules: readonly FormatRule[], truth: readonly boolean[]): boolean[] {
  const decided = new Set<string>()
  return rules.map((rule, index) => {
    if (!truth[index]) return false
    const overridden = rule.words.every((word) => decided.has(property(word)))
    rule.words.forEach((word) => decided.add(property(word)))
    return overridden
  })
}

function typesetLine(line: ParsedLine, names: Names): TypesetLine {
  if (line.kind === 'blank') return line.comment === null ? { kind: 'blank' } : { kind: 'comment', ...line.comment }
  if (line.kind === 'syntax-error') return { kind: 'unparsed', source: line.source }
  // Section 9a, Typeset: the keyword upright, then each name as a sheet name.
  // Every `in kN` is drawn, upright: the one `in` that shows typeset (#401).
  if (line.kind === 'symbols') {
    const declared = line.names.map((name, i) => {
      const unit = line.units[i]
      const kind = unit === null ? 'dimensionless' : unit.unit === null ? null : display.kindOf(unit.unit.dimensions)
      return { name, unit: unit?.text ?? null, kind }
    })
    const parts = declared.map(({ name, unit }) => (unit === null ? nameTex(name) : `${nameTex(name)}\\;\\mathrm{in}\\;${declaredUnitTex(unit, names)}`))
    return { kind: 'symbols', tex: `\\mathrm{${line.keyword}}\\;${parts.join(',\\,')}`, note: line.note, declared }
  }
  const { note, format } = line
  /** The row's cells; a typesetting bug must not hide the line, so it shows its code as text. */
  const row = (cells: () => { name: string | null; expression: string; aside?: string }, code: () => string): TypesetLine => {
    try {
      return { kind: 'math', ...cells(), note, format }
    } catch {
      return { kind: 'math', name: null, expression: textTex(code()), note, format }
    }
  }
  switch (line.kind) {
    case 'plot':
    case 'table': {
      const args = line.args.map((arg) => tableHeaderTex(arg.node, names)).join(',\\;')
      return { kind: 'math', name: null, expression: `\\mathrm{${line.kind}}\\left(${args}\\right)`, note, format }
    }
    case 'range':
      return row(() => rangeTex(line.name, line, names), () => line.source)
    case 'solve': {
      const inLine: Names = {
        ...names,
        isSheetName: (n) => n === line.parts.unknown || (line.params ?? []).includes(n) || names.isSheetName(n),
      }
      return row(() => solveTex(line.name, line.params, line.parts, inLine), () => line.parts.lhsText)
    }
    case 'parsed':
      return row(() => lineTex(line.node, names), () => line.node.toString())
  }
}

/** A declared unit, read outside the sheet's names; one that isn't a unit shows as typed. */
function declaredUnitTex(text: string, names: Names): string {
  try {
    return unitTex(parse(text), { ...names, isSheetName: () => false }) ?? textTex(text)
  } catch {
    return textTex(text)
  }
}

/** Whether two quantities are of one kind; null is a pure number. */
function sameDimensions(a: readonly number[] | null, b: readonly number[] | null): boolean {
  const pure = (d: readonly number[] | null) => d === null || d.every((x) => x === 0)
  if (pure(a) || pure(b)) return pure(a) && pure(b)
  return a.length === b.length && a.every((d, i) => Math.abs(d - b[i]) < 1e-12)
}

/**
 * A unit error from math.js (section 9a, the unit check): math.js's own wording, pinned by a test.
 * A comparison's `Cannot compare units` is not one: a comparison never fails the check.
 */
function isUnitError(error: unknown): boolean {
  return error instanceof Error && /^Units do not match|actual: Unit|expected: Unit|is no angle/.test(error.message)
}

function tableHeaderTex(node: MathNode, names: Names): string {
  try {
    return lineTex(node, names).expression
  } catch {
    return textTex(node.toString())
  }
}

// math.js's own wording (pinned by a test, so an upgrade that rewords it fails CI).
const UNDEFINED_NAME = /^Undefined (?:symbol|function) (\S+)$/

/** Turns math.js's bare "Undefined symbol x" into why it is undefined, when we know. */
function explain(
  message: EngineMessage,
  position: number,
  definedAt: ReadonlyMap<string, readonly number[]>,
  failed: ReadonlySet<string>,
): EngineMessage {
  const name = message.code === 'mathjs' ? UNDEFINED_NAME.exec(message.text)?.[1] : undefined
  if (name === undefined) return message
  if (failed.has(name)) return { code: 'errorAbove', name }
  if (definedAt.get(name)?.some((at) => at > position)) return { code: 'definedBelow', name }
  return message
}
