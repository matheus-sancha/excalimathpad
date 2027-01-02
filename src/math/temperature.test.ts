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

  it.each([
    // math.js reads these from the left, so the °C meets a value per degree before the unit after it.
    ['45 W/(m degC)*2 m^2*30 degC/m', '2.7 kW'],
    ['100 ohm*(1 + 0.0039/degC*10 W*2 degC/W)', '107.8 ohm'],
    ['5 W/(m^2 degC)*2 m^2*0.5 degC/W', '5'],
    ['5 W/(m degC)*2 m*0.5 degC*m/W', '5 m'],
    ['5 W/(m degC)*2 m*0.5 degC/m/W', '5 m^-1'],
    ['5 W/(m^2 degC)*2 m^2*(0.5 degC)/W', '5'],
    ['10 W*-(0.5 degC)/W', '-5 K'],
    ['8 m*3 degC/m/W*9 W/degC', '216'],
    ['f(U) = U*2 m^2*0.5 degC/W\nf(5 W/(m^2 degC))', '5'],
    ['R_w = 0.5 degC/W\n10 W*R_w in degC', '5 degC'],
    // The same for a list, a matrix and a typed range of numbers before the unit.
    ['5 W/(m^2 degC)*2 m^2*[1, 2] degC/W', '[10, 20]'],
    ['10 W*[1, 2; 3, 4] degC/W', '[[10 K, 20 K], [30 K, 40 K]]'],
    ['10 W*(1:3) degC/W', '[10 K, 20 K, 30 K]'],
    ['r_l = [0.2, 0.5]\nr_l degC/W', '[0.2 degC / W, 0.5 degC / W]'],
    ['[1, 2]*0.5 degC/W', '[0.5 degC / W, 1 degC / W]'],
    ['[0.2, 0.5].*2 degC/W', '[0.4 degC / W, 1 degC / W]'],
    ['[0.2, 0.5].*degC/W', '[0.2 degC / W, 0.5 degC / W]'],
    ['10 W*-([1, 2] degC)/W', '[-10 K, -20 K]'],
    ['20 degC + 10 W*[0.2, 0.5] degC/W in degC', '[22 degC, 25 degC]'],
    ['10 W*[0.2, 0.5] degC/W/(2 m)*(3 m) in degC', '[3 degC, 7.5 degC]'],
    ['[2, 3 m] degC/W', '[2 degC / W, 3 (m degC) / W]'],
    ['4/K*0.5 degC/W', '2 s^3 / (kg m^2)'],
    ['R_t = [0.2, 0.5] degC/W\nsum(R_t)*10 W', '7 K'],
    ['f(r) = 5 W/(m^2 degC)*2 m^2*r degC/W\nf([0.2, 0.5])', '[2, 5]'],
    ['R_t = [0.2, 0.5] degC/W\nsymbols P in W\ny = P*sum(R_t)\nP = 10 W\ny', '7 K'],
    ['R_t = [0.2, 0.5] degC/W\nsymbols P in W\ny = P*R_t\nP = 10 W\ny', '[2 K, 5 K]'],
  ])('reads a °C in a unit as a difference: %s', (line, expected) => {
    expect(last(line)).toEqual({ shows: expected, warns: [] })
  })

  it('reads a °C before a name that is no unit there, and before K, as a temperature', () => {
    expect(last('f(W) = 3*20 degC/W\nf(4 kg)')).toEqual({ shows: '219.9 K / kg', warns: [COUNTS] })
    expect(last('f(m) = 3*20 degC*m/W\nf(4 kg)').warns).toEqual([COUNTS])
    expect(last('T_1*0.5 degC/W')).toEqual({ shows: '146.6 (s^3 K^2) / (kg m^2)', warns: [COUNTS] })
    // `degC` is a name here.
    expect(last('f(degC) = T_1*degC/W\nf(-1)').shows).toMatch(/subtracts a temperature from a difference/)
    expect(last('5*20 degC/K')).toEqual({ shows: '1466', warns: [COUNTS] })
  })

  it.each([
    ['1e-3/a_1', '83.33 K'],
    ['1e-3/a_1 in degC', '83.33 degC'],
    ['1e-3/(6e-6/degF)', '92.59 K'],
    ['0.36 mm/(10 m)/a_1', '3 K'],
    ['T_1 + 1e-3/a_1 in degC', '103.3 degC'],
    ['x_l = [1e-3, 2e-3]/a_1\nx_l[1]', '83.33 K'],
    ['sum([1e-3, 2e-3]/a_1)', '250 K'],
    ['e_l = 1e-3 .. 3e-3 step 1e-3\ny = e_l/a_1\ny[2]', '166.7 K'],
    ['1/(x/degC)\nx = 4\n1/(x/degC)', '0.25 K'],
    ['inv(4/degC)', '0.25 K'],
    ['sqrt(4 degC^2)', '2 K'],
    ['4 degC^2*(3/degC)', '12 K'],
    ['x = solve x/2 = 1e-3/a_1, for x = 0 K .. 200 K', '166.7 K'],
    ['x = solve x = 1e-3/a_1, for x = 0/a_1 .. 3e-3/a_1\nx in degC', '83.33 degC'],
    ['prod(4 degC^2, 1/degC)', '4 K'],
    ['y = map([4/degC, 2/degC], inv)\ny[1]', '0.25 K'],
    ['degC/2', '0.5 K'],
    ['f(e) = e/a_1\nf(1e-3)', '83.33 K'],
    ['symbols e\ny = e/a_1\ne = 1e-3\ny', '83.33 K'],
    ['1e-3/a_1*a_1', '0.001'],
  ])('reads a °C that is left of a value’s units as a difference: %s', (line, expected) => {
    expect(last(`a_1 = 12e-6/degC\n${line}`)).toEqual({ shows: expected, warns: [] })
  })

  it('keeps a °C after a number a temperature, beside one that is left', () => {
    expect(last('[1/(4/degC), T_1]*2')).toEqual({ shows: '[0.5 K, 586.3 K]', warns: [COUNTS] })
    for (const line of ['1 ./ [4/degC, T_1]', '[4/degC, T_1].^-1']) {
      expect(last(line).warns).toEqual([COUNTS])
      expect(last(`y = ${line}\ny[1]`).shows).toBe('0.25 K')
    }
    expect(last('n = 20\nn degC').shows).toBe('293.2 K')
    expect(last('max([20, 50] degC)').shows).toBe('323.2 K')
    expect(last('o = {a: 20 degC}\nsubset(o, index("a"))').shows).toBe('293.2 K')
    // What a function of the user's gives, also beside a value per °C.
    expect(last('g(i) = 20 degC\ny = matrixFromFunction([2], g)\ny[1]').shows).toBe('293.2 K')
    expect(last('g(i) = T_1\n4 kJ/(kg K)*matrixFromFunction([2], g) in kJ/kg')).toEqual({ shows: '[1173 kJ / kg, 1173 kJ / kg]', warns: [COUNTS] })
    expect(last('g(i, k, l) = 20 degC\ny = map([1/degC, 2/degC], g)\ny[1]').shows).toBe('293.2 K')
    expect(last('g(i) = 20 degC\ny = apply([1/degC; 2/degC], 1, g)\ny[1]').shows).toBe('293.2 K')
    expect(last('map([20 degC], square)')).toEqual({ shows: '[8.594·10⁴ K^2]', warns: [COUNTS] })
    expect(last('map([20 degC], [2 degC], add)').shows).toMatch(/^error: Unexpected type of argument in function addScalar/)
    // A list of units, or a unit in a list.
    for (const line of ['[20, 68].*[degC, degF]', '20*[degC, degF]', '[20, 0]*[degC, degF; degC, degF]', '[20, 3/degC]*degC', '[20, T_1]*degC']) {
      expect(last(`y = ${line}\ny[1]`).shows, line).toBe('293.2 K')
    }
    expect(last('dot([20], [degC])').shows).toBe('293.2 K')
    expect(last('y = kron([20, 50], [degC])\nmax(y)').shows).toBe('323.2 K')
  })

  it('counts a list of temperatures from absolute zero, over a unit too', () => {
    for (const list of ['[20 degC, 50 degC]', '[T_1, T_3]']) {
      expect(last(`${list}/W`)).toEqual({ shows: '[293.2 K / W, 323.2 K / W]', warns: [COUNTS] })
      expect(last(`4 J/(kg K)*${list} in J/kg`)).toEqual({ shows: '[1173 J / kg, 1293 J / kg]', warns: [COUNTS] })
    }
    expect(last('T_l = [20, 50] degC\nT_l/W')).toEqual({ shows: '[293.2 K / W, 323.2 K / W]', warns: [COUNTS] })
    expect(last('4 J/(kg K)*[20, 50] degC in J/kg').warns).toEqual([COUNTS])
    expect(last('W = 3 kg\n[20, 50] degC/W').warns).toEqual([COUNTS])
    expect(last('mean([20, 50] degC) in degC')).toEqual({ shows: '35 degC', warns: [] })
  })

  it('leaves math.js’s own error for a number with a unit alone', () => {
    for (const line of ['to(20, degC)', '[5 to m]', 'round(5, m)']) expect(last(line).shows, line).toMatch(/^error: Unexpected type of argument in function/)
  })

  it('writes a formula with symbols in kelvin', () => {
    const text = (...lines: string[]) => run(['symbols P in W, T in degC', ...lines].join('\n')).at(-1)!.result
    expect(text('q = P*0.5 degC/W')).toMatchObject({ text: '0.5 K * P / W' })
    expect(text('q = P*0.5 degC*m/W')).toMatchObject({ text: '0.5 K * m * P / W' })
    expect(text('q = T + 20 degC')).toMatchObject({ text: 'T + 293.15 K' })
    expect(text('q = 2 degC*m*P')).toMatchObject({ text: '2 K * m * P' })
    // `K` is the sheet's here.
    expect(text('K = 5 kg', 'q = P*20 degC')).toMatchObject({ text: '20 degC * P' })
    // So are the names after the °C or in its place here, so it is no part of a unit, or no °C.
    expect(text('W = 3 kg', 'q = P*20 degC/W')).toMatchObject({ text: '293.15 K * P / W' })
    expect(text('m = 2 kg', 'q = 20 degC*m*P')).toMatchObject({ text: '293.15 K * P * m' })
    expect(text('degC = 2 kg', 'q = P*20 degC')).toMatchObject({ text: '20 * P * degC' })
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
    // A symbol's stand-in is a difference, so `T + 20 degC` may be a formula.
    expect(run('symbols T in degC\nq = T + 20 degC', settings)[1].result).toMatchObject({ kind: 'formula' })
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
      'sqrt(T_1 + T_3)',
      '(T_1 + T_3)^2',
      'T_1 + T_3 in m',
      '(T_1 + T_3)*0.5 degC/W',
    ]) {
      expect(last(line).shows, line).toMatch('adds temperatures')
    }
    expect(last('x = solve x = 200 degC, for x = T_1 .. T_1 + 10 degC').shows).toMatch(/^error: for x: adds/)
    // Each point of a list by itself.
    expect(run('T_s = 0 degC .. 40 degC step 10 degC\nT_s + 5 degC')[1].result).toMatchObject({ summary: { count: 0, of: 5 }, failed: { inner: { code: 'temperatureSum' } } })
    const less = 'error: subtracts a temperature from a difference: write the difference in K'
    expect(['T_3 - T_1 - 5 degC', '-T_1 in degC'].map((line) => last(line).shows)).toEqual([less, less])
  })

  it('takes a length, a step and a solve’s two sides for what they are', () => {
    const kinds = 'compares a temperature difference with a temperature'
    expect(last('0 degC .. 100 degC step 50 degC').shows).toBe('3 values, 273.2 … 373.2 K')
    for (const line of ['0 degC .. 100 degC step to(T_1, K)', 'T_3 - T_1 .. T_3 step 5 K', 'x = solve T_3 - T_1 + x*1 K = 20 degC, for x = 0 .. 400', 'x = solve x = T_1, for x = T_3 - T_1 .. T_3', 'x = solve x = 300 K, for x = T_3 - T_1 .. T_3', 'range(T_3 - T_1, T_3, 100 K)', 'range(T_1, T_3, to(T_1, K))', 'std(T_3 - T_1, T_1)', '[T_1, T_3] - [5 K; T_1]']) {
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
    expect(last('300 K*2 in degC').warns).toHaveLength(1)
    expect(last('concat([T_1], [600 W*0.5 degC/W]) in degC').warns).toHaveLength(1)
    expect(last('T_1 + 5 degC - T_3')).toEqual({ shows: '248.1 K', warns: ['adds temperatures: write a difference in K, and a mean as (T_1 + T_2)/2'] })
    expect(last('number(10 K, degC)')).toEqual({ shows: '-263.2', warns: ['shown as a temperature: if you mean a difference of 10 K, show it in K'] })
    expect(last('number(T_3 - T_1, degC)')).toEqual({ shows: '30', warns: ['this is a difference of 30 K, not a temperature'] })
    expect(last('8 kJ/kg/c in degC')).toEqual({
      shows: '-271.2 degC',
      warns: ['shown as a temperature: if you mean a difference of 2 K, show it in K'],
    })
  })

  it('warns of a list, a table’s column and a plot’s axis in °C', () => {
    const shownAs = ['shown as a temperature: if you mean a difference of 10 K, show it in K']
    for (const line of ['k_s*10 K in degC', 'table(k_s, k_s*10 K in degC)', 'plot(k_s, k_s*10 K in degC)']) expect(last(`k_s = 1 .. 3\n${line}`).warns, line).toEqual(shownAs)
  })

  it('takes a °C value a name, an argument or a point holds for a temperature, over a unit too', () => {
    const over = (n: string) => `${n} (s^3 K) / (kg m^2)`
    expect(last('f(x) = x/W\nf(20 degC)')).toEqual({ shows: over('293.2'), warns: [COUNTS] })
    expect(last('T_s = 0 degC .. 40 degC step 10 degC\nT_s[2]/W')).toEqual({ shows: over('283.2'), warns: ['10 degC counts as 283.2 K here; if you mean a difference, write 10 K'] })
    expect(last('f(a) = solve x = a, guess x = 30 degC\nf(T_3)/W').shows).toBe(over('323.2'))
    expect(last('[x = 20 degC, x/W]').shows).toBe('[293.2 K, 293.2 K / W]')
    expect(last('k_s = 1 .. 2\ny = [x = 20 degC, x/W]*k_s\ny[1]').shows).toBe('[293.2 K, 293.2 K / W]')
    // In a unit of another kind (section 5).
    expect([last('T_1 in m').shows, last('T_1 in %').shows]).toEqual(['293.2 m K / m', '2.931·10⁴ K %'])
  })

  it('warns where a solve’s unknown, its result or a range that is worked out counts from absolute zero', () => {
    const counts = (typed: string, kelvin: string) => [`${typed} degC counts as ${kelvin} K here; if you mean a difference, write ${typed} K`]
    const pt100 = 'f(T) = 100 ohm*(1 + 3.9083e-3*T/degC)\n'
    expect(last('s(R) = solve 100 ohm*(1 + 3.9083e-3*x/degC) = R, guess x = 50 degC\ns(119.54 ohm) in degC')).toEqual({ shows: '-223.2 degC', warns: counts('50', '323.2') })
    expect(last('x = solve 9/5*x/degC + 32 = 100, for x = -250 degC .. 100 degC in degC').warns).toEqual(counts('-250', '23.15'))
    expect(last(`${pt100}y = solve x = 50 degC, for x = 0 degC .. 100 degC\nf(y)`).warns).toEqual(counts('50', '323.2'))
    expect(last(`${pt100}T_l = T_1 + 5 K .. T_1 + 45 K step 20 K\ntable(T_l in degC, f(T_l))`).warns).toEqual(counts('25', '298.2'))
    // With brackets it is the number in °C.
    expect(last('s(R) = solve 100 ohm*(1 + 3.9083e-3*(x/degC)) = R, guess x = 50 degC\ns(119.54 ohm) in degC')).toEqual({ shows: '50 degC', warns: [] })
    // Typed in K, it says which it is.
    expect(last('s(q) = solve c*x = q, guess x = 300 K\ns(1200 kJ/kg)')).toEqual({ shows: '300 K', warns: [] })
  })

  it('is silent for a heat balance, whose rise is worked out', () => {
    expect(last('T_1 - 20 kJ/kg/c in degC')).toEqual({ shows: '15 degC', warns: [] })
    expect(last('T_1 - 10 W*0.5 K/W in degC')).toEqual({ shows: '15 degC', warns: [] })
    expect(last('300 K - 20 kJ/kg/c in degC')).toEqual({ shows: '21.85 degC', warns: [] })
    // Above 200 K it may be a temperature.
    expect(last('to(700 degC, K) - 1200 kJ/kg/c in degC').warns).toHaveLength(1)
  })

  it('is silent where the reading is certain', () => {
    for (const line of ['T_3 - T_1', 'c*(T_3 - T_1)', 'T_1 > 290 K', 'T_1 + 5 K', '(T_1 + T_3)/2', 'T_1 in degF', 'c*to(T_1, K)', '300 K in degC', '0 K in degC', '10 K/degC', 'c*(T_1 - 290 K)', '1 bar/(287 J/(kg K)*293.15 K)', '300 K - T_1']) {
      expect(last(line).warns, line).toEqual([])
    }
  })

  it('warns of a rule’s condition too', () => {
    // `result` is a temperature there, no longer a number and its unit.
    expect(last('20 degC @bold if result/W > 100 K/W').warns).toEqual([COUNTS])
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
