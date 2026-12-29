import { all, create, type MathNode } from 'mathjs'
import { APP_UNITS } from './appUnits.ts'
import { CONSTANT_GROUPS, SHORT_CONSTANTS, type ConstantGroupId } from './constants.ts'
import { createDisplay, type DisplaySettings } from './display.ts'
import { SheetError } from './functions.ts'
import type { ShadowedKind } from './messages.ts'
import { DEFAULT_DIGITS } from './numbers.ts'
import { createSolver } from './solve.ts'
import { createIndex, INDEX_FN, readIndexes } from './indexes.ts'
import { comparisonSignatures, createIf, IF_FN, strictConditionals } from './conditionals.ts'
import { assignmentsCopy } from './assignments.ts'
import { createRanges } from './lists.ts'
import { guardEngine } from './limits.ts'
import { createTemperatures, hold } from './temperature.ts'
import { lineTex, resultTex, textTex, unitTex, type Names } from './typeset.ts'
import { what } from './warnings.ts'

/**
 * The math engine: math.js with units, fully client-side, set up once and
 * hardened (section 14, Engine). This is the only module that creates the
 * math.js instance; the engine's other modules import its types and node
 * guards, and reach the instance through this one. The setup's order matters:
 * SI, the app units, the short constants and the app's own functions join
 * before `import` is disabled, and the limit's guard comes last.
 */
export const math = create(all)

/**
 * Results format in one fixed unit system, SI (#25). math.js's default,
 * `auto`, is global state on the instance: every unit an expression reads
 * becomes the unit its dimension formats in, for every later line and run
 * (after `1 psi`, `(2 kg) / (3 m * s^2)` showed `9.67e-5 psi` instead of
 * `0.667 Pa`; after `h`, speeds showed `m / h`). With `si`, a result's unit
 * depends only on its value. Units read still update `auto`, which is no
 * longer used. Expressions cannot switch it back: `Unit` is not a symbol in
 * expressions (a test pins this). The sheet-level unit system of the v1 spec
 * will build on this.
 */
math.Unit.setUnitSystem('si')

/**
 * The app units, registered once here (docs/spec-v1.md section 14, setup
 * order: SI, then `createUnit`, then undo what that did to the unit systems,
 * then disable `createUnit` below). A plain `createUnit` makes the new unit a
 * display unit: it adds its own dimension to every system and, in `auto`,
 * takes over existing ones, so a flow would show in `gpm`. Every system is
 * put back exactly as it was, so the app units show only where they are
 * written (a test pins that results match an engine without them).
 */
function registerAppUnits() {
  const systems = math.Unit.UNIT_SYSTEMS as Record<string, Record<string, unknown>>
  const before = Object.fromEntries(
    Object.entries(systems).map(([name, system]) => [name, { ...system }]),
  )
  for (const { name, definition } of APP_UNITS) {
    math.createUnit(name, { definition, prefixes: 'none' })
  }
  for (const [name, system] of Object.entries(systems)) {
    const kept = before[name] ?? {}
    for (const key of Object.keys(system)) if (!(key in kept)) delete system[key]
    Object.assign(system, kept)
  }
}
registerAppUnits()

/**
 * The constants' short names (docs/spec-v1.md section 5, Constants): `c`, `k`,
 * `R` and the rest, each the same value as math.js's own long name. They join
 * the namespace once, before `import` is disabled, so a line reads one as it
 * reads `pi`: the sheet's own variable of that name wins, and the name wins
 * over a unit (`h` is Planck's constant, so the hour is `hr`).
 */
function registerShortConstants() {
  const namespace = math as unknown as Record<string, unknown>
  for (const short of SHORT_CONSTANTS.keys()) {
    if (short in namespace) throw new Error(`${short} is already a math.js name`)
  }
  // `override`: math.js refuses a name that is also a unit (`h`, `hbar`) without it.
  math.import(
    Object.fromEntries([...SHORT_CONSTANTS].map(([short, name]) => [short, namespace[name]])),
    { override: true },
  )
}
registerShortConstants()

// The app's index (section 3, An index): `x_r[2]` is read as this call after
// the parse, so math.js never indexes a list. Joins the namespace before
// `import` is disabled; it takes its arguments raw.
math.import({ [INDEX_FN]: createIndex(math) })

// Conditionals and text (section 3; section 14, Engine): the app's lazy
// `if()`, a condition that must be true or false for `? :` too, and text
// `==` / `!=`, merged into math.js's comparisons before `import` is disabled.
// A comparison's message writes its values as the run being evaluated does.
math.import({ [IF_FN]: createIf(math) })
strictConditionals(math)
assignmentsCopy(math)
math.import(comparisonSignatures(math, (value) => display.show(value, null, messageSettings)))

