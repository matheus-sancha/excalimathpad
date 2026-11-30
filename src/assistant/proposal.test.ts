import { describe, expect, it } from 'vitest'
import type { ListingMap, MapEntry } from './listing.ts'
import { fencedBlocks, isProposal, markOf, readProposal, type ProposalParts } from './proposal.ts'

/**
 * Reading an answer's proposal (docs/spec-v1.md section 8, Proposals, What the model writes;
 * section 14, 0.9.0: every "not a change" case and a dropped titled block).
 */

const BOTH: ProposalParts = { elements: true, changes: true }
const map: ListingMap = new Map<string, MapEntry>([
  ['E1', { kind: 'element', anchorId: 'a1', title: 'Pipe flow' }],
  ['E1:1', { kind: 'line', anchorId: 'a1', line: 0, text: 'Q = 30 L/s' }],
  ['E1:2', { kind: 'line', anchorId: 'a1', line: 1, text: 'v = Q / A' }],
  ['T1', { kind: 'text', textId: 't1', text: 'Rev B' }],
])
const read = (answer: string, parts = BOTH) => readProposal(answer, map, parts)
const fence = (...lines: string[]) => ['```', ...lines, '```'].join('\n')

describe('a proposed math element (Title: on the line before a code block)', () => {
  it('makes the block one element, one line of source per line', () => {
    const answer = ['Here it is.', 'Title: Head loss', fence('h_f = f L / D v^2 / (2 g)', 'h = h_f in m'), 'Check g.'].join('\n')
    const proposal = read(answer)
    expect(proposal.elements).toEqual([{ title: 'Head loss', lines: ['h_f = f L / D v^2 / (2 g)', 'h = h_f in m'] }])
    expect(proposal.changes).toEqual([])
    expect(isProposal(proposal)).toBe(true)
  })

  it('reads Title: with nothing after it as an element with no title', () => {
    expect(read(['Title:', fence('x = 1')].join('\n')).elements).toEqual([{ title: null, lines: ['x = 1'] }])
  })

  it('drops a titled block with no line of text, and says why', () => {
    const proposal = read(['Title: Empty', fence('', '  ')].join('\n'))
    expect(proposal.elements).toEqual([])
    expect(proposal.refused).toEqual([{ at: 0, why: 'emptyElement' }])
    expect(isProposal(proposal)).toBe(false)
  })

  it('reads the mark on the line before the fence, past blank lines, and nowhere else', () => {
    // Blank lines between, as Haiku wrote them: still the block's mark, and taken out with it.
    const spaced = read(['Here it is.', '', 'Title: Head loss', '', '', fence('x = 1'), '', 'Done.'].join('\n'))
    expect(spaced.elements).toEqual([{ title: 'Head loss', lines: ['x = 1'] }])
    expect([spaced.before, spaced.after]).toEqual(['Here it is.', 'Done.'])
    expect(read(['Change [E1:2]:', '', fence('v = Q / A_p')].join('\n')).changes).toHaveLength(1)
    // A line of text between: the block stays suggested lines.
    expect(read(['Title: Head loss', 'the lines:', fence('x = 1')].join('\n')).elements).toEqual([])
    expect(read(['Title: Head loss', '', 'the lines:', '', fence('x = 1')].join('\n')).elements).toEqual([])
  })

  it('reads the marks as the prototype’s runs wrote them: either case, bold, tildes, an unclosed block', () => {
    expect(read(['**Title:** Inputs', fence('x = 1')].join('\n')).elements[0].title).toBe('Inputs')
    expect(read(['**Title: Inputs**', fence('x = 1')].join('\n')).elements[0].title).toBe('Inputs')
    expect(read(['title: Inputs', '~~~', 'x = 1', '~~~'].join('\n')).elements[0].lines).toEqual(['x = 1'])
    expect(read(['Title: Inputs', '```', 'x = 1', 'y = 2', ''].join('\n')).elements[0].lines).toEqual(['x = 1', 'y = 2'])
  })

  it('keeps a block with neither mark as suggested lines', () => {
    const proposal = read(['Try:', fence('x = 1')].join('\n'))
    expect(isProposal(proposal)).toBe(false)
    expect(proposal.refused).toEqual([])
    expect(proposal.before).toBe(['Try:', fence('x = 1')].join('\n'))
  })
})

