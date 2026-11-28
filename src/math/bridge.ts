import {
  isConstantNode,
  isFunctionNode,
  isOperatorNode,
  isParenthesisNode,
  isSymbolNode,
  type MathJsInstance,
  type MathNode,
} from 'mathjs'
import { Expression } from 'nerdamer/core'
import { IF_FN } from './conditionals.ts'
import { INDEX_FN } from './indexes.ts'

/**
 * The bridge (docs/spec-v1.md section 9a, How it is built; ADR 0009): a formula, as a math.js
 * node with the formulas above already substituted (`resolve`), written as one fraction. math.js
 * stays the engine of the sheet; nerdamer 2.1.0 only cancels, through its plain parse
 * (`Expression.create`, `numerator()`, `denominator()`). Its `simplify`, `factor`, `gcd` and
 * `expand` are never called, and it runs synchronously.
 *
 * 1. **Into nerdamer.** Every name, unit literal, constant, decimal and opaque call becomes a
 *    placeholder atom (`v1`, `v2`, … in order of first use), so nerdamer never sees a sheet name.
 *    Integers, `+ - * / ^`, unary minus, parentheses and `sqrt` go through. A typed `abs(…)` is
 *    an atom too, so it comes back whole and every `abs` in a result is nerdamer's.
 * 2. **One fraction, built here.** A product multiplies both halves, a quotient crosses them, an
 *    integer power raises both (a negative one swaps them), and a sum puts its reduced terms over
 *    the least common multiple of their monomial denominators, or over their product. nerdamer's
 *    plain parse of `(num)/(den)` then cancels.
 * 3. **Back to math.js.** The halves are parsed with the engine's captured `parse`; `x^(1/2)` is
 *    `sqrt(x)`, the `abs` nerdamer put around a symbol's power is dropped (symbols are taken as
 *    positive), each product is ordered, and each atom gets its original node back.
 *
 * The size guard runs before nerdamer sees anything: a numeric exponent past `MAX_EXPONENT`
 * (alone, or multiplied down a chain of powers), a number that is no finite double, or a node of
 * more than `MAX_NODES` nodes is refused as too large.
 */

/** The largest numeric exponent, alone or multiplied down nested powers. */
export const MAX_EXPONENT = 1000
/** The most nodes a formula may have once substituted. */
export const MAX_NODES = 1000
/** The longest text nerdamer may give back for one half of the fraction. */
const MAX_TEXT = 4000

export type RefusedReason = 'unsupported' | 'tooLarge'

/** A formula as one fraction. `denominator` is null when it is 1; `node` is `num / den`. */
export interface Combined {
  ok: true
  numerator: MathNode
  denominator: MathNode | null
  node: MathNode
}

/** Why a formula wasn't combined, and the node that stopped it. */
export interface Refused {
  ok: false
  reason: RefusedReason
  node: MathNode
}

export interface CombineOptions {
  /** The declared symbols with no value at this line. */
  symbols: ReadonlySet<string>
  /** Every sheet name at this line (symbols and names with a value), in first-use order. */
  order: readonly string[]
}

/** What an atom stands for, which decides its place in a product. */
type AtomKind = 'decimal' | 'pi' | 'constant' | 'unit' | 'name' | 'symbol' | 'call'

interface Atom {
  node: MathNode
  kind: AtomKind
  /** First use in this formula, from 0. */
  index: number
}

/** A product's factors: numbers, π, the constants and units, the names, then the rest. */
const RANK: Record<AtomKind, number> = { decimal: 1, pi: 2, constant: 3, unit: 3, name: 4, symbol: 4, call: 5 }
const COMPOUND = 5

const OPERATORS: Readonly<Record<string, string>> = {
  add: '+',
  subtract: '-',
  multiply: '*',
  divide: '/',
  pow: '^',
}
const PASSED = new Set([...Object.keys(OPERATORS), 'unaryMinus', 'unaryPlus'])
/** Calls that are a line form's, never a function to keep whole. */
const REFUSED_CALLS = new Set([IF_FN, INDEX_FN])

