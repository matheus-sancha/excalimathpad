import { isAccessorNode, isMatrix, isSymbolNode, type MathJsInstance, type MathNode } from 'mathjs'
import { matrixSize, tooManyValues, codeText } from './limits.ts'
import { MAX_POINTS } from './lists.ts'

/**
 * An indexed assignment writes into a copy (docs/spec-v1.md section 3, An index). math.js's
 * `a[1] = 9` changes the matrix itself, which `b = a` and a formula above (section 9a) hold too,
 * so both would change with it. Past its end a matrix grows to the index, so the limit on a
 * matrix's values (section 10) is checked before it does.
 */

type Values = Record<string, unknown>
type Compiled = (scope: Map<string, unknown>, args: Values, context: unknown) => unknown
type Compile = (namespace: unknown, argNames: Record<string, boolean>) => Compiled
interface Assignment {
  object: MathNode
  index: MathNode | null
  _compile: Compile
}

/** Replaces how this instance's `AssignmentNode` runs: the name gets its own copy first. */
export function assignmentsCopy(math: MathJsInstance) {
  const assignment = math.AssignmentNode.prototype as unknown as Assignment
  const compile = assignment._compile
  if (typeof compile !== 'function') throw new Error('math.js AssignmentNode has no _compile')

  /** The matrices and objects of a value anew, with the same values in them. */
  function copy(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(copy)
    if (isMatrix(value)) {
      return value.storage() === 'dense' ? math.matrix(copy(value.valueOf()) as never) : value.clone()
    }
    if (typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype) {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item)]))
    }
    return value
  }

  /** The index as it runs, refused when what it writes into (`context`) would grow past the limit. */
  function bounded(index: MathNode, text: () => string): MathNode {
    const compileIndex: Compile = (...names) => {
      const read = (index as unknown as Assignment)._compile(...names)
      return (scope, args, context) => {
        const at = read(scope, args, context) as { max: () => unknown[] }
        const size = matrixSize(math, context) ?? []
        const values = at.max().reduce<number>((total, end, i) => total * Math.max(size[i] ?? 1, typeof end === 'number' ? end + 1 : 1), 1)
        if (values > MAX_POINTS) throw tooManyValues(text())
        return at
      }
    }
    return Object.create(index, { _compile: { value: compileIndex } }) as MathNode
  }

  assignment._compile = function (this: Assignment, namespace, argNames) {
    const { index } = this
    if (index === null) return compile.call(this, namespace, argNames)
    const text = () => codeText(this as unknown as MathNode)
    const write = compile.call(Object.create(this, { index: { value: bounded(index, text) } }) as Assignment, namespace, argNames)
    let root = this.object
    while (isAccessorNode(root)) root = root.object
    if (!isSymbolNode(root)) return write
    const { name } = root
    return (scope, args, context) => {
      // A function's own argument, which is its caller's value.
      if (argNames[name] === true) args[name] = copy(args[name])
      else if (scope.has(name)) scope.set(name, copy(scope.get(name)))
      return write(scope, args, context)
    }
  }
}
