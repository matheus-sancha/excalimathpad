import { all, create, type Unit } from 'mathjs'
import { APP_UNITS } from '../math/appUnits.ts'
import { SHORT_CONSTANTS } from '../math/constants.ts'
import { DEFAULT_DISPLAY, isReservedName, knownName } from '../math/evaluate.ts'
import { formulaLines, type FormulaEntry } from '../math/formulas.ts'
import { FORMULA_REFERENCE, type FormulaReference } from '../math/formulas.reference.ts'
import type { Words } from '../text/en.ts'
import { entryWords } from '../text/words.ts'
import { evaluateSheet, type EnglishLine } from './english.ts'

/**
 * The formula library's book check (docs/spec-v1.md section 8a, The book
 * check; Testing the library), one function per check. Each takes an entry
 * and gives its problems, one line each, empty when the entry passes, so a
 * test can feed it a broken entry and see the check fail. `formulas.test.ts`
 * runs the names, the runs and the values for every entry, and
 * `panelWords.test.ts` the words.
 */

/** The two cases a block runs in: the example values, and the entry's `check`. */
export const CASES = ['example', 'check'] as const
export type FormulaCase = (typeof CASES)[number]

/** The input values of a case, by name, as the block's lines write them. */
function caseValues(entry: FormulaEntry, which: FormulaCase): Record<string, string> {
  const examples = Object.fromEntries(entry.inputs.map(({ name, value }) => [name, value]))
  return which === 'example' ? examples : { ...examples, ...entry.check }
}

/** The block of a case, as one source, built from the entry's fields. */
export function caseSource(entry: FormulaEntry, which: FormulaCase): string {
  return formulaLines(entry, caseValues(entry, which))
    .map(({ code }) => code)
    .join('\n')
}

/** 1. Names: every input and result name is unknown to the engine. */
export function nameProblems(entry: FormulaEntry): string[] {
  const names = [...entry.inputs, ...entry.formulas].map(({ name }) => name)
  return names.flatMap((name) => {
    // A short constant is in the namespace too: name it as what it is.
    if (SHORT_CONSTANTS.has(name)) return [`${name} is a constant’s short name`]
    const known = knownName(name)
    if (known !== null) return [`${name} is a ${known === 'unit' ? 'unit' : 'built-in'}`]
    if (isReservedName(name)) return [`${name} is a word of a line form`]
    return []
  })
}

/** A case's block, run as one block. */
function runCase(entry: FormulaEntry, which: FormulaCase, digits = DEFAULT_DISPLAY.digits): EnglishLine[] {
  const settings = { ...DEFAULT_DISPLAY, digits }
  return evaluateSheet([{ id: entry.id, source: caseSource(entry, which) }], settings).get(entry.id)!
}

/** 2. Runs: the block, once per case, with no error and no warning on any line. */
export function runProblems(entry: FormulaEntry): string[] {
  return CASES.flatMap((which) => {
    const lines = formulaLines(entry, caseValues(entry, which))
    return runCase(entry, which).flatMap(({ result, warnings }, i) => [
      ...(result.kind === 'error' ? [`${which}: ${lines[i].code}: ${result.message}`] : []),
      ...warnings.map((warning) => `${which}: ${lines[i].code}: ⚠ ${warning}`),
    ])
  })
}

/**
 * The unit of an example value, as a `symbols` line writes it after `in`: the value less its
 * number (`50 mm` gives `mm`, `100 / s` gives `1 / s`), or none for a plain number.
 */
export function exampleUnit(value: string): string | null {
  const unit = value.replace(/^-?\d+(?:\.\d+)?\s*/, '')
  if (unit === '') return null
  return unit.startsWith('/') ? `1 ${unit}` : unit
}

/**
 * The third run's block (section 8a, Testing the library; from the symbols release): one
 * `symbols` line declaring every input with its example value's unit, then the results.
 */
export function symbolsSource(entry: FormulaEntry): string {
  const declared = entry.inputs.map(({ name, value }) => {
    const unit = exampleUnit(value)
    return unit === null ? name : `${name} in ${unit}`
  })
  const results = formulaLines(entry).filter(({ role }) => role === 'result')
  return [`symbols ${declared.join(', ')}`, ...results.map(({ code }) => code)].join('\n')
}

/**
 * 2b. The third run: every input a symbol, with no error and no warning on any line, and no result
 * a number. A result that uses only symbols reads as its own equation, its cell empty; one that uses
 * an earlier result shows a formula (section 9a).
 */
