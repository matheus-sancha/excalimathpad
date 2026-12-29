import type { Kind } from './unitSystems.ts'

/**
 * The engine's messages (ADR 0007; docs/spec-v1.md section 13, and section
 * 14, 0.6.0: the engine returns codes, never words). Every error, warning,
 * rule warning and rename refusal the engine gives is one of these: a `code`
 * and its arguments. The engine holds no words and doesn't know the language;
 * the places that show a message word it through the text table of the
 * language shown (`wordMessage` in `src/text/engine.ts`).
 *
 * An argument is code as typed or a value as the sheet shows it (both the
 * same in every language), a number, or another message: `in k(1 s): …`
 * holds the body's own message, worded in its turn. A math.js error is
 * `mathjs` with math.js's raw text, which the Português table words when it
 * is one of the known patterns of section 13 and passes through otherwise.
 *
 * A new message adds a code here and its wording in both tables: the type
 * check fails a missing one. An argument that is an object never has a
 * `code` of its own: that marks a message inside a message.
 */
export type EngineMessage =
  // Reading and names
  | { code: 'definedBelow'; name: string }
  | { code: 'errorAbove'; name: string }
  | { code: 'lineFormName'; name: string }
  | { code: 'ifIsFunction' }
  | { code: 'oneStatement' }
  /** A warning: `K shadows the unit K`, or `the built-in`. */
  | { code: 'shadows'; name: string; what: ShadowedKind }
  /** A warning: `V reads as the unit V here: the variable is defined below`, or `its definition failed`. */
  | { code: 'readsAsUnit'; name: string; what: ShadowedKind; failed: boolean }
  /** A warning: `y isn't defined above this line`. */
  | { code: 'notDefinedAbove'; name: string }
  // Functions
  | { code: 'valueNotFunction'; name: string }
  | { code: 'isFunction'; name: string }
  | { code: 'argumentCount'; name: string; expected: number; got: number }
  | { code: 'endlessRecursion'; name: string }
  /**
   * An error inside a body, on the calling line: `in k(1 s): …`. Each
   * argument as the sheet shows it; null for a function that isn't the
   * sheet's, which has no name to show.
   */
  | { code: 'inCall'; name: string; args: readonly (string | null)[]; inner: EngineMessage }
  | { code: 'functionDisplayUnit' }
  /** A function the app turns off (`help`, `typed.clear`). */
  | { code: 'notSupported'; name: string }
  // Units and formats
  | { code: 'unknownUnit'; name: string }
  | { code: 'complexWithUnit' }
  /** `word` with its `@`. */
  | { code: 'unknownFormat'; word: string }
  /** `part` and `word` with their `@`: `Unknown format @blod in @text-red+blod`. */
  | { code: 'unknownFormatIn'; part: string; word: string }
  | { code: 'commentOnly'; word: string }
  | { code: 'rulesNeedMathLine' }
  // Conditionals and text
  | { code: 'textWithNumber' }
  | { code: 'textCompare' }
  | { code: 'ifArguments' }
  | { code: 'conditionBoolean' }
  | { code: 'conditionOneValue' }
  | { code: 'unitWithNumber'; unit: string; number: string }
  /** `unit` as typed after `in`. */
  | { code: 'textNoUnit'; unit: string }
  // Rules
  /** A rule's warning on its line: `if v > 3 kg: …`; the Rules list shows `inner` alone. */
  | { code: 'rule'; condition: string; inner: EngineMessage }
  | { code: 'notTrueOrFalse' }
  | { code: 'ruleAssigns' }
  | { code: 'ruleNeedsValue' }
  | { code: 'ruleTableResult' }
  /** A list in a condition of another length than the line's. */
  | { code: 'ruleListLength'; name: string; length: number; lineLength: number }
  /** Units of different kinds in a condition, as the sheet words it. */
  | { code: 'unitsDoNotMatch' }
  // Temperatures (section 5, Temperatures): values as the sheet shows them
  /** An error on a line's value, a warning inside a product: a temperature was added to a temperature. */
  | { code: 'temperatureSum' }
  /** An error: a temperature was taken from a difference. */
  | { code: 'temperatureSubtracted' }
  /** A difference compared with a temperature. */
  | { code: 'temperatureWithDifference' }
  /** `value` times a coefficient per degree; `difference` is what it may be meant as, null when unknown. */
  | { code: 'temperaturePerDegree'; value: string; difference: string | null }
  /** A warning: `20 degC` in a product is `kelvin`; the difference is written as `difference`. */
  | { code: 'temperatureCounts'; value: string; kelvin: string; difference: string }
  /** A warning: a value in K, likely a temperature, over °C or °F alone is read as a difference. */
  | { code: 'temperatureOverDegree'; kelvin: string; unit: string }
  /** A warning: a result shown in °C or °F, read as a `difference` or as a temperature. */
  | { code: 'temperatureOrDifference'; kelvin: string; difference: boolean }
  // Solve
  | { code: 'solveNeedsRange'; unknown: string }
  | { code: 'solveFunctionGuess'; unknown: string }
  | { code: 'solveNeedsGuess'; unknown: string }
  | { code: 'solveNeedsEquation' }
  | { code: 'solveParameter'; name: string }
  /** `range` is the range as the sheet shows it, `-10 .. 10`, `1 .. 30 L/s`. */
  | { code: 'noRootIn'; unknown: string; range: string; noValue: boolean; inner: EngineMessage | null }
  | { code: 'tooManyRoots'; unknown: string; range: string }
  | { code: 'rangeSolveList'; name: string }
  | { code: 'forNeedsEnds'; unknown: string }
  /** `from` and `to` as typed. */
  | { code: 'fromBelowTo'; unknown: string; from: string; to: string }
  | { code: 'endsSameKind'; unknown: string; from: string; to: string }
  /** A clause's own failure: `for Q: …`, `guess Q: …`; `clause` is code. */
  | { code: 'clause'; clause: string; inner: EngineMessage }
  /** `guess Q: not a number or a quantity`; `clause` is code. */
  | { code: 'notNumberOrQuantity'; clause: string }
  /** `label` is the clause as typed (`guess Q = 15 m`), `equation` the residual (`Hp(Q) - Hs(Q)`). */
  | { code: 'sidesUnits'; label: string; equation: string }
  /** `guess` is `Q = 15 L/s`; `searched` the range searched, or null when no point near it had a value. */
  | { code: 'noRootNear'; guess: string; searched: string | null; inner: EngineMessage | null }
  | { code: 'noConvergence'; unknown: string; iterations: number }
  | { code: 'sideNotNumber' }
  // Ranges, tables, plots
  /** `unit` is the start's unit, or empty. */
  | { code: 'rangeNeedsStep'; unit: string }
  | { code: 'stepNeverReaches'; step: string }
  | { code: 'rangeSameKind' }
  /** `what` is the name or the code; null for an unnamed range. */
  | { code: 'tooManyPoints'; what: string | null; limit: number }
  | { code: 'tooManyValues'; what: string; limit: number }
  | { code: 'lengthsDiffer'; a: string; aLength: number; b: string; bLength: number }
  | { code: 'passAsArgument'; name: string }
  /** `1 of 30 points failed. At Q_s = 0 L/s: …` */
  | { code: 'pointsFailed'; failed: number; of: number; at: PointAt; inner: EngineMessage }
  | { code: 'hasFailedPoint'; name: string }
  | { code: 'mixedKinds'; a: string; aKind: ValueKind; b: string; bKind: ValueKind }
  | { code: 'unknownPlotSetting'; text: string }
  | { code: 'logNeedsPositive'; axis: 'x' | 'y' }
  | { code: 'everyPointFailed'; name: string; at: PointAt; inner: EngineMessage }
  | { code: 'plotNeedsY' }
  | { code: 'xMustBeList'; text: string }
  | { code: 'markKind'; text: string }
  | { code: 'axisRangeKind'; axis: 'x' | 'y'; range: string }
  | { code: 'plotUnits' }
  | { code: 'tableNeedsList' }
  | { code: 'tableUnits' }
  | { code: 'rangePartNotNumber'; part: RangePart }
  | { code: 'rangeSingleValues' }
  | { code: 'indexPastEnd'; name: string; length: number }
  /** `label` is the index as typed, `x_r[0]`. */
  | { code: 'indexWhole'; label: string }
  | { code: 'indexOnName' }
  /** A range's end that isn't finite: by its code (`log(0)`), or, where that can't be found, by its part. */
  | { code: 'notFinite'; end: { text: string } | { part: RangePart }; value: number }
  | { code: 'tooLarge'; call: string }
  | { code: 'pointShape'; text: string }
  | { code: 'circleRadius'; text: string }
  | { code: 'circleCentre'; text: string }
  | { code: 'equalKinds' }
  | { code: 'equalRanges' }
  /** A list's hover row for a failed point: `3: failed: …`, its index from 1. */
  | { code: 'previewFailed'; index: number; inner: EngineMessage }
  // The words inside a result (section 8, Language; section 14, 0.6.0, #292): worded where they show
  /**
   * A list's one-row summary (section 10): `30 values, 12.04 … 33.18 m`, or with failed points
   * `29 of 30 values, …`; a solved value's roots, `13 roots, …` (section 9, Roots). `count` is the
   * points that hold a value, `of` all of them; `first` and `last` as the sheet shows them, `first`
   * null with one value, both null with none.
   */
  | { code: 'listSummary'; noun: 'values' | 'roots'; count: number; of: number; first: string | null; last: string | null }
  /** A list of texts (M4d): each text counted, most frequent first, `3 OK, 1 NOT OK`, then `1 failed`. */
  | { code: 'textCounts'; counts: readonly TextCount[]; failed: number }
  /** A matrix too large to show whole (M4e), by its size: `100 × 100 matrix`. */
  | { code: 'matrixSize'; size: readonly number[] }
  /** A rule's count on a list (M4c): `@red if H_s > 20 m: 4 of 30 points`, the rule as typed. */
  | { code: 'ruleCount'; rule: string; count: number; of: number }
  /** A plot of two single values' legend row (M4e): `H_s against Q_s`, each as typed. */
  | { code: 'against'; y: string; x: string }
  /** The same row's TeX: each side's TeX, with the words between them as `\\text{…}`. */
  | { code: 'againstTex'; y: string; x: string }
  // Formulas with symbols (section 9a)
  /** The bridge's size guard refused the formula (section 9a, Formula results). */
  | { code: 'formulaTooLarge' }
  /**
   * Outside the subset (section 9a, Formula results; #402): a formula with no value yet where a
   * line needs one, in a comparison, a conditional, a range, an index, a matrix, a solve, a table
   * or a plot. `symbol` is its first symbol with no value, in the sheet's order.
   */
  | { code: 'formulaNeedsValue'; name: string; symbol: string }
  /** The same for a symbol used there directly. */
  | { code: 'symbolNeedsValue'; name: string }
  /** A symbol before `(`: a call, as a value's is. */
  | { code: 'symbolNotFunction'; name: string }
  /** A function's name declared on a symbols line (section 9a, The symbols line): `sqrt`, or `if`. */
  | { code: 'symbolIsFunction'; name: string }
  /** A line form's keyword declared on a symbols line: `solve`, `symbols`. */
  | { code: 'symbolIsLineForm'; name: string }
  /** A format typed on a symbols line. */
  | { code: 'symbolsNoFormat' }
  /**
   * A warning: a later value of another kind than the symbol was declared (#401). `kind` is the
   * declared unit's kind, `dimensionless` for a pure number, or null off the kinds list: then
   * `unit` names it. `F was declared as a force`.
   */
  | { code: 'declaredAs'; name: string; kind: Kind | 'dimensionless' | null; unit: string | null }
  /**
   * A warning: `in <unit>` on a formula line names another kind (#401). `unit` is the formula's
   * unit in the sheet's system: `sigma is in N/m`; null for a pure number. `name` is null on a
   * bare expression.
   */
  | { code: 'formulaIsIn'; name: string | null; unit: string | null }
  // The app's own failure (section 4, Unexpected failures)
  | { code: 'unexpectedLine' }
  // A rename's refusals (section 4, Renaming a name)
  | { code: 'renameNotAName'; name: string }
  | { code: 'renameReserved'; name: string }
  | { code: 'renameTaken'; name: string }
  /** math.js's own error, as math.js wrote it. */
  | { code: 'mathjs'; text: string }

