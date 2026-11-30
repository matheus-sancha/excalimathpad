import { describe, expect, it } from 'vitest'
import { DEFAULT_DISPLAY, type SheetBlock } from '../math/evaluate.ts'
import { en } from '../text/en.ts'
import { checkProposal, fitLine, lineFails, type CheckSheet } from './check.ts'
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
