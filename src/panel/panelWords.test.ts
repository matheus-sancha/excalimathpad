import { describe, expect, it } from 'vitest'
import { CONSTANT_GROUPS } from '../math/constants.ts'
import { FORMULA_ENTRIES, FORMULA_GROUPS } from '../math/formulas.ts'
import { filterSymbols, symbolHint, symbolHover, SYMBOLS } from '../math/symbols.ts'
import { KINDS } from '../math/unitSystems.ts'
import { constantSuggestions, functionSuggestions, unitSuggestions } from '../overlay/suggest.ts'
import { listConstants } from '../math/evaluate.ts'
import { en } from '../text/en.ts'
import { ptBR } from '../text/ptBR.ts'
import { SHEET_PANEL_TABS } from '../canvas/panelPresses.ts'
import { QUICK_KEYS } from './quickKeys.ts'
import { elementLabel, problemRows, variableGroups } from './sheetPanel.ts'
import { evaluateSheet } from '../math/evaluate.ts'
import { wordProblems } from '../test/formulaCheck.ts'
import { entryWords } from '../text/words.ts'
import { wordMessage } from '../text/engine.ts'

/**
 * The Sheet panel's catalogues in both text tables (docs/spec-v1.md section
 * 14, 0.6.0; #293): every constant, symbol, kind and quick key the panel
 * draws is worded in English and in Português, keyed by the catalogue, so a
 * new entry with no words fails here rather than showing an empty hint.
 */

const TABLES = { en, 'pt-BR': ptBR } as const

describe.each(Object.entries(TABLES))('the %s table', (_, w) => {
  it('describes every built-in constant, and names every group', () => {
    const description = w.constants.description as Readonly<Record<string, string>>
    const names = CONSTANT_GROUPS.flatMap((group) => group.constants.map(({ name }) => name))
    expect(names).toHaveLength(62)
    expect(Object.keys(description).sort()).toEqual([...names].sort())
    for (const name of names) expect(description[name], name).toMatch(/\S/)
    for (const { id } of CONSTANT_GROUPS) expect(w.constants.groups[id], id).toMatch(/\S/)
  })

  it('gives every symbol a hint, and nothing more', () => {
    for (const entry of SYMBOLS) expect(symbolHint(entry, w), `${entry.group} ${entry.spelling}`).toMatch(/\S/)
    for (const [group, hints] of Object.entries(w.symbols.hints)) {
      const spellings = SYMBOLS.filter((entry) => entry.group === group).map((entry) => entry.spelling)
      expect(Object.keys(hints).sort(), group).toEqual([...new Set(spellings)].sort())
    }
  })

  it('names every kind, with its article', () => {
    expect(Object.keys(w.kinds.name).sort()).toEqual([...KINDS].sort())
    expect(Object.keys(w.kinds.a).sort()).toEqual([...KINDS].sort())
  })

  it('names every quick key', () => {
    for (const key of QUICK_KEYS) expect(w.panel.keys[key.name], key.label).toMatch(/\S/)
  })

  // The Formulas tab's own words (section 8a, The Formulas tab; section 13, Formula library).
  it('names every tab, the Formulas tab among them, and words that tab', () => {
    for (const tab of SHEET_PANEL_TABS) expect(w.panel.tabs[tab], tab).toMatch(/\S/)
    expect(Object.keys(w.panel.formulas).sort()).toEqual([
      'addSheet',
      'addSheetNone',
      'added',
      'changeFailed',
      'drawings',
      'filter',
      'importFailed',
      'importTaken',
      'inputs',
      'keepBoth',
      'keptVault',
      'keptWeb',
      'lines',
      'mine',
      'mineEmpty',
      'noMatch',
      'place',
      'removeEntry',
      'removed',
      'renameEmpty',
      'renameEntry',
      'renameField',
      'replace',
      'save',
      'saveFailed',
      'saveImage',
      'saveSelect',
      'saveSheet',
      'saveSheetEmpty',
      'saveSheetFailed',
      'saveUntitled',
      'sheetName',
      'skip',
      'skippedImage',
      'source',
      'taken',
      'throughKeyword',
      'throughOther',
      'throughSymbol',
      'undo',
    ])
    for (const [key, word] of Object.entries(w.panel.formulas)) {
      // A "matched through" line words what matched, which it is handed (section 8a, Search), as
      // a count, a title and a reason are.
      const text = typeof word === 'function' ? (word as (...args: never[]) => string)(...(['x', 'y'] as never[])) : word
      expect(text, key).toMatch(/\S/)
      if (typeof word === 'function') expect(text, key).toContain('x')
    }
  })

  // The book check's words (section 8a, The book check, item 5).
  it('words every built-in formula entry, and names every formula group', () => {
    expect(Object.keys(w.formulas.entries).sort()).toEqual(FORMULA_ENTRIES.map(({ id }) => id).sort())
    for (const entry of FORMULA_ENTRIES) expect(wordProblems(entry, w), entry.id).toEqual([])
    expect(Object.keys(w.formulas.groups).sort()).toEqual([...FORMULA_GROUPS].sort())
    for (const id of FORMULA_GROUPS) expect(w.formulas.groups[id], id).toMatch(/\S/)
  })
})