// Keep our own reference before hardening: the `parse` that expressions can
// see is disabled below; this one stays usable. The sheet parses each line
// once with it (to learn which names the line defines) and evaluates the
// parsed Node, which is what math.js's `evaluate(expr, scope)` does inside.
// App code must only ever evaluate through `evaluateSheet`: after the
// override below, math.js functions built later that depend on the disabled
// names (`rationalize`, `symbolicEqual`, a `parser()`'s methods) fail with
// "... is not supported" messages.
export const parse = math.parse

/**
 * math.js `resolve`, captured as `parse` is, before it is disabled for lines: the engine
 * substitutes the formulas above into a formula line with it (section 9a, Formula results).
 */
export const resolve = math.resolve.bind(math)

/** A sheet line's code, parsed, with each `name[…]` read as the app's index (ADR 0005, step 5). */
export const parseSheet = (text: string): MathNode => readIndexes(parse(text), math)

/** Temperatures in °C and °F (section 5, Temperatures), which every operation takes in kelvin. */
export const temperatures = createTemperatures(math, (value, unit) => display.show(value, unit, messageSettings))

/** The shown result's formatter (docs/spec-v1.md section 5), on the captured parser. */
export const display = createDisplay(math, parse, temperatures)

/** Solve lines' residuals and runs (docs/spec-v1.md section 9), on the same engine. */
export const solver = createSolver(math, temperatures)

/** Ranges (docs/spec-v1.md section 10), on the same engine. */
export const ranges = createRanges(math, temperatures)

/**
 * Every function a line can call by name, for the sweep test (section 14,
 * M4e): math.js's own, as expressions see them, without the app's internals.
 */
export function engineFunctionNames(): string[] {
  const visible = (math as unknown as { expression: { mathWithTransform: Record<string, unknown> } }).expression.mathWithTransform
  return Object.keys(visible)
    .filter((name) => typeof visible[name] === 'function' && !name.startsWith('__') && /^[a-z]/.test(name))
    .sort()
}

/** `engineFunctionNames`, read once, for `isEngineFunction`. */
let callable: ReadonlySet<string> | null = null

/**
 * Whether a line can call a name as one of math.js's functions (`sqrt`, `max`): a symbols line
 * can't declare it (section 9a). The same names as `engineFunctionNames`, so `on`, `chain` or
 * `Node`, which math.js holds but no line can call, can be declared.
 */
export function isEngineFunction(name: string): boolean {
  callable ??= new Set(engineFunctionNames())
  return callable.has(name)
}

/** What the engine knows of a name whatever the sheet holds, for a line's warnings (`warnings.ts`). */
export const ENGINE_FACTS = {
  isUnit: (name: string) => math.Unit.isValuelessUnit(name),
  isBuiltIn: (name: string) => name in math,
}

/**
 * What the engine already knows a name as (`what` in `warnings.ts`): a unit,
 * the app units included, or a built-in, the constants' short names among
 * them; null for a name it doesn't know. The formula library's book check
 * reads every entry's names with it (section 8a, The book check).
 */
export function knownName(name: string): ShadowedKind | null {
  return what(name, ENGINE_FACTS)
}

/** How results show when the sheet sets nothing: SI with prefixes, 4 digits. */
export const DEFAULT_DISPLAY: DisplaySettings = {
  units: { system: 'si-prefixed', custom: {} },
  digits: DEFAULT_DIGITS,
}

/**
 * The settings of the run being evaluated, for the messages math.js's own
 * functions throw (a comparison's values, section 13). `evaluateSheet` is
 * synchronous and sets it at the start of each run.
 */
let messageSettings: DisplaySettings = DEFAULT_DISPLAY

/** Called by `evaluateSheet` at the start of each run, with the run's settings. */
export function setMessageSettings(settings: DisplaySettings) {
  messageSettings = settings
}

const disabled = (name: string) => () => {
  throw new SheetError({ code: 'notSupported', name })
}

/**
 * Functions disabled in the shared math.js namespace, following math.js's
 * documented hardening ("Security" > "Less vulnerable expression parser").
 * They would let one line change the shared engine (`createUnit`, `config`,
 * `import`), which leaks into every other block and breaks re-evaluation on
 * each keystroke, or reach the parser from inside an expression. Defining
 * units, if wanted, is a follow-up on the sheet scope.
 *
 * They are overridden in the namespace, not just shadowed per block like
 * `typed` below: a scope-only stub is bypassed by `parser()`, whose own
 * `evaluate` resolves names in the namespace (probed: a scope-only
 * `createUnit` stub let `p = parser()`, `p.evaluate("createUnit(...)")`
 * define a unit visible to every block).
 */
