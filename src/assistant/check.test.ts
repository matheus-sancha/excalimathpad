import { describe, expect, it } from 'vitest'
import { DEFAULT_DISPLAY, type SheetBlock } from '../math/evaluate.ts'
import { en } from '../text/en.ts'
import { appliedAt, applyChanges, checkProposal, fitLine, lineFails, type CheckSheet } from './check.ts'
import { resultRows } from './listing.ts'
import type { ProposedChange, ProposedElement } from './proposal.ts'

/**
 * The check of a proposal (docs/spec-v1.md section 8, Proposals, The check and A change fits;
 * section 14, 0.9.0; section 2, a proposal's check never changes the sheet).
 */

const sheetOf = (...blocks: SheetBlock[]): CheckSheet => ({ blocks, settings: DEFAULT_DISPLAY })
const pipe: SheetBlock = { id: 'a1', source: 'Q = 30 L/s\nD = 100 mm\nv = Q / (pi D^2 / 4) in m/s', formats: '' }
const element = (title: string | null, ...lines: string[]): ProposedElement => ({ title, lines })
const change = (line: number, sent: string, ...lines: string[]): ProposedChange => ({ label: `E1:${line + 1}`, anchorId: 'a1', line, sent, lines })
const rows = (checked: { text: string; line: Parameters<typeof resultRows>[1] }) => resultRows(checked.text, checked.line, en)

describe('new math elements', () => {
  it('run after the sheet, in its one scope: a proposed line sees the sheet’s names', () => {
    const check = checkProposal(sheetOf(pipe), { elements: [element('Head', 'A_p = pi D^2 / 4 in cm^2', 'w = v * 2')], changes: [] })
    expect(check.elements).toHaveLength(1)
    expect(check.elements[0].lines.map(rows)).toEqual([['= 78.54 cm^2'], ['= 7.639 m / s']])
    expect(check.elements[0].errors).toBe(0)
  })

  it('run one after another, in the order written, and count the lines the engine refused', () => {
    const check = checkProposal(sheetOf(pipe), {
      elements: [element('One', 'a = 2 m'), element(null, 'b = a * 3', 'c = nope + 1')],
      changes: [],
    })
    expect(check.elements.map(({ errors }) => errors)).toEqual([0, 1])
    expect(lineFails(check.elements[1].lines[1].line)).toBe(true)
  })

  it('name every name the sheet already assigns, with both values', () => {
    const check = checkProposal(sheetOf(pipe), { elements: [element('Again', 'Q = 25 L/s', 'D = 0.1 m', 'h = 2 m')], changes: [] })
    expect(check.reassigned).toEqual([
      { name: 'Q', sheet: '30 L / s', here: '25 L / s' },
      { name: 'D', sheet: '100 mm', here: '100 mm' },
    ])
    expect(en.assistant.proposal.reassigned(check.reassigned)).toBe(
      'Assigns again names the sheet has: Q (sheet: 30 L / s, here: 25 L / s), D (sheet: 100 mm, here: 100 mm)',
    )
  })

  // Section 9a: the Variables tab lists a symbol and a formula (#405); the card counts neither, as before.
  it('don’t count a symbol or a formula as a name the sheet assigns, or as one a proposal assigns again', () => {
    const symbols: SheetBlock = { id: 'a1', source: 'symbols F in kN, d in mm\nsigma = F / d^2\nQ = 30 L/s', formats: '' }
    const gives = checkProposal(sheetOf(symbols), { elements: [element('Values', 'F = 10 kN', 'sigma = 2 MPa', 'Q = 25 L/s')], changes: [] })
    expect(gives.reassigned).toEqual([{ name: 'Q', sheet: '30 L / s', here: '25 L / s' }])
    const declares = checkProposal(sheetOf(pipe), { elements: [element('Symbols', 'symbols Q, D', 'v = Q / D')], changes: [] })
    expect(declares.reassigned).toEqual([])
  })

  it('count the assumed inputs: proposed lines carrying @yellow, never the model’s words', () => {
    const check = checkProposal(sheetOf(), {
      elements: [element('Inputs', 'rho = 998 kg/m^3 @yellow # density, check', 'mu = 1 cP # assumed, but not marked', 'g_0 = 9.81 m/s^2 @yellow')],
      changes: [],
    })
    expect(check.assumed).toBe(2)
  })
})

