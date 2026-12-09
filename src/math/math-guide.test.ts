import { describe, expect, it } from 'vitest'
import guide from '../../docs/math-guide.md?raw'
import { guideAsBuilt, guideTree, slug, SWITCHED_SECTIONS } from '../guide/markdown.ts'
import { examples, GUIDE_PT_BR, guideIn, LINES, sections, shape, type Shows } from '../test/guideExamples.ts'
import { evaluateSheet, type EnglishLine as SheetLine } from '../test/english.ts'
import { evaluateSheet as evaluateRaw, type SheetLine as RawLine } from './evaluate.ts'
import { formulaSource } from './formulaText.ts'
import { wordMessage } from '../text/engine.ts'
import { ptBR } from '../text/ptBR.ts'

/**
 * The Math guide in CI (docs/spec-v1.md section 8, Math guide): every example
 * in `docs/math-guide.md` runs, so the guide can't drift from the app.
 *
 * Each numbered section's examples run top to bottom as one sheet, at the
 * default settings (Digits 4, SI with prefixes):
 *
 * - **a table** whose header is `Write | Shows | Note`. Its Write cell is one
 *   code span, the line typed. A Write cell in italics, `*(an empty line)*`, is
 *   the marker of a row that isn't math, and is skipped; any other Write cell
 *   fails the test, so a missing backtick can't hide an example;
 * - **a `sheet` code block**: each line is typed, and its result follows `→`.
 *
 * `src/test/guideExamples.ts` reads them, for this test and for the rename's.
 *
 * What a line shows is read the same way in both:
 *
 * - `` `82.19 cm²` `` (a code span; plain in a block): the shown result, a
 *   value, a list's summary or roots, compared with spaces, `·` and `^` set
 *   aside, so `82.19 cm²` matches the engine's `82.19 cm^2`. A formula (section 9a) is written
 *   on one line with the unit beside it, `4 F / (π d²) MPa`, and compared with the formula as a
 *   line of source (`formulaSource`), its `pi` read as `π`;
 * - `—` (in a block, no `→`): the result cell stays empty;
 * - `` ● `message` ``: the line's error;
 * - prose (a table's Shows only, such as "A table of 5 rows under the line"):
 *   the line draws something under itself or as text, so its result cell is
 *   empty and it has no error;
 * - each `` ⚠ `message` `` after it: the line's warnings, all of them.
 *
 * It also fails on any link outside the guide: a link to a file or a site, or
 * to a heading the guide doesn't have.
 */

/**
 * The most lines a guide may have (section 8, Math guide): 600, 31 for the Math
 * assistant's section, 9 for what the Excalidraw upgrade adds (0.8.0), 17 for its
 * part on proposals (0.9.0), 19 for its part on attachments (0.10.0), and 37 for
 * Formulas with symbols (0.11.0, #408): its section's 36 lines and its line in the contents.
 */
const GUIDE_LINES = 713

/**
 * The 19 sections, in the order the spec lists them: from 0.7.0 the Math assistant is last, and
 * Formulas with symbols comes after Solve (section 9a, Everywhere else).
 */
const SECTIONS = [
  'A first sheet',
  'Lines and names',
  'Units',
  'Numbers and constants',
  'Functions',
  'Checks and conditions',
  'Solve',
  'Formulas with symbols',
  'Ranges and lists',
  'Tables',
  'Plots',
  'Comments and notes',
  'Formatting',
  'The Symbols tab',
  'The Sheet panel',
  'Files and recovery',
  'Keys and gestures',
  'Common messages',
  'The Math assistant',
]

/** A shown result, as the guide writes it or as the engine does, compared without spaces, `·` and `^`. */
function canonical(text: string): string {
  const superscript = (digits: string) => [...digits].map((char) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(char)]).join('')
  return text
    .replace(/\^(?:\((-?\d+)\)|(-?\d+))/g, (_, bracketed?: string, bare?: string) => superscript(bracketed ?? bare ?? ''))
    .replace(/[\s·]/g, '')
}

/** A formula as the guide writes it (section 9a): its source on one line, `π` for `pi`, then the unit beside it. */
function formulaShown({ text, unit }: { text: string; unit: string | null }): string {
  return `${formulaSource(text).replace(/\bpi\b/g, 'π')}${unit === null ? '' : ` ${unit}`}`
}

/** What the line shows, read back into the guide's terms. */
function shown(line: SheetLine): Shows {
  const warnings = line.warnings
  const { result } = line
  if (result.kind === 'empty') return { kind: 'empty', text: '', warnings }
  if (result.kind === 'error') return { kind: 'error', text: result.message, warnings }
  if (result.kind === 'formula') return { kind: 'value', text: formulaShown(result), warnings }
  return { kind: 'value', text: result.text, warnings }
}

