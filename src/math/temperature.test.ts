import { describe, expect, it } from 'vitest'
import { wordMessage } from '../text/engine.ts'
import { engineEn } from '../text/engine.en.ts'
import { enginePtBR } from '../text/engine.ptBR.ts'
import { DEFAULT_DISPLAY, evaluateSheet, type LineResult } from './evaluate.ts'

// Temperatures in °C and °F (docs/spec-v1.md section 5, Temperatures; #571).

const run = (source: string, settings = DEFAULT_DISPLAY) => evaluateSheet([{ id: 'a', source }], settings).get('a')!
const shown = (result: LineResult): string => {
  if (result.kind === 'value') return result.text
  if (result.kind === 'error') return `error: ${wordMessage(engineEn, result.message)}`
  if (result.kind === 'list') return wordMessage(engineEn, result.summary)
  return result.kind
}

const HEAD = 'T_1 = 20 degC\nT_3 = 50 degC\nA_t = [T_1, T_3]\nc = 4 kJ/(kg K)\n'
/** The last line's result and its warnings, below two temperatures and a heat capacity. */
const last = (line: string, settings = DEFAULT_DISPLAY) => {
  const { result, warnings } = run(HEAD + line, settings).at(-1)!
  return { shows: shown(result), warns: warnings.filter(({ code }) => code.startsWith('temperature')).map((message) => wordMessage(engineEn, message)) }
}
const COUNTS = '20 degC counts as 293.2 K here; if you mean a difference, write 20 K'