describe('a line change, run as if it alone were applied', () => {
  it('shows the line before and its lines after, with their results', () => {
    const sent = 'v = Q / (pi D^2 / 4) in m/s'
    const check = checkProposal(sheetOf(pipe), { elements: [], changes: [change(2, sent, 'v = 2 Q / (pi D^2 / 4) in m/s', 'k = v / 2')] })
    const [checked] = check.changes
    expect(checked.fit).toBe(2)
    expect(checked.before && rows(checked.before)).toEqual(['= 3.82 m / s'])
    expect(checked.after.map(rows)).toEqual([['= 7.639 m / s'], ['= 3.82 m / s']])
  })

  it('replaces the old line’s stored format with what the new line carries', () => {
    const highlighted: SheetBlock = { ...pipe, formats: '@yellow' }
    const check = checkProposal(sheetOf(highlighted), { elements: [], changes: [change(0, 'Q = 30 L/s @yellow', 'Q = 25 L/s')] })
    expect(check.changes[0].fit).toBe(0)
    expect(check.assumed).toBe(0)
  })

  it('isn’t run where it doesn’t fit: the element is gone, or the line changed', () => {
    expect(checkProposal(sheetOf(), { elements: [], changes: [change(0, 'Q = 30 L/s', 'Q = 25 L/s')] }).changes[0]).toMatchObject({ fit: null, after: [] })
    expect(checkProposal(sheetOf(pipe), { elements: [], changes: [change(0, 'Q = 31 L/s', 'Q = 25 L/s')] }).changes[0].fit).toBeNull()
  })
})

describe('whether a change fits (section 8, A change fits: each row)', () => {
  const lines = ['Q = 30 L/s', 'D = 100 mm', 'x = 1', 'x = 1']
  it('fits at the sent number while that line has the sent text', () => expect(fitLine(lines, 1, 'D = 100 mm')).toBe(1))
  it('fits where exactly one line has the sent text: the line only moved', () => expect(fitLine(['h = 2', ...lines], 1, 'D = 100 mm')).toBe(2))
  it('doesn’t fit where no line has the sent text', () => expect(fitLine(lines, 1, 'D = 90 mm')).toBeNull())
  it('never chooses between two equal lines', () => expect(fitLine(['y = 0', ...lines], 2, 'x = 1')).toBeNull())
  it('compares the line with its stored clause joined, as the listing sent it', () => expect(fitLine(['Q = 30 L/s @bold'], 0, 'Q = 30 L/s')).toBeNull())
  it('doesn’t fit where several lines have the sent text and none at the sent number', () => expect(fitLine(lines, 0, 'x = 1')).toBeNull())
  it('doesn’t fit once its element is gone, wherever it was', () =>
    expect(checkProposal(sheetOf({ ...pipe, id: 'other' }), { elements: [], changes: [change(0, 'Q = 30 L/s', 'Q = 25 L/s')] }).changes[0].fit).toBeNull())
})

describe('the sheet (section 2: a proposal’s check never changes the sheet)', () => {
  it('is untouched: the blocks handed in are as they were, whatever the proposal holds', () => {
    const blocks = [{ ...pipe }, { id: 'a2', source: 'k = 2', formats: '@yellow' }]
    const before = structuredClone(blocks)
    const sheet = sheetOf(...blocks.map((block) => Object.freeze(block)))
    checkProposal(Object.freeze(sheet), {
      elements: [element('New', 'Q = 1 L/s', 'k = 3')],
      changes: [change(0, 'Q = 30 L/s', 'Q = 25 L/s', 'Q_2 = 1 L/s')],
    })
    expect(blocks).toEqual(before)
  })
})

describe('a change’s results below: the rename form’s comparison (section 8, A change’s row)', () => {
  const below: SheetBlock = { id: 'b1', source: 'A = pi D^2 / 4 in cm^2\nfast = v > 3.5 m/s\nu = Q > 27 L/s ? 1 m : 1 s\nlen = u + 1 m', formats: '' }

  it('lists every line whose result the change alone changes, before and after, in reading order', () => {
    const check = checkProposal(sheetOf(pipe, below), { elements: [], changes: [change(0, 'Q = 30 L/s', 'Q = 25 L/s')] })
    const [checked] = check.changes
    expect(checked.below.map(({ anchorId, line, text }) => [anchorId, line, text])).toEqual([
      ['a1', 2, 'v = Q / (pi D^2 / 4) in m/s'],
      ['b1', 1, 'fast = v > 3.5 m/s'],
      ['b1', 2, 'u = Q > 27 L/s ? 1 m : 1 s'],
      ['b1', 3, 'len = u + 1 m'],
    ])
    expect(rows({ text: '', line: checked.below[0].before })).toEqual(['= 3.82 m / s'])
    expect(rows({ text: '', line: checked.below[0].after })).toEqual(['= 3.183 m / s'])
  })

  it('counts the lines whose result turns into an error: "Breaks 1 line below"', () => {
    const [checked] = checkProposal(sheetOf(pipe, below), { elements: [], changes: [change(0, 'Q = 30 L/s', 'Q = 25 L/s')] }).changes
    expect(checked.below.filter(({ breaks }) => breaks).map(({ line }) => line)).toEqual([3])
    expect(checked.broken).toBe(1)
    expect(en.assistant.proposal.breaksBelow(checked.broken)).toBe('Breaks 1 line below')
    expect(en.assistant.proposal.changesBelow(checked.below.length)).toBe('Changes 4 results below')
  })

  it('follows the lines below the change in its own element down, when it writes several lines', () => {
    const [checked] = checkProposal(sheetOf(pipe), { elements: [], changes: [change(0, 'Q = 30 L/s', 'Q_0 = 25 L/s', 'Q = Q_0')] }).changes
    expect(checked.below.map(({ line }) => line)).toEqual([2])
  })

  it('is empty when no other result changes', () => {
    const [checked] = checkProposal(sheetOf(pipe), { elements: [], changes: [change(0, 'Q = 30 L/s', 'Q = 30 L/s # same value')] }).changes
    expect(checked.below).toEqual([])
    expect(checked.broken).toBe(0)
  })
})

