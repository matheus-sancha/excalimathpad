import type { EvalFunction, MathNode } from 'mathjs'
import { mathjsMessage, type EngineMessage } from './messages.ts'
import { usedNames } from './warnings.ts'
import { hold } from './temperature.ts'

/**
 * Sheet functions and their messages (docs/spec-v1.md section 3, Function
 * definitions; wording in section 13, Functions). Pure: math.js errors come in
 * as thrown values, and how a value reads (for `in k(1 s): …`) as `show`.
 *
 * A function the sheet defines is wrapped once its definition has run, so a
 * call can say what went wrong in the sheet's words:
 * - the wrong number of arguments: `h needs 2 arguments, got 1`;
 * - recursion with no end: `loop calls itself without end`, at a fixed depth,
 *   before the browser's stack runs out (recursion with an end still works);
 * - an error inside the body, named on the calling line: `in k(1 s): …`.
 *
 * The wrapper is an ordinary function, so late binding, recursion and
 * functions as values (`r = q`) work as math.js's own.
 */

/**
 * Runs a raw-args function's argument nodes (`if()`, the index), each
 * compiled once and kept while the node lives: a line's node is the same on
 * every run of the line.
 */
export function runCompiled(): (node: MathNode, scope: unknown) => unknown {
  const compiled = new WeakMap<MathNode, EvalFunction>()
  return (node, scope) => {
    let code = compiled.get(node)
    if (code === undefined) {
      code = node.compile()
      compiled.set(node, code)
    }
    return code.evaluate(scope as Map<string, unknown>) as unknown
  }
}

/**
 * A message already the sheet's own, so outer calls don't reword it: its
 * code and arguments (`messages.ts`). Its `Error.message` is the code, for a
 * stack trace only; the words are the text table's.
 */
export class SheetError extends Error {
  readonly sheetMessage: EngineMessage
  /** Final: the message goes to the line as it is, with no `in f(…):` around it. */
  readonly final: boolean
  /**
   * A solve that found no root (section 9, Nested solves): an outer solve
   * treats the trial point as outside the domain. Kept through the
   * `in f(…):` an outer call puts around it.
   */
  readonly outsideDomain: boolean

  constructor(message: EngineMessage, final = false, outsideDomain = false) {
    super(message.code)
    this.sheetMessage = message
    this.final = final
    this.outsideDomain = outsideDomain
  }
}

/** What the app knows about a sheet function, kept on its wrapper. */
export interface SheetFunctionInfo {
  name: string
  params: readonly string[]
  /** Defined by a solve line: each call solves (section 9). */
  solve?: boolean
  /** The other names its body reads. */
  uses?: readonly string[]
}

export type SheetFunction = ((...args: unknown[]) => unknown) & { sheetFunction: SheetFunctionInfo }

export function isSheetFunction(value: unknown): value is SheetFunction {
  return typeof value === 'function' && 'sheetFunction' in value
}

/** Deeper than any sheet needs, and well inside the browser's stack. */
const MAX_DEPTH = 200

/**
 * Wraps the sheet's functions for one run. `show` writes an argument in the
 * plain-text form of section 5; `lookup` reads the sheet's scope at call time.
 */
export function createCalls(show: (value: unknown) => string, lookup: (name: string) => unknown) {
  let depth = 0

  return {
    wrap(info: SheetFunctionInfo, body: MathNode, fn: (...args: unknown[]) => unknown): SheetFunction {
      const { name, params } = info
      const wrapped = (...args: unknown[]): unknown => {
        if (args.length !== params.length) {
          throw new SheetError({ code: 'argumentCount', name, expected: params.length, got: args.length })
        }
        args.forEach(hold)
        if (depth >= MAX_DEPTH) throw new SheetError({ code: 'endlessRecursion', name }, true)
        depth++
        try {
          return fn(...args)
        } catch (error) {
          if (error instanceof SheetError && error.final) throw error
          if (error instanceof RangeError && /call stack/i.test(error.message)) {
            throw new SheetError({ code: 'endlessRecursion', name }, true)
          }
          const local = (n: string) => {
            const at = params.indexOf(n)
            return at === -1 ? lookup(n) : args[at]
          }
          const inner = messageOf(error, body, local)
          const outside = error instanceof SheetError && error.outsideDomain
          throw new SheetError({ code: 'inCall', name, args: args.map(argText), inner }, false, outside)
        } finally {
          depth--
        }
      }
      return Object.assign(wrapped, { sheetFunction: info })
    },
  }

  /** An argument as the sheet shows it; null for a function that isn't the sheet's. */
  function argText(value: unknown): string | null {
    if (isSheetFunction(value)) return value.sheetFunction.name
    if (typeof value === 'function') return null
    try {
      return show(value)
    } catch {
      return String(value)
    }
  }
}

/** A thrown value as a message: the sheet's own, or math.js's raw text. */
export function thrownMessage(error: unknown): EngineMessage {
  if (error instanceof SheetError) return error.sheetMessage
  return mathjsMessage(error instanceof Error ? error.message : String(error))
}

/**
 * A thrown value as the sheet's message. `node` is the code that ran, and
 * `lookup` gives the value a name has there, to name a function used as a
 * number. Anything else keeps math.js's own text.
 */
export function messageOf(
  error: unknown,
  node: MathNode,
  lookup: (name: string) => unknown,
): EngineMessage {
  if (error instanceof SheetError) return error.sheetMessage
  const message = error instanceof Error ? error.message : String(error)
  // math.js's own wording (pinned by a test, so an upgrade that rewords it fails CI).
  const called = /^'(.+?)' is not a function/.exec(message)
  if (called) return { code: 'valueNotFunction', name: called[1] }
  const data = (error as { data?: { category?: string; actual?: unknown } }).data
  if (data?.category === 'wrongType' && Array.isArray(data.actual) && data.actual.includes('function')) {
    const name = usedNames(node).find((n) => typeof lookup(n) === 'function')
    if (name !== undefined) return { code: 'isFunction', name }
  }
  return mathjsMessage(message)
}
