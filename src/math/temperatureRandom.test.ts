import { describe, expect, it } from 'vitest'
import { DEFAULT_DISPLAY, evaluateSheet, type SheetLine } from './evaluate.ts'
import type { EngineMessage } from './messages.ts'

// Random lines with temperatures (docs/spec-v1.md section 5, Temperatures; #571). Each is built as
// a temperature or as a difference, together with its value worked out here in kelvin, in plain
// arithmetic. The sheet may show that value, or say something; never another number in silence.
//
// Three readings no app can tell apart are left out, and spec section 5 fixes each: `20 degC`
// alone is a temperature, `T_1 - 10 degC` is a difference, and a value typed in K is a temperature
// above 200 K and a difference below it.

/** mulberry32: the same lines on every run. */
function random(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Term {
  /** The line's code, its typed values as `‹20 degC›`. */
  text: string
  /** In kelvin, or the number or the truth value. */
  value: number
  /** Whether °C or °F tells the app which kind it is, so that it needn't guess from the size. */
  sure: boolean
  /** A line that shows a temperature or a difference: its value in kelvin. */
  kelvin?: number
}
type Pick = <T>(...options: (() => T)[]) => T

function lines(next: () => number) {
  const pick: Pick = (...options) => options[Math.floor(next() * options.length)]()
  const between = (low: number, high: number) => Math.round(low + next() * (high - low))
  const leaf = (text: string, value: number, sure: boolean): Term => ({ text: `‹${text}›`, value, sure })

  const inCelsius = (n = between(-50, 250)) => leaf(`${n} degC`, n + 273.15, true)
  const inFahrenheit = (n = between(-50, 400)) => leaf(`${n} degF`, ((n + 459.67) * 5) / 9, true)
  const inKelvin = (n = between(230, 700)) => leaf(`${n} K`, n, false)
  const typed = () => pick(inCelsius, inFahrenheit)

  /** A term of a size that a value typed in K shows its kind by (section 5): others are built again. */
  function sized(build: () => Term, fits: (term: Term) => boolean): Term {
    for (;;) {
      const term = build()
      if (fits(term)) return term
    }
  }
  const temperature = (depth: number) => sized(() => anyTemperature(depth), ({ value }) => value > 200)
  const difference = (depth: number) => sized(() => anyDifference(depth), ({ value, sure }) => sure || Math.abs(value) < 200)

  function anyTemperature(depth: number): Term {
    if (depth === 0) return pick(inCelsius, inCelsius, inFahrenheit, inKelvin)
    const [a, b, d] = [temperature(depth - 1), temperature(depth - 1), difference(depth - 1)]
    const sure = a.sure || b.sure
    return pick<Term>(
      () => a,
      () => ({ text: `(${a.text} + ${d.text})`, value: a.value + d.value, sure: a.sure }),
      () => ({ text: `(${d.text} + ${a.text})`, value: a.value + d.value, sure: a.sure }),
      () => ({ text: `(${a.text} - ${d.text})`, value: a.value - d.value, sure: a.sure }),
      () => ({ text: `((${a.text} + ${b.text})/2)`, value: (a.value + b.value) / 2, sure }),
      () => ({ text: `mean(${a.text}, ${b.text})`, value: (a.value + b.value) / 2, sure }),
      () => ({ text: `max(${a.text}, ${b.text})`, value: Math.max(a.value, b.value), sure }),
      () => ({ text: `subset([${a.text}, ${b.text}], index(2))`, value: b.value, sure: b.sure }),
      () => ({ text: `if(${a.text} < ${b.text}, ${a.text}, ${b.text})`, value: Math.min(a.value, b.value), sure }),
      () => ({ text: `to(${a.text}, K)`, value: a.value, sure: a.sure }),
    )
  }
  /** A plain number over a value per °C, and its other forms: only °C is left of the units, and it is a rise. */
  function perDegree(): Term {
    const [n, k] = [between(1, 40), between(1, 9) / 10]
    const [unit, size] = pick<[string, number]>(
      () => ['degC', 1],
      () => ['degF', 5 / 9],
    )
    const per = `(‹${k} ${unit}^-1›)`
    const text = pick(
      () => `(${n}/${per})`,
      () => `(${per}^-1*${n})`,
      () => `(${n}*inv(${per}))`,
      () => `(${n}*subset(map([${per}, ${per}], inv), index(1)))`,
      () => `subset([${n}, 2]/${per}, index(1))`,
      () => `sum([${n - 1}, 1]/${per})`,
    )
    return { text, value: (n / k) * size, sure: true }
  }
  function anyDifference(depth: number): Term {
    if (depth === 0) {
      return pick(
        () => {
          const n = between(1, 30)
          return leaf(`${n} K`, n, false)
        },
        () => {
          const [w, r] = [between(1, 20), between(1, 15) / 10]
          return { text: `(‹${w} W›*${r} degC/W)`, value: w * r, sure: true }
        },
        perDegree,
        perDegree,
      )
    }
    const [a, b, d, e] = [temperature(depth - 1), temperature(depth - 1), difference(depth - 1), difference(depth - 1)]
    return pick<Term>(
      () => ({ text: `(${a.text} - ${b.text})`, value: a.value - b.value, sure: a.sure && b.sure }),
      () => ({ text: `(${a.text} - ${b.text})`, value: a.value - b.value, sure: a.sure && b.sure }),
      () => d,
      () => ({ text: `(${d.text} + ${e.text})`, value: d.value + e.value, sure: d.sure && e.sure }),
      () => ({ text: `(${d.text} - ${e.text})`, value: d.value - e.value, sure: d.sure && e.sure }),
      () => ({ text: `2*${d.text}`, value: 2 * d.value, sure: d.sure }),
      () => ({ text: `max(${d.text}, ${e.text})`, value: Math.max(d.value, e.value), sure: d.sure || e.sure }),
    )
  }

  /** A line's result and the number it must show; null where the value typed in K misleads by its size. */
  function line(depth: number): Term {
    const [a, b, d, e] = [temperature(depth), temperature(depth), difference(depth), difference(depth)]
    return pick<Term>(
      ...(['K', 'degC', 'degF'] as const).flatMap((unit) => {
        const inUnit = { K: (k: number) => k, degC: (k: number) => k - 273.15, degF: (k: number) => k * 1.8 - 459.67 }[unit]
        const size = unit === 'degF' ? 1.8 : 1
        return [
          () => ({ ...a, text: `${a.text} in ${unit}`, value: inUnit(a.value), kelvin: a.value }),
          () => ({ ...a, text: `number(${a.text}, ${unit})`, value: inUnit(a.value) }),
          () => ({ ...a, text: `${a.text}/${unit}`, value: inUnit(a.value) }),
          () => ({ ...d, text: `${d.text} in ${unit}`, value: d.value * size, kelvin: d.value }),
          () => ({ ...d, text: `${d.text}/${unit}`, value: d.value * size }),
          () => ({ ...d, text: `12/${unit}*${d.text}`, value: 12 * d.value * size }),
          () => ({ ...d, text: `12*${d.text}/${unit}`, value: 12 * d.value * size }),
        ]
      }),
      () => ({ ...a, text: `‹4 J/(kg K)›*${a.text} in J/kg`, value: 4 * a.value }),
      () => ({ ...a, text: `100 J/kg/(‹4 J/(kg K)›*${a.text})`, value: 25 / a.value }),
      () => ({ ...a, text: `${a.text}/${b.text}`, value: a.value / b.value }),
      () => ({ ...a, text: `(${a.text})^2 in K^2`, value: a.value ** 2 }),
      () => ({ ...d, text: `‹4 J/(kg degC)›*${d.text} in J/kg`, value: 4 * d.value }),
      () => ({ ...d, text: `${d.text}/(‹2 degC/W›) in W`, value: d.value / 2 }),
      // Two values that are equal but for rounding are compared as different ones.
      () => ({ ...a, text: `${a.text} < ${b.text} + 0.01 K`, value: Number(a.value < b.value + 0.01) }),
      () => ({ ...d, text: `${d.text} + 0.01 K > ${e.text}`, value: Number(d.value + 0.01 > e.value) }),
      () => ({ ...a, text: `std(${a.text}, ${b.text}) in degC`, value: Math.abs(a.value - b.value) / Math.SQRT2 }),
    )
  }

  /** A line where a rise is typed in °C, which is right as K only: the app has to say so. */
  function misread(depth: number): Term {
    const n = between(1, 40)
    const rise = leaf(`${n} degC`, n, true)
    const [a, d] = [temperature(depth), difference(depth)]
    const [t, u] = [typed(), typed()]
    const sure: Term = { text: `(${t.text} - ${u.text})`, value: t.value - u.value, sure: true }
    return pick<Term>(
      () => ({ ...a, text: `(${a.text} + ${rise.text}) in K`, value: a.value + n }),
      () => ({ ...a, text: `(${rise.text} + ${a.text})/degC`, value: a.value + n - 273.15 }),
      () => ({ ...a, text: `number(${a.text} + ${rise.text}, degC)`, value: a.value + n - 273.15 }),
      () => ({ ...sure, text: `(${sure.text} - ${rise.text}) in K`, value: sure.value - n }),
      () => ({ ...sure, text: `${sure.text} > ${rise.text}`, value: Number(sure.value > n) }),
      () => ({ ...rise, text: `‹4 J/(kg K)›*${rise.text} in J/kg`, value: 4 * n }),
      () => ({ ...rise, text: `‹4 J/(kg K)›*(${rise.text} + ${d.text}) in J/kg`, value: 4 * (n + d.value) }),
      () => ({ ...rise, text: `12/degC*${rise.text}`, value: 12 * n }),
      () => ({ ...rise, text: `${sure.text}/${rise.text}`, value: sure.value / n }),
      () => ({ ...rise, text: `2*${rise.text} in K`, value: 2 * n }),
    )
  }
  /** The same rise at the end of a range and of a solve's search, where there is no root. */
  function misreadEnd(): { source: string; value: number }[] {
    const [t, n] = [typed(), between(1, 40)]
    const start = `T_a = ${t.text.replaceAll(/[‹›]/g, '')}\n`
    return [
      { source: `${start}T_s = T_a .. T_a + ${n} degC step 1 K\nmax(T_s) in K`, value: t.value + n },
      { source: `${start}y = solve x = T_a + 60 K, for x = T_a .. T_a + ${n} degC\ny in K`, value: Number.NaN },
    ]
  }
  /**
   * A temperature that a solve looks for, or that a range works out, in a product: `3.9e-3*x/degC`
   * is read as `(3.9e-3*x)/degC`, so it counts from absolute zero. With brackets it is right.
   */
  function misreadUnknown(): { source: string; value: number }[] {
    const [unit, degree] = pick<[string, number]>(
      () => ['degC', 1],
      () => ['degF', 5 / 9],
    )
    const [t, warm, n] = [between(-40, 200), between(1, 200), between(1, 40)]
    const at = (degrees: number) => 100 * (1 + 0.004 * degrees)
    const f = pick(
      () => (x: string) => `100*(1 + 0.004*${x}/${unit})`,
      () => (x: string) => `100*(1 + ${x}*0.004/${unit})`,
      () => (x: string) => `100*(1 + 0.004*(${x}/${unit}))`,
    )
    // The end of the range as it is written: a temperature that is worked out keeps its °C.
    const from = pick(
      () => `T_a = ${t} ${unit}\nT_l = T_a + ${n} K .. T_a + ${n + 20} K step 10 K`,
      () => `T_l = ${t} ${unit} + ${n} K .. ${t} ${unit} + ${n + 20} K step 10 K`,
    )
    const end = t + (n + 20) / degree
    const solved = pick(
      () => `T_p = solve x = ${t} ${unit}, for x = ${t - 30} ${unit} .. ${t + 30} ${unit}`,
      () => `s(a) = solve x = a, guess x = ${t + 5} ${unit}\nT_p = s(${t} ${unit})`,
    )
    return [
      { source: `s(a) = solve ${f('x')} = a, guess x = ${t + 5} ${unit}\ns(${at(t)}) in ${unit}`, value: t },
      { source: `y = solve ${f('x')} = ${at(warm)}, for x = ${unit === 'degC' ? -273 : -459} ${unit} .. ${warm + 30} ${unit} in ${unit}`, value: warm },
      { source: `s(q) = solve 4 J/(kg K)*x = q, guess x = ${n} degC\ns(${4 * n} J/kg) in degC`, value: n },
      { source: `${solved}\nf(x) = ${f('x')}\nf(T_p)`, value: at(t) },
      { source: `${solved}\ny = 4 J/(kg K)*T_p in J/kg`, value: 4 * t },
      { source: `${from}\nf(x) = ${f('x')}\nmax(f(T_l))`, value: at(end) },
      { source: `${from}\nf(x) = ${f('x')}\ntable(T_l in degC, f(T_l))`, value: at(end) },
      { source: `${from}\nf(x) = ${f('x')}\nplot(T_l in degC, f(T_l))`, value: at(end) },
    ]
  }
  /** A product with °C and °F in units only: no temperature, so it has one reading (section 5, As part of a unit). */
  function inUnits(): Term & { lists: { source: string; value: number }[] } {
    const units: [string, number, [number, number, number]][] = [
      ['W', 1, [1, 0, 0]],
      ['m', 1, [0, 1, 0]],
      ['m^2', 1, [0, 2, 0]],
      ['W/(m degC)', 1, [1, -1, -1]],
      ['W/(m^2 degF)', 1.8, [1, -2, -1]],
      ['W/degC', 1, [1, 0, -1]],
      ['degC/W', 1, [-1, 0, 1]],
      ['degF/W', 5 / 9, [-1, 0, 1]],
      ['degC*m/W', 1, [-1, 1, 1]],
      ['degC/m', 1, [0, -1, 1]],
      ['degC/m/W', 1, [-1, -1, 1]],
      ['degC m^2/W', 1, [-1, 2, 1]],
    ]
    const factors: { before: string; n: string; unit: string; after: string }[] = []
    let value = 1
    const dimensions = [0, 0, 0]
    for (let i = 0; i < 2 + Math.floor(next() * 3); i++) {
      const n = between(1, 90) / 10
      const [unit, size, powers] = units[Math.floor(next() * units.length)]
      const over = i > 0 && next() < 0.3
      const sign = next() < 0.1 ? '-' : ''
      factors.push({ before: i === 0 ? '' : over ? '/(' : '*', n: `${sign}${n}`, unit, after: over ? ')' : '' })
      const factor = (sign ? -n : n) * size
      value = over ? value / factor : value * factor
      powers.forEach((power, k) => (dimensions[k] += over ? -power : power))
    }
    const shown = dimensions.flatMap((power, k) => (power === 0 ? [] : [`${['W', 'm', 'K'][k]}^${power}`])).join('*')
    const text = factors.map(({ before, n, unit, after }) => `${before}‹${n} ${unit}›${after}`).join('')
    const inShown = shown === '' ? '' : ` in ${shown}`
    // One factor as a list or a matrix of numbers before its unit: its first value, and the sum of all.
    const plain = factors.map(({ before, n, unit, after }) => `${before}${n} ${unit}${after}`)
    const at = pick(...factors.flatMap(({ after }, i) => (after === '' ? [() => i] : [])))
    const { before, n, unit } = factors[at]
    const others = [2, between(1, 30) / 10, between(1, 30) / 10]
    const code = (list: string) => plain.map((factor, i) => (i === at ? `${before}${list} ${unit}` : factor)).join('')
    const lists: [above: string, list: string, first: string, rest: number[]][] = [
      ['', `[${n}, 2]`, '1', [2]],
      ['', `[${n}; 2]`, '1, 1', [2]],
      ['', `[${n}, 2; ${others[1]}, ${others[2]}]`, '1, 1', others],
      ['', `(${n}:${n} + 1)`, '1', [Number(n) + 1]],
      [`r = [${n}, 2]\n`, 'r', '1', [2]],
    ]
    return {
      text: `${text}${inShown}`,
      value,
      sure: true,
      lists: lists.flatMap(([above, list, first, rest]) => {
        const sum = value * (1 + rest.reduce((all, item) => all + item, 0) / Number(n))
        return [
          { source: `${above}y = ${code(list)}\ny[${first}]${inShown}`, value },
          { source: `${above}y = ${code(list)}\nsum(y)${inShown}`, value: sum },
          { source: `${above}f(a) = sum(${code('a')})\nf(${list})${inShown}`, value: sum },
        ]
      }),
    }
  }
  return { line, misread, misreadEnd, misreadUnknown, inUnits }
}

/**
 * The same line in the forms a sheet has it: its values as typed, as names, as arguments, as
 * symbols, as a list of one point and as what a solve looks for.
 */
function sheets({ text, kelvin }: Term, next: () => number): string[] {
  const values: string[] = []
  const named = text.replaceAll(/‹([^›]*)›/g, (_, value: string) => `x_${values.push(value)}`)
  const names = values.map((_, i) => `x_${i + 1}`)
  const plain = text.replaceAll(/[‹›]/g, '')
  const [code, unit] = named.split(' in ')
  const shown = unit === undefined ? '' : ` in ${unit}`
  const assigned = values.map((value, i) => `x_${i + 1} = ${value}`)
  // One value is a symbol until it is known, on the line below the formula.
  const late = Math.floor(next() * values.length)
  const without = assigned.filter((_, i) => i !== late)
  // The others are names or typed in the formula itself.
  const [above, formula] =
    next() < 0.5 ? [without, code] : [[], code.replaceAll(/x_(\d+)/g, (name, k: string) => (Number(k) === late + 1 ? name : values[Number(k) - 1]))]
  const forms = [
    plain,
    [...assigned, named].join('\n'),
    [`f(${names.join(', ')}) = ${code}`, `f(${values.join(', ')})${shown}`].join('\n'),
    [`symbols x_${late + 1} in ${/[A-Za-z(].*/.exec(values[late])![0]}`, ...above, `y = ${formula}`, 'z = y', assigned[late], `${next() < 0.5 ? 'y' : 'z'}${shown}`].join('\n'),
  ]
  // A function of a whole list gives one value, and a matrix takes no list.
  if (!/max|mean|std|inv|\[/.test(code)) {
    const step = / deg[CF]$| K$/.test(values[late]) ? '1 K' : `1 ${values[late].replace(/^\S+ /, '')}`
    forms.push([...without, `x_${late + 1} = ${values[late]} .. ${values[late]} step ${step}`, `y = ${code}`, `y[1]${shown}`].join('\n'))
  }
  if (kelvin !== undefined) {
    const [from, to] = [Math.floor(kelvin) - 40, Math.ceil(kelvin) + 40]
    forms.push([...assigned, `y = solve x = ${code}, for x = ${from} K .. ${to} K`, `y${shown}`].join('\n'))
  }
  return forms
}

const settings = { ...DEFAULT_DISPLAY, digits: 12 }
const run = (source: string) => evaluateSheet([{ id: 'a', source }], settings).get('a')!

/** `1.2·10⁻⁴ J / kg`, `true`, or the last value of a table or a plot, as a number; null for anything else. */
function numberOf({ result, table, plot }: SheetLine): number | null {
  if (plot !== null) return plot.series.at(-1)!.values.at(-1)!
  if (table !== null) {
    const cell = table.rows.at(-1)!.at(-1)!
    return cell.ok ? Number(cell.text) : null
  }
  if (result.kind !== 'value') return null
  if (result.text === 'true' || result.text === 'false') return Number(result.text === 'true')
  const digits = '⁰¹²³⁴⁵⁶⁷⁸⁹'
  const match = /^(-?[\d.]+)(?:·10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))?/.exec(result.text)
  if (match === null) return null
  const power = (match[2] ?? '⁰').replace('⁻', '-').replaceAll(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (digit) => String(digits.indexOf(digit)))
  return Number(`${match[1]}e${power}`)
}
const isAbout = (message: EngineMessage): boolean =>
  message.code.startsWith('temperature') || ('inner' in message && message.inner !== null && typeof message.inner === 'object' && isAbout(message.inner))

/** What a sheet's last line does with a line's value. */
function verdict(source: string, value: number): 'right' | 'warned' | 'stopped' | 'outside' | 'wrong' {
  const sheet = run(source)
  const at = sheet.at(-1)!
  if (sheet.some(({ result }) => result.kind === 'error' && isAbout(result.message))) return 'stopped'
  // A formula can't hold a comparison, `max` or `if` (section 9a, Outside the subset).
  if (at.result.kind === 'error' && sheet.some(({ result }) => result.kind === 'error' && result.message.code === 'symbolNeedsValue')) return 'outside'
  const n = numberOf(at)
  if (n !== null && Math.abs(n - value) <= 1e-7 * Math.max(1, Math.abs(value))) return 'right'
  return n !== null && sheet.some(({ warnings }) => warnings.some(isAbout)) ? 'warned' : 'wrong'
}

const COUNT = Number(process.env.TEMPERATURE_LINES ?? 400)

describe('random lines with temperatures (section 5, Temperatures)', () => {
  it('show the value worked out in kelvin, or warn', { timeout: 600_000 }, () => {
    const next = random(571)
    const { line } = lines(next)
    const wrong: string[] = []
    let [right, all] = [0, 0]
    for (let i = 0; i < COUNT; i++) {
      const term = line(i % 3)
      for (const source of sheets(term, next)) {
        const found = verdict(source, term.value)
        all++
        if (found === 'right') right++
        // Nothing in these lines is a mistake, so none may be stopped.
        else if (found !== 'warned' && found !== 'outside') wrong.push(`${found} (${term.value}): ${source} → ${JSON.stringify(run(source).at(-1)!.result)}`)
      }
    }
    expect(wrong.slice(0, 20)).toEqual([])
    // Most need no guess at all.
    expect(right / all).toBeGreaterThan(0.8)
  })

  it('give one with °C in its units only its value, with no message', { timeout: 600_000 }, () => {
    const next = random(9)
    const { inUnits } = lines(next)
    const wrong: string[] = []
    for (let i = 0; i < COUNT; i++) {
      const term = inUnits()
      for (const { source, value } of [...sheets(term, next).map((source) => ({ source, value: term.value })), ...term.lists]) {
        const sheet = run(source)
        const found = sheet.some(({ warnings }) => warnings.some(isAbout)) ? 'warned' : verdict(source, value)
        if (found !== 'right') wrong.push(`${found} (${value}): ${source} → ${JSON.stringify(sheet.at(-1)!.result)}`)
      }
    }
    expect(wrong.slice(0, 20)).toEqual([])
  })

  it('never take a rise typed in °C for a temperature in silence', { timeout: 600_000 }, () => {
    const next = random(17)
    const { misread, misreadEnd, misreadUnknown } = lines(next)
    const wrong: string[] = []
    for (let i = 0; i < COUNT; i++) {
      const term = misread(i % 3)
      const lined = sheets(term, next).map((source) => ({ source, value: term.value }))
      for (const { source, value } of [...lined, ...(i % 10 === 0 ? [...misreadEnd(), ...misreadUnknown()] : [])]) {
        const found = verdict(source, value)
        if (found === 'wrong') wrong.push(`${found} (${value}): ${source} → ${JSON.stringify(run(source).at(-1)!.result)}`)
      }
    }
    expect(wrong.slice(0, 20)).toEqual([])
  })
})