describe('the formula entries’ words check fails when it should', () => {
  const rectangle = FORMULA_ENTRIES.find((entry) => entry.id === 'rectangle')!
  const own = entryWords(ptBR, 'rectangle')!
  /** The Português table with Rectangle's words changed. */
  const withRectangle = (words: object) =>
    ({ ...ptBR, formulas: { ...ptBR.formulas, entries: { ...ptBR.formulas.entries, rectangle: { ...own, ...words } } } }) as typeof ptBR

  it('on a missing Português note', () => {
    const { h_r: _missing, ...notes } = own.notes
    expect(wordProblems(rectangle, withRectangle({ notes }))).toEqual(['no note on h_r'])
  })

  it('on an empty word, a note on no line, no keywords and no words at all', () => {
    expect(wordProblems(rectangle, withRectangle({ description: ' ', notes: { ...own.notes, E_y: 'nota' }, keywords: [] }))).toEqual([
      'no description',
      'a note on E_y, which is no line of the entry',
      'no keywords, or an empty one',
    ])
    expect(wordProblems({ ...rectangle, id: 'nothing' }, ptBR)).toEqual(['nothing has no words'])
  })
})

describe('the panel’s words in Português (0.6.0)', () => {
  it('names an element, a line and a variable’s kind', () => {
    const lines = evaluateSheet([{ id: 'a', source: 'f(x) = 2 * x\ny = 1 m + 1 s' }]).get('a')!
    const sheet = [{ anchorId: 'a', title: null, lines }]
    expect(elementLabel(sheet[0], 0, ptBR)).toBe('Bloco 1')
    expect(variableGroups(sheet, '', ptBR)[0].rows.map((row) => row.value)).toEqual(['função', 'erro'])
    expect(problemRows(sheet, ptBR).map((row) => row.where)).toEqual(['Bloco 1, linha 2 · y'])
  })

  // Section 9a, Everywhere else: a symbol's row reads `símbolo`; a formula's is math, in no language.
  it('reads a symbol’s row as símbolo', () => {
    const lines = evaluateSheet([{ id: 'a', source: 'symbols F in kN, x\ny = 2 F' }]).get('a')!
    const sheet = [{ anchorId: 'a', title: null, lines }]
    expect(variableGroups(sheet, '', ptBR)[0].rows.map((row) => [row.value, row.unit])).toEqual([
      ['símbolo', 'kN'],
      ['símbolo', ''],
      ['2 * F', 'N'],
    ])
    expect(variableGroups(sheet, '', en)[0].rows[0].value).toBe('symbol')
    expect(ptBR.panel.variables.symbol).toBe('símbolo')
  })

  it('words the Symbols hovers and filters by the Portuguese hint', () => {
    const entry = (spelling: string) => SYMBOLS.find((each) => each.spelling === spelling)!
    expect(symbolHover(entry('rho'), ptBR)).toBe('rho — digite _ para um subscrito: rho_w')
    expect(symbolHover(entry('sigma'), ptBR)).toBe(
      'sigma — também a constante Constante de Stefan–Boltzmann; uma folha pode usar o nome\ndigite _ para um subscrito: sigma_w',
    )
    expect(symbolHover(entry('solve'), ptBR)).toBe('solve — um valor resolvido\nx = solve x^2 = 2, for x = 0 .. 10')
    // Section 9a: the hint is the only part translated; `symbols` stays English.
    expect(symbolHint(entry('symbols'), ptBR)).toBe('nomes sem valor, para um resultado em fórmula')
    expect(symbolHint(entry('symbols'), en)).toBe('names with no value, for a formula result')
    expect(functionSuggestions(ptBR).find((item) => item.name === 'symbols')).toMatchObject({
      detail: 'nomes sem valor, para um resultado em fórmula',
      insert: 'symbols ',
    })
    expect(filterSymbols('raiz', SYMBOLS, ptBR).map((each) => each.spelling)).toEqual(['sqrt', 'cbrt'])
  })

  it('words the typing suggestions’ details', () => {
    expect(functionSuggestions(ptBR).find((item) => item.name === 'sqrt')?.detail).toBe('raiz quadrada')
    expect(unitSuggestions(ptBR).find((item) => item.name === 'kPa')?.detail).toBe('Pressão')
    expect(unitSuggestions(ptBR).find((item) => item.name === 'V')?.detail).toBe('Elétrica')
    const c = constantSuggestions(listConstants(), ptBR).find((item) => item.name === 'c')
    expect(c?.detail).toMatch(/^Velocidade da luz no vácuo · /)
  })

  it('words the Formulas tab as section 13 has it', () => {
    expect([ptBR.panel.tabs.formulas, ptBR.panel.formulas.filter, ptBR.panel.formulas.place]).toEqual([
      'Fórmulas',
      'Filtrar fórmulas',
      'Colocar na folha',
    ])
    expect([en.panel.tabs.formulas, en.panel.formulas.filter, en.panel.formulas.place]).toEqual([
      'Formulas',
      'Filter formulas',
      'Place on sheet',
    ])
  })

  it('words a group with an image and the drawings count as section 13 has them (#388)', () => {
    const words = (t: typeof en | typeof ptBR) => [t.panel.formulas.saveImage, t.panel.formulas.drawings(1), t.panel.formulas.drawings(2)]
    expect(words(en)).toEqual(["Images can't be saved; remove it from the group first", 'With 1 drawing', 'With 2 drawings'])
    expect(words(ptBR)).toEqual(['Imagens não podem ser salvas; tire-a do grupo primeiro', 'Com 1 desenho', 'Com 2 desenhos'])
  })

  it('words Save as sheet… as section 13 has it (#389)', () => {
    const words = (t: typeof en | typeof ptBR) => {
      const f = t.panel.formulas
      return [f.saveSheet, f.saveSheetEmpty, f.sheetName, f.saveSheetFailed('<reason>')]
    }
    expect(words(en)).toEqual(['Save as sheet…', 'My formulas is empty', 'My formulas', "Couldn't save My formulas as a sheet: <reason>"])
    expect(words(ptBR)).toEqual([
      'Salvar como folha…',
      'Minhas fórmulas está vazia',
      'Minhas fórmulas',
      'Não foi possível salvar Minhas fórmulas como folha: <reason>',
    ])
  })

  it('words Add this sheet’s formulas, its question and its toast as section 13 has them (#390)', () => {
    const words = (t: typeof en | typeof ptBR) => {
      const f = t.panel.formulas
      return [f.addSheet, f.addSheetNone, f.importTaken(3), f.skip, f.added(1), f.added(5), f.skippedImage(['Pump curve']), f.skippedImage(['Pump curve', 'Fan curve'])]
    }
    expect(words(en)).toEqual([
      "Add this sheet's formulas",
      'This sheet has no titled math element',
      '3 of these formulas have names already in My formulas.',
      'Skip',
      'Added 1 formula.',
      'Added 5 formulas.',
      'Skipped Pump curve: its group holds an image.',
      'Skipped Pump curve and Fan curve: their groups hold an image.',
    ])
    expect(words(ptBR)).toEqual([
      'Adicionar as fórmulas desta folha',
      'Esta folha não tem bloco de cálculo com título',
      '3 destas fórmulas já têm nomes em Minhas fórmulas.',
      'Pular',
      '1 fórmula adicionada.',
      '5 fórmulas adicionadas.',
      'Pump curve não entrou: o grupo tem uma imagem.',
      'Pump curve e Fan curve não entraram: os grupos têm uma imagem.',
    ])
  })

  it('words My formulas as section 13 has it', () => {
    const words = (t: typeof en | typeof ptBR) => {
      const f = t.panel.formulas
      return [f.mine, f.lines(1), f.lines(6), f.save, f.saveUntitled, f.saveSelect, f.taken('Bolt preload'), f.replace, f.keepBoth, f.saveFailed('Bolt preload', '<reason>'), f.keptWeb, f.keptVault, f.mineEmpty]
    }
    expect(words(en)).toEqual([
      'My formulas',
      '1 line',
      '6 lines',
      'Save to my formulas',
      'Give it a title first',
      'Select one titled math element to save it',
      'Bolt preload is already in My formulas.',
      'Replace',
      'Keep both',
      "Couldn't save Bolt preload to My formulas: <reason>",
      'Kept in this browser',
      "Kept in this vault's plugin settings",
      'Select a titled math element and press Save to my formulas',
    ])
    expect(words(ptBR)).toEqual([
      'Minhas fórmulas',
      '1 linha',
      '6 linhas',
      'Salvar nas minhas fórmulas',
      'Dê um título primeiro',
      'Selecione um bloco de cálculo com título para salvá-lo',
      'Bolt preload já está em Minhas fórmulas.',
      'Substituir',
      'Manter as duas',
      'Não foi possível salvar Bolt preload em Minhas fórmulas: <reason>',
      'Guardadas neste navegador',
      'Guardadas nas configurações do plugin deste cofre',
      'Selecione um bloco de cálculo com título e pressione Salvar nas minhas fórmulas',
    ])
  })

  it('words a formula too large to combine, in both tables (section 9a, Formula results)', () => {
    const squarings = `${'('.repeat(30)}x${')^2'.repeat(30)}`
    const lines = evaluateSheet([{ id: 'a', source: `symbols x\ny = 10^100000 x\nz = ${squarings}` }]).get('a')!
    const sheet = [{ anchorId: 'a', title: null, lines }]
    expect(problemRows(sheet, ptBR).map((row) => wordMessage(ptBR.engine, row.message))).toEqual([
      'esta fórmula é grande demais para combinar',
      'esta fórmula é grande demais para combinar',
    ])
    expect(problemRows(sheet, en).map((row) => wordMessage(en.engine, row.message))).toEqual([
      'this formula is too large to combine',
      'this formula is too large to combine',
    ])
  })

  it('words what a symbols line can’t hold, in both tables (section 9a, The symbols line)', () => {
    const lines = evaluateSheet([
      { id: 'a', source: 'symbols sqrt\nsymbols solve\nsymbol if\nsymbols F @bold\nsymbols = 3' },
    ]).get('a')!
    const sheet = [{ anchorId: 'a', title: null, lines }]
    expect(problemRows(sheet, ptBR).map((row) => wordMessage(ptBR.engine, row.message))).toEqual([
      'sqrt é uma função e não pode ser um símbolo',
      'solve é uma forma de linha e não pode ser um símbolo',
      'if é uma função e não pode ser um símbolo',
      'uma linha symbols não aceita formato',
      'symbols é uma forma de linha: escolha outro nome',
    ])
    expect(problemRows(sheet, en).map((row) => wordMessage(en.engine, row.message))).toEqual([
      "sqrt is a function and can't be a symbol",
      "solve is a line form and can't be a symbol",
      "if is a function and can't be a symbol",
      'a symbols line takes no format',
      'symbols is a line form: choose another name',
    ])
  })

  it('words the unit check and the kind warnings, each on its own line, in both tables (section 9a, #401)', () => {
    const source = [
      'symbols F in kN, d in mm, x, q in kN/m, z',
      'bad = F + d',
      'sigma = 4 F / (pi d^2) in mm',
      'k = 2 F / (2 d) in mm',
      'F = 40 mm',
      'x = 3 m',
      'q = 2 kN',
      'y = 4 z / 2 in mm',
    ].join('\n')
    const sheet = [{ anchorId: 'a', title: null, lines: evaluateSheet([{ id: 'a', source }]).get('a')! }]
    expect(problemRows(sheet, en).map((row) => [row.line, wordMessage(en.engine, row.message)])).toEqual([
      [1, 'Units do not match'],
      [2, 'sigma is in Pa'],
      [3, 'k is in N/m'],
      [4, 'F was declared as a force'],
      [5, 'x was declared as a pure number'],
      [6, 'q was declared in kN/m'],
      [7, 'y is a pure number'],
    ])
    expect(problemRows(sheet, ptBR).map((row) => wordMessage(ptBR.engine, row.message))).toEqual([
      'As unidades não correspondem',
      'sigma está em Pa',
      'k está em N/m',
      'F foi declarado como uma força',
      'x foi declarado como um número puro',
      'q foi declarado em kN/m',
      'y é um número puro',
    ])
  })

  it('words a symbol outside the subset as section 13 has it, in both tables (section 9a, #402)', () => {
    const source = [
      'symbols F in kN, d in mm, M, h',
      'sigma = F / (pi * d^2 / 4)',
      'c = sigma > 3 MPa',
      'e_1 = [F, 1]',
      'r = sigma @red if sigma > 3 MPa',
      'w = M (h / 2)',
      'x = 1 .. 3',
      'table(x, sigma)',
    ].join('\n')
    const sheet = [{ anchorId: 'a', title: null, lines: evaluateSheet([{ id: 'a', source }]).get('a')! }]
    expect(problemRows(sheet, en).map((row) => [row.line, wordMessage(en.engine, row.message)])).toEqual([
      [2, 'sigma is a formula; give F a value first'],
      [3, 'F is a symbol; give it a value first'],
      [4, 'if sigma > 3 MPa: sigma is a formula; give F a value first'],
      [5, 'M is a symbol, not a function: write M * (...) to multiply'],
      [7, 'sigma is a formula; give F a value first'],
    ])
    expect(problemRows(sheet, ptBR).map((row) => wordMessage(ptBR.engine, row.message))).toEqual([
      'sigma é uma fórmula; dê um valor a F primeiro',
      'F é um símbolo; dê um valor a ele primeiro',
      'if sigma > 3 MPa: sigma é uma fórmula; dê um valor a F primeiro',
      'M é um símbolo, não uma função: escreva M * (...) para multiplicar',
      'sigma é uma fórmula; dê um valor a F primeiro',
    ])
  })

  it('carries each count’s plural in the Rules list', () => {
    expect([ptBR.panel.rules.count(4, 30, 'points'), ptBR.panel.rules.count(1, 1, 'rows')]).toEqual(['4 de 30 pontos', '1 de 1 linha'])
    expect([en.panel.rules.count(4, 30, 'points'), en.panel.rules.count(1, 1, 'rows')]).toEqual(['4 of 30 points', '1 of 1 row'])
  })
})

