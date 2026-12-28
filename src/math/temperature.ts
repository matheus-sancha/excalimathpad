import {
  isConstantNode,
  isMatrix,
  isOperatorNode,
  isParenthesisNode,
  isSymbolNode,
  isUnit,
  type MathJsInstance,
  type MathNode,
  type OperatorNode,
  type Unit,
} from 'mathjs'
import { SheetError } from './functions.ts'
import type { EngineMessage } from './messages.ts'

/**
 * Temperatures in °C and °F (docs/spec-v1.md section 5, Temperatures). math.js keeps `20 degC` as
 * the number 20 and adds the 273.15 only when it converts, so every calculation on it was wrong.
 * `guard` wraps what a line can call: a temperature in °C or °F goes into each operation in
 * kelvin, and the result is in kelvin.
 *
 * - **A temperature or a difference.** Both are in K, so the app keeps how many times a value
 *   counts from absolute zero (`Zeros`): 1 for a temperature, 0 for a difference, 2 for the sum of
 *   two temperatures. `T_3 - T_1` is 0 and `(T_1 + T_3)/2` is 1. A value in K can be either.
 * - **An error** says what to write where a temperature stands for a difference for certain; a
 *   **warning** where only the user can tell.
 * - **Part of a unit:** in `0.5 degC/W` and `12e-6/degC` a °C is a difference of 1 K.
 *
 * The engine hands in its math.js instance; this module uses only math.js's type guards itself.
 */

/** How often a value counts from absolute zero, from `low` to `high`: `300 K` is 0 or 1. */
interface Zeros {
  low: number
  high: number
  /** It may be meant the other way, so showing it in °C or °F is a warning. */
  unsure?: boolean
  /** The °C or °F it was typed in, until the sheet converts it: in a product it may stand for a difference. */
  typed?: string
}

const TEMPERATURE: Zeros = { low: 1, high: 1 }
const EITHER: Zeros = { low: 0, high: 1 }
const DIFFERENCE: Zeros = { low: 0, high: 0 }
/** More than this many zeros is a sum of temperatures; the weights of a mean may be rounded. */
const SUM = 1.5
const EPSILON = 1e-9
/** A plain K value above this is taken for a temperature next to one in °C, and below it for a difference (-73 °C). */
const LIKELY_TEMPERATURE = 200

/** What an operation found out about its result, which math.js's own copies don't carry. */
const zeros = new WeakMap<object, Zeros>()
/** Values a name, an argument or a list's point holds: no longer a number and its unit as typed. */
const held = new WeakSet<object>()
/** A product with a typed `0.5 degC` as it is with 0.5 K, for `P * 0.5 degC/W`; and the warning before it. */
const asDifference = new WeakMap<object, { product: unknown; before: EngineMessage | null }>()
/** The first warning of the line being run. */
let warning: EngineMessage | null = null

interface UnitPart {
  unit: { name: string; offset: number }
  power: number
}
const partsOf = (unit: Unit) => unit.units as unknown as UnitPart[]

/** `degC`, `degF`, `celsius`, `fahrenheit`: a unit that doesn't count from absolute zero. */
export function hasOffset(unit: Unit): boolean {
  const parts = partsOf(unit)
  return parts.length === 1 && parts[0].power === 1 && parts[0].unit.offset !== 0
}

/** Marks a value that is now a name's, an argument's or a point's, so `T_1/W` isn't read as a unit. */
export function hold<T>(value: T): T {
  if (isUnit(value)) held.add(value)
  return value
}

/** The line's first warning about a temperature, once. */
export function takeTemperatureWarning(): EngineMessage | null {
  const taken = warning
  warning = null
  return taken
}

const within = ({ low, high }: Zeros, n: number) => low - EPSILON <= n && n <= high + EPSILON
/** Whether a value surely isn't a difference. */
const counts = (z: Zeros) => !within(z, 0)

/** A value's elements: a matrix's, or the value alone. */
function elements(value: unknown): unknown[] {
  const inner: unknown = isMatrix(value) ? value.valueOf() : value
  return Array.isArray(inner) ? inner.flatMap(elements) : [inner]
}

