import type { EvalFunction, MathJsInstance, MathNode, Unit } from 'mathjs'
import { SheetError, messageOf } from './functions.ts'
import { SheetList } from './lists.ts'
import type { EngineMessage } from './messages.ts'
import { leadingNumber } from './numbers.ts'
import { RANGE_POINTS, solveNear, solveRange } from './solver.ts'
import { hasOffset, hold, type Temperatures } from './temperature.ts'

/**
 * A solve line run against the sheet (docs/spec-v1.md section 9). The engine
 * hands in its math.js instance and the parts of the line, already parsed with
 * its captured `parse` (ADR 0005); this module never imports math.js at
 * runtime.
 *
 * - **Residual:** `lhs - rhs`, each side evaluated by math.js in a scope where
 *   the unknown wins over every other meaning: a variable above, a unit, or
 *   the function being defined. The two sides are reduced to SI numbers here,
 *   so a dimension mismatch is the app's own message.
 * - **Unknown:** takes the guess's dimension. The solver sees SI numbers; the
 *   unknown is that number in the guess's SI unit.
 * - **Guess:** evaluated each time the solve runs, in the scope at that point,
 *   where the unknown is hidden: the guess can't use it.
 * - **Failure** throws a `SheetError`. No root and no convergence are marked
 *   `outsideDomain`, so an outer solve treats a trial point where an inner
 *   solve fails as having no value there (section 9, Nested solves). Every
 *   other error, a units error included, fails the outer line at once.
 */

/** A scope as math.js reads it. */
export interface Scope {
  get(name: string): unknown
  set(name: string, value: unknown): unknown
  has(name: string): boolean
  keys(): IterableIterator<string>
}

/** Names of this layer win over the parent's; writes stay in the layer. */
export class LayeredScope implements Scope {
  private readonly own: Map<string, unknown>
  private readonly parent: Scope
  private readonly hidden: ReadonlySet<string>

  constructor(parent: Scope, own: Map<string, unknown>, hidden: readonly string[] = []) {
    this.parent = parent
    this.own = own
    this.hidden = new Set(hidden)
  }

  get(name: string): unknown {
    if (this.own.has(name)) return this.own.get(name)
    return this.hidden.has(name) ? undefined : this.parent.get(name)
  }

  set(name: string, value: unknown) {
    this.own.set(name, hold(value))
    return this
  }

  has(name: string): boolean {
    return this.own.has(name) || (!this.hidden.has(name) && this.parent.has(name))
  }

  delete(name: string): boolean {
    return this.own.delete(name)
  }

  clear() {
    this.own.clear()
  }

  forEach(callback: (value: unknown, key: string) => void) {
    for (const key of this.keys()) callback(this.get(key), key)
  }

  *keys(): IterableIterator<string> {
    const seen = new Set<string>()
    for (const key of this.own.keys()) {
      seen.add(key)
      yield key
    }
    for (const key of this.parent.keys()) {
      if (!seen.has(key) && !this.hidden.has(key)) yield key
    }
  }
}

/** A solve line's parts, parsed: a guess (a solve function) or a search range (a solved value). */
export interface SolveParts {
  unknown: string
  lhs: MathNode
  rhs: MathNode
  guess: MathNode | null
  range: { from: MathNode; to: MathNode } | null
  /** As typed, for messages. */
  lhsText: string
  rhsText: string
  guessText: string | null
  rangeText: { from: string; to: string } | null
}

/**
 * How a converged solve went (section 4, Solve details). Plain text in the
 * section 5 form, except the residual and the bracket, which read as they fall.
 */
export type SolveDetails = GuessDetails | RangeDetails

/** A guess solve's details. */
export interface GuessDetails {
  method: 'Brent'
  iterations: number
  /** Residual evaluations, the bracket search's included. */
  evaluations: number
  /** The residual at the root, in SI units: `3.6·10⁻¹⁵ m`. */
  residual: string
  /** The final bracket, in the guess's unit: `18.80720968133 .. 18.80720968134 L / s`. */
  bracket: string
}

/** A range solve's details (section 4, Solve details): never "all roots". */
export interface RangeDetails {
  method: 'scan'
  /** The range searched, in the low end's unit: `1 .. 30 L / s`. */
  range: string
  points: number
  /** Each root as it falls, its residual in SI, and whether it only touches zero. */
  roots: readonly { value: string; residual: string; touching: boolean }[]
  /** Sign changes rejected as poles or jumps. */
  rejected: number
}

/** How values read in messages and details: the engine's `display.show`. */
export interface SolveText {
  /** A value in the sheet's number form, in `unit` (a valueless unit) if given. */
  show(value: unknown, unit: Unit | null): string
  /** A value as it falls: 13 significant digits, in `unit` if given. */
  exact(value: unknown, unit: Unit | null): string
}