// Section 13, Export (0.14.0; #489, and Save…'s notices from #490): every row, in both tables, as
// the spec words them.
describe('Export’s words (section 13, Export)', () => {
  it.each([
    [
      en,
      {
        menu: 'Export…',
        heading: 'Export',
        rows: ['Picture', 'Copy', 'Save…', 'Pages (PDF)', 'Export pages…'],
        area: ['Of the selection', 'Of the whole sheet', 'The sheet is empty', 'Of the area you picked', 'Nothing in the area you picked'],
        pick: ['Pick an area…', 'Drag over the area you want in the picture.', 'Cancel'],
        copied: 'Picture copied.',
        notMade: "The picture couldn't be made, so nothing was copied.",
        copyFailed: "Couldn't copy the picture: <reason>",
        saved: 'Saved Attachments/pump-sizing 1.png',
        notMadeSave: "The picture couldn't be made, so nothing was saved.",
        saveFailed: "Couldn't save pump-sizing.png: <reason>",
        noClipboard: "this window can't write a picture to the clipboard",
        untitled: 'Untitled.png',
        pickerType: 'PNG picture',
        browserLine: "Use Export… from the app's menu",
      },
    ],
    [
      ptBR,
      {
        menu: 'Exportar…',
        heading: 'Exportar',
        rows: ['Imagem', 'Copiar', 'Salvar…', 'Páginas (PDF)', 'Exportar páginas…'],
        area: ['Da seleção', 'Da folha inteira', 'A folha está vazia', 'Da área escolhida', 'Nada na área escolhida'],
        pick: ['Escolher área…', 'Arraste sobre a área que você quer na imagem.', 'Cancelar'],
        copied: 'Imagem copiada.',
        notMade: 'Não foi possível gerar a imagem, então nada foi copiado.',
        copyFailed: 'Não foi possível copiar a imagem: <reason>',
        saved: 'Salva em Attachments/pump-sizing 1.png',
        notMadeSave: 'Não foi possível gerar a imagem, então nada foi salvo.',
        saveFailed: 'Não foi possível salvar pump-sizing.png: <reason>',
        noClipboard: 'esta janela não pode gravar uma imagem na área de transferência',
        untitled: 'Sem título.png',
        pickerType: 'Imagem PNG',
        browserLine: 'Use Exportar… no menu do app',
      },
    ],
  ])('%#: the chooser, its area line, Copy’s and Save…’s notices, the item and the command', (w, spec) => {
    const x = w.export
    expect([w.menu.export, w.vault.export]).toEqual([spec.menu, spec.menu])
    expect(x.heading).toBe(spec.heading)
    expect([x.picture, x.copy, x.save, x.pages, x.exportPages]).toEqual(spec.rows)
    expect([x.area.selection, x.area.sheet, x.area.empty, x.area.picked, x.area.blank]).toEqual(spec.area)
    expect([x.pickArea, x.pickHint, x.cancel]).toEqual(spec.pick)
    expect([x.copied, x.notMade, x.copyFailed('<reason>'), x.noClipboard]).toEqual([
      spec.copied,
      spec.notMade,
      spec.copyFailed,
      spec.noClipboard,
    ])
    expect([x.saved('Attachments/pump-sizing 1.png'), x.notMadeSave, x.saveFailed('pump-sizing.png', '<reason>')]).toEqual([
      spec.saved,
      spec.notMadeSave,
      spec.saveFailed,
    ])
    expect([x.untitled, x.pickerType]).toEqual([spec.untitled, spec.pickerType])
    expect(w.print.browserLine).toBe(spec.browserLine)
    expect(Object.keys(x).sort()).toEqual(Object.keys(en.export).sort())
  })
})