const DISABLED_IN_EXPRESSIONS = [
  // Its texts aren't in either build (section 14, M4e, Lighter plugin: `noHelpTexts.ts`).
  'help',
  'import',
  'createUnit',
  'config',
  'evaluate',
  'parse',
  'compile',
  'simplify',
  'derivative',
  'resolve',
] as const

math.import(
  Object.fromEntries(DISABLED_IN_EXPRESSIONS.map((name) => [name, disabled(name)])),
  { override: true },
)

/**
 * The registry mutators on the real `math.typed`, disabled in place. The
 * per-block stub below does not cover them: `simplifyCore`,
 * `simplifyConstant` and `leafCount` parse with the real parser, and the
 * Node they return evaluates against the shared namespace, where `typed` is
 * the real registry (`simplifyCore("typed.clear()").evaluate()`). math.js
 * itself only reads the registry after setup, so this changes no results.
 */
const TYPED_MUTATORS = [
  'clear',
  'clearConversions',
  'addType',
  'addTypes',
  'addConversion',
  'addConversions',
  'removeConversion',
] as const
for (const name of TYPED_MUTATORS) {
  Object.assign(math.typed, { [name]: disabled(`typed.${name}`) })
}

// Section 5, Temperatures: before the limit's guard, which stays the outermost.
temperatures.guard()

// Section 10, Ranges and lists (M4e): `a:b` and math.js's builders take the
// sheet's limit, checked on their arguments before math.js runs. Last, so no
// later import replaces a guarded function.
guardEngine(math)

/**
 * `typed` is math.js's type registry, and expressions can call its methods:
 * `typed.clear()` breaks every function not yet built (in all blocks, until
 * reload) and `typed.addConversion()` leaks conversions into other blocks.
 * It cannot be overridden in the namespace (math.js's own lazily built
 * functions resolve it there, so `sqrt` and unit conversion would break), so
 * each run's sheet scope starts with a stub that shadows it. Calling a method
 * on the stub fails with math.js's own 'No access to method "..."'. A user's
 * own `typed = ...` replaces the stub for the lines below it in that run,
 * which is harmless: it is a scope value, never the registry. If that
 * assignment fails, the stub comes back (see `forget`), never the registry.
 */
const TYPED_STUB = disabled('typed')

/**
 * A formula (section 9a): `node` as the bridge wrote it, which is what shows; `typed` as its line has
 * it, which is what runs; and what its other names meant at its own line.
 */
export interface Formula<Node = unknown> {
  node: Node
  typed: Node
  past: Past<Node>
}

/** What the sheet's names were at one line: the symbols among them have the value they have now. */
export interface Past<Node = unknown> {
  values: ReadonlyMap<string, unknown>
  formulas: ReadonlyMap<string, Formula<Node>>
  symbols: ReadonlySet<string>
}

/**
 * The names with no value of their own on the line being read (section 9a): `read` gives what
 * one stands for there, or throws the line's error. `past` is the line it is read as of.
 */
export interface StandsFor {
  has: (name: string, past: Past | null) => boolean
  read: (name: string, past: Past | null) => unknown
}

/**
 * The sheet's scope for one run. A constant's short name (`R`, `k`, `h`) that
 * the sheet also assigns somewhere is the sheet's name on every line: until
 * its line has run, or after it failed, math.js finds it here and gets
 * "Undefined symbol", which `explain` words as "defined below" or "has an
 * error above". Without this the line would quietly read the constant.
 *
 * A name that stands for no value yet (section 9a: a declared symbol, a formula) is the
 * sheet's too: math.js finds it here and gets what `standsFor` gives or throws, so it never
 * reads as the unit, the constant or the built-in of that name.
 *
 * `has` and `get` are what math.js calls. The engine's own reads use `holds`
 * and `peek`, which only see what a line really assigned.
 */
export class SheetScope extends Map<string, unknown> {
  private readonly taken: ReadonlySet<string>
  private readonly standsFor: StandsFor | null
  private past: Past | null = null

  constructor(taken: ReadonlySet<string>, standsFor: StandsFor | null = null) {
    super([['typed', TYPED_STUB]])
    this.taken = taken
    this.standsFor = standsFor
  }

  /** Runs `run` with every name as it was at a line above, except the symbols of that line. */
  asOf<T>(past: Past, run: () => T): T {
    const before = this.past
    this.past = past
    try {
      return run()
    } finally {
      this.past = before
    }
  }

  /** The line above a name is read as of; null for a name that is read as it is now. */
  private pastOf(name: string): Past | null {
    return this.past !== null && !this.past.symbols.has(name) ? this.past : null
  }

  holds(name: string): boolean {
    return this.pastOf(name)?.values.has(name) ?? super.has(name)
  }