export interface CompiledSolve {
  readonly unknown: string
  /** Runs the solve against `scope`. Throws a `SheetError` when it fails. */
  run(scope: Scope, text: SolveText): { value: unknown; details: SolveDetails }
}

interface Reduced {
  number: number
  dimensions: readonly number[] | null
  /** The SI unit of a quantity, as text; null for a number. */
  unit: string | null
}

const NO_VALUE: Reduced = { number: Number.NaN, dimensions: null, unit: null }

export function createSolver(math: MathJsInstance, temperatures: Temperatures) {
  const isUnit = (value: unknown): value is Unit => math.isUnit(value)

  /** A side's value as an SI number and its dimensions; NaN where it has none. */
  function reduce(typed: unknown): Reduced {
    const value = temperatures.settle(typed)
    if (typeof value === 'number') return { number: value, dimensions: null, unit: null }
    if (isUnit(value) && value.value !== null) {
      if (value.dimensions.every((d) => d === 0)) return { number: value.value, dimensions: null, unit: null }
      return { number: value.value, dimensions: value.dimensions, unit: value.toSI().formatUnits() }
    }
    // A complex number (sqrt of a negative) has no value on the real line.
    if (math.isComplex(value)) return NO_VALUE
    throw new SheetError({ code: 'sideNotNumber' })
  }

  return {
    compile(parts: SolveParts): CompiledSolve {
      const lhs = parts.lhs.compile()
      const rhs = parts.rhs.compile()
      const guess = parts.guess?.compile() ?? null
      const ends = parts.range && { from: parts.range.from.compile(), to: parts.range.to.compile() }
      const { unknown } = parts
      const equation = `${parts.lhsText} - ${wrap(parts.rhsText)}`

      /** The residual of the equation at SI numbers of the unknown, in the dimension `template` has. */
      function residualAt(scope: Scope, start: unknown, mismatch: string) {
        const template = isUnit(start) ? (temperatures.settle(start) as Unit).toSI() : null
        const own = new Map<string, unknown>()
        const local = new LayeredScope(scope, own)
        const state: { lastInner: EngineMessage | null; unit: string | null } = { lastInner: null, unit: null }
        const trial = (x: number): unknown => {
          if (template === null) return x
          const value = template.clone()
          value.value = x
          return temperatures.likeStart(value, start as Unit)
        }
        const side = (code: EvalFunction): { value: unknown; reduced: Reduced } => {
          try {
            const value = code.evaluate(local) as unknown
            return { value, reduced: reduce(value) }
          } catch (error) {
            if (error instanceof SheetError && error.outsideDomain) {
              state.lastInner = error.sheetMessage
              return { value: null, reduced: NO_VALUE }
            }
            if (error instanceof SheetError) throw error
            throw new SheetError(messageOf(error, parts.lhs, (name) => local.get(name)))
          }
        }
        const residual = (x: number): number => {
          own.set(unknown, trial(x))
          const sides = [side(lhs), side(rhs)]
          temperatures.checkSameKind(sides.map(({ value }) => value))
          const [left, right] = sides.map(({ reduced }) => reduced)
          if (Number.isNaN(left.number) || Number.isNaN(right.number)) return Number.NaN
          if (!sameDimensions(left.dimensions, right.dimensions)) {
            throw new SheetError({ code: 'sidesUnits', label: mismatch, equation })
          }
          // The residual's SI unit, from the left side at the latest point with a value.
          state.unit = left.unit
          return left.number - right.number
        }
        return { residual, trial, state }
      }

      /** A clause's value, read with the unknown hidden: a number or a quantity, else `<what>: …`. */
      function clauseValue(code: EvalFunction, node: MathNode, at: Scope, what: string): unknown {
        let value: unknown
        try {
          value = hold(code.evaluate(new LayeredScope(at, new Map(), [unknown])))
        } catch (error) {
          throw new SheetError({ code: 'clause', clause: what, inner: messageOf(error, node, (name) => at.get(name)) })
        }
        if (typeof value === 'number' && Number.isFinite(value)) return value
        if (isUnit(value) && value.value !== null && Number.isFinite(value.value)) return value
        throw new SheetError({ code: 'notNumberOrQuantity', clause: what })
      }

      function runGuess(scope: Scope, text: SolveText, code: EvalFunction, node: MathNode) {
        const start = clauseValue(code, node, scope, `guess ${unknown}`)
        const guessUnit = isUnit(start) ? valueless(start) : null
        const { residual, trial, state } = residualAt(scope, start, `guess ${unknown} = ${parts.guessText}`)
        const x0 = reduce(start).number
        const outcome = solveNear(residual, x0)
        if (outcome.kind === 'no-convergence') {
          throw new SheetError({ code: 'noConvergence', unknown, iterations: outcome.iterations }, false, true)
        }
        if (outcome.kind === 'no-root') {
          const searched = outcome.searched === null ? null : range(outcome.searched, (x) => text.show(trial(x), guessUnit))
          const guessed = `${unknown} = ${text.show(start, guessUnit)}`
          throw new SheetError({ code: 'noRootNear', guess: guessed, searched, inner: state.lastInner }, false, true)
        }
        const value = trial(outcome.x)
        const unitText = state.unit
        const residualIn = unitText === null ? null : math.unit(unitText)
        const details: GuessDetails = {
          method: 'Brent',
          iterations: outcome.iterations,
          evaluations: outcome.evaluations,
          residual: text.exact(unitText === null ? outcome.residual : math.unit(outcome.residual, unitText), residualIn),
          bracket: range(outcome.bracket, (x) => text.exact(trial(x), guessUnit)),
        }
        return { value: inUnitOf(value, guessUnit), details }
      }

      function runRange(scope: Scope, text: SolveText, codes: { from: EvalFunction; to: EvalFunction }) {
        const { from: fromText, to: toText } = parts.rangeText as { from: string; to: string }
        const nodes = parts.range as { from: MathNode; to: MathNode }
        const label = `for ${unknown} = ${fromText} .. ${toText}`
        const from = clauseValue(codes.from, nodes.from, scope, `for ${unknown}`)
        const to = clauseValue(codes.to, nodes.to, scope, `for ${unknown}`)
        temperatures.checkAlike([from, to])
        const a = reduce(from)
        const b = reduce(to)
        if (!sameDimensions(a.dimensions, b.dimensions)) {
          throw new SheetError({ code: 'endsSameKind', unknown, from: fromText, to: toText })
        }
        if (!(a.number < b.number)) throw new SheetError({ code: 'fromBelowTo', unknown, from: fromText, to: toText })
        const unit = isUnit(from) ? valueless(from) : null
        const { residual, trial, state } = residualAt(scope, from, label)
        const outcome = solveRange(residual, a.number, b.number)
        const shown = (x: number) => text.show(trial(x), unit)
        const searched = range([a.number, b.number], shown)
        if (outcome.kind === 'no-convergence') {
          throw new SheetError({ code: 'noConvergence', unknown, iterations: outcome.iterations })
        }
        if (outcome.kind === 'too-many') throw new SheetError({ code: 'tooManyRoots', unknown, range: searched })
        if (outcome.kind === 'no-root') {
          const inner = outcome.hadValue ? state.lastInner : null
          throw new SheetError({ code: 'noRootIn', unknown, range: searched, noValue: !outcome.hadValue, inner })
        }
        const values = outcome.roots.map((root) => inUnitOf(trial(root.x), unit))
        const unitText = state.unit
        const residualIn = unitText === null ? null : math.unit(unitText)
        const details: RangeDetails = {
          method: 'scan',
          range: range([a.number, b.number], shown),
          points: RANGE_POINTS,
          roots: outcome.roots.map((root, i) => ({
            value: text.exact(values[i], unit),
            residual: text.exact(unitText === null ? root.residual : math.unit(root.residual, unitText), residualIn),
            touching: root.touching,
          })),
          rejected: outcome.rejected,
        }
        const value = values.length === 1 ? values[0] : new SheetList(values.map((v) => ({ ok: true, value: v })))
        return { value, details }
      }

      return {
        unknown,
        run(scope, text) {
          if (ends !== null) return runRange(scope, text, ends)
          if (guess === null || parts.guess === null) throw new SheetError({ code: 'solveNeedsGuess', unknown })
          return runGuess(scope, text, guess, parts.guess)
        },
      }
    },
  }

  /** A root in its clause's unit; a temperature stays in K, where it can be a difference too, and a difference stays one. */
  function inUnitOf(value: unknown, unit: Unit | null): unknown {
    return unit === null || hasOffset(unit) || temperatures.isRise(value) ? value : (value as Unit).to(unit)
  }

  function valueless(value: Unit): Unit {
    return math.unit(value.formatUnits())
  }
}

/** `0.9 .. 240 L / s`: the unit once, after the high end. */
function range([low, high]: readonly [number, number], show: (x: number) => string): string {
  const from = show(low)
  const to = show(high)
  return `${leadingNumber(from)?.number ?? from} .. ${to}`
}

/** `Hs(Q)` stays as it is; `a + b` is bracketed after a minus. */
function wrap(text: string): string {
  return /^[\w.()\s^*/]+$/.test(text) && !/^\s*-/.test(text) ? text : `(${text})`
}

function sameDimensions(a: readonly number[] | null, b: readonly number[] | null): boolean {
  if (a === null || b === null) return a === b
  return a.every((d, i) => Math.abs(d - b[i]) < 1e-12)
}
