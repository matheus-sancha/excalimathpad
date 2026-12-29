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
  return { line, misread, misreadEnd }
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
  if (!/max|mean|std|\[/.test(code)) {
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

/** `1.2·10⁻⁴ J / kg` or `true` as a number; null for anything else. */
function numberOf({ result }: SheetLine): number | null {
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

  it('never take a rise typed in °C for a temperature in silence', { timeout: 600_000 }, () => {
    const next = random(17)
    const { misread, misreadEnd } = lines(next)
    const wrong: string[] = []
    for (let i = 0; i < COUNT; i++) {
      const term = misread(i % 3)
      const lined = sheets(term, next).map((source) => ({ source, value: term.value }))
      for (const { source, value } of [...lined, ...(i % 10 === 0 ? misreadEnd() : [])]) {
        const found = verdict(source, value)
        if (found === 'wrong') wrong.push(`${found} (${value}): ${source} → ${JSON.stringify(run(source).at(-1)!.result)}`)
      }
    }
    expect(wrong.slice(0, 20)).toEqual([])
  })
})
