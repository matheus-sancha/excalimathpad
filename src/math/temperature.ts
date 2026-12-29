import {
  isConstantNode,
  isMatrix,
  isOperatorNode,
  isParenthesisNode,
  isSymbolNode,
  isUnit,
  type MathJsInstance,
  type MathNode,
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
 * - **How often a value counts from absolute zero** (`Zeros`) tells a temperature from a
 *   difference: once, or not at all. Sums and differences add it up: `T_3 - T_1` is 0,
 *   `(T_1 + T_3)/2` is 1. A value typed in K can be either, so the count is a range.
 * - **The gate** (`gate`): only `+`, `-` and a number's `*` and `/` take a count that is neither.
 *   Everything else that gets a value (a name, an argument, a point, a function, a comparison, a
 *   unit it is shown in) refuses one, so no sum of temperatures gets past the next step.
 * - **What the app doesn't know is unsure:** a value with no count on it, and a function not
 *   listed below, end in a warning, not in silence.
 * - **Part of a unit:** in `0.5 degC/W` and `12e-6/degC` a °C is a difference of 1 K. math.js reads
 *   `U*A*0.5 degC/W` from the left, so `0.5 degC` is told from the units after it (`readUnits`).
 *
 * The engine hands in its math.js instance; this module uses only math.js's type guards itself.
 */

/** How often a value counts from absolute zero, from `low` to `high`: `300 K` is 0 or 1. */
interface Zeros {
  low: number
  high: number
  /** It may well be meant the other way, so showing it in °C or °F is a warning. */
  unsure?: boolean
  /** The °C or °F it was typed in, until the sheet converts it: in a product it may stand for a difference. */
  typed?: string
}

const TEMPERATURE: Zeros = { low: 1, high: 1 }
const EITHER: Zeros = { low: 0, high: 1 }
const DIFFERENCE: Zeros = { low: 0, high: 0 }
/** What the app knows nothing about. */
const UNKNOWN: Zeros = { ...EITHER, unsure: true }
/** More than this many zeros is a sum of temperatures. */
const SUM = 1.5
/** The weights of a mean may be rounded: `0.333`. */
const TOLERANCE = 0.01
/** A plain K value above this is taken for a temperature, and below it for a difference (-73 °C). */
const LIKELY_TEMPERATURE = 200

/** What an operation found out about its result, which math.js's own copies don't carry. */
const zeros = new WeakMap<object, Zeros>()
/** Values a name, an argument or a point holds: no longer a number and its unit as typed. */
const held = new WeakSet<object>()
/** The `0.5 degC` of `P * 0.5 degC/W`, or the `[0.2, 0.5] degC` there, which the units after it make part of a unit. */
const inUnit = new WeakSet<object>()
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

const within = ({ low, high }: Zeros, n: number) => low - TOLERANCE <= n && n <= high + TOLERANCE

/**
 * The gate: whether a count is a temperature's, a difference's or can be either, as 1, 0 or both.
 * One that is neither (`T_1 + T_3`, `T_3 - T_1 - T_1`) is an error that says what to write.
 */
function gate(z: Zeros): Zeros {
  const [difference, temperature] = [within(z, 0), within(z, 1)]
  if (!difference && !temperature) throw new SheetError({ code: z.high < 0 ? 'temperatureSubtracted' : 'temperatureSum' })
  return { ...z, low: difference ? 0 : 1, high: temperature ? 1 : 0 }
}
/** Whether a value surely isn't a difference. */
const counts = (z: Zeros) => !within(z, 0)
const isEither = (z: Zeros) => within(z, 0) && within(z, 1)

/** A value's elements: a matrix's, or the value alone. */
function elements(value: unknown): unknown[] {
  const inner: unknown = isMatrix(value) ? value.valueOf() : value
  return Array.isArray(inner) ? inner.flatMap(elements) : [inner]
}

/**
 * A value that is now a name's, an argument's or a point's: past the gate, and no longer a number
 * beside its unit, so `T_1/W` isn't read as a unit.
 */
export function hold<T>(value: T): T {
  if (typeof value === 'number') return value
  for (const item of elements(value)) {
    if (!isUnit(item)) continue
    const z = zeros.get(item)
    if (z !== undefined) gate(z)
    held.add(item)
  }
  return value
}

/** The line's first warning about a temperature, once. */
export function takeTemperatureWarning(): EngineMessage | null {
  const taken = warning
  warning = null
  return taken
}

/** How a math.js node compiles, and what it compiles to. */
type Compile = (namespace: unknown, argNames: Record<string, boolean>) => (scope: unknown, args: unknown, context: unknown) => unknown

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
    // Worked out from other units: `P*R` with R in degC/W is a difference, `Q/(m*c)` can be either.
    return zeros.get(value) ?? (value.units.length > 1 && perDegree(value) > 0 ? DIFFERENCE : UNKNOWN)
  }
  /** Of all the temperatures in some values, or null when there are none. Of two kinds it is unsure. */
  function zerosIn(values: readonly unknown[]): Zeros | null {
    const found = values.flatMap(temperaturesIn).map(zerosOf)
    if (found.length === 0) return null
    const [low, high] = [Math.min(...found.map((z) => z.low)), Math.max(...found.map((z) => z.high))]
    return {
      low,
      high,
      unsure: found.some((z) => z.unsure || (isEither({ low, high }) && !isEither(z))),
      typed: found.find((z) => z.typed)?.typed,
    }
  }
  /** Gives a result's temperatures their count: one for all, or each its own. */
  function tag<T>(result: T, z: Zeros | null | ((i: number) => Zeros)): T {
    if (z === null) return result
    temperaturesIn(result).forEach((unit, i) => {
      if (!zeros.has(unit) && !hasOffset(unit)) zeros.set(unit, typeof z === 'function' ? z(i) : z)
    })
    return result
  }
  /** The gate for values an operation takes: the temperatures among them. */
  function pass(args: readonly unknown[]): Unit[] {
    const found = args.flatMap(temperaturesIn)
    for (const value of found) gate(zerosOf(value))
    return found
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
    return temperaturesIn(value).length === 0 ? value : each(value, settle)
  }
  /** A matrix with every element replaced. */
  function each(value: unknown, change: (item: unknown) => unknown): unknown {
    const inside = (item: unknown): unknown => (Array.isArray(item) ? item.map(inside) : change(item))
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
    return within(gate(zerosOf(value)), 1) ? (settle(value) as Unit).to(unit) : asDegrees(value, unit)
  }
  /** A difference in °C or °F: the number of 30 K is 30. */
  function asDegrees(value: Unit, unit: Unit): Unit {
    const difference = (settle(value) as Unit).to(plainUnit(unit))
    partsOf(difference)[0].unit = partsOf(unit)[0].unit
    return difference
  }

  /** A result whose units leave °C or °F alone, as `1e-3/(12e-6/degC)`: a difference, because only a °C after a number is typed. */
  function derived(result: unknown): unknown {
    const isLeft = (item: unknown): item is Unit => isTemperature(item) && hasOffset(item)
    return elements(result).some(isLeft) ? each(result, (item) => (isLeft(item) ? tag(plainUnit(item), DIFFERENCE) : item)) : result
  }

  function warn(message: EngineMessage) {
    warning ??= message
  }
  /** `20 degC` as typed, and as the difference it may be meant as, `20 K`. */
  function asTyped(value: Unit): { value: string; difference: string | null } {
    const { typed } = zerosOf(value)
    if (typed === undefined) return { value: show(value, null), difference: null }
    const shown = (settle(value) as Unit).to(math.unit(typed))
    return { value: show(shown, math.unit(typed)), difference: show(plainUnit(shown), plainUnit(math.unit(typed))) }
  }
  const kelvinsOf = (value: Unit) => Math.abs((settle(value) as Unit).value)

  /** A temperature typed in °C or °F that a product counts from absolute zero. */
  function warnOfZero(args: readonly unknown[]) {
    for (const value of args.flatMap(temperaturesIn)) {
      const z = zerosOf(value)
      if (z.typed === undefined || (within(z, 0) && !within(z, 1))) continue
      warn({ code: 'temperatureCounts', kelvin: show(value, kelvin), ...asTyped(value) } as EngineMessage)
    }
  }

  /** `300 K + 10 degC`, `dT < 40 degC` with dT in K: whether the K is a temperature decides if °C stands right. */
  function warnOfKelvin(args: readonly unknown[], isLikely: 'temperature' | 'difference', beside: readonly unknown[] = args) {
    const suspicious = (kelvins: number) => (isLikely === 'temperature' ? kelvins > LIKELY_TEMPERATURE : kelvins !== 0 && kelvins < LIKELY_TEMPERATURE)
    if (args.flatMap(temperaturesIn).some((value) => isEither(zerosOf(value)) && suspicious(kelvinsOf(value)))) warnOfZero(beside)
  }

  /** Whether a value read as a temperature may well be a difference: worked out, or a few K. `0 K` as typed isn't. */
  const isDoubtful = (value: Unit, z: Zeros) => isEither(z) && (z.unsure === true || (kelvinsOf(value) < LIKELY_TEMPERATURE && !(value.value === 0 && zeros.get(value) === EITHER)))

  /** Warns where a value shown in °C or °F may be meant the other way. */
  function warnIfUnsure(value: unknown, unit: Unit | string | null) {
    if (unit === null || typeof unit === 'string' || !hasOffset(unit)) return
    for (const item of temperaturesIn(value)) {
      const z = gate(zerosOf(item))
      const difference = !within(z, 1)
      if (difference ? z.unsure : isDoubtful(item, z)) warn({ code: 'temperatureOrDifference', kelvin: show(item, kelvin), difference })
    }
  }

  /** Values that must be of one kind, as two that are compared: a difference and a temperature are an error. */
  function checkSameKind(values: readonly unknown[]) {
    const found = pass(values).map((value) => gate(zerosOf(value)))
    if (found.some(counts) && found.some((z) => !within(z, 1))) throw new SheetError({ code: 'temperatureWithDifference' })
  }
  /** The same, with a warning where a value in K is likely the other kind. */
  function checkAlike(values: readonly unknown[]) {
    checkSameKind(values)
    warnOfKelvin(values, 'difference')
  }

  /** A step or a length, always a difference: `step 10 degC` is 10 K. */
  function asStep(value: unknown): unknown {
    if (!isTemperature(value)) return value
    if (hasOffset(value)) return plainUnit(value)
    if (counts(gate(zerosOf(value)))) throw new SheetError({ code: 'temperatureWithDifference' })
    return settle(value)
  }

  /** A point of a range, or a trial value of a solve's unknown: what its start is, the °C it was typed in included. */
  const likeStart = (value: Unit, start: Unit): Unit => tag(value, zerosOf(start))

  type Fn = (...args: unknown[]) => unknown
  type Operation = (real: Fn, args: unknown[]) => unknown

  const valueless = (value: unknown): value is Unit => isUnit(value) && value.value === null
  const markUnit = (value: unknown) => {
    if (typeof value === 'object') inUnit.add(value as object)
    return value
  }
  /** `0.5 degC` still being typed as part of a unit, as in `0.5 degC/W`. */
  const isLiteral = (value: unknown) => isTemperature(value) && hasOffset(value) && !held.has(value)
  /** A unit for `degC` to be a part of a unit with; `20 degC/K` is a temperature's number. */
  const isOtherUnit = (value: unknown) => valueless(value) && !value.equalBase(kelvin)
  /** `300 K` as typed: the one place where a value in K is known to be plain. */
  const isTyping = (args: readonly unknown[]) => args.length === 2 && typeof args[0] === 'number' && valueless(args[1])

  /** A temperature times or over a plain number: a mean's weight, or a temperature again. */
  function scaled(z: Zeros, by: number): Zeros {
    const [low, high] = [z.low * by, z.high * by].sort((a, b) => a - b)
    if (!within(z, 1) || by <= 0) return { ...z, low, high }
    return { ...z, low: Math.min(low, 1), high: Math.max(high, 1), unsure: z.unsure || z.high <= SUM }
  }
  const product =
    (divides: boolean): Operation =>
    (real, args) => {
      if (args.length > 2) return args.reduce((a, b) => run(product(divides), real, [a, b]))
      const [a, b] = args
      if (!divides && isTyping(args)) return tag(real(a, b), EITHER)
      if (divides && valueless(b) && hasOffset(b) && temperaturesIn(a).length > 0) return isTemperature(a) ? overDegree(a, b) : each(a, (item) => (isTemperature(item) ? overDegree(item, b) : real(item, b)))
      if (((isLiteral(a) || inUnit.has(a as object)) && isOtherUnit(b)) || (isLiteral(b) && isOtherUnit(a))) return real(a, b)
      if (inUnit.has(b as object)) {
        pass([a])
        warnOfZero([a])
        // The °C stays in its unit, so `zerosOf` knows the result for a difference.
        return markUnit(real(settle(a), b))
      }
      return multiplied(real, a, b, divides)
    }

  /**
   * `T_1/degC` is the number in °C. What can be a difference is one, as in `12e-6/degC * dT`: a
   * value in K that is likely a temperature warns.
   */
  function overDegree(value: Unit, unit: Unit): number {
    const z = gate(zerosOf(value))
    if (counts(z)) return toUnit(value, unit).toNumber('')
    if (within(z, 1) && kelvinsOf(value) > LIKELY_TEMPERATURE) warn({ code: 'temperatureOverDegree', kelvin: show(value, kelvin), unit: unit.formatUnits() })
    return (settle(value) as Unit).toNumber(plainUnit(unit).formatUnits())
  }

  function multiplied(real: Fn, a: unknown, b: unknown, divides: boolean): unknown {
    const [n, value] = typeof b === 'number' ? [divides ? 1 / b : b, a] : typeof a === 'number' && !divides ? [a, b] : [null, null]
    if (n !== null) {
      const each = temperaturesIn(value).map(zerosOf)
      // A mean divides a sum of temperatures by their number.
      if (each.every((z) => z.low <= SUM)) warnOfZero([value])
      return tag(real(settle(a), settle(b)), (i) => scaled(each[i] ?? UNKNOWN, n))
    }
    pass([a, b])
    // A unit per degree is per degree of difference: `12e-6/degC * 30 degC`, `30 degC/(0.5 degC/W)`.
    const per = [a, b].find((x, i) => temperaturesIn(x).length === 0 && elements(x).some((item) => (divides && i === 1 ? perDegree(item) > 0 : perDegree(item) < 0)))
    const wrong = per === undefined ? undefined : (per === a ? temperaturesIn(b) : temperaturesIn(a)).find((x) => counts(zerosOf(x)))
    if (wrong !== undefined) throw new SheetError({ code: 'temperaturePerDegree', ...asTyped(wrong) })
    warnOfZero([a, b])
    // `P*R/m`, with R in degC/W, keeps its °C, so it is still a difference after `*m`.
    const [left, right] = [a, b].map((x) => (temperaturesIn(x).length === 0 ? x : each(x, (item) => (perDegree(item) > 0 && !hasOffset(item as Unit) ? item : settle(item)))))
    return real(left, right)
  }

  const sum =
    (sign: 1 | -1): Operation =>
    (real, args) => {
      if (args.length > 2) return args.reduce((a, b) => run(sum(sign), real, [a, b]))
      const [left, right] = args.map((arg) => temperaturesIn(arg).map(zerosOf))
      const result = real(...args.map(settle))
      if (left.length === 0 || right.length === 0) return result
      if (sign === 1) warnOfKelvin(args, 'temperature')
      // `dT - 5 degC` with dT in K, and `T_1 + 5 degC - T_3`: the °C is likely a difference.
      else warnOfKelvin([args[0]], 'difference', [args[1]])
      /** Whether a side is a temperature, by its count or, typed in K, by its size. */
      const isOne = (arg: unknown, z: Zeros, i: number) => {
        const values = temperaturesIn(arg)
        return counts(z) || (isEither(z) && kelvinsOf(values[i] ?? values[0]) > LIKELY_TEMPERATURE)
      }
      const size = temperaturesIn(result).length
      // A row and a column: every pair of them, so each side must be of one kind.
      if ([left, right].some((side) => side.length !== 1 && side.length !== size && side.some((z) => z.low !== side[0].low || z.high !== side[0].high))) {
        throw new SheetError({ code: 'temperatureWithDifference' })
      }
      return tag(result, (i) => {
        const [a, b] = [left[i] ?? left[0], right[i] ?? right[0]]
        const typed = a.typed ?? b.typed
        if (sign === 1) return { low: a.low + b.low, high: a.high + b.high, unsure: a.unsure || b.unsure, typed }
        if (a.low > SUM && b.low <= SUM) warn({ code: 'temperatureSum' })
        // Two temperatures: `T_1 - 10 degC` may be meant as one that is 10 K lower.
        const isTwo = isOne(args[0], a, i) && isOne(args[1], b, i)
        // `T_in - Q/(m*c)`: what is worked out goes by its size, as a value typed in K does.
        const isRise = isOne(args[0], a, i) && !isOne(args[1], b, i)
        return { low: a.low - b.high, high: a.high - b.low, unsure: a.unsure || (b.unsure && !isRise) || isTwo, typed: isTwo ? undefined : typed }
      })
    }

  /** A function that keeps the values it is given: in kelvin, and a result in kelvin is of their kind. */
  const keeps: Operation = (real, args) => {
    pass(args)
    const z = gate(zerosIn(args)!)
    const unitOf = (arg: unknown): Unit | null => {
      if (typeof arg === 'string' && !math.Unit.isValuelessUnit(arg)) return null
      const unit = typeof arg === 'string' ? math.unit(arg) : arg
      return valueless(unit) && hasOffset(unit) ? unit : null
    }
    const settled = args.map((arg) => {
      const unit = unitOf(arg)
      if (unit === null) return settle(arg)
      // `to(dT, degC)`, `number(dT, "degC")`, `round(T, 1, degC)`.
      warnIfUnsure(args.flatMap(temperaturesIn), unit)
      return within(z, 1) ? arg : plainUnit(unit)
    })
    const result = real(...settled)
    if (args.some((arg) => typeof arg === 'function')) return result
    // `T_1 to K` says that the temperature is meant.
    return tag(result, args.some((arg, i) => i > 0 && valueless(arg)) ? { ...z, typed: undefined } : z)
  }
  /** What compares its values: all are of one kind, so one that can be either is what the others are. */
  const alike: Operation = (real, args) => {
    checkAlike(args)
    const found = args.flatMap(temperaturesIn).map((value) => gate(zerosOf(value)))
    const [low, high] = [Math.max(...found.map((z) => z.low)), Math.min(...found.map((z) => z.high))]
    return tag(real(...args.map(settle)), { ...zerosIn(args)!, low, high, unsure: found.some((z) => z.unsure) })
  }
  const total: Operation = (real, args) => {
    const found = args.flatMap(temperaturesIn).map(zerosOf)
    const add = (end: 'low' | 'high') => found.reduce((all, z) => all + z[end], 0)
    return tag(real(...args.map(settle)), { ...zerosIn(args)!, low: add('low'), high: add('high') })
  }
  const spread: Operation = (real, args) => {
    checkAlike(args)
    return tag(real(...args.map(settle)), DIFFERENCE)
  }
  const range: Operation = (real, [from, to, ...rest]) => {
    checkAlike([from, to])
    return tag(real(settle(from), settle(to), ...rest.map(asStep)), zerosIn([from, to]))
  }
  /** A text shows a value as it is. */
  const written: Operation = (real, args) => {
    pass(args)
    return real(...args)
  }
  /** Any other function may count from absolute zero, as a product does. */
  const other: Operation = (real, args) => {
    pass(args)
    warnOfZero(args)
    return real(...args.map(settle))
  }

  const operations: Record<string, Operation> = {
    add: sum(1),
    addScalar: sum(1),
    subtract: sum(-1),
    subtractScalar: sum(-1),
    range,
    unaryMinus: (real, args) => {
      if (inUnit.has(args[0] as object)) {
        return markUnit(real(...args))
      }
      const found = temperaturesIn(args[0]).map(zerosOf)
      return tag(real(...args.map(settle)), (i) => ({ ...found[i], low: -found[i].high, high: -found[i].low }))
    },
  }
  const assign = (operation: Operation, names: string) => names.split(' ').forEach((name) => (operations[name] = operation))
  const multiply = product(false)
  assign(multiply, 'multiply multiplyScalar dotMultiply')
  const divide = product(true)
  assign(divide, 'divide divideScalar dotDivide')
  assign(
    alike,
    'equal equalScalar unequal smaller smallerEq larger largerEq compare compareNatural deepEqual min max mean median mode sort quantileSeq partitionSelect setCartesian setDifference setDistinct setIntersect setIsSubset setMultiplicity setSymDifference setUnion',
  )
  assign(total, 'sum cumsum trace')
  assign(spread, 'std mad diff variance')
  assign(written, 'format print string typeOf')
  assign(
    keeps,
    'abs apply bignumber ceil clone column concat conj count ctranspose diag filter fix flatten floor forEach fraction hasNumericValue im isFinite isNaN isNumeric map mapSlices matrix matrixFromColumns matrixFromRows nullish number numeric pickRandom re reshape resize rotate round row size sparse squeeze subset to toBest transpose unaryPlus',
  )

  function run(operation: Operation, real: Fn, args: unknown[]): unknown {
    const takes = args.some((arg) => temperaturesIn(arg).length > 0) || (operation === multiply && isTyping(args))
    const result = takes ? operation(real, args) : real(...args)
    // A °C alone is left where a value per °C went in, or a °C was divided. A product keeps both units, so there it
    // comes from a number beside `degC` (`20*[degC, degF]`), and a function that hands values on had it typed in an
    // object or a function of the user's, as `matrixFromFunction([3], g)` has.
    const isLeft = operation === divide || args.flatMap(elements).some((item) => perDegree(item) !== 0 && !hasOffset(item as Unit))
    return isLeft && operation !== multiply && operation !== keeps ? derived(result) : result
  }

  /** Wraps every function a line can call, as `guardEngine` (`limits.ts`) does for the limit. */
  function guard() {
    const visible = (math as unknown as { expression: { mathWithTransform: Record<string, unknown> } }).expression.mathWithTransform
    for (const name of Object.keys(visible)) {
      const real = visible[name] as Fn & { rawArgs?: boolean }
      // A raw-arguments function evaluates its own.
      if (typeof real !== 'function' || real.rawArgs || /^(?:[A-Z_]|(?:typed|unit)$)/.test(name)) continue
      const guarded =
        (inner: Fn): Fn =>
        (...args) =>
          run(operations[name] ?? other, inner, args)
      // math.js reads its markers (the signatures, the TeX) off the function, and `map(x_l, inv)` calls the signatures.
      // One with `...` also gets the index there, which is math.js's own error.
      const wrapped = Object.defineProperties(guarded(real), Object.getOwnPropertyDescriptors(real)) as Fn & { signatures?: Record<string, Fn> }
      wrapped.signatures &&= Object.fromEntries(Object.entries(wrapped.signatures).map(([types, inner]) => [types, types.includes('...') ? inner : guarded(inner)]))
      visible[name] = wrapped
    }
    readUnits()
  }

  /** Units alone: `W`, `m^2 K`. `taken` names are the sheet's. */
  const isUnits = (part: MathNode, taken?: (name: string) => boolean): boolean =>
    isParenthesisNode(part)
      ? isUnits(part.content, taken)
      : isSymbolNode(part)
        ? math.Unit.isValuelessUnit(part.name) && !taken?.(part.name)
        : isOperatorNode(part) && /^(?:multiply|divide|pow)$/.test(part.fn) && isUnits(part.args[0], taken) && (part.fn === 'pow' || isUnits(part.args[1], taken))

  /** Of the division by a unit in `P * 0.5 degC/W` or `P * 0.5 degC*m/W`: the `0.5 degC` before it, and the units after that. */
  function beforeUnits(node: MathNode, taken?: (name: string) => boolean): { typed: MathNode; units: MathNode[] } | null {
    const units: MathNode[] = []
    let typed = node
    if (!isOperatorNode(node) || node.fn !== 'divide' || !isUnits(node.args[1], taken)) return null
    for (;;) {
      if (isParenthesisNode(typed)) typed = typed.content
      else if (isOperatorNode(typed) && typed.fn === 'unaryMinus') typed = typed.args[0]
      else if (isOperatorNode(typed) && (/^(?:multiply|dotMultiply)$/.test(typed.fn) || (typed.fn === 'divide' && isUnits(typed.args[1], taken)))) {
        const [left, right] = typed.args as [MathNode, MathNode]
        if (typed.fn !== 'divide' && isSymbolNode(right) && isUnits(right) && hasOffset(math.unit(right.name))) return { typed, units }
        if (isUnits(right, taken)) units.push(right)
        typed = isUnits(right, taken) ? left : right
      } else return null
    }
  }

  /** Marks the values that `beforeUnits` finds when they run, if the names after them are units there too. */
  function readUnits() {
    const operator = math.OperatorNode.prototype as unknown as { _compile: Compile }
    const compile = operator._compile
    const after = new WeakMap<object, MathNode[]>()
    operator._compile = function (this: MathNode, namespace, argNames) {
      const found = beforeUnits(this)
      if (found !== null) after.set(found.typed, found.units)
      const evaluate = compile.call(this, namespace, argNames)
      const units = after.get(this)?.map((unit) => (unit as unknown as typeof operator)._compile(namespace, argNames))
      if (units === undefined) return evaluate
      return (...at) => {
        const value = evaluate(...at)
        return temperaturesIn(value).every(isLiteral) && units.every((unit) => isOtherUnit(unit(...at))) ? markUnit(value) : value
      }
    }
  }

  /**
   * `20 degC` in a formula as `293.15 K`, and the `0.5 degC` of `0.5 degC/W` as `0.5 K`, before
   * the formula's factors are ordered (section 9a). `taken` names are the sheet's.
   */
  function inKelvin(node: MathNode, taken: (name: string) => boolean): MathNode {
    const differences = new Set<MathNode | undefined>()
    node.traverse((part) => differences.add(beforeUnits(part, taken)?.typed))
    return node.transform((part, _, parent) => {
      if (!isOperatorNode(part) || part.fn !== 'multiply') return part
      const [number, name] = part.args
      if (!isConstantNode(number) || !isSymbolNode(name) || !isUnits(name, taken) || !hasOffset(math.unit(name.name))) return part
      const typed = math.unit(Number(number.value), name.name)
      const isDifference = differences.has(part) || (isOperatorNode(parent) && /^(?:multiply|divide)$/.test(parent.fn) && parent.args.some((arg) => arg !== part && isUnits(arg, taken)))
      const plain = isDifference ? plainUnit(typed) : (settle(typed) as Unit)
      const unit = plain.formatUnits()
      if (taken(unit)) return part
      return new math.OperatorNode('*', 'multiply', [new math.ConstantNode(Number(plain.toNumber(unit).toPrecision(15))), new math.SymbolNode(unit)], true)
    })
  }

  return {
    inKelvin,
    settle,
    toUnit,
    plainUnit,
    warnIfUnsure,
    checkSameKind,
    checkAlike,
    asStep,
    likeStart,
    /** Whether a value is surely a difference of temperature. */
    isRise: (value: unknown) => isTemperature(value) && !within(zerosOf(value), 1),
    /** Whether a Custom sheet shows a value in its °C or °F: a temperature, not one that may be a difference. */
    isSure: (value: Unit) => {
      const z = gate(zerosOf(value))
      return within(z, 1) && !isDoubtful(value, z)
    },
    guard,
  }
}