describe('a temperature in °C or °F (section 5, Temperatures)', () => {
  it.each([
    // The issue's table.
    ['1 bar/(287 J/(kg K)*T_1)', '1.189 kg / m^3'],
    ['T_3 - T_1', '30 K'],
    ['T_1/T_3', '0.9072'],
    ['T_1 > 290 K', 'true'],
    ['0 degC .. 100 degC step 50 K', '3 values, 273.2 … 373.2 K'],
    // What was right stays right.
    ['c*(T_3-T_1)', '1.2·10⁵ m^2 / s^2'],
    ['1 J/degC', '1 (kg m^2) / (s^2 K)'],
    ['12e-6/degC', '1.2·10⁻⁵ K^-1'],
    ['T_1 in degF', '68 degF'],
    ['(T_1+T_3)/2', '308.2 K'],
    // Every other operation, function, comparison and conversion.
    ['(T_1+T_3)/2 in degC', '35 degC'],
    ['T_1 + 5 K in degC', '25 degC'],
    ['T_1 - 5 K in degC', '15 degC'],
    ['5 K + T_1 in degC', '25 degC'],
    ['T_1 + 10 W * 0.5 degC/W in degC', '25 degC'],
    ['10 W * 0.5 degC/W in degC', '5 degC'],
    ['T_1 == 293.15 K', 'true'],
    ['T_1 < T_3', 'true'],
    ['68 degF < T_3', 'true'],
    ['T_3 - 32 degF', '50 K'],
    ['max(T_1, 290 K)', '293.2 K'],
    ['mean(T_1, T_3) in degC', '35 degC'],
    ['mean([T_1, T_3]) in degC', '35 degC'],
    ['std(T_1, T_3)', '21.21 K'],
    ['std([20 degC, 50 degC]) in degC', '21.21 degC'],
    ['range(20 degC, 40 degC, 10 degC, true)', '[293.2 K, 303.2 K, 313.2 K]'],
    ['abs(T_1)', '293.2 K'],
    ['[T_1, T_3] - T_1', '[0 K, 30 K]'],
    ['([T_1, T_3] - T_1) in degC', '[0 degC, 30 degC]'],
    ['if(T_1 > 15 degC, 1, 2)', '1'],
    ['T_1/degC', '20'],
    ['number(T_1, degC)', '20'],
    ['A_t/degC', '[20, 50]'],
    ['number(300 K, degC)', '26.85'],
    // A difference over degC is its number, as in 12e-6/degC.
    ['(T_3 - T_1)/degC', '30'],
    ['(300 K - 290 K)/degC', '10'],
    ['12e-6*(300 K - 290 K)/degC', '1.2·10⁻⁴'],
    ['(T_3 - 293.15 K)/degC', '30'],
    ['20 degC/K', '293.2'],
    ['to(T_1, K)', '293.2 K'],
    ['-5 degC in degC', '-5 degC'],
  ])('%s', (line, expected) => {
    expect(last(line).shows).toBe(expected)
  })

  it('reaches a function, a list, a table, a plot, an aggregate and a solve', () => {
    const sheet = run(
      [
        'rho(T_x) = 1 bar/(287 J/(kg K)*T_x)',
        'rho(20 degC)',
        'T_s = 0 degC .. 40 degC step 10 degC',
        'T_s - 0 degC',
        'rho(T_s)',
        'mean(T_s) in degC',
        'max(T_s) in degC',
        'sum(T_s)/count(T_s) in degC',
        'table(T_s in degC, T_s - 0 degC)',
        'plot(T_s in degC, T_s - 0 degC in K)',
        'T_m = solve 2*(50 degC - x) = x - 20 degC, for x = 0 degC .. 100 degC in degC',
        'T_g(T_x) = solve 2*(50 degC - x) = x - T_x, guess x = 30 degC',
        'T_g(20 degC) in degC',
      ].join('\n'),
    )
    expect(sheet.map(({ result }) => shown(result))).toEqual([
      'empty',
      '1.189 kg / m^3',
      '5 values, 273.2 … 313.2 K',
      '5 values, 0 … 40 K',
      '5 values, 1.276 … 1.113 kg / m^3',
      '20 degC',
      '40 degC',
      '20 degC',
      'empty',
      'empty',
      '40 degC',
      'empty',
      '40 degC',
    ])
    expect(sheet[8].table?.rows.map((row) => row.map((cell) => (cell.ok ? cell.text : null)))).toEqual([
      ['0', '0'],
      ['10', '10'],
      ['20', '20'],
      ['30', '30'],
      ['40', '40'],
    ])
    expect(sheet[9].plot?.x.values).toEqual([0, 10, 20, 30, 40].map((n) => expect.closeTo(n, 9)))
    expect(sheet[9].plot?.series[0].values).toEqual([0, 10, 20, 30, 40].map((n) => expect.closeTo(n, 9)))
  })

  it('draws equal scales and a circle’s radius in degrees of difference', () => {
    const sheet = run('T_s = 0 degC .. 40 degC step 10 K\nplot(T_s in degC, T_s in degF), circle (20 degC, 68 degF) 5 K\nplot(T_s in degC, T_s in degC), circle (20 degC, 20 degC) 5 degC')
    expect(sheet[2].plot?.circles[0]).toMatchObject({ rx: expect.closeTo(5, 9), ry: expect.closeTo(5, 9) })
    expect(sheet[1].plot?.equal).toBeCloseTo(1.8, 9)
    expect(sheet[1].plot?.circles[0]).toMatchObject({ cx: expect.closeTo(20, 9), cy: expect.closeTo(68, 9), rx: expect.closeTo(5, 9), ry: expect.closeTo(9, 9) })
  })

  it('substitutes a temperature into a formula with symbols in kelvin', () => {
    const sheet = run('symbols p in bar, T in degC\nrho = p/(287 J/(kg K)*T)\nq = p*20 degC*2\nw = p*20 degC/W\np = 1 bar\nT = 20 degC\nrho\nq/p\nw/p*3 W')
    expect(sheet[1].result).toMatchObject({ kind: 'formula' })
    expect(sheet.slice(6).map(({ result }) => shown(result))).toEqual(['1.189 kg / m^3', '586.3 K', '60 K'])
  })

  /** The last line's result and the sheet's warnings about temperatures. */
  const sheetOf = (...lines: string[]) => {
    const sheet = run(lines.join('\n'))
    return [shown(sheet.at(-1)!.result), sheet.flatMap(({ warnings }) => warnings.filter(({ code }) => code.startsWith('temperature')).map(({ code }) => code))]
  }
  it('gives a formula with symbols what its line gives with the values', () => {
    expect(sheetOf('symbols T in degC', 's_1 = 12e-6/degC*(T - 20 degC)', 'T = 30 degC', 's_1')).toEqual(['1.2·10⁻⁴', []])
    expect(sheetOf('symbols T in degF', 's_1 = 6e-6/degF*(T - 68 degF)', 'T = 212 degF', 's_1')).toEqual(['8.64·10⁻⁴', []])
    expect(sheetOf('symbols dT in K', 'a_1 = 12e-6/degC*dT', 'dT = 10 K', 'a_1')).toEqual(['1.2·10⁻⁴', []])
    expect(sheetOf('symbols T in degC, P in W', 'T_j = T + P*0.5 degC/W', 'T = 20 degC', 'P = 10 W', 'T_j in degC')).toEqual(['25 degC', []])
    expect(sheetOf('c = 4.18 kJ/(kg K)', 'symbols m in kg', 'Q = m*c*20 degC', 'm = 1 kg', 'Q in kJ')).toEqual(['1225 kJ', ['temperatureCounts']])
    // A mean stays one where the bridge writes its sum over another denominator.
    expect(sheetOf('symbols c in J/(kg K)', 'y = 1 J/kg/(c*((20 degC + 40 degC)/2))', 'z = 2*y', 'c = 4 J/(kg K)', 'z')).toEqual(['0.001649', ['temperatureCounts']])
  })

  it('stops a formula with symbols at its own line where a temperature has no meaning', () => {
    const at = (line: string) => shown(run(`symbols m in kg\n${line}`)[1].result)
    expect(at('q = m*(20 degC + 5 degC)')).toMatch('adds temperatures')
    expect(at('w = m*(1 J/(kg degC))*20 degC')).toMatch('20 degC is a temperature, and this needs a difference')
  })

  it('shows a Custom sheet’s temperatures in °C and its differences in K', () => {
    const settings = { ...DEFAULT_DISPLAY, units: { ...DEFAULT_DISPLAY.units, custom: { temperature: 'degC' } } }
    expect([last('T_1 + 5 K', settings).shows, last('T_3 - T_1', settings).shows]).toEqual(['25 degC', '30 K'])
  })
})

