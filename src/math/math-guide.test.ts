import { describe, expect, it } from 'vitest'
import guide from '../../docs/math-guide.md?raw'
import { guideAsBuilt, guideTree, slug } from '../guide/markdown.ts'
import { examples, GUIDE_PT_BR, guideIn, LINES, sections, shape, type Shows } from '../test/guideExamples.ts'
import { evaluateSheet, type EnglishLine as SheetLine } from '../test/english.ts'
import { evaluateSheet as evaluateRaw, type SheetLine as RawLine } from './evaluate.ts'
import { formulaSource } from './formulaText.ts'
import { wordMessage } from '../text/engine.ts'
import { ptBR } from '../text/ptBR.ts'
import { en } from '../text/en.ts'
import { entryWords, type Words } from '../text/words.ts'
import { FORMULA_ENTRIES, FORMULA_GROUPS } from './formulas.ts'
import { planEntryInsert } from './formulaInsert.ts'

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
 * part on proposals (0.9.0), 19 for its part on attachments (0.10.0), 37 for
 * Formulas with symbols (0.11.0, #408): its section's 36 lines and its line in the contents, and 45
 * for the Formulas tab (0.12.0, #391): its section's 43 lines, its line in the contents and the
 * Sheet panel's Formulas row, and 2 for its symbols row and line (#393), 1 on installing the web
 * app (0.13.0, #434), and 3 for Export (0.14.0, #491): the picture's bullet in the browser, the
 * chooser's in a vault, and the Ctrl+Shift+E row, 14 for temperatures, a changed file and two
 * windows (0.17.0, #571), and 5 for what a sheet keeps and its links (0.17.0): a bullet each and three
 * messages.
 */
const GUIDE_LINES = 783

/**
 * The 20 sections, in the order the spec lists them: from 0.7.0 the Math assistant is last,
 * Formulas with symbols comes after Solve (section 9a, Everywhere else), and the Formulas tab after
 * the Symbols tab (section 8a, The Math guide and the Math assistant).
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
  'The Formulas tab',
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
  it('has the 20 sections in learning order, and a contents list that names them', () => {
    expect(sections().map(({ title }) => title)).toEqual(SECTIONS)
    const contents = [...guide.matchAll(/^\d+\. \[(.+)\]\(#(.+)\)$/gm)].map(([, title, anchor]) => ({ title, anchor }))
    expect(contents).toEqual(SECTIONS.map((title, i) => ({ title, anchor: slug(`${i + 1}. ${title}`) })))
  })

  // 600, raised by the 31 lines of the Math assistant's section (0.7.0), the 9 of the
  // Excalidraw upgrade (0.8.0), the 17 of its part on proposals (0.9.0), the 19 of its part
  // on attachments (0.10.0), the 37 of Formulas with symbols (0.11.0) and the 45 of the Formulas
  // tab (0.12.0) with its 2 symbols lines (#393), the 1 on installing the web app (0.13.0,
  // #434), the 3 of Export (0.14.0, #491), the 14 of temperatures, a changed file and
  // two windows (0.17.0, #571), and the 5 of what a sheet keeps and its links (0.17.0), section 8, Math guide.
  it('is about 400 to 783 lines', () => {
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
      'The Formulas tab',
      'Common messages',
      'The Math assistant',
    ])
  })
})

/** The 20 sections of the Portuguese guide, in the same order (section 8, Math guide: two files, one shape). */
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
  'A aba Fórmulas',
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

  it('has the same 20 sections in the same order, and a contents list that names them', () => {
    expect(pt.sections().map(({ title }) => title)).toEqual(SECTIONS_PT_BR)
    const contents = [...GUIDE_PT_BR.matchAll(/^\d+\. \[(.+)\]\(#(.+)\)$/gm)].map(([, title, anchor]) => ({ title, anchor }))
    expect(contents).toEqual(SECTIONS_PT_BR.map((title, i) => ({ title, anchor: slug(`${i + 1}. ${title}`) })))
  })

  it('has the English guide’s rows and Write cells, section by section, character for character', () => {
    const english = sections()
    pt.sections().forEach((section, i) => expect(shape(section), section.title).toEqual(shape(english[i])))
  })

  it('is about 400 to 783 lines', () => {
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
 * The Formulas tab's section (section 8a, The Math guide and the Math assistant; #391), in each
 * guide: its block is the rectangle exactly as it lands in that language, and its group lines name
 * the entries as that language's table does, so a renamed entry fails here until the guide follows.
 */
describe('the Formulas tab in the Math guide (0.12.0, #391)', () => {
  const guides = [
    { language: 'English', text: guide, words: en as Words, title: 'The Formulas tab' },
    { language: 'Português', text: GUIDE_PT_BR, words: ptBR as Words, title: 'A aba Fórmulas' },
  ]

  for (const { language, text, words, title } of guides) {
    const section = guideIn(text)
      .sections()
      .find((found) => found.title === title)!

    it(`places the rectangle in its block exactly as it lands, in ${language}`, () => {
      const start = section.lines.indexOf('```sheet')
      const end = section.lines.indexOf('```', start + 1)
      const block = section.lines.slice(start + 1, end).map((line) => line.replace(/\s*→.*$/, ''))
      const rectangle = FORMULA_ENTRIES.find((entry) => entry.id === 'rectangle')!
      expect(block).toEqual(planEntryInsert(rectangle, words).lines)
      expect(section.lines.join('\n')).toContain(`**${entryWords(words, 'rectangle')!.name}**`)
    })

    it(`names every built-in entry, group by group, as the ${language} table does`, () => {
      const lines = section.lines.filter((line) => /^- \*\*[^*]+:\*\* /.test(line))
      expect(lines).toEqual(
        FORMULA_GROUPS.map(
          (group) =>
            `- **${words.formulas.groups[group]}:** ${FORMULA_ENTRIES.filter((entry) => entry.group === group)
              .map((entry) => entryWords(words, entry.id)!.name)
              .join('; ')}`,
        ),
      )
    })

    it(`is in every build, the Sheet panel's Formulas row too (0.12.0, #394), in ${language}`, () => {
      expect(guideAsBuilt(text, { formulaLibrary: false })).toBe(text)
    })
  }
})

/**
 * Export in the Math guide (section 11a, The Math guide; #491), in each guide: Files and recovery
 * names Export… and its two rows in each home with the words the app shows, the keys table has
 * Ctrl+Shift+E, View mode names Export…, and Print… is named nowhere, since 0.14.0 has none.
 */
describe('Export in the Math guide (0.14.0, #491)', () => {
  const guides = [
    { language: 'English', text: guide, words: en as Words, files: 'Files and recovery', keys: 'Keys and gestures', print: 'Print…' },
    { language: 'Português', text: GUIDE_PT_BR, words: ptBR as Words, files: 'Arquivos e recuperação', keys: 'Teclas e gestos', print: 'Imprimir…' },
  ]

  for (const { language, text, words, files, keys, print } of guides) {
    const found = guideIn(text).sections()
    const section = (title: string) => found.find((one) => one.title === title)!.lines.join('\n')

    it(`says Export… and its rows in both homes, in ${language}`, () => {
      const said = section(files)
      const { export: chooser, menu } = words
      for (const word of [menu.export, chooser.picture, chooser.copy, chooser.save, chooser.pickArea, chooser.exportPages, 'Ctrl+Shift+E', 'Ctrl+P']) {
        expect(said, word).toContain(`**${word}**`)
      }
      expect(said).toContain(`**${chooser.pages}`)
      expect(said).toContain('**Esc**')
      expect(said).toContain('**Default location for new attachments**')
      expect(said.split(`**${menu.export}**`).length - 1).toBeGreaterThanOrEqual(3)
    })

    it(`has Ctrl+Shift+E in the keys table and Export… in View mode's line, and no Print…, in ${language}`, () => {
      const said = section(keys)
      expect(said).toMatch(/^\| \*\*Ctrl\+Shift\+E\*\* \| /m)
      expect(said).toContain(`${words.menu.export} `)
      expect(text).not.toContain(print)
    })
  }
})