export type Temperatures = ReturnType<typeof createTemperatures>

export function createTemperatures(math: MathJsInstance, show: (value: unknown, unit: Unit | null) => string) {
  const kelvin = math.unit('K')
  /** The unit of the same size that counts from absolute zero. */
  const plainUnits: Record<string, string> = { degC: 'K', degF: 'degR', celsius: 'kelvin', fahrenheit: 'rankine' }

  /** A quantity of temperature with a value, a difference included. */
  const isTemperature = (value: unknown): value is Unit =>
    isUnit(value) && value.value !== null && value.dimensions.every((d, i) => Math.abs(d - kelvin.dimensions[i]) < 1e-12)
  const temperaturesIn = (value: unknown): Unit[] =>
    isUnit(value) ? (isTemperature(value) ? [value] : []) : isMatrix(value) || Array.isArray(value) ? elements(value).filter(isTemperature) : []

  /** The net power of °C and °F in a unit: -1 for `W/(m^2 degC)`, 1 for `degC/W`. */
  const perDegree = (value: unknown): number =>
    isUnit(value) ? partsOf(value).reduce((sum, { unit, power }) => sum + (unit.offset === 0 ? 0 : power), 0) : 0

  function zerosOf(value: Unit): Zeros {
    if (hasOffset(value)) return { ...TEMPERATURE, typed: value.formatUnits() }
    const known = zeros.get(value)
    if (known !== undefined) return known
    if (value.units.length === 1) return EITHER
    // Worked out from other units: `P*R` with R in degC/W is a difference, `Q/(m*c)` can be either.
    return perDegree(value) > 0 ? DIFFERENCE : { ...EITHER, unsure: true }
  }
  /** Of all the temperatures in some values, or null when there are none. */
  function zerosIn(values: readonly unknown[]): Zeros | null {
    const found = values.flatMap(temperaturesIn).map(zerosOf)
    if (found.length === 0) return null
    return {
      low: Math.min(...found.map((z) => z.low)),
      high: Math.max(...found.map((z) => z.high)),
      unsure: found.some((z) => z.unsure),
      typed: found.find((z) => z.typed)?.typed,
    }
  }
  function tag<T>(result: T, z: Zeros | null): T {
    if (z !== null) for (const unit of temperaturesIn(result)) if (!zeros.has(unit) && !hasOffset(unit)) zeros.set(unit, z)
    return result
  }

  /** A value in kelvin: `20 degC` is 293.15 K. Anything that isn't a temperature is as it was. */
  function settle(value: unknown): unknown {
    if (isTemperature(value)) {
      if (value.units.length === 1 && !hasOffset(value)) return value
      if (hasOffset(value)) return tag(value.to(kelvin), zerosOf(value))
      const plain = kelvin.clone()
      plain.value = value.value
      return tag(plain, zerosOf(value))
    }
    if (temperaturesIn(value).length === 0) return value
    const inside = (item: unknown): unknown => (Array.isArray(item) ? item.map(inside) : settle(item))
    return isMatrix(value) ? math.matrix(inside(value.valueOf()) as never) : inside(value)
  }

  /** `K` for `degC`: the unit a difference is written in. */
  function plainUnit(unit: Unit): Unit {
    const plain = unit.clone()
    const [part] = partsOf(plain)
    part.unit = partsOf(math.unit(plainUnits[part.unit.name]))[0].unit
    return plain
  }

  /** The value in a unit of its kind: a difference of 30 K is `30 degC`, a temperature of 30 K `-243.15 degC`. */
  function toUnit(value: Unit, unit: Unit): Unit {
    if (!hasOffset(unit) || !isTemperature(value)) return value.to(unit)
    const plain = settle(value) as Unit
    if (within(zerosOf(value), 1) || counts(zerosOf(value))) return plain.to(unit)
    const difference = plain.to(plainUnit(unit))
    partsOf(difference)[0].unit = partsOf(unit)[0].unit
    return difference
  }

  function warn(message: EngineMessage) {
    warning ??= message
  }
  /** `20 degC` as typed, and as the difference it may be meant as, `20 K`. */
  function asTyped(value: Unit): { value: string; difference: string | null } {
    const { typed } = zerosOf(value)
    if (typed === undefined) return { value: show(value, null), difference: null }
    const shown = toUnit(value, math.unit(typed))
    return { value: show(shown, math.unit(typed)), difference: show(plainUnit(shown), plainUnit(math.unit(typed))) }
  }
  /** A temperature typed in °C or °F, or a sum of temperatures, that a product counts from absolute zero. */
  function warnOfZero(args: readonly unknown[]) {
    for (const value of args.flatMap(temperaturesIn)) {
      const z = zerosOf(value)
      if (z.low > SUM) warn({ code: 'temperatureSum' })
      else if (z.typed !== undefined && counts(z)) warn({ code: 'temperatureCounts', kelvin: show(value, kelvin), ...asTyped(value) } as EngineMessage)
    }
  }

  /** `300 K + 10 degC`, `dT < 40 degC` with dT in K: whether the K is a temperature decides if °C stands right. */
  function warnOfKelvin(args: readonly unknown[], suspicious: (kelvins: number) => boolean) {
    const found = args.flatMap(temperaturesIn)
    const either = found.some((value) => within(zerosOf(value), 0) && within(zerosOf(value), 1) && suspicious(Math.abs(value.value)))
    if (either) warnOfZero(found)
  }

  /** A line's or a point's value, before it is shown or assigned: a sum of temperatures is an error. */
  function finish<T>(value: T): T {
    for (const unit of temperaturesIn(value)) {
      if (zerosOf(unit).low > SUM) throw new SheetError({ code: 'temperatureSum' })
      hold(unit)
    }
    return value
  }

  /** Warns where a value shown in °C or °F may be meant the other way. */
  function warnIfUnsure(value: unknown, unit: Unit | string | null) {
    if (unit === null || typeof unit === 'string' || !hasOffset(unit) || !isTemperature(value)) return
    const z = zerosOf(value)
    if (z.unsure) warn({ code: 'temperatureOrDifference', kelvin: show(value, kelvin), difference: !within(z, 1) })
  }

  /** Two values that are compared: a difference against a temperature is an error. */
  function checkSameKind(values: readonly unknown[]) {
    const found = values.flatMap(temperaturesIn).map(zerosOf)
    const lowest = Math.min(...found.map((z) => z.high))
    if (found.some((z) => z.low > lowest + 0.5)) throw new SheetError({ code: 'temperatureWithDifference' })
  }

  type Fn = (...args: unknown[]) => unknown
  type Operation = (real: Fn, args: unknown[]) => unknown

  const valueless = (value: unknown): value is Unit => isUnit(value) && value.value === null
  /** `0.5 degC` still being typed as part of a unit, as in `0.5 degC/W`. */
  const isLiteral = (value: unknown) => isTemperature(value) && hasOffset(value) && !held.has(value)

  /** A temperature times or over a plain number: a mean's weight, or a temperature again. */
  function scaled(z: Zeros, by: number): Zeros {
    const [low, high] = [z.low * by, z.high * by].sort((a, b) => a - b)
    return within(z, 1) && by > 0 ? { ...z, low: Math.min(low, 1), high: Math.max(high, 1) } : { ...z, low, high }
  }
  const product =
    (divides: boolean): Operation =>
    (real, args) => {
      if (args.length > 2) return args.reduce((a, b) => run(product(divides), real, [a, b]))
      const [a, b] = args
      // `T_1/degC` is the number in °C.
      if (divides && valueless(b) && hasOffset(b) && isTemperature(a)) {
        warnIfUnsure(a, b)
        return toUnit(a, b).toNumber('')
      }
      if ((isLiteral(a) && valueless(b)) || (isLiteral(b) && valueless(a))) return real(a, b)
      const instead = divides && valueless(b) && isUnit(a) ? asDifference.get(a) : undefined
      if (instead !== undefined) {
        warning = instead.before
        return tag(real(instead.product, b), DIFFERENCE)
      }
      const before = warning
      const result = multiplied(real, a, b, divides)
      if (!divides && isLiteral(b) && isUnit(result)) asDifference.set(result, { product: real(settle(a), plainUnit(b as Unit)), before })
      return result
    }

  function multiplied(real: Fn, a: unknown, b: unknown, divides: boolean): unknown {
    const [n, value] = typeof b === 'number' ? [divides ? 1 / b : b, a] : typeof a === 'number' && !divides ? [a, b] : [null, null]
    if (n === null) {
      // A unit per degree is per degree of difference: `12e-6/degC * 30 degC`, `30 degC/(0.5 degC/W)`.
      const per = [a, b].find((x, i) => !isTemperature(x) && (divides && i === 1 ? perDegree(x) > 0 : perDegree(x) < 0))
      const wrong = per === undefined ? undefined : (per === a ? temperaturesIn(b) : temperaturesIn(a)).find((x) => counts(zerosOf(x)))
      if (wrong !== undefined) throw new SheetError({ code: 'temperaturePerDegree', ...asTyped(wrong) })
    }
    const z = n === null ? null : zerosIn([value])
    // A mean divides a sum of temperatures by their number.
    if (z === null || z.low <= SUM) warnOfZero([a, b])
    return tag(real(settle(a), settle(b)), z && scaled(z, n!))
  }

  const sum =
    (sign: 1 | -1): Operation =>
    (real, args) => {
      if (args.length > 2) return args.reduce((a, b) => run(sum(sign), real, [a, b]))
      const [a, b] = args.map((arg) => zerosIn([arg]))
      const result = real(...args.map(settle))
      if (!a || !b) return result
      if (sign === 1) warnOfKelvin(args, (kelvins) => kelvins > LIKELY_TEMPERATURE)
      const typed = a.typed ?? b.typed
      if (sign === 1) return tag(result, { low: a.low + b.low, high: a.high + b.high, unsure: a.unsure && b.unsure, typed })
      // `T_1 - 10 degC` may be meant as a temperature that is 10 K lower.
      return tag(result, { low: a.low - b.high, high: a.high - b.low, unsure: a.unsure || (counts(a) && counts(b)), typed })
    }

  /** Any other function: in kelvin, and a result in kelvin is of its arguments' kind. */
  const other: Operation = (real, args) => {
    const z = zerosIn(args)!
    const unitOf = (arg: unknown): Unit | null => {
      if (typeof arg === 'string' && !math.Unit.isValuelessUnit(arg)) return null
      const unit = typeof arg === 'string' ? math.unit(arg) : arg
      return valueless(unit) && hasOffset(unit) ? unit : null
    }
    const settled = args.map((arg) => {
      const unit = unitOf(arg)
      if (unit === null) return settle(arg)
      // `to(dT, degC)`, `number(dT, "degC")`, `round(T, 1, degC)`.
      args.flatMap(temperaturesIn).forEach((value) => warnIfUnsure(value, unit))
      return within(z, 1) || counts(z) ? arg : plainUnit(unit)
    })
    const result = real(...settled)
    if (args.some((arg) => typeof arg === 'function')) return result
    // `T_1 to K` says that the temperature is meant.
    return tag(result, args.some((arg, i) => i > 0 && valueless(arg)) ? { ...z, typed: undefined } : z)
  }
  const alike: Operation = (real, args) => {
    checkSameKind(args)
    warnOfKelvin(args, (kelvins) => kelvins !== 0 && kelvins < LIKELY_TEMPERATURE)
    return other(real, args)
  }
  const total: Operation = (real, args) => {
    const found = args.flatMap(temperaturesIn).map(zerosOf)
    const add = (end: 'low' | 'high') => found.reduce((all, z) => all + z[end], 0)
    return tag(real(...args.map(settle)), { ...zerosIn(args)!, low: add('low'), high: add('high') })
  }
  const spread: Operation = (real, args) => tag(real(...args.map(settle)), DIFFERENCE)
  const power: Operation = (real, args) => {
    warnOfZero(args)
    return real(...args.map(settle))
  }

  const operations: Record<string, Operation> = {
    multiply: product(false),
    dotMultiply: product(false),
    divide: product(true),
    dotDivide: product(true),
    add: sum(1),
    subtract: sum(-1),
    unaryMinus: (real, args) => {
      const z = zerosIn(args)!
      return tag(real(...args.map(settle)), { ...z, low: -z.high, high: -z.low })
    },
  }
  const assign = (operation: Operation, names: string) => names.split(' ').forEach((name) => (operations[name] = operation))
  assign(alike, 'equal unequal smaller smallerEq larger largerEq compare compareNatural deepEqual nearlyEqual min max mean median mode sort quantileSeq')
  assign(total, 'sum cumsum')
  assign(spread, 'std mad diff')
  assign(power, 'pow dotPow sqrt cbrt square cube nthRoot nthRoots inv prod dot cross kron hypot norm distance')

  const run = (operation: Operation, real: Fn, args: unknown[]) =>
    args.some((arg) => temperaturesIn(arg).length > 0) || (operation === operations.divide && asDifference.has(args[0] as object)) ? operation(real, args) : real(...args)

  /** Wraps every function a line can call, as `guardEngine` (`limits.ts`) does for the limit. */
  function guard() {
    const visible = (math as unknown as { expression: { mathWithTransform: Record<string, unknown> } }).expression.mathWithTransform
    for (const name of Object.keys(visible)) {
      const real = visible[name] as Fn & { rawArgs?: boolean }
      // A raw-arguments function evaluates its own; a text shows the value as typed.
      if (typeof real !== 'function' || real.rawArgs || /^(?:[A-Z_]|(?:format|print|string|typed|unit)$)/.test(name)) continue
      const guarded = (...args: unknown[]) => run(operations[name] ?? other, real, args)
      // math.js reads its markers (the signatures, the TeX) off the function.
      visible[name] = Object.defineProperties(guarded, Object.getOwnPropertyDescriptors(real))
    }
  }

  /**
   * `20 degC` in a formula as `293.15 K`, and the `0.5 degC` of `0.5 degC/W` as `0.5 K`, before
   * the formula's factors are ordered (section 9a). `taken` names are the sheet's.
   */
  function inKelvin(node: MathNode, taken: (name: string) => boolean): MathNode {
    const product = (part: MathNode | null): part is OperatorNode => isOperatorNode(part) && /^(?:multiply|divide|pow)$/.test(part.fn)
    /** Units alone: `W`, `m^2 K`. */
    const isUnits = (part: MathNode): boolean =>
      isParenthesisNode(part) ? isUnits(part.content) : isSymbolNode(part) ? math.Unit.isValuelessUnit(part.name) && !taken(part.name) : product(part) && isUnits(part.args[0]) && (part.fn === 'pow' || isUnits(part.args[1]))
    // The `0.5 degC` of `P * 0.5 degC/W`.
    const differences = new Set<MathNode>()
    node.traverse((part) => {
      if (!isOperatorNode(part) || part.fn !== 'divide' || !isUnits(part.args[1])) return
      let last = part.args[0]
      while (isOperatorNode(last) && last.fn === 'multiply' && !last.implicit) last = last.args[1]
      differences.add(last)
    })
    return node.transform((part, _, parent) => {
      if (!isOperatorNode(part) || part.fn !== 'multiply') return part
      const [number, name] = part.args
      if (!isConstantNode(number) || !isSymbolNode(name) || !isUnits(name) || !hasOffset(math.unit(name.name))) return part
      const typed = math.unit(Number(number.value), name.name)
      const isDifference = differences.has(part) || (product(parent) && parent.args.some((arg) => arg !== part && isUnits(arg)))
      const plain = isDifference ? plainUnit(typed) : (settle(typed) as Unit)
      const unit = plain.formatUnits()
      if (taken(unit)) return part
      return new math.OperatorNode('*', 'multiply', [new math.ConstantNode(Number(plain.toNumber(unit).toPrecision(15))), new math.SymbolNode(unit)], true)
    })
  }

  return { inKelvin, settle, toUnit, plainUnit, finish, warnIfUnsure, checkSameKind, isTemperature, isSure: (value: Unit) => within(zerosOf(value), 1) && !zerosOf(value).unsure, guard }
}