describe('a temperature where a difference may be meant (section 5, Temperatures)', () => {
  it('stops with what to write', () => {
    const sum = 'error: adds temperatures: write a difference in K, and a mean as (T_1 + T_2)/2'
    const kinds = 'error: compares a temperature difference with a temperature: write the difference in K'
    expect(['T_1 + 5 degC', 'T_1 + T_3', 'sum([T_1, T_3])'].map((line) => last(line).shows)).toEqual([sum, sum, sum])
    expect(['T_3 - T_1 > 20 degC', 'max(T_3 - T_1, T_1)', 'if(T_3 - T_1 < 9 degF, 1, 2)'].map((line) => last(line).shows)).toEqual([kinds, kinds, kinds])
    expect(last('10 W/(m^2 degC)*1 m^2*T_1').shows).toBe('error: 20 degC is a temperature, and this needs a difference: write 20 K')
    expect(last('12e-6/degC*to(T_1, K)').shows).toBe('error: 293.2 K is a temperature, and this needs a difference: subtract a temperature')
    expect(last('68 degF*(12e-6/degF)').shows).toBe('error: 68 degF is a temperature, and this needs a difference: write 68 degR')
  })

  it('lets a sum of temperatures get no further than a mean', () => {
    for (const line of [
      'T_1 .. T_1 + 10 degC step 5 K',
      'max(T_1 + 10 degC, T_3)',
      'number(T_1 + 10 degC, degC)',
      '(T_1 + 10 degC)/degC',
      'c*(T_1 + 10 degC)',
      '[T_1 + 10 degC, T_3]',
      'format(T_1 + 10 degC, 3)',
      '(T_1 + T_3)/3',
      'f(T) = T\nf(T_1 + 10 degC)',
      'T_s = 0 degC .. 40 degC step 10 K\nplot(T_s in degC, T_s in degC), circle (T_1 + 5 degC, T_1) 5 K',
      'x = solve x = 200 degC, for x = T_1 .. T_1 + 10 degC',
      'f(a) = solve x = a, guess x = T_1 + 10 degC\nf(T_1)',
    ]) {
      expect(last(line).shows, line).toMatch('adds temperatures')
    }
    const less = 'error: subtracts a temperature from a difference: write the difference in K'
    expect(['T_3 - T_1 - 5 degC', '-T_1 in degC'].map((line) => last(line).shows)).toEqual([less, less])
  })

  it('takes a length, a step and a solve’s two sides for what they are', () => {
    const kinds = 'compares a temperature difference with a temperature'
    expect(last('0 degC .. 100 degC step 50 degC').shows).toBe('3 values, 273.2 … 373.2 K')
    for (const line of ['0 degC .. 100 degC step to(T_1, K)', 'T_3 - T_1 .. T_3 step 5 K', 'x = solve T_3 - T_1 + x*1 K = 20 degC, for x = 0 .. 400', 'x = solve x = T_1, for x = T_3 - T_1 .. T_3']) {
      expect(last(line).shows, line).toMatch(kinds)
    }
    // The unknown is what its range is: `x/degC` is the number in °C.
    expect(last('x = solve x/degC = 30, for x = T_1 .. T_3 in degC').shows).toBe('30 degC')
  })

  it('warns with both readings where only the user can tell', () => {
    for (const line of ['c*T_1', '1 bar/(287 J/(kg K)*T_1)', 'T_1/T_3', 'T_1^4', 'sqrt(T_1)', '2*T_1', '300 K + T_1', 'T_1 > 30 K', 'c*max(T_1, 290 K)', 'c*A_t[1]']) {
      expect(last(line).warns, line).toEqual([COUNTS])
    }
    expect(last('c*(T_1 + 5 K)').warns).toEqual(['25 degC counts as 298.2 K here; if you mean a difference, write 25 K'])
    expect(last('T_3 - T_1 in degC')).toEqual({ shows: '30 degC', warns: ['this is a difference of 30 K, not a temperature'] })
    // A value in K: a temperature above 200 K, a difference below it.
    expect(last('(300 K - 290 K) in degC').warns).toEqual(['shown as a temperature: if you mean a difference of 10 K, show it in K'])
    expect(last('10 K in degC').warns).toHaveLength(1)
    expect(last('300 K/degC')).toEqual({ shows: '300', warns: ['300 K counts as a difference here; if you mean the temperature in degC, write number(…, degC)'] })
    expect(last('10 K - T_1').warns).toEqual([COUNTS])
    expect(last('mod(T_1, 7 K)').warns).toEqual([COUNTS])
    expect(last('8 kJ/kg/c in degC')).toEqual({
      shows: '-271.2 degC',
      warns: ['shown as a temperature: if you mean a difference of 2 K, show it in K'],
    })
  })

  it('is silent where the reading is certain', () => {
    for (const line of ['T_3 - T_1', 'c*(T_3 - T_1)', 'T_1 > 290 K', 'T_1 + 5 K', '(T_1 + T_3)/2', 'T_1 in degF', 'c*to(T_1, K)', '300 K in degC', '0 K in degC', '10 K/degC', 'c*(T_1 - 290 K)', '1 bar/(287 J/(kg K)*293.15 K)', '300 K - T_1']) {
      expect(last(line).warns, line).toEqual([])
    }
  })

  it('warns of a rule’s condition too', () => {
    expect(last('T_1 @bold if c*T_1 > 1 J/kg').warns).toEqual([COUNTS])
    expect(run('T_1 = 20 degC\nT_1 - 10 degC @bold if result > 5 degC')[1].warnings).toEqual([
      { code: 'rule', condition: 'result > 5 degC', inner: { code: 'temperatureWithDifference' } },
    ])
  })

  it('is worded in Português', () => {
    const [, warned, stopped] = run('T_1 = 20 degC\n2*T_1\nT_1 + 5 degC')
    expect(wordMessage(enginePtBR, warned.warnings[0])).toBe('20 degC conta como 293.2 K aqui; se for uma diferença, escreva 20 K')
    expect(stopped.result).toEqual({ kind: 'error', message: { code: 'temperatureSum' } })
  })
})
