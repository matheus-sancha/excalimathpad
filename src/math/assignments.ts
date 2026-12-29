import { isAccessorNode, isMatrix, isSymbolNode, type MathJsInstance, type MathNode } from 'mathjs'

/**
 * An indexed assignment writes into a copy (docs/spec-v1.md section 3, An index). math.js's
 * `a[1] = 9` changes the matrix itself, which `b = a` and a formula above (section 9a) hold too,
 * so both would change with it.
 */

type Values = Record<string, unknown>
type Compiled = (scope: Map<string, unknown>, args: Values, context: unknown) => unknown
interface Assignment {
  object: MathNode
  index: MathNode | null
  _compile: (namespace: unknown, argNames: Record<string, boolean>) => Compiled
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

  assignment._compile = function (this: Assignment, namespace, argNames) {
    const write = compile.call(this, namespace, argNames)
    let root = this.object
    while (isAccessorNode(root)) root = root.object
    if (this.index === null || !isSymbolNode(root)) return write
    const { name } = root
    return (scope, args, context) => {
      // A function's own argument, which is its caller's value.
      if (argNames[name]) args[name] = copy(args[name])
      else if (scope.has(name)) scope.set(name, copy(scope.get(name)))
      return write(scope, args, context)
    }
  }
}
