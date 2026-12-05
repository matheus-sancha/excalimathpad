import {
  isAssignmentNode,
  isFunctionAssignmentNode,
  isFunctionNode,
  isSymbolNode,
  type MathNode,
} from 'mathjs'
import type { EngineMessage, ShadowedKind } from './messages.ts'

/**
 * Warnings (docs/spec-v1.md section 5, Warnings; wording in section 13). A
 * warning never changes a result: the name wins, and the line's value still
 * shows. Pure: what the sheet and the engine know comes in as `WarningFacts`.
 *
 * - **A name that shadows a unit or built-in** (a constant's short name aside,
 *   unless it is also a unit, as `h` is)**:** a variable, a function name or
 *   a parameter named like one of math.js's units (the app units included) or
 *   built-ins. A parameter that hides a sheet function doesn't warn
 *   (`f(Re, r)` hides `Re(Q)` on purpose).
 * - **A use that falls back to the unit:** the name is a unit or built-in, the
 *   sheet defines it, but not above this line (it is defined below, or its
 *   definition failed), so here it reads as the unit.
 * - **A function body name not defined above:** any name in the body except the
 *   function's own, its parameters, units and math.js's functions and
 *   constants. Functions bind late, so it still works if the name exists by
 *   the time of the call.
 * - **A declared name wins silently** (section 9a, The symbols line): from its
 *   symbols line down, a name it declares neither shadows nor falls back, on a
 *   later value or on a use. A parameter of that name is a name of its own, and
 *   still warns; a use above the line still falls back.
 */

/** What the engine and the sheet know at the line being read. */
export interface WarningFacts {
  /** A math.js unit, the app units included, whatever the sheet defines. */
  isUnit(name: string): boolean
  /** A name math.js has built in (`pi`, `sqrt`). */
  isBuiltIn(name: string): boolean
  /** A constant's short name (`c`, `k`, `R`): a sheet may take it without a warning. */
  isShortConstant(name: string): boolean
  /** The name has a value in the sheet's scope before this line runs. */
  inScope(name: string): boolean
  /** The value it has there is a function the sheet defined. */
  isSheetFunction(name: string): boolean
  /** The sheet assigns the name on a line above this one. */
  definedAbove(name: string): boolean
  /** The sheet assigns the name on a line below this one. */
  definedBelow(name: string): boolean
  /** The name's latest assignment above failed. */
  failed(name: string): boolean
  /** A symbols line above declared the name, and nothing since has failed to assign it (section 9a). */
  declared(name: string): boolean
}

/**
 * What the engine already knows a name as, if anything: a unit (the app units
 * included) or a built-in; null for a name it doesn't know. The formula
 * library's names are checked by it too (section 8a, The book check), through
 * the engine's own facts (`knownName` in `engine.ts`).
 */
export function what(name: string, facts: Pick<WarningFacts, 'isUnit' | 'isBuiltIn'>): ShadowedKind | null {
  if (facts.isUnit(name)) return 'unit'
  return facts.isBuiltIn(name) ? 'builtIn' : null
}

/** What a line's and a solve line's warnings ask of a name. */
function nameChecks(facts: WarningFacts) {
  return {
    /** What the name shadows; a name the engine doesn't know reads as a built-in. */
    kind: (name: string): ShadowedKind => what(name, facts) ?? 'builtIn',
    clashes: (name: string) => what(name, facts) !== null,
    // A short constant the sheet also defines is the sheet's name: used before
    // its line it is an error, not the constant (see `SheetScope`).
    taken: (name: string) => facts.isShortConstant(name) && (facts.definedAbove(name) || facts.definedBelow(name)),
  }
}

export function lineWarnings(node: MathNode, facts: WarningFacts): EngineMessage[] {
  const warnings: EngineMessage[] = []
  const add = addOnce(warnings)
  const { kind, clashes, taken } = nameChecks(facts)

  for (const { name, parameter } of definedNames(node)) {
    if (!clashes(name) || (!parameter && facts.declared(name))) continue
    if (parameter && facts.isSheetFunction(name)) continue
    // `R`, `k`, `c` are everyday variable names: taking one is no problem to flag.
    if (facts.isShortConstant(name) && !facts.isUnit(name)) continue
    add({ code: 'shadows', name, what: kind(name) })
  }

  for (const name of usedNames(node)) {
    if (!clashes(name) || facts.inScope(name) || taken(name) || facts.declared(name)) continue
    if (facts.failed(name)) add({ code: 'readsAsUnit', name, what: kind(name), failed: true })
    else if (facts.definedBelow(name)) add({ code: 'readsAsUnit', name, what: kind(name), failed: false })
  }

  for (const definition of functionDefinitions(node)) {
    const own = new Set([definition.name, ...definition.params])
    for (const name of bodyNames(definition.expr)) {
      if (own.has(name) || (clashes(name) && !taken(name))) continue
      if (facts.inScope(name) || facts.definedAbove(name)) continue
      add({ code: 'notDefinedAbove', name })
    }
  }
  return warnings
}