class Refusal extends Error {
  readonly reason: RefusedReason
  readonly node: MathNode
  constructor(reason: RefusedReason, node: MathNode) {
    super(reason)
    this.reason = reason
    this.node = node
  }
}

/** A numerator and a denominator, each as its factors in nerdamer text (none is 1). */
interface Half {
  num: string[]
  den: string[]
}

export function createBridge(math: MathJsInstance, parse: (text: string) => MathNode) {
  /** The value of a node of numbers and arithmetic alone, or null. */
  function numeric(node: MathNode): number | null {
    if (isConstantNode(node)) return typeof node.value === 'number' ? node.value : null
    if (isParenthesisNode(node)) return numeric(node.content)
    if (!isOperatorNode(node) || !PASSED.has(node.fn)) return null
    const values = node.args.map(numeric)
    if (values.some((value) => value === null)) return null
    const [a, b] = values as number[]
    switch (node.fn) {
      case 'unaryMinus':
        return -a
      case 'unaryPlus':
        return a
      case 'add':
        return a + b
      case 'subtract':
        return a - b
      case 'multiply':
        return a * b
      case 'divide':
        return a / b
      default:
        return a ** b
    }
  }

  const isInteger = (value: number): boolean => Number.isSafeInteger(value)

  /** Refuses what is outside the subset, and what is too large, before nerdamer runs. */
  function check(root: MathNode, symbols: ReadonlySet<string>): void {
    let count = 0
    const walk = (node: MathNode, power: number): void => {
      if (++count > MAX_NODES) throw new Refusal('tooLarge', root)
      if (isConstantNode(node)) {
        if (typeof node.value !== 'number') throw new Refusal('unsupported', node)
        if (!Number.isFinite(node.value)) throw new Refusal('tooLarge', node)
        return
      }
      if (isSymbolNode(node)) return
      if (isParenthesisNode(node)) return walk(node.content, power)
      if (isFunctionNode(node)) {
        if (!isSymbolNode(node.fn) || REFUSED_CALLS.has(node.fn.name) || symbols.has(node.fn.name)) {
          throw new Refusal('unsupported', node)
        }
        for (const arg of node.args) walk(arg, power)
        return
      }
      if (isOperatorNode(node) && PASSED.has(node.fn)) {
        const value = numeric(node)
        if (value !== null) {
          if (Number.isNaN(value)) throw new Refusal('unsupported', node)
          if (!Number.isFinite(value)) throw new Refusal('tooLarge', node)
          return
        }
        if (node.fn === 'pow') {
          const exponent = numeric(node.args[1])
          if (exponent !== null) {
            const reach = power * Math.max(1, Math.abs(exponent))
            if (!Number.isFinite(exponent) || reach > MAX_EXPONENT) throw new Refusal('tooLarge', node)
            walk(node.args[0], reach)
            return
          }
        }
        for (const arg of node.args) walk(arg, power)
        return
      }
      throw new Refusal('unsupported', node)
    }
    walk(root, 1)
  }

  /** The symbol nodes that are unit literals: names after a number in an implicit product. */
  function unitLiterals(root: MathNode): Set<MathNode> {
    const units = new Set<MathNode>()
    const leftmost = (node: MathNode): MathNode =>
      isOperatorNode(node) && node.implicit ? leftmost(node.args[0]) : node
    const mark = (node: MathNode): void => {
      if (isSymbolNode(node)) units.add(node)
      else if (isOperatorNode(node) && node.fn === 'pow') mark(node.args[0])
      else if (isOperatorNode(node) && node.implicit) node.args.forEach(mark)
    }
    root.traverse((node) => {
      if (isOperatorNode(node) && node.implicit && isConstantNode(leftmost(node))) node.args.slice(1).forEach(mark)
    })
    return units
  }

  function combine(root: MathNode, options: CombineOptions): Combined | Refused {
    try {
      check(root, options.symbols)
      return toFraction(root, options)
    } catch (error) {
      if (error instanceof Refusal) return { ok: false, reason: error.reason, node: error.node }
      // nerdamer threw (a division by zero, say): the formula isn't one the subset can write.
      return { ok: false, reason: 'unsupported', node: root }
    }
  }

  function toFraction(root: MathNode, { symbols, order }: CombineOptions): Combined {
    const units = unitLiterals(root)
    const names = new Set(order)
    const atoms = new Map<string, Atom>()
    const keys = new Map<string, string>()

    const atom = (key: string, node: MathNode, kind: AtomKind): string => {
      let name = keys.get(key)
      if (!name) {
        name = `v${keys.size + 1}`
        keys.set(key, name)
        atoms.set(name, { node, kind, index: atoms.size })
      }
      return name
    }

    /** A leaf, a call or a numeric node as nerdamer text. */
    const leaf = (node: MathNode): string | null => {
      const value = numeric(node)
      if (value !== null) {
        if (isInteger(value)) return value < 0 ? `(${value})` : String(value)
        return atom(`#${node.toString()}`, node, 'decimal')
      }
      if (isSymbolNode(node)) {
        const kind: AtomKind = symbols.has(node.name)
          ? 'symbol'
          : names.has(node.name)
            ? 'name'
            : units.has(node)
              ? 'unit'
              : node.name === 'pi'
                ? 'pi'
                : 'constant'
        return atom(`${kind}:${node.name}`, node, kind)
      }
      if (isFunctionNode(node) && !(isSymbolNode(node.fn) && node.fn.name === 'sqrt' && node.args.length === 1)) {
        return atom(`call:${node.toString()}`, node, 'call')
      }
      return null
    }

    /** Any node as nerdamer text, with no fraction built (inside `sqrt` or a symbolic power). */
    const text = (node: MathNode): string => {
      const done = leaf(node)
      if (done !== null) return done
      if (isParenthesisNode(node)) return `(${text(node.content)})`
      if (isFunctionNode(node)) return `sqrt(${text(node.args[0])})`
      if (isOperatorNode(node)) {
        const [a, b] = node.args
        if (node.fn === 'unaryMinus') return `(-(${text(a)}))`
        if (node.fn === 'unaryPlus') return `(${text(a)})`
        return `(${text(a)})${OPERATORS[node.fn]}(${text(b)})`
      }
      throw new Refusal('unsupported', node)
    }

    const isOne = (value: string): boolean => value === '1'
    const product = (factors: readonly string[]): string =>
      factors.length ? factors.map((factor) => `(${factor})`).join('*') : '1'
    /**
     * A half as one text, its denominator as separate inverse factors: nerdamer's plain parse
     * cancels `v1*v1^-1*v2^-1` to `1/v2`, but leaves `(v1)/(v1*v2)` as it is.
     */
    const fraction = ({ num, den }: Half): string => [product(num), ...den.map((factor) => `(${factor})^-1`)].join('*')

    /** nerdamer's text of a product as its factors, a factor of 1 dropped. */
    const factorsOf = (value: string): string[] => {
      const out: string[] = []
      const flatten = (node: MathNode): void => {
        if (isOperatorNode(node) && node.fn === 'multiply') node.args.forEach(flatten)
        else if (isOperatorNode(node) && node.fn === 'unaryMinus') {
          out.push('-1')
          flatten(node.args[0])
        } else if (!(isConstantNode(node) && node.value === 1)) out.push(node.toString())
      }
      const node = parse(value)
      // An integer math.js can't hold exactly would come back as another number.
      node.traverse((child) => {
        if (isConstantNode(child) && !isInteger(Number(child.value))) throw new Refusal('tooLarge', root)
      })
      flatten(node)
      return out
    }

    const reduce = (half: Half): Half => {
      const reduced = Expression.create(fraction(half))
      return { num: factorsOf(reduced.numerator().toString()), den: factorsOf(reduced.denominator().toString()) }
    }

    /** The node as a numerator and a denominator, built by the bridge itself. */
    const half = (node: MathNode): Half => {
      if (isParenthesisNode(node)) return half(node.content)
      if (isOperatorNode(node) && numeric(node) === null) {
        const [a, b] = node.args
        switch (node.fn) {
          case 'multiply': {
            const x = half(a)
            const y = half(b)
            return { num: [...x.num, ...y.num], den: [...x.den, ...y.den] }
          }
          case 'divide': {
            const x = half(a)
            const y = half(b)
            return { num: [...x.num, ...y.den], den: [...x.den, ...y.num] }
          }
          case 'add':
          case 'subtract':
            return sum(half(a), half(b), node.fn === 'add' ? '+' : '-')
          case 'unaryMinus': {
            const x = half(a)
            return { num: ['-1', ...x.num], den: x.den }
          }
          case 'unaryPlus':
            return half(a)
          case 'pow': {
            const k = numeric(b)
            if (k !== null && isInteger(k)) {
              const x = half(a)
              const raise = (factors: string[], by: number) => factors.map((factor) => `(${factor})^${by}`)
              return k >= 0 ? { num: raise(x.num, k), den: raise(x.den, k) } : { num: raise(x.den, -k), den: raise(x.num, -k) }
            }
          }
        }
      }
      return { num: [text(node)], den: [] }
    }

    const sum = (left: Half, right: Half, sign: string): Half => {
      const x = reduce(left)
      const y = reduce(right)
      if (!x.den.length && !y.den.length) return { num: [`(${product(x.num)})${sign}(${product(y.num)})`], den: [] }
      const den = lcm(x.den, y.den) ?? [...x.den, ...y.den]
      const scale = (term: Half): string => {
        const ratio = Expression.create(fraction({ num: den, den: term.den }))
        return isOne(ratio.denominator().toString()) ? ratio.numerator().toString() : fraction({ num: den, den: term.den })
      }
      return { num: [`(${product(x.num)})*(${scale(x)})${sign}(${product(y.num)})*(${scale(y)})`], den }
    }

    /** The least common multiple of two monomial denominators, or null if either isn't one. */
    const lcm = (a: readonly string[], b: readonly string[]): string[] | null => {
      const x = monomial(a)
      const y = monomial(b)
      if (!x || !y) return null
      const powers = new Map(x.powers)
      for (const [base, power] of y.powers) {
        const other = powers.get(base)
        if (!other || power.value > other.value) powers.set(base, power)
      }
      const coefficient = integerLcm(x.coefficient, y.coefficient)
      const parts = coefficient === 1n ? [] : [String(coefficient)]
      for (const [base, power] of powers) parts.push(`(${base})^(${power.text})`)
      return parts
    }

    interface Monomial {
      coefficient: bigint
      powers: Map<string, { value: number; text: string }>
    }
    const monomial = (factors: readonly string[]): Monomial | null => {
      const result: Monomial = { coefficient: 1n, powers: new Map() }
      for (const factor of factors.map((text) => parse(text))) {
        if (isConstantNode(factor) && typeof factor.value === 'number' && isInteger(factor.value)) {
          result.coefficient *= BigInt(factor.value)
          continue
        }
        const [base, exponent] =
          isOperatorNode(factor) && factor.fn === 'pow' ? factor.args : [factor, new math.ConstantNode(1)]
        const power = numeric(exponent)
        if (power === null || !(isSymbolNode(base) || isFunctionNode(base)) || /[+-]/.test(base.toString())) return null
        const key = base.toString()
        const other = result.powers.get(key)
        result.powers.set(key, other ? { value: other.value + power, text: `${other.text}+${exponent.toString()}` } : { value: power, text: exponent.toString() })
      }
      return result
    }

    const result = Expression.create(fraction(half(root)))
    const numText = result.numerator().toString()
    const denText = result.denominator().toString()
    if (numText.length > MAX_TEXT || denText.length > MAX_TEXT) throw new Refusal('tooLarge', root)
    factorsOf(numText)
    factorsOf(denText)
    const numerator = back(numText, atoms, order)
    const denominator = isOne(denText) ? null : back(denText, atoms, order)
    const node = denominator ? new math.OperatorNode('/', 'divide', [numerator, denominator]) : numerator
    return { ok: true, numerator, denominator, node }
  }

  /** nerdamer's text as a math.js node, ordered, with each atom's node back in place. */
  function back(value: string, atoms: ReadonlyMap<string, Atom>, order: readonly string[]): MathNode {
    const atomOf = (node: MathNode): Atom | undefined => (isSymbolNode(node) ? atoms.get(node.name) : undefined)
    const isHalf = (node: MathNode): boolean => numeric(node) === 0.5
    const isSymbolPower = (node: MathNode): boolean => {
      let only = true
      node.traverse((child) => {
        if (isSymbolNode(child)) only &&= atomOf(child)?.kind === 'symbol'
        else if (!isConstantNode(child) && !(isOperatorNode(child) && ['multiply', 'pow'].includes(child.fn))) {
          only &&= isParenthesisNode(child)
        }
      })
      return only
    }

    const tidy = (node: MathNode): MathNode =>
      node.transform((child) => {
        if (isOperatorNode(child) && child.fn === 'pow' && isHalf(child.args[1])) {
          return new math.FunctionNode('sqrt', [unwrap(tidy(child.args[0]))])
        }
        if (isFunctionNode(child) && isSymbolNode(child.fn) && child.fn.name === 'abs' && isSymbolPower(child.args[0])) {
          return tidy(child.args[0])
        }
        return child
      })
    const unwrap = (node: MathNode): MathNode => (isParenthesisNode(node) ? node.content : node)

    /** Where a factor goes in its product: its rank, then its order within the rank. */
    const place = (factor: MathNode): [number, number] => {
      if (isConstantNode(factor)) return [0, 0]
      const base = isOperatorNode(factor) && factor.fn === 'pow' ? factor.args[0] : factor
      const found = atomOf(base)
      if (!found) return [COMPOUND, 0]
      if (found.kind === 'name' || found.kind === 'symbol') {
        const at = order.indexOf((found.node as { name?: string }).name ?? '')
        return [RANK[found.kind], at === -1 ? order.length + found.index : at]
      }
      return [RANK[found.kind], found.kind === 'call' ? 0 : found.index]
    }

    const ordered = (node: MathNode): MathNode =>
      node.transform((child) => {
        if (!(isOperatorNode(child) && child.fn === 'multiply') && !(isOperatorNode(child) && child.fn === 'unaryMinus')) {
          return child
        }
        let negative = false
        const factors: MathNode[] = []
        const flatten = (part: MathNode): void => {
          if (isOperatorNode(part) && part.fn === 'multiply') part.args.forEach(flatten)
          else if (isOperatorNode(part) && part.fn === 'unaryMinus') {
            negative = !negative
            flatten(part.args[0])
          } else factors.push(ordered(part))
        }
        flatten(child)
        const sorted = factors
          .map((factor, at) => ({ factor, at, key: place(factor) }))
          .sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.at - b.at)
          .map(({ factor }) => factor)
        // A number and the unit after it stay one literal, as typed (`250 MPa`).
        const product = sorted.reduce(
          (left, right) => new math.OperatorNode('*', 'multiply', [left, right], isNumber(left) && isUnit(right)),
        )
        return negative ? new math.OperatorNode('-', 'unaryMinus', [product]) : product
      })

    const isNumber = (node: MathNode): boolean => isConstantNode(node) || atomOf(node)?.kind === 'decimal'
    const isUnit = (node: MathNode): boolean =>
      atomOf(isOperatorNode(node) && node.fn === 'pow' ? node.args[0] : node)?.kind === 'unit'
    // Once, at the end: an atom's own node is never read again, even one named like a placeholder.
    const restore = (node: MathNode): MathNode =>
      node.transform((child) => {
        const found = atomOf(child)
        return found ? found.node : child
      })

    return restore(ordered(tidy(parse(value))))
  }

  return { combine }
}

function integerLcm(a: bigint, b: bigint): bigint {
  const gcd = (x: bigint, y: bigint): bigint => (y === 0n ? (x < 0n ? -x : x) : gcd(y, x % y))
  const divisor = gcd(a, b)
  return divisor === 0n ? 0n : (a / divisor) * b
}
