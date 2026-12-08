import { isFunctionNode, isOperatorNode, isSymbolNode, type MathNode } from 'mathjs'
import { math, parse } from './engine.ts'

/*
 * A formula as one row of source, for the Math assistant's listing (spec section 9a, Everywhere
 * else, Math assistant): `4 F / (pi d^2)` from the engine's own text, `4 * F / (pi * d ^ 2)`.
 */

/**
 * A formula's text as a short line of source: a product with a space where the line still reads
 * as that product, and a power with no spaces. `text` is a formula's `text`, math.js's own
 * writing of it.
 *
 * A product keeps its `*` where a space would read as something else: before a bracket (a name
 * before `(` is a call), before a number, and after a division (`a / b c` divides by `b c`). The
 * short text is read back before it is given, and the engine's own text is given in its place
 * if the two differ, so what goes is always the formula.
 */
export function formulaSource(text: string): string {
  try {
    const node = parse(text)
    const short = products(node, readsAsProduct).toString({ implicit: 'hide' }).replace(/ \^ /g, '^')
    return shape(parse(short)) === shape(node) ? short : text
  } catch {
    return text
  }
}

/** The node with each product of two rebuilt, written with a space where `implicit` says so. */
function products(node: MathNode, implicit: (left: MathNode, right: MathNode) => boolean): MathNode {
  const mapped = node.map((child) => products(child, implicit))
  if (!isOperatorNode(mapped) || mapped.fn !== 'multiply' || mapped.args.length !== 2) return mapped
  const [left, right] = mapped.args
  return new math.OperatorNode('*', 'multiply', [left, right], implicit(left, right))
}

/** Whether `left right` reads as their product: the right side starts with a name, the left ends no division. */
function readsAsProduct(left: MathNode, right: MathNode): boolean {
  if (isOperatorNode(left) && (left.fn === 'divide' || (left.fn === 'multiply' && !left.implicit))) return false
  return startsWithName(right)
}

function startsWithName(node: MathNode): boolean {
  if (isSymbolNode(node) || isFunctionNode(node)) return true
  return isOperatorNode(node) && (node.fn === 'pow' || (node.fn === 'multiply' && node.implicit)) && startsWithName(node.args[0])
}

/** What a node computes, however it was written: every product explicit, every bracket written. */
function shape(node: MathNode): string {
  return products(node, () => false).toString({ parenthesis: 'all' })
}
