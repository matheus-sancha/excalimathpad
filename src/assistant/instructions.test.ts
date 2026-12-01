import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import guide from '../../docs/math-guide.md?text'
import { FIRST_SLICE, INSTRUCTIONS, instructionsFor } from './instructions.ts'

/**
 * The instructions are the spec's text word for word (docs/spec-v1.md section 8, The model's
 * job), and the guide the model gets is the English file as it is (section 14, 0.7.0, The
 * Math guide for the model).
 */
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

/** The text of the first code block after `from` in the spec. */
const blockAfter = (spec: string, from: string) => {
  const start = spec.indexOf('```\n', spec.indexOf(from)) + 4
  return spec.slice(start, spec.indexOf('\n```', start))
}

it('the first slice’s instructions are the spec’s text, word for word', () => {
  const spec = read('../../docs/spec-v1.md')
  expect(FIRST_SLICE).toBe(blockAfter(spec, "**The model's job**"))
  expect(FIRST_SLICE.startsWith('You are the Math assistant of Excalimathpad')).toBe(true)
})

it('each of the four part states is the spec’s text, word for word (section 8, Proposals)', () => {
  const spec = read('../../docs/spec-v1.md')
  const first = blockAfter(spec, "**The model's job**")
  const second = '*The instructions, from the second slice.*'
  const doNot = blockAfter(spec, second)
  const [changes, drafting] = blockAfter(spec, 'Two sections are added').split('\n\n')
  expect(changes.startsWith('Proposing changes to lines.')).toBe(true)
  expect(drafting.startsWith('Drafting a sheet.')).toBe(true)

  // With either part on: the "Do not" line is the spec's new one, the last "How to write"
  // line loses its last sentence, and each part's section goes at the end in the spec's order.
  const oldDoNot = '- say you changed the sheet. You write nothing to it; the user does.'
  expect(first).toContain(oldDoNot)
  expect(first.endsWith(" The app does not run them.")).toBe(true)
  const changed = first.replace(oldDoNot, doNot).slice(0, -' The app does not run them.'.length)

  expect(instructionsFor({ elements: false, changes: false })).toBe(first)
  expect(instructionsFor({ elements: false, changes: true })).toBe(`${changed}\n\n${changes}`)
  expect(instructionsFor({ elements: true, changes: false })).toBe(`${changed}\n\n${drafting}`)
  expect(instructionsFor({ elements: true, changes: true })).toBe(`${changed}\n\n${changes}\n\n${drafting}`)
})

it('this build sends both parts’ instructions (both parts on since #321)', () => {
  expect(INSTRUCTIONS).toBe(instructionsFor({ elements: true, changes: true }))
})

it('the guide for the model is the English file, unchanged', () => {
  expect(guide).toBe(read('../../docs/math-guide.md'))
})
