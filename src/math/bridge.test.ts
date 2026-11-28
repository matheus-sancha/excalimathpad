import { all, create, type MathNode } from 'mathjs'
import { Expression } from 'nerdamer/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import bridgeSource from './bridge.ts?raw'
import { createBridge, MAX_DENOMINATORS, MAX_EXPONENT, MAX_SUM_DENOMINATORS } from './bridge.ts'

// The bridge (docs/spec-v1.md section 9a, How it is built; ADR 0009) on its own, before
// `evaluateSheet` calls it. `sheet` stands in for the engine: each `name = expr` line is
// substituted with math.js `resolve` (the formulas above, as the engine will), combined, and
// kept as a formula for the lines below. Results are read as math.js text.

const math = create(all)
const bridge = createBridge(math, math.parse)

interface Run {
  /** The last line's result as math.js text, or `refused: <reason> at <node>`. */
  text: string
  last: ReturnType<typeof bridge.combine>
}

function sheet(symbols: string, ...lines: string[]): Run {
  const declared = new Set(symbols.split(/[\s,]+/).filter(Boolean))
  const formulas = new Map<string, MathNode>()
  const order: string[] = [...declared]
  let last: ReturnType<typeof bridge.combine> | null = null
  for (const line of lines) {
    const node = math.parse(line)
    const name = node.type === 'AssignmentNode' ? (node as unknown as { object: { name: string } }).object.name : null
    const expr = node.type === 'AssignmentNode' ? (node as unknown as { value: MathNode }).value : node
    last = bridge.combine(math.resolve(expr, formulas), { symbols: declared, order })
    if (name) {
      if (!order.includes(name)) order.push(name)
      if (last.ok) formulas.set(name, last.node)
    }
  }
  if (!last) throw new Error('no line')
  return { last, text: last.ok ? last.node.toString() : `refused: ${last.reason} at ${last.node.toString()}` }
}

const formula = (symbols: string, ...lines: string[]): string => sheet(symbols, ...lines).text