describe('Apply and Apply all (section 8, Apply; section 14, 0.9.0)', () => {
  it('puts a block of several lines in the line’s place; the lines below move down with their stored formats', () => {
    const block: SheetBlock = { id: 'a1', source: 'Q = 30 L/s\nD = 100 mm\nv = Q / D', formats: '\n@bold\n@L' }
    const { writes, applied } = applyChanges([block], [change(0, 'Q = 30 L/s', 'Q_0 = 25 L/s', 'Q = Q_0')])
    expect(writes).toEqual([{ anchorId: 'a1', source: 'Q_0 = 25 L/s\nQ = Q_0\nD = 100 mm\nv = Q / D', formats: '\n\n@bold\n@L' }])
    expect(applied).toEqual([{ anchorId: 'a1', at: 0, lines: ['Q_0 = 25 L/s', 'Q = Q_0'] }])
  })

  it('replaces the old line’s stored format and rules with what the new line carries, its typed clause stored', () => {
    const block: SheetBlock = { id: 'a1', source: 'Q = 30 L/s\nD = 100 mm', formats: '@yellow @red if Q > 20 L/s\n@bold' }
    const { writes } = applyChanges([block], [change(0, 'Q = 30 L/s @yellow @red if Q > 20 L/s', 'Q = 25 L/s @green # confirmed')])
    expect(writes).toEqual([{ anchorId: 'a1', source: 'Q = 25 L/s # confirmed\nD = 100 mm', formats: '@green\n@bold' }])
    const plain = applyChanges([block], [change(0, 'Q = 30 L/s @yellow @red if Q > 20 L/s', 'Q = 25 L/s')]).writes[0]
    expect(plain.formats).toBe('\n@bold')
  })

  it('places two changes in one element from one reading, each by its own fit, as one new source', () => {
    const { writes, applied } = applyChanges([pipe], [change(2, 'v = Q / (pi D^2 / 4) in m/s', 'v = Q / A', 'w = v'), change(0, 'Q = 30 L/s', 'Q = 25 L/s')])
    expect(writes).toEqual([{ anchorId: 'a1', source: 'Q = 25 L/s\nD = 100 mm\nv = Q / A\nw = v', formats: '' }])
    expect(applied.map((record) => record?.at)).toEqual([2, 0])
  })

  it('writes only the changes that fit, and a line two changes fit is the first’s', () => {
    const moved: SheetBlock = { ...pipe, source: `h = 1 m\n${pipe.source}` }
    const { writes, applied } = applyChanges(
      [moved],
      [change(0, 'Q = 30 L/s', 'Q = 25 L/s'), change(1, 'Q = 31 L/s', 'Q = 20 L/s'), { ...change(3, 'Q = 30 L/s', 'Q = 1 L/s'), label: 'E1:4' }],
    )
    expect(writes[0].source).toBe('h = 1 m\nQ = 25 L/s\nD = 100 mm\nv = Q / (pi D^2 / 4) in m/s')
    expect(applied.map((record) => record?.at ?? null)).toEqual([1, null, null])
  })

  it('writes nothing for an element that is gone', () => expect(applyChanges([], [change(0, 'Q = 30 L/s', 'Q = 25 L/s')])).toEqual({ writes: [], applied: [null] }))
})

describe('the card later: "Applied" is read from the sheet (section 8, The card later)', () => {
  const [record] = applyChanges([pipe], [change(0, 'Q = 30 L/s', 'Q_0 = 25 L/s @yellow', 'Q = Q_0')]).applied
  const after = applyChanges([pipe], [change(0, 'Q = 30 L/s', 'Q_0 = 25 L/s @yellow', 'Q = Q_0')]).writes[0]
  const written: SheetBlock = { id: 'a1', source: after.source, formats: after.formats }

  it('finds the lines Apply wrote where it wrote them, each with its stored clause', () => {
    expect(record?.lines).toEqual(['Q_0 = 25 L/s @yellow', 'Q = Q_0'])
    expect(appliedAt([written], record!)).toBe(0)
  })

  it('finds them where they moved, and not once an undo took them back or the element is gone', () => {
    expect(appliedAt([{ ...written, source: `h = 1 m\n${written.source}`, formats: `\n${written.formats}` }], record!)).toBe(1)
    expect(appliedAt([pipe], record!)).toBeNull()
    expect(appliedAt([], record!)).toBeNull()
  })
})
