import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DEFAULT_DISPLAY, type SheetBlock } from '../math/evaluate.ts'
import { en } from '../text/en.ts'
import { ptBR } from '../text/ptBR.ts'
import type { CheckSheet } from './check.ts'
import type { ListingMap, MapEntry } from './listing.ts'
import { REPAIR_MESSAGE, repairOf } from './repair.ts'

/**
 * Whether an answer asks for the repair turn, and what it sends (docs/spec-v1.md section 8,
 * Proposals, The check; section 14, 0.9.0). The request itself is the conversation's
 * (`conversation.test.ts`).
 */
const ON = { elements: true, changes: true }
const OFF = { elements: false, changes: false }
const sheetOf = (...blocks: SheetBlock[]): CheckSheet => ({ blocks, settings: DEFAULT_DISPLAY })
const pipe: SheetBlock = { id: 'a1', source: 'Q = 30 L/s\nv = Q + 1 L/s', formats: '' }
const map: ListingMap = new Map<string, MapEntry>([
  ['E1', { kind: 'element', anchorId: 'a1', title: null }],
  ['E1:1', { kind: 'line', anchorId: 'a1', line: 0, text: 'Q = 30 L/s' }],
  ['E1:2', { kind: 'line', anchorId: 'a1', line: 1, text: 'v = Q + 1 L/s' }],
])
const titled = (title: string, ...lines: string[]) => [`Title: ${title}`, '```', ...lines, '```'].join('\n')
const changed = (label: string, ...lines: string[]) => [`Change [${label}]:`, '```', ...lines, '```'].join('\n')

it('its message is the spec’s, word for word', () => {
  const spec = readFileSync('docs/spec-v1.md', 'utf8')
  const quoted = /The repair turn's message is fixed too: "([^"]+)"/.exec(spec)?.[1]
  expect(REPAIR_MESSAGE).toBe(quoted?.replace(/\s*\n\s*/g, ' '))
})

describe('when the repair turn is made', () => {
  it('for a proposed line the engine refuses, and says how many lines it fixes', () => {
    const repair = repairOf(titled('Head', 'hd = 2 m', 'k = nope + 1', 'j = also_nope'), map, sheetOf(pipe), en, ON)
    expect(repair?.lines).toBe(2)
    expect(en.assistant.proposal.fixing(repair!.lines)).toBe('Fixing 2 lines the engine refused…')
    expect(en.assistant.proposal.fixing(1)).toBe('Fixing 1 line the engine refused…')
    expect(ptBR.assistant.proposal.fixing(3)).toBe('Corrigindo 3 linhas que o motor recusou…')
  })

  it('for a proposed line the engine warns about: a name like a unit', () => {
    expect(repairOf(titled('Pipe', 'L = 85 m'), map, sheetOf(pipe), en, ON)?.lines).toBe(1)
  })

  it('for a list or a plot with a failed point', () => {
    const lines = ['x = -1 .. 1', 'r(z) = z < 0 ? sqrt("no") : z', 'y = r(x)']
    const repair = repairOf(titled('List', ...lines), map, sheetOf(), en, ON)
    expect(repair?.lines).toBe(1)
    expect(repair?.message).toMatch(/ {2}3 \| y = r\(x\)\n {4}= .*\n {4}! error: /)
  })

  it('for a line change’s own lines', () => {
    expect(repairOf(changed('E1:1', 'Q = nope'), map, sheetOf(pipe), en, ON)?.lines).toBe(1)
  })
})

describe('when it isn’t', () => {
  it('for an answer with no proposal, or a clean one', () => {
    expect(repairOf('Looks fine. `k = nope` is just prose.', map, sheetOf(pipe), en, ON)).toBeNull()
    expect(repairOf(['```', 'k = nope + 1', '```'].join('\n'), map, sheetOf(pipe), en, ON)).toBeNull()
    expect(repairOf(titled('Head', 'hd = 2 m', 'w = hd * 3'), map, sheetOf(pipe), en, ON)).toBeNull()
  })

  it('for a name the sheet already assigns', () => {
    expect(repairOf(titled('Again', 'Q = 25 L/s'), map, sheetOf(pipe), en, ON)).toBeNull()
  })

  it('for a line below a change that turns from a result into an error', () => {
    // Q in metres breaks `v = Q + 1 L/s` below it; the changed line itself is clean.
    expect(repairOf(changed('E1:1', 'Q = 3 m'), map, sheetOf(pipe), en, ON)).toBeNull()
  })

  it('with both switches off: no mark is read, so no proposal and no repair turn', () => {
    const answer = [titled('Head', 'k = nope + 1'), changed('E1:1', 'Q = nope')].join('\n\n')
    expect(repairOf(answer, map, sheetOf(pipe), en, ON)?.lines).toBe(2)
    expect(repairOf(answer, map, sheetOf(pipe), en, OFF)).toBeNull()
  })
})

describe('what it sends', () => {
  it('the fixed message, then every proposed block as the engine read it, under the mark the model wrote', () => {
    const answer = [
      'Here is the sheet.',
      titled('Head', 'hd = 2 m', 'k = nope + 1'),
      '```',
      'not = proposed',
      '```',
      changed('E1:1', 'Q = 25 L/s', 'g = 4 m'),
      ['Title:', '```', 'w = hd * 2', '```'].join('\n'),
    ].join('\n\n')
    const repair = repairOf(answer, map, sheetOf(pipe), en, ON)
    expect(repair?.lines).toBe(2)
    expect(repair?.message).toBe(
      [
        REPAIR_MESSAGE,
        '',
        'Change [E1:1]:',
        '  1 | Q = 25 L/s',
        '    = (input)',
        '  2 | g = 4 m',
        '    = (input)',
        '    ~ warning: g shadows the unit g',
        '',
        'Title: Head',
        '  1 | hd = 2 m',
        '    = (input)',
        '  2 | k = nope + 1',
        '    ! error: Undefined symbol nope',
        '',
        'Title:',
        '  1 | w = hd * 2',
        '    = 4 m',
        '',
      ].join('\n'),
    )
  })

  it('results, errors and warnings in the language shown; every mark English', () => {
    const repair = repairOf(titled('Cabeça', 'k = nope + 1'), map, sheetOf(pipe), ptBR, ON)
    expect(repair?.message).toContain('Title: Cabeça\n  1 | k = nope + 1\n    ! error: ')
    expect(repair?.message).not.toContain('Undefined symbol')
  })

  it('a change that no longer fits goes with its lines and no rows: it wasn’t run', () => {
    const moved = { ...pipe, source: 'Q = 31 L/s\nv = Q + 1 L/s' }
    const repair = repairOf([changed('E1:1', 'Q = 25 L/s'), titled('Head', 'k = nope')].join('\n\n'), map, sheetOf(moved), en, ON)
    expect(repair?.lines).toBe(1)
    expect(repair?.message).toContain('Change [E1:1]:\n  1 | Q = 25 L/s\n\nTitle: Head')
  })
})