describe("the bridge's one fraction (spec section 9a, Formula results)", () => {
  it('combines the agreed examples', () => {
    expect(formula('F, d', 'A = pi * d^2 / 4', 'sigma = F / A')).toBe('4 * F / (pi * d ^ 2)')
    expect(formula('M, b, h', 'I = b h^3 / 12', 'c = h / 2', 'sigma = M c / I')).toBe('6 * M / (b * h ^ 2)')
    expect(formula('F, M, b, h', 'A = b h', 'I = b h^3 / 12', 'sigma = F / A + M * (h / 2) / I')).toBe(
      '(6 * M + F * h) / (b * h ^ 2)',
    )
    expect(formula('E, d, K, L', 'I = pi d^4 / 64', 'P_cr = pi^2 E I / (K L)^2')).toBe(
      'pi ^ 3 * E * d ^ 4 / (64 * K ^ 2 * L ^ 2)',
    )
  })

  it('reads a declared E and I as symbols, never as constants', () => {
    expect(formula('E, I, K, L', 'P_cr = pi^2 E I / (K L)^2')).toBe('pi ^ 2 * E * I / (K ^ 2 * L ^ 2)')
    expect(formula('F, L, E, I', 'delta = F L^3 / (3 E I)')).toBe('F * L ^ 3 / (3 * E * I)')
  })

  it('takes symbols as positive: the abs nerdamer adds around a power is dropped', () => {
    expect(formula('d', 'A = pi d^2 / 4', 'I = pi d^4 / 64', 'r = sqrt(I / A)')).toBe('d / 4')
    expect(formula('a', 'r = sqrt(a^2)')).toBe('a')
  })

  it('keeps an abs the user typed whole', () => {
    expect(formula('x', 'v = abs(x) / x')).toBe('abs(x) / x')
    expect(formula('d', 'v = abs(d^2) / d')).toBe('abs(d ^ 2) / d')
  })

  it('keeps an abs nerdamer adds around a name that is not a declared symbol', () => {
    // `a` has a value on the sheet (it is in `order` but not declared): it may be negative.
    expect(sheet('x', 'r = sqrt(a^2) * x').text).toBe('x * abs(a)')
  })

  it('keeps decimals as typed and never combines them', () => {
    expect(formula('f_ck', 'f_cd = 0.85 f_ck / 1.5')).toBe('0.85 * f_ck / 1.5')
    expect(formula('D', 'x = 1.2 * D / 2')).toBe('1.2 * D / 2')
  })

  it('keeps unit literals as typed, combining the same unit only', () => {
    expect(formula('a', 'y = 2 m * (a + 3 mm)')).toBe('2 m * (a + 3 mm)')
    expect(formula('a', 'y = 4 kN / (a * 2 kN)')).toBe('2 / a')
    expect(formula('a', 'y = a m * m')).toBe('m ^ 2 * a')
    // math.js reads `25 mm ^ 2` after `/` as one literal, so its text needs no brackets.
    expect(formula('F', 'sigma = F / (25 mm^2)')).toBe('F / 25 mm ^ 2')
    expect(formula('b, F', 'q = 250 MPa * b / F')).toBe('250 MPa * b / F')
  })

  it('keeps a decimal and the unit after it as one literal', () => {
    expect(formula('b, F', 'q = 0.85 MPa * b / F')).toBe('0.85 MPa * b / F')
  })

  it('gives each atom its own node back once, even a symbol named like a placeholder', () => {
    expect(formula('v2, v1', 'z = v1 / (v2 * v1^2)')).toBe('1 / (v2 * v1)')
  })

  it('reads a declared name as a symbol even straight after a number', () => {
    expect(formula('s_x, s_y, t_xy', 's = 3 t_xy^2 / t_xy')).toBe('3 * t_xy')
  })

  it('keeps a function call whole, with its arguments substituted', () => {
    expect(formula('x, L', 'y = sin(pi x / L) / L')).toBe('sin(pi x / L) / L')
    expect(formula('x', 'z = log10(x) / log10(x)')).toBe('1')
    expect(formula('x, L', 'u = x / L', 'y = sin(u) / L')).toBe('sin(x / L) / L')
  })

  it('comes back as its substituted form when nothing cancels (von Mises)', () => {
    expect(formula('s_x, s_y, t_xy', 's_vm = sqrt(s_x^2 - s_x s_y + s_y^2 + 3 t_xy^2)')).toBe(
      'sqrt(s_x ^ 2 - s_x * s_y + s_y ^ 2 + 3 * t_xy ^ 2)',
    )
  })

  it('combines a sum of fractions and a nested fraction', () => {
    expect(formula('a, b, c, d', 'n = a / (b / (c / d))')).toBe('a * c / (b * d)')
    expect(formula('a, b', 'm = 1 / (1 / a + 1 / b)')).toBe('a * b / (b + a)')
    expect(formula('a, b, c', 's = a / b + c / b')).toBe('(a + c) / b')
    expect(formula('a, b, c, d', 's = a / b + c / d')).toBe('(a * d + b * c) / (b * d)')
  })

  it('combines a fraction of integers as integers, not as a decimal', () => {
    expect(formula('x', 'y = (1/2) * x * 2')).toBe('x')
    expect(formula('x', 'y = x / 2 + 1 / 3')).toBe('(2 + 3 * x) / 6')
    expect(formula('x', 'y = x^(1/2) * x^(1/2)')).toBe('x')
  })

  it('reads one name as one atom wherever it stands', () => {
    expect(formula('x', 'y = 2 m * m')).toBe('2 m ^ 2')
    expect(formula('x', 'y = x * 2 m / m')).toBe('2 * x')
    expect(formula('r', 'y = 2 pi r / pi')).toBe('2 * r')
    expect(formula('r', 'y = 2 pi r * pi')).toBe('2 * pi ^ 2 * r')
  })

  it('combines a sum of three fractions over sums, with nothing left uncancelled', () => {
    expect(formula('a', 'y = 1 / (a + 1) + 1 / (a + 2) + 1 / (a + 3)')).not.toMatch(/\^ \(?-/)
    const run = sheet('a', 'y = 1 / (a + 1) + 1 / (a + 2) + 1 / (a + 3)').last
    if (!run.ok) throw new Error(run.reason)
    // The value is right: at a = 1, 1/2 + 1/3 + 1/4 = 13/12.
    expect(run.node.evaluate({ a: 1 })).toBeCloseTo(13 / 12, 12)
  })

  it('takes a typed abs as positive too', () => {
    expect(formula('a', 'y = sqrt(abs(a)^2)')).toBe('abs(a)')
  })

  it('cancels integers and powers', () => {
    expect(formula('a, b', 'p = (a b)^2 / a^3')).toBe('b ^ 2 / a')
    expect(formula('a, b', 's = a^-2 * b')).toBe('b / a ^ 2')
    expect(formula('a', 'q = 12 a / 8')).toBe('3 * a / 2')
  })

  it('carries a minus sign on the numerator', () => {
    expect(formula('a, b', 'n = -a / b')).toBe('-a / b')
    expect(formula('a, b', 'n = a / -b')).toBe('-a / b')
  })

  it('reads an undeclared constant as a constant, after the integer and before the names', () => {
    expect(formula('x', 'w = pi x / pi')).toBe('x')
    expect(formula('x', 'y = x * i * 2')).toBe('2 * i * x')
    expect(formula('x, y', 'z = y * pi * x * 2')).toBe('2 * pi * x * y')
  })

  it('orders names by first use on the sheet, not by the line', () => {
    // `order` lists F before M, whatever order the line writes them in.
    expect(formula('F, M', 'z = M * F')).toBe('F * M')
    expect(formula('L, E', 'z = E L^2 / 2')).toBe('L ^ 2 * E / 2')
  })

  it('gives the same text every time for the same sheet', () => {
    const first = formula('F, M, b, h', 'A = b h', 'I = b h^3 / 12', 'sigma = F / A + M * (h / 2) / I')
    for (let i = 0; i < 5; i++) {
      expect(formula('F, M, b, h', 'A = b h', 'I = b h^3 / 12', 'sigma = F / A + M * (h / 2) / I')).toBe(first)
    }
  })

  it('gives a numerator and a denominator, and no denominator when it is 1', () => {
    const run = sheet('F, d', 'A = pi * d^2 / 4', 'sigma = F / A').last
    if (!run.ok) throw new Error(run.reason)
    expect(run.numerator.toString()).toBe('4 * F')
    expect(run.denominator?.toString()).toBe('pi * d ^ 2')
    const whole = sheet('a, b', 'x = a * b').last
    if (!whole.ok) throw new Error(whole.reason)
    expect(whole.denominator).toBeNull()
  })
})

describe('what the bridge refuses (spec section 9a, How it is built, step 1)', () => {
  const refused = (symbols: string, line: string) => sheet(symbols, line).last

  it.each([
    ['mod', 'y = F mod 2', 'F mod 2'],
    ['a factorial', 'y = F!', 'F!'],
    ['a comparison', 'y = F > 2', 'F > 2'],
    ['a range', 'y = 1:F', '1:F'],
    ['a matrix', 'y = [F, 1]', '[F, 1]'],
    ['a conditional', 'y = F > 1 ? 1 : 2', '(F > 1) ? 1 : 2'],
    ['an if()', 'y = if(F > 1, 1, 2)', 'if(F > 1, 1, 2)'],
    ['an index', 'y = __index(F, 2, "F[2]")', '__index(F, 2, "F[2]")'],
    ['a text', 'y = F * "a"', '"a"'],
    ['a symbol called as a function', 'y = F (h / 2)', 'F(h / 2)'],
  ])('refuses %s', (_kind, line, at) => {
    const run = refused('F, h', line)
    expect(run.ok).toBe(false)
    if (run.ok) return
    expect(run.reason).toBe('unsupported')
    expect(run.node.toString()).toBe(at)
  })

  it('refuses a number with no value as unsupported, not as too large', () => {
    const run = refused('F', 'y = F * (0 / 0)')
    expect(run.ok ? 'combined' : `${run.reason} at ${run.node.toString()}`).toBe('unsupported at 0 / 0')
  })

  it('refuses a refused form inside a call', () => {
    const run = refused('F', 'y = sin(F > 2)')
    expect(run.ok ? 'combined' : run.node.toString()).toBe('F > 2')
  })
})

describe("the size guard (spec section 9a, Formula results, the size guard's examples)", () => {
  const timed = (symbols: string, line: string) => {
    const start = performance.now()
    const run = sheet(symbols, line).last
    return { run, ms: performance.now() - start }
  }

  it('refuses 10^100000 x, whose integer math.js reads as Infinity', () => {
    const { run, ms } = timed('x', 'y = 10^100000 x')
    expect(run.ok ? 'combined' : run.reason).toBe('tooLarge')
    expect(ms).toBeLessThan(1000)
  })

  it('refuses a chain of 30 squarings, whose exponents reach about 1e9', () => {
    const chain = Array.from({ length: 30 }).reduce<string>((inner) => `(${inner})^2`, 'x')
    const { run, ms } = timed('x', `y = ${chain}`)
    expect(run.ok ? 'combined' : run.reason).toBe('tooLarge')
    expect(ms).toBeLessThan(1000)
  })

  it('refuses a power past the exponent bound, and combines one inside it', () => {
    expect(timed('x', `y = x^${MAX_EXPONENT + 1} / x`).run.ok).toBe(false)
    expect(formula('x', `y = x^${MAX_EXPONENT} / x`)).toBe(`x ^ ${MAX_EXPONENT - 1}`)
    expect(formula('a, b', 'y = (a + b)^200 / (a + b)')).toBe('(a + b) ^ 199')
  })

  it('refuses a long sum over sums before nerdamer runs, and combines a short one', () => {
    const terms = (n: number, term: (k: number) => string) => Array.from({ length: n }, (_, k) => term(k + 1)).join(' + ')
    const long = timed('a', `y = ${terms(30, (k) => `a^${k} / (a + ${k + 1})^3`)}`)
    expect(long.run.ok ? 'combined' : long.run.reason).toBe('tooLarge')
    expect(long.ms).toBeLessThan(1000)
    const short = timed('a', `y = ${terms(MAX_SUM_DENOMINATORS, (k) => `1 / (a + ${k})`)}`)
    expect(short.run.ok).toBe(true)
    expect(short.ms).toBeLessThan(1000)
    expect(timed('a', `y = ${terms(MAX_SUM_DENOMINATORS + 1, (k) => `1 / (a + ${k})`)}`).run.ok).toBe(false)
  })

  it('refuses a long sum of fractions before nerdamer runs, and combines one at the bound', () => {
    const fractions = (n: number) => Array.from({ length: n }, (_, k) => `a${k} / b${k}`).join(' + ')
    const names = (n: number) => Array.from({ length: n }, (_, k) => `a${k}, b${k}`).join(', ')
    const atBound = timed(names(MAX_DENOMINATORS), `y = ${fractions(MAX_DENOMINATORS)}`)
    expect(atBound.run.ok).toBe(true)
    expect(atBound.ms).toBeLessThan(1000)
    const past = timed(names(MAX_DENOMINATORS + 1), `y = ${fractions(MAX_DENOMINATORS + 1)}`)
    expect(past.run.ok ? 'combined' : past.run.reason).toBe('tooLarge')
  })

  it('keeps a large number as typed rather than refusing it', () => {
    expect(formula('n', 'N = 6.022 * 10^23 * n')).toBe('6.022 * 10 ^ 23 * n')
    expect(formula('x', 'y = 1e20 * x / 2')).toBe('1e+20 * x / 2')
  })

  it('refuses every refused form within 1 s', () => {
    for (const line of ['y = F mod 2', 'y = 1:F', 'y = [F, 1]', 'y = F > 1 ? 1 : 2']) {
      expect(timed('F', line).ms).toBeLessThan(1000)
    }
  })
})

describe('nerdamer is only ever asked for its plain parse (ADR 0009)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('calls no simplify, factor, gcd or expand', () => {
    // nerdamer's own plain parse may use them inside (its `power` compares numbers with
    // `expand`); the bridge itself calls only `Expression.create`, `numerator()` and `denominator()`.
    expect(bridgeSource).not.toMatch(/\.(simplify|factor|gcd|expand|lcm)\(/)
    expect(bridgeSource).not.toMatch(/from 'nerdamer'|nerdamer\/(?!core')/)
  })

  it('sends nerdamer only placeholders, numbers, operators, sqrt and its own abs', () => {
    const texts: string[] = []
    const create = Expression.create.bind(Expression)
    vi.spyOn(Expression, 'create').mockImplementation((x, ...rest) => {
      texts.push(String(x))
      return create(x, ...rest)
    })
    formula('F, M, b, h', 'A = b h', 'I = b h^3 / 12', 'sigma = F / A + M * (h / 2) / I')
    formula('d', 'A = pi d^2 / 4', 'I = pi d^4 / 64', 'r = sqrt(I / A)')
    formula('x, L', 'y = sin(pi x / L) / L + log10(x) + abs(x) + simplify')
    expect(texts.length).toBeGreaterThan(0)
    // No function of nerdamer's own runs from a sheet's text: every name is `v1`, `v2`, … or
    // `sqrt`, or the `abs` nerdamer itself wrote in a term the bridge reduced and sends back.
    for (const text of texts) {
      const names = text.match(/[A-Za-z_]\w*/g) ?? []
      expect(names.filter((name) => !/^v\d+$/.test(name) && !['sqrt', 'abs'].includes(name)), text).toEqual([])
    }
  })
})
