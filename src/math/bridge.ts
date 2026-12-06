import {
  isConstantNode,
  isFunctionNode,
  isOperatorNode,
  isParenthesisNode,
  isSymbolNode,
  type MathJsInstance,
  type MathNode,
  type OperatorNode,
} from 'mathjs'
import { Expression } from 'nerdamer/core'
import { IF_FN } from './conditionals.ts'
import { INDEX_FN } from './indexes.ts'

/**
 * The bridge (docs/spec-v1.md section 9a, How it is built; ADR 0009): a formula, as a math.js
 * node with the formulas above already substituted (`resolve`), written as one fraction. math.js
 * stays the engine of the sheet; nerdamer 2.1.0 only cancels, through its plain parse
 * (`Expression.create`, `numerator()`, `denominator()`), synchronously.
 *
 * 1. **Into nerdamer:** every name, constant, decimal and call but `sqrt` is a placeholder atom
 *    (`v1`, `v2`, … in order of first use). One name is one atom wherever it stands.
 * 2. **One fraction, built here,** as two lists of factors (`Parts`). nerdamer gets the
 *    denominator as separate `^-1` factors, because its plain parse cancels `v1*v1^-1*v2^-1` but
 *    leaves `(v1)/(v1*v2)` as it is.
 * 3. **Back to math.js** with the engine's captured `parse`: `x^(1/2)` is `sqrt(x)`, nerdamer's
 *    `abs` around a positive factor is dropped, each product is ordered, and each atom gets its
 *    node back, once.
 *
 * The size guard (`check`) runs before nerdamer sees anything, with the bounds below.
 */

/** The largest numeric exponent, alone or multiplied down nested powers. */
export const MAX_EXPONENT = 1000
/** The most nodes a formula may have once substituted. */
export const MAX_NODES = 1000
/** The most denominators a formula may have: each one in a sum multiplies its fraction's size. */
export const MAX_DENOMINATORS = 24
/** The most denominators that hold a sum, which grow a sum's fraction fastest. */
export const MAX_SUM_DENOMINATORS = 8
/** The longest text nerdamer may give back for the numerator or the denominator. */
export const MAX_TEXT = 4000

export type NotCombinedReason = 'unsupported' | 'tooLarge'

/** A formula as one fraction. `denominator` is null when it is 1; `node` is their quotient. */
export interface Combined {
  ok: true
  numerator: MathNode
  denominator: MathNode | null
  node: MathNode
}

/** Why a formula wasn't combined, and the node that stopped it. */
export interface NotCombined {
  ok: false
  reason: NotCombinedReason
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

/** A product's factors, by rank: numbers, π, the constants and units, the names, then the rest. */
const RANK: Record<AtomKind, number> = { decimal: 1, pi: 2, constant: 3, unit: 3, name: 4, symbol: 4, call: 5 }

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
  readonly reason: NotCombinedReason
  readonly node: MathNode
  constructor(reason: NotCombinedReason, node: MathNode) {
    super(reason)
    this.reason = reason
    this.node = node
  }
}

/** A numerator and a denominator, each as its factors in nerdamer text (none of them 1). */
interface Parts {
  num: string[]
  den: string[]
}

const isOp = (node: MathNode, fn: string): node is OperatorNode => isOperatorNode(node) && node.fn === fn
/** A power's base, or the node itself. */
const baseOf = (node: MathNode): MathNode => (isOp(node, 'pow') ? node.args[0] : node)
const isAbsCall = (node: MathNode): boolean => isFunctionNode(node) && isSymbolNode(node.fn) && node.fn.name === 'abs'

/** One term of a sum. `bracket`: a sum that is taken away, which keeps its brackets when drawn alone. */
export interface SumTerm {
  minus: boolean
  node: MathNode
  bracket: boolean
}

/**
 * Where a long formula can break into lines (section 9a, In the result cell and print): the
 * top-level `+` and `−` of its numerator, or of the whole formula when it has no bar, alone or
 * under one square root.
 */
export interface BreakPoints {
  root: boolean
  terms: SumTerm[]
  denominator: MathNode | null
}

const withoutBrackets = (node: MathNode): MathNode => (isParenthesisNode(node) ? withoutBrackets(node.content) : node)
const isSum = (node: MathNode): boolean => isOp(node, 'add') || isOp(node, 'subtract')