/** One text of a list of texts and how many of its points hold it (`textCounts`). */
export interface TextCount {
  text: string
  count: number
}

/** What a sheet name hides: a math.js unit or a built-in. */
export type ShadowedKind = 'unit' | 'builtIn'

/** A part of a range, `start .. end step s`. */
export type RangePart = 'start' | 'end' | 'step'

/** Where a list's first failed point is: at a value of the list it ran over, or by its index from 1. */
export type PointAt = { name: string; value: string } | { index: number }

/**
 * A value's kind, for the one-kind message of a plot: one of the unit kinds,
 * a plain number, the composed SI units of a kind off the list, any other
 * value, or a failed point.
 */
export type ValueKind = { kind: Kind } | { units: string } | 'number' | 'value' | 'failed'

export type MessageCode = EngineMessage['code']

/** One code's message. */
export type MessageOf<C extends MessageCode> = Extract<EngineMessage, { code: C }>

/** A math.js error's message, from its raw text. */
export function mathjsMessage(text: string): EngineMessage {
  return { code: 'mathjs', text }
}

/** Whether a value is an engine message: an object with a string `code`. */
export function isEngineMessage(value: unknown): value is EngineMessage {
  return typeof value === 'object' && value !== null && typeof (value as { code?: unknown }).code === 'string'
}