describe('the Math guide (docs/math-guide.md)', () => {
  it('has the 19 sections in learning order, and a contents list that names them', () => {
    expect(sections().map(({ title }) => title)).toEqual(SECTIONS)
    const contents = [...guide.matchAll(/^\d+\. \[(.+)\]\(#(.+)\)$/gm)].map(([, title, anchor]) => ({ title, anchor }))
    expect(contents).toEqual(SECTIONS.map((title, i) => ({ title, anchor: slug(`${i + 1}. ${title}`) })))
  })

  // 600, raised by the 31 lines of the Math assistant's section (0.7.0), the 9 of the
  // Excalidraw upgrade (0.8.0), the 17 of its part on proposals (0.9.0), the 19 of its part
  // on attachments (0.10.0) and the 37 of Formulas with symbols (0.11.0), section 8, Math guide.
  it('is about 400 to 713 lines', () => {
    expect(LINES.length).toBeGreaterThanOrEqual(400)
    expect(LINES.length).toBeLessThanOrEqual(GUIDE_LINES)
  })

  it('links only to its own headings, and to no file or site', () => {
    const anchors = new Set(LINES.flatMap((line) => (/^#{1,3} (.+)$/.test(line) ? [slug(line.replace(/^#+ /, ''))] : [])))
    const links = [...guide.matchAll(/\[[^\]]*\]\(([^)]*)\)/g)].map(([, href]) => href)
    expect(links.length).toBeGreaterThan(17)
    for (const href of links) expect(href.startsWith('#') && anchors.has(href.slice(1)), href).toBe(true)
    expect(guide).not.toMatch(/https?:|www\.|<a |<img/i)
    // The build reads it the same way, and refuses a link it can't follow.
    expect(() => guideTree(guide)).not.toThrow()
  })

  for (const section of sections()) {
    const found = examples(section)
    if (found.length === 0) continue
    it(`runs every example in "${section.title}"`, () => {
      const lines = evaluateSheet([{ id: 'section', source: found.map(({ source }) => source).join('\n') }]).get('section')!
      const failures = found.flatMap(({ where, source, shows }, i) => {
        const actual = shown(lines[i])
        const ok =
          (shows.kind === 'prose' ? actual.kind === 'empty' : actual.kind === shows.kind) &&
          (shows.kind === 'prose' || shows.kind === 'empty' || canonical(actual.text) === canonical(shows.text)) &&
          canonical(actual.warnings.join('|')) === canonical(shows.warnings.join('|'))
        return ok ? [] : [`${where}: ${source}\n  guide:  ${JSON.stringify(shows)}\n  engine: ${JSON.stringify(actual)}`]
      })
      expect(failures.join('\n')).toBe('')
    })
  }

  it('checks examples in every section that has math', () => {
    const withExamples = sections().filter((section) => examples(section).length > 0).map(({ title }) => title)
    expect(withExamples).toEqual([
      'A first sheet',
      'Lines and names',
      'Units',
      'Numbers and constants',
      'Functions',
      'Checks and conditions',
      'Solve',
      'Formulas with symbols',
      'Ranges and lists',
      'Tables',
      'Plots',
      'Comments and notes',
      'Formatting',
      'Common messages',
      'The Math assistant',
    ])
  })
})

/** The 19 sections of the Portuguese guide, in the same order (section 8, Math guide: two files, one shape). */
const SECTIONS_PT_BR = [
  'Uma primeira folha',
  'Linhas e nomes',
  'Unidades',
  'Números e constantes',
  'Funções',
  'Verificações e condições',
  'Solve',
  'Fórmulas com símbolos',
  'Intervalos e listas',
  'Tabelas',
  'Gráficos',
  'Comentários e notas',
  'Formatação',
  'A aba Símbolos',
  'O painel de cálculo',
  'Arquivos e recuperação',
  'Teclas e gestos',
  'Mensagens comuns',
  'O Assistente de cálculo',
]

/** What a line shows under Português, every code worded by the Portuguese table (0.6.0). */
function shownInPortuguese(line: RawLine): Shows {
  const warnings = line.warnings.map((warning) => wordMessage(ptBR.engine, warning))
  const { result } = line
  if (result.kind === 'empty') return { kind: 'empty', text: '', warnings }
  if (result.kind === 'error') return { kind: 'error', text: wordMessage(ptBR.engine, result.message), warnings }
  if (result.kind === 'formula') return { kind: 'value', text: formulaShown(result), warnings }
  const text = result.kind === 'value' || (result.kind === 'roots' && result.written) ? result.text : wordMessage(ptBR.engine, result.summary)
  return { kind: 'value', text, warnings }
}

describe('the Portuguese Math guide (docs/math-guide.pt-BR.md, 0.6.0)', () => {
  const pt = guideIn(GUIDE_PT_BR)

  it('has the same 19 sections in the same order, and a contents list that names them', () => {
    expect(pt.sections().map(({ title }) => title)).toEqual(SECTIONS_PT_BR)
    const contents = [...GUIDE_PT_BR.matchAll(/^\d+\. \[(.+)\]\(#(.+)\)$/gm)].map(([, title, anchor]) => ({ title, anchor }))
    expect(contents).toEqual(SECTIONS_PT_BR.map((title, i) => ({ title, anchor: slug(`${i + 1}. ${title}`) })))
  })

  it('has the English guide’s rows and Write cells, section by section, character for character', () => {
    const english = sections()
    pt.sections().forEach((section, i) => expect(shape(section), section.title).toEqual(shape(english[i])))
  })

  it('is about 400 to 713 lines', () => {
    expect(pt.lines.length).toBeGreaterThanOrEqual(400)
    expect(pt.lines.length).toBeLessThanOrEqual(GUIDE_LINES)
  })

  it('links only to its own headings, and to no file or site', () => {
    const anchors = new Set(pt.lines.flatMap((line) => (/^#{1,3} (.+)$/.test(line) ? [slug(line.replace(/^#+ /, ''))] : [])))
    const links = [...GUIDE_PT_BR.matchAll(/\[[^\]]*\]\(([^)]*)\)/g)].map(([, href]) => href)
    expect(links.length).toBeGreaterThan(17)
    for (const href of links) expect(href.startsWith('#') && anchors.has(href.slice(1)), href).toBe(true)
    expect(GUIDE_PT_BR).not.toMatch(/https?:|www\.|<a |<img/i)
    expect(() => guideTree(GUIDE_PT_BR)).not.toThrow()
  })

  for (const section of pt.sections()) {
    const found = examples(section)
    if (found.length === 0) continue
    it(`runs every example in "${section.title}", in Português`, () => {
      const lines = evaluateRaw([{ id: 'section', source: found.map(({ source }) => source).join('\n') }]).get('section')!
      const failures = found.flatMap(({ where, source, shows }, i) => {
        const actual = shownInPortuguese(lines[i])
        const ok =
          (shows.kind === 'prose' ? actual.kind === 'empty' : actual.kind === shows.kind) &&
          (shows.kind === 'prose' || shows.kind === 'empty' || canonical(actual.text) === canonical(shows.text)) &&
          canonical(actual.warnings.join('|')) === canonical(shows.warnings.join('|'))
        return ok ? [] : [`${where}: ${source}\n  guide:  ${JSON.stringify(shows)}\n  engine: ${JSON.stringify(actual)}`]
      })
      expect(failures.join('\n')).toBe('')
    })
  }
})

/**
 * The guide a release build carries until `0.11.0` (section 12a, Releases; section 8, Math guide):
 * while the symbols switch is off, both builds leave Formulas with symbols out, so the guide is
 * the 18 sections and 676 lines it was, and teaches no form the build doesn't read.
 */
describe('the Math guide in a build with the symbols switch off', () => {
  for (const [language, text, titles] of [
    ['English', guide, SECTIONS],
    ['Português', GUIDE_PT_BR, SECTIONS_PT_BR],
  ] as const) {
    it(`has the other 18 sections in ${language}, renumbered, with every link landing and no symbols line`, () => {
      const built = guideAsBuilt(text, { symbols: false })
      const kept = titles.filter((title) => !(SWITCHED_SECTIONS.symbols as readonly string[]).includes(title))
      expect(kept).toHaveLength(18)
      expect(guideIn(built).sections().map(({ title }) => title)).toEqual(kept)
      const contents = [...built.matchAll(/^\d+\. \[(.+)\]\(#(.+)\)$/gm)].map(([, title, anchor]) => ({ title, anchor }))
      expect(contents).toEqual(kept.map((title, i) => ({ title, anchor: slug(`${i + 1}. ${title}`) })))
      // The build refuses a link that lands nowhere.
      expect(() => guideTree(built)).not.toThrow()
      expect(built).not.toMatch(/(?:^|`)symbols? /m)
      expect(built.split('\n')).toHaveLength(676)
      expect(guideAsBuilt(text, { symbols: true })).toBe(text)
    })
  }
})