  /** The name's value, that of a formula whose symbols all have one included; undefined without one. */
  peek(name: string): unknown {
    const past = this.pastOf(name)
    if (this.holds(name)) return past === null ? super.get(name) : past.values.get(name)
    if (!this.standsFor?.has(name, past)) return undefined
    try {
      return this.standsFor.read(name, past)
    } catch {
      return undefined
    }
  }

  /** A temperature is a value once a name holds it, no longer a number and its unit (section 5). */
  override set(name: string, value: unknown): this {
    return super.set(name, hold(value))
  }

  override has(name: string): boolean {
    return this.holds(name) || this.taken.has(name) || (this.standsFor?.has(name, this.pastOf(name)) ?? false)
  }

  override get(name: string): unknown {
    const past = this.pastOf(name)
    if (this.holds(name)) return past === null ? super.get(name) : past.values.get(name)
    if (this.standsFor?.has(name, past)) return this.standsFor.read(name, past)
    // math.js's own error for a name it can't find, so `explain` reads it as it reads
    // math.js's: a taken name is always defined below or failed above, so it never shows.
    if (this.taken.has(name)) throw new Error(`Undefined symbol ${name}`)
    return undefined
  }
}

/**
 * Drops a name whose assignment just failed, so the lines below do not
 * silently use its previous value. `typed` falls back to the stub instead:
 * deleting it would expose the real registry to the lines below.
 */
export function forget(scope: Map<string, unknown>, name: string) {
  if (name === 'typed') scope.set('typed', TYPED_STUB)
  else scope.delete(name)
}

/** What math.js itself knows about a name, for typesetting. */
export const ENGINE_NAMES: Omit<Names, 'isSheetName'> = {
  // math.js resolves a name in its namespace before trying it as a unit.
  isUnit: (name) => math.Unit.isValuelessUnit(name) && !(name in math),
  isMicro: (name) => {
    try {
      // Typed as a string, but math.js gives the prefix object here.
      const prefix: unknown = math.Unit.parse(name).units[0]?.prefix
      return (prefix as { name?: string } | undefined)?.name === 'u'
    } catch {
      return false
    }
  },
  // A short constant shows as a name does (`N_A`, `epsilon_0`), not as math.js writes symbols.
  isBuiltIn: (name) => name in math && !SHORT_CONSTANTS.has(name),
}

/**
 * A result's text (`LineResult.text`) as TeX: the number, then the unit typeset
 * (docs/spec-v1.md section 4). Not a value's? Plain text.
 */
export function typesetResult(text: string): string {
  return resultTex(text, (unit) => parse(unit), { ...ENGINE_NAMES, isSheetName: () => false })
}

/**
 * Whether text typed in the unit slot is a unit a line can show in: a pure
 * unit expression math.js knows (`bar`, `kN/m^2`, `L/minute`), or `%`.
 */
export function isDisplayUnit(text: string): boolean {
  const target = display.readTarget(text)
  return target?.kind === 'unit' || target?.kind === 'percent'
}

/** A built-in constant as the Constants tab lists it (docs/spec-v1.md section 8). */
export interface ConstantRow {
  /** math.js's name, and the short one if it has one: what a line can read. */
  name: string
  short: string | null
  /** The name to show, typeset: the short one where there is one. */
  tex: string
  /** Its value in the sheet's system, as a result reads, and typeset. */
  value: string
  valueTex: string
}

/** A group of rows; the text tables name it (`constants.groups`) and say what each row is (`constants.description`). */
export interface ConstantRowGroup {
  id: ConstantGroupId
  rows: ConstantRow[]
}

/** Every built-in constant with its value in the sheet's settings, in the tab's groups. */
export function listConstants(settings: DisplaySettings = DEFAULT_DISPLAY): ConstantRowGroup[] {
  const namespace = math as unknown as Record<string, unknown>
  const names: Names = { ...ENGINE_NAMES, isSheetName: () => false }
  return CONSTANT_GROUPS.map(({ id, constants }) => ({
    id,
    rows: constants.map(({ name, short }) => {
      let value: string
      try {
        value = display.show(namespace[name], null, settings)
      } catch {
        value = String(namespace[name])
      }
      let tex: string
      try {
        tex = lineTex(parse(short ?? name), names).expression
      } catch {
        tex = textTex(short ?? name)
      }
      return { name, short: short ?? null, tex, value, valueTex: typesetResult(value) }
    }),
  }))
}

/** A unit's text, as a result writes it (`kohm`, `m^3 / s`), typeset (`k\Omega`); plain text if it isn't one. */
export function typesetUnit(unit: string): string {
  try {
    return unitTex(parse(unit), { ...ENGINE_NAMES, isSheetName: () => false }) ?? textTex(unit)
  } catch {
    return textTex(unit)
  }
}