function sumTerms(node: MathNode): SumTerm[] {
  const inner = withoutBrackets(node)
  const taken = (part: MathNode): SumTerm => {
    const term = withoutBrackets(part)
    return { minus: true, node: term, bracket: isSum(term) }
  }
  if (isOp(inner, 'add')) return [...sumTerms(inner.args[0]), ...sumTerms(inner.args[1])]
  if (isOp(inner, 'subtract')) return [...sumTerms(inner.args[0]), taken(inner.args[1])]
  if (isOp(inner, 'unaryMinus')) return [taken(inner.args[0])]
  return [{ minus: false, node: inner, bracket: false }]
}

/** A combined formula's break points; null when it has no sum of two terms to break. */
export function breakPoints(node: MathNode): BreakPoints | null {
  const root = isFunctionNode(node) && isSymbolNode(node.fn) && node.fn.name === 'sqrt' && node.args.length === 1
  const inner = root ? withoutBrackets(node.args[0]) : node
  const fraction = isOp(inner, 'divide') ? inner : null
  const terms = sumTerms(fraction ? fraction.args[0] : inner)
  return terms.length < 2 ? null : { root, terms, denominator: fraction ? fraction.args[1] : null }
}

/** A product's factors, outside any parentheses, with the signs of its unary minuses taken out. */
function productFactors(node: MathNode): { negative: boolean; factors: MathNode[] } {
  let negative = false
  const factors: MathNode[] = []
  const flatten = (part: MathNode): void => {
    if (isOp(part, 'multiply')) part.args.forEach(flatten)
    else if (isOperatorNode(part) && part.fn === 'unaryMinus') {
      negative = !negative
      flatten(part.args[0])
    } else factors.push(part)
  }
  flatten(node)
  return { negative, factors }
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

  /** Every number in the node is a typed integer that a double holds exactly. */
  const integersOnly = (node: MathNode): boolean => {
    let only = true
    node.traverse((child) => {
      if (isConstantNode(child)) only &&= Number.isSafeInteger(child.value)
    })
    return only
  }

  const holdsSum = (node: MathNode): boolean => node.filter((child) => isOp(child, 'add') || isOp(child, 'subtract')).length > 0

  /** Refuses what is outside the subset, and what is too large, before nerdamer runs. */
  function check(root: MathNode, symbols: ReadonlySet<string>): void {
    let count = 0
    let denominators = 0
    let sumDenominators = 0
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
      if (!isOperatorNode(node) || !PASSED.has(node.fn)) throw new Refusal('unsupported', node)
      const value = numeric(node)
      if (value !== null) {
        if (Number.isNaN(value)) throw new Refusal('unsupported', node)
        if (!Number.isFinite(value)) throw new Refusal('tooLarge', node)
        return
      }
      const exponent = node.fn === 'pow' ? numeric(node.args[1]) : null
      const below = node.fn === 'divide' ? node.args[1] : exponent !== null && exponent < 0 ? node.args[0] : null
      if (below && numeric(below) === null) {
        if (++denominators > MAX_DENOMINATORS) throw new Refusal('tooLarge', root)
        if (holdsSum(below) && ++sumDenominators > MAX_SUM_DENOMINATORS) throw new Refusal('tooLarge', root)
      }
      if (exponent !== null) {
        const reach = power * Math.max(1, Math.abs(exponent))
        if (!Number.isFinite(exponent) || reach > MAX_EXPONENT) throw new Refusal('tooLarge', node)
        walk(node.args[0], reach)
        return
      }
      for (const arg of node.args) walk(arg, power)
    }
    walk(root, 1)
  }

  /** The names that stand as unit literals somewhere: after a number in an implicit product. */
  function unitNames(root: MathNode): Set<string> {
    const units = new Set<string>()
    const leftmost = (node: MathNode): MathNode => (isOperatorNode(node) && node.implicit ? leftmost(node.args[0]) : node)
    const mark = (node: MathNode): void => {
      if (isSymbolNode(node)) units.add(node.name)
      else if (isOp(node, 'pow')) mark(baseOf(node))
      else if (isOperatorNode(node) && node.implicit) node.args.forEach(mark)
    }
    root.traverse((node) => {
      if (isOperatorNode(node) && node.implicit && isConstantNode(leftmost(node))) node.args.slice(1).forEach(mark)
    })
    return units
  }

  /** The text nerdamer gives back, refused if it holds an integer math.js can't hold exactly. */
  function exact(text: string, root: MathNode): MathNode {
    if (text.length > MAX_TEXT) throw new Refusal('tooLarge', root)
    const node = parse(text)
    node.traverse((child) => {
      if (isConstantNode(child) && !Number.isSafeInteger(Number(child.value))) throw new Refusal('tooLarge', root)
    })
    return node
  }

  function combine(root: MathNode, options: CombineOptions): Combined | NotCombined {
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
    const units = unitNames(root)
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

    const kindOf = (name: string): AtomKind =>
      symbols.has(name) ? 'symbol' : names.has(name) ? 'name' : name === 'pi' ? 'pi' : units.has(name) ? 'unit' : 'constant'

    /** A leaf or a call as nerdamer text, or null for a node to read through. */
    const leaf = (node: MathNode): string | null => {
      const value = numeric(node)
      if (value !== null) {
        if (Number.isSafeInteger(value)) return value < 0 ? `(${value})` : String(value)
        // A fraction of integers goes through and combines; a decimal, or a number too large
        // to hold exactly, stays as typed.
        if (Math.abs(value) <= Number.MAX_SAFE_INTEGER && integersOnly(node)) return null
        return atom(`#${node.toString()}`, node, 'decimal')
      }
      if (isSymbolNode(node)) return atom(`name:${node.name}`, node, kindOf(node.name))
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

    const product = (factors: readonly string[]): string =>
      factors.length ? factors.map((factor) => `(${factor})`).join('*') : '1'
    const fraction = ({ num, den }: Parts): string => [product(num), ...den.map((factor) => `(${factor})^-1`)].join('*')

    /** nerdamer's text of a product as its factors, a factor of 1 dropped. */
    const factorsOf = (value: string): string[] => {
      const { negative, factors } = productFactors(exact(value, root))
      const out = factors.filter((factor) => !(isConstantNode(factor) && factor.value === 1)).map(String)
      return negative ? ['-1', ...out] : out
    }

    const reduce = (parts: Parts): Parts => {
      const reduced = Expression.create(fraction(parts))
      return { num: factorsOf(reduced.numerator().toString()), den: factorsOf(reduced.denominator().toString()) }
    }

    /** `of / by` as factors when it divides exactly, else null. */
    const quotient = (of: readonly string[], by: readonly string[]): string[] | null => {
      const ratio = Expression.create(fraction({ num: [...of], den: [...by] }))
      return ratio.denominator().toString() === '1' ? factorsOf(ratio.numerator().toString()) : null
    }

    /** The node as a numerator and a denominator, built by the bridge itself. */
    const parts = (node: MathNode): Parts => {
      if (isParenthesisNode(node)) return parts(node.content)
      if (isOperatorNode(node) && numeric(node) === null) {
        const [a, b] = node.args
        switch (node.fn) {
          case 'multiply': {
            const x = parts(a)
            const y = parts(b)
            return { num: [...x.num, ...y.num], den: [...x.den, ...y.den] }
          }
          case 'divide': {
            const x = parts(a)
            const y = parts(b)
            return { num: [...x.num, ...y.den], den: [...x.den, ...y.num] }
          }
          case 'add':
          case 'subtract':
            return sum(parts(a), parts(b), node.fn === 'add' ? '+' : '-')
          case 'unaryMinus': {
            const x = parts(a)
            return { num: ['-1', ...x.num], den: x.den }
          }
          case 'unaryPlus':
            return parts(a)
          case 'pow': {
            const k = numeric(b)
            if (k !== null && Number.isSafeInteger(k)) {
              const x = parts(a)
              const raise = (factors: string[], by: number) => factors.map((factor) => `(${factor})^${by}`)
              return k >= 0 ? { num: raise(x.num, k), den: raise(x.den, k) } : { num: raise(x.den, -k), den: raise(x.num, -k) }
            }
          }
        }
      }
      return { num: [text(node)], den: [] }
    }

    /**
     * Two terms over the least common multiple of their denominators when both are monomials,
     * else over their product: `x.num * y.den ± y.num * x.den`.
     */
    const sum = (left: Parts, right: Parts, sign: '+' | '-'): Parts => {
      const x = reduce(left)
      const y = reduce(right)
      const over = (term: Parts, scale: readonly string[]) => product([...term.num, ...scale])
      const common = lcm(x.den, y.den)
      const scaleX = common && quotient(common, x.den)
      const scaleY = common && quotient(common, y.den)
      if (common && scaleX && scaleY) return { num: [`${over(x, scaleX)}${sign}${over(y, scaleY)}`], den: common }
      return { num: [`${over(x, y.den)}${sign}${over(y, x.den)}`], den: [...x.den, ...y.den] }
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
      const out = coefficient === 1n ? [] : [String(coefficient)]
      for (const [base, power] of powers) out.push(`(${base})^(${power.text})`)
      return out
    }

    interface Monomial {
      coefficient: bigint
      powers: Map<string, { value: number; text: string }>
    }
    const monomial = (factors: readonly string[]): Monomial | null => {
      const result: Monomial = { coefficient: 1n, powers: new Map() }
      for (const factor of factors.map((text) => parse(text))) {
        if (isConstantNode(factor) && Number.isSafeInteger(factor.value)) {
          result.coefficient *= BigInt(factor.value)
          continue
        }
        const base = baseOf(factor)
        const exponent = isOp(factor, 'pow') ? factor.args[1] : new math.ConstantNode(1)
        const power = numeric(exponent)
        if (power === null || !(isSymbolNode(base) || isFunctionNode(base)) || holdsSum(base)) return null
        const key = base.toString()
        const other = result.powers.get(key)
        result.powers.set(
          key,
          other ? { value: other.value + power, text: `${other.text}+${exponent.toString()}` } : { value: power, text: exponent.toString() },
        )
      }
      return result
    }

    const result = Expression.create(fraction(parts(root)))
    const numText = result.numerator().toString()
    const denText = result.denominator().toString()
    const numerator = back(exact(numText, root), atoms, order)
    const denominator = denText === '1' ? null : back(exact(denText, root), atoms, order)
    const node = denominator ? new math.OperatorNode('/', 'divide', [numerator, denominator]) : numerator
    return { ok: true, numerator, denominator, node }
  }

  /** nerdamer's result as a math.js node, ordered, with each atom's node back in place. */
  function back(parsed: MathNode, atoms: ReadonlyMap<string, Atom>, order: readonly string[]): MathNode {
    const atomOf = (node: MathNode): Atom | undefined => (isSymbolNode(node) ? atoms.get(node.name) : undefined)
    /** Symbols, and a typed `abs`, are taken as positive (spec section 9a, Formula results). */
    const isPositive = (node: MathNode): boolean => {
      let only = true
      node.traverse((child) => {
        if (isSymbolNode(child)) {
          const found = atomOf(child)
          only &&= found?.kind === 'symbol' || (found?.kind === 'call' && isAbsCall(found.node))
        } else if (!isConstantNode(child) && !isParenthesisNode(child) && !isOp(child, 'multiply') && !isOp(child, 'pow')) {
          only = false
        }
      })
      return only
    }

    const unwrap = (node: MathNode): MathNode => (isParenthesisNode(node) ? node.content : node)
    const tidy = (node: MathNode): MathNode =>
      node.transform((child) => {
        if (isOp(child, 'pow') && numeric(child.args[1]) === 0.5) {
          return new math.FunctionNode('sqrt', [unwrap(tidy(baseOf(child)))])
        }
        if (isAbsCall(child) && isFunctionNode(child) && isPositive(child.args[0])) return tidy(child.args[0])
        return child
      })

    /** Where a factor goes in its product: its rank, then its order within the rank. */
    const place = (factor: MathNode): [number, number] => {
      if (isConstantNode(factor)) return [0, 0]
      const found = atomOf(baseOf(factor))
      if (!found) return [RANK.call, 0]
      if (found.kind === 'name' || found.kind === 'symbol') {
        const at = order.indexOf(String((found.node as { name?: string }).name))
        return [RANK[found.kind], at === -1 ? order.length + found.index : at]
      }
      return [RANK[found.kind], found.kind === 'call' ? 0 : found.index]
    }

    const isNumber = (node: MathNode): boolean => isConstantNode(node) || atomOf(node)?.kind === 'decimal'
    const isUnit = (node: MathNode): boolean => atomOf(baseOf(node))?.kind === 'unit'

    const ordered = (node: MathNode): MathNode =>
      node.transform((child) => {
        if (!isOp(child, 'multiply') && !isOp(child, 'unaryMinus')) return child
        const { negative, factors } = productFactors(child)
        const sorted = factors
          .map((factor, at) => ({ factor: ordered(factor), at, key: place(factor) }))
          .sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.at - b.at)
          .map(({ factor }) => factor)
        // A number and the unit after it stay one literal, as typed (`250 MPa`).
        const joined = sorted.reduce(
          (left, right) => new math.OperatorNode('*', 'multiply', [left, right], isNumber(left) && isUnit(right)),
        )
        return negative ? new math.OperatorNode('-', 'unaryMinus', [joined]) : joined
      })

    // Once, at the end: an atom's own node is never read again, even one named like a placeholder.
    const restore = (node: MathNode): MathNode =>
      node.transform((child) => {
        const found = atomOf(child)
        return found ? found.node : child
      })

    return restore(ordered(tidy(parsed)))
  }

  return { combine }
}

function integerLcm(a: bigint, b: bigint): bigint {
  const gcd = (x: bigint, y: bigint): bigint => (y === 0n ? (x < 0n ? -x : x) : gcd(y, x % y))
  const divisor = gcd(a, b)
  return divisor === 0n ? 0n : (a / divisor) * b
}