describe('a proposed line change (Change [E1:4]: on the line before a code block)', () => {
  it('names a line of that Send’s map, its lines all going in its place', () => {
    const proposal = read(['Change [E1:1]:', fence('Q = 25 L/s # design flow', 'Q_max = 40 L/s')].join('\n'))
    expect(proposal.changes).toEqual([
      { label: 'E1:1', anchorId: 'a1', line: 0, sent: 'Q = 30 L/s', lines: ['Q = 25 L/s # design flow', 'Q_max = 40 L/s'] },
    ])
  })

  it('reads a bold mark', () => {
    expect(read(['**Change [E1:2]:**', fence('v = Q / A in m/s')].join('\n')).changes).toHaveLength(1)
  })

  // Section 8, "Not a change, so its block stays suggested lines".
  it.each([
    ['a label not in that Send’s map', 'Change [E9:1]:', 'unknownLabel'],
    ['a label naming a text', 'Change [T1]:', 'textLabel'],
    ['a label naming a whole element', 'Change [E1]:', 'elementLabel'],
  ] as const)('is not a change: %s', (_, mark, why) => {
    const proposal = read([mark, fence('x = 1')].join('\n'))
    expect(proposal.changes).toEqual([])
    expect(proposal.refused).toEqual([{ at: 0, why }])
    expect(isProposal(proposal)).toBe(false)
  })

  it('is not a change: an empty block', () => {
    expect(read(['Change [E1:1]:', fence('')].join('\n')).refused).toEqual([{ at: 0, why: 'emptyChange' }])
  })

  it('is not a change: a second change naming a line an earlier one names (the first counts)', () => {
    const proposal = read(['Change [E1:1]:', fence('Q = 25 L/s'), 'Change [E1:1]:', fence('Q = 20 L/s')].join('\n'))
    expect(proposal.changes.map(({ lines }) => lines)).toEqual([['Q = 25 L/s']])
    expect(proposal.refused).toEqual([{ at: 4, why: 'sameLine' }])
  })

  it('is not a change: any label, when the Send carried no listing', () => {
    expect(readProposal(['Change [E1:1]:', fence('Q = 25 L/s')].join('\n'), null, BOTH).refused).toEqual([{ at: 0, why: 'unknownLabel' }])
  })
})

describe('the build’s switches (section 14, 0.9.0)', () => {
  const answer = ['Title: Head loss', fence('h = 1 m'), 'Change [E1:1]:', fence('Q = 25 L/s')].join('\n')

  it('reads neither mark with both off: the blocks stay suggested lines', () => {
    const proposal = read(answer, { elements: false, changes: false })
    expect(isProposal(proposal)).toBe(false)
    expect(proposal.refused).toEqual([])
    expect(proposal.before).toBe(answer)
  })

  it('reads only the part that is on', () => {
    expect(read(answer, { elements: true, changes: false })).toMatchObject({ elements: [{ title: 'Head loss' }], changes: [] })
    expect(read(answer, { elements: false, changes: true })).toMatchObject({ elements: [], changes: [{ label: 'E1:1' }] })
    expect(markOf('Title: x', { elements: false, changes: true })).toBeNull()
  })
})

describe('where the card stands (section 8, While it arrives)', () => {
  it('folds every proposed block into one card where the first stood, the prose before and after kept', () => {
    const answer = [
      'Before.',
      'Title: One',
      fence('x = 1'),
      'Between.',
      'Change [E1:1]:',
      fence('Q = 25 L/s'),
      'A suggestion:',
      fence('y = 2'),
      'After.',
    ].join('\n')
    const proposal = read(answer)
    expect(proposal.before).toBe('Before.')
    expect(proposal.after).toBe(['Between.', 'A suggestion:', fence('y = 2'), 'After.'].join('\n'))
  })

  it('leaves a refused block where it was, as suggested lines', () => {
    const proposal = read(['Title: One', fence('x = 1'), 'Change [T1]:', fence('z = 3')].join('\n'))
    expect(proposal.after).toBe(['Change [T1]:', fence('z = 3')].join('\n'))
  })

  it('finds each block’s mark in the answer as it arrives', () => {
    expect(fencedBlocks(['Title: One', '```', 'x = 1'].join('\n'), BOTH).map(({ mark }) => mark)).toEqual([{ kind: 'title', title: 'One' }])
  })
})