/** A solve line's parts (section 9), for its warnings. */
export interface SolveWarningParts {
  name: string
  params: readonly string[] | null
  unknown: string
  lhs: MathNode
  rhs: MathNode
  guess: MathNode | null
  range: { from: MathNode; to: MathNode } | null
}

/**
 * A solve line's warnings, by the same rules as `lineWarnings`: its name,
 * parameters and unknown are checked for shadowing. The value form runs at
 * its line, so a name in it that falls back to the unit warns. The function
 * form runs at each call, so the body-name check covers the equation and the
 * guess, except the function's name, its parameters and the unknown.
 */
export function solveWarnings(parts: SolveWarningParts, facts: WarningFacts): EngineMessage[] {
  const warnings: EngineMessage[] = []
  const add = addOnce(warnings)
  const { kind, clashes, taken } = nameChecks(facts)
  const { name, params, unknown } = parts
  const defined = [
    { name, parameter: false },
    ...(params ?? []).map((param) => ({ name: param, parameter: true })),
    { name: unknown, parameter: false },
  ]
  for (const entry of defined) {
    // The solved name is a later value; its parameters and unknown are names of their own.
    if (!clashes(entry.name) || (entry === defined[0] && facts.declared(name))) continue
    if (entry.parameter && facts.isSheetFunction(entry.name)) continue
    if (facts.isShortConstant(entry.name) && !facts.isUnit(entry.name)) continue
    add({ code: 'shadows', name: entry.name, what: kind(entry.name) })
  }
  const sides = [parts.lhs, parts.rhs, ...(parts.guess ? [parts.guess] : []), ...(parts.range ? [parts.range.from, parts.range.to] : [])]
  if (params === null) {
    for (const used of sides.flatMap(usedNames)) {
      if (used === unknown || !clashes(used) || facts.inScope(used) || taken(used) || facts.declared(used)) continue
      if (facts.failed(used)) add({ code: 'readsAsUnit', name: used, what: kind(used), failed: true })
      else if (facts.definedBelow(used)) add({ code: 'readsAsUnit', name: used, what: kind(used), failed: false })
    }
    return warnings
  }
  const own = new Set([name, ...params, unknown])
  for (const used of sides.flatMap(bodyNames)) {
    if (own.has(used) || (clashes(used) && !taken(used))) continue
    if (facts.inScope(used) || facts.definedAbove(used)) continue
    add({ code: 'notDefinedAbove', name: used })
  }
  return warnings
}

/** Adds a warning to `warnings` unless the same one is there already. */
function addOnce(warnings: EngineMessage[]) {
  const seen = new Set<string>()
  return (message: EngineMessage) => {
    const key = JSON.stringify(message)
    if (seen.has(key)) return
    seen.add(key)
    warnings.push(message)
  }
}

/** The names a line defines: variables, function names and their parameters. */
function definedNames(node: MathNode): { name: string; parameter: boolean }[] {
  return statements(node).flatMap((statement) => {
    if (isFunctionAssignmentNode(statement)) {
      return [
        { name: statement.name, parameter: false },
        ...statement.params.map((name) => ({ name, parameter: true })),
      ]
    }
    if (isAssignmentNode(statement) && !statement.index) return [{ name: statement.name, parameter: false }]
    return []
  })
}

function functionDefinitions(node: MathNode) {
  return statements(node).filter(isFunctionAssignmentNode)
}

/** A line's statements: one, or several separated by `;`. */
function statements(node: MathNode): MathNode[] {
  const block = node as MathNode & { blocks?: { node: MathNode }[] }
  return node.type === 'BlockNode' && block.blocks ? block.blocks.map((entry) => entry.node) : [node]
}

/**
 * The names a line reads as values when it runs: not a function's body, which
 * binds late, not the name of a function it calls, and not what it assigns.
 */
export function usedNames(node: MathNode): string[] {
  if (isFunctionAssignmentNode(node)) return []
  if (isSymbolNode(node)) return [node.name]
  if (isAssignmentNode(node)) {
    const target = node.index ? [...usedNames(node.object), ...usedNames(node.index)] : []
    return [...target, ...usedNames(node.value)]
  }
  if (isFunctionNode(node)) {
    const callee = isSymbolNode(node.fn) ? [] : usedNames(node.fn)
    return [...callee, ...node.args.flatMap(usedNames)]
  }
  return children(node).flatMap(usedNames)
}

/** Every name in a function body, called ones included. */
export function bodyNames(node: MathNode): string[] {
  if (isSymbolNode(node)) return [node.name]
  if (isFunctionAssignmentNode(node)) {
    // A function defined inside a body: its own parameters are local to it.
    return bodyNames(node.expr).filter((name) => !node.params.includes(name))
  }
  return children(node).flatMap(bodyNames)
}

function children(node: MathNode): MathNode[] {
  const found: MathNode[] = []
  node.forEach((child) => found.push(child))
  return found
}