export function symbolsProblems(entry: FormulaEntry): string[] {
  const source = symbolsSource(entry)
  const codes = source.split('\n')
  const lines = evaluateSheet([{ id: entry.id, source }]).get(entry.id)!
  return lines.flatMap(({ result, warnings }, i) => [
    ...(result.kind === 'error' ? [`symbols: ${codes[i]}: ${result.message}`] : []),
    ...(i > 0 && result.kind !== 'error' && result.kind !== 'formula' && result.kind !== 'empty' ? [`symbols: ${codes[i]}: a ${result.kind}, not a formula`] : []),
    ...warnings.map((warning) => `symbols: ${codes[i]}: ⚠ ${warning}`),
  ])
}

/** A separate math.js, with the app units, to read values the engine never touches. */
const reader = create(all)
for (const { name, definition } of APP_UNITS) reader.createUnit(name, { definition, prefixes: 'none' })

/** A value as text, with the app's `·10⁻⁶` read back as `e-6`. */
function read(text: string): number | Unit {
  const source = text.replace(/·10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (_, power: string) =>
    `e${[...power].map((char) => (char === '⁻' ? '-' : String('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(char)))).join('')}`,
  )
  return reader.evaluate(source) as number | Unit
}

/** A value's number in SI base units. */
function inSi(value: number | Unit): number {
  return typeof value === 'number' ? value : value.toSI().toNumber()
}

/** A number at 4 significant figures. */
const fourFigures = (n: number) => Number(n.toPrecision(4))

/**
 * 3. Values: each result, converted to its `unit`, equals the reference's at
 * 4 significant figures, in both cases. The inputs are converted to SI here
 * and handed to the reference; a result of the wrong dimension fails the
 * conversion. The block runs at 12 digits, so the engine's own rounding never
 * decides the fourth figure.
 */
export function valueProblems(entry: FormulaEntry, reference: Readonly<Record<string, FormulaReference>> = FORMULA_REFERENCE): string[] {
  const work = reference[entry.id]
  if (work === undefined) return [`${entry.id} has no reference function`]
  return CASES.flatMap((which) => {
    const values = caseValues(entry, which)
    const inputs = Object.fromEntries(entry.inputs.map(({ name }) => [name, inSi(read(values[name]))]))
    const expected = work(inputs)
    const lines = runCase(entry, which, 12)
    return entry.formulas.flatMap(({ name, unit }, i) => {
      const { result } = lines[entry.inputs.length + i]
      if (result.kind !== 'value') return [`${which}: ${name} has no value`]
      const want = expected[name]
      if (want === undefined) return [`${which}: the reference gives no ${name}`]
      let got: number
      try {
        const shown = read(result.text)
        got = unit === '' ? (shown as number) : (shown as Unit).toNumber(unit)
      } catch {
        return [`${which}: ${name} = ${result.text} doesn’t convert to ${unit}`]
      }
      // The reference is in SI: the same unit, read as a value, carries it across.
      const wanted = unit === '' ? want : want / inSi(read(`1 ${unit}`))
      if (typeof got !== 'number' || fourFigures(got) !== fourFigures(wanted)) {
        return [`${which}: ${name} is ${got} ${unit}, the reference ${wanted} ${unit}`]
      }
      return []
    })
  })
}

/**
 * 4. Words: the table gives the entry a name, a description, a note on every
 * input and result line and on nothing else, the assumptions and keywords.
 */
export function wordProblems(entry: FormulaEntry, words: Words): string[] {
  const own = entryWords(words, entry.id)
  if (own === undefined) return [`${entry.id} has no words`]
  const empty = (text: unknown) => typeof text !== 'string' || !/\S/.test(text)
  const names = [...entry.inputs, ...entry.formulas].map(({ name }) => name)
  return [
    ...(empty(own.name) ? ['no name'] : []),
    ...(empty(own.description) ? ['no description'] : []),
    ...names.filter((name) => empty(own.notes[name])).map((name) => `no note on ${name}`),
    ...Object.keys(own.notes)
      .filter((name) => !names.includes(name))
      .map((name) => `a note on ${name}, which is no line of the entry`),
    ...(empty(own.assumptions) ? ['no assumptions'] : []),
    ...(own.keywords.length === 0 || own.keywords.some(empty) ? ['no keywords, or an empty one'] : []),
  ]
}
