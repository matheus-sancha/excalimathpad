import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import guide from '../../docs/math-guide.md?text'
import { FIRST_SLICE, instructionsFor } from './instructions.ts'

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

  expect(instructionsFor({ elements: false, changes: false }, false, false)).toBe(first)
  expect(instructionsFor({ elements: false, changes: true }, false, false)).toBe(`${changed}\n\n${changes}`)
  expect(instructionsFor({ elements: true, changes: false }, false, false)).toBe(`${changed}\n\n${drafting}`)
  expect(instructionsFor({ elements: true, changes: true }, false, false)).toBe(`${changed}\n\n${changes}\n\n${drafting}`)
})

it('with attachments on, each part state is the spec’s text, word for word (section 8, Attachments)', () => {
  const spec = read('../../docs/spec-v1.md')
  const first = blockAfter(spec, "**The model's job**")
  const third = '*The instructions, from the third slice.*'
  const [files, fromAFile] = blockAfter(spec, third).split('\n\n')
  expect(files.startsWith('Files.')).toBe(true)
  expect(fromAFile.startsWith('Turning a file into a sheet.')).toBe(true)

  // The second paragraph's change, as the spec's prose quotes it; the line breaks stay where the
  // first slice has them, the words added going on the line they join.
  const [, from, to] = /In the second paragraph, "([^"]+)" becomes "([^"]+)"/.exec(spec.slice(spec.indexOf(third)))!
  const words = (phrase: string) => phrase.split(/\s+/)
  const said = new RegExp(words(from).map((word) => word.replace(/[.;]/g, '\\$&')).join('\\s+'))
  const found = said.exec(first)![0]
  const tail = words(found.slice(found.lastIndexOf('\n') + 1)).length
  const toWords = words(to)
  const withFiles = (text: string) =>
    text.replace(found, `${toWords.slice(0, -tail).join(' ')}\n${toWords.slice(-tail).join(' ')}`)

  for (const elements of [false, true]) {
    for (const changes of [false, true]) {
      const parts = { elements, changes }
      const off = instructionsFor(parts, false, false)
      expect(off).not.toContain('Files.')
      const expected = [withFiles(off), files, ...(elements ? [fromAFile] : [])].join('\n\n')
      expect(instructionsFor(parts, true, false)).toBe(expected)
      expect(instructionsFor(parts, true, false)).toContain('the conversation, where a message may come with files; the')
    }
  }
})

it('with the formula library on, "How to write" ends with the spec’s line, in every state (section 8a, #391)', () => {
  const spec = read('../../docs/spec-v1.md')
  const [, quoted] = /the instructions gain one line[^"]*"([^"]+)"/.exec(spec.slice(spec.indexOf("**The model's job**")))!
  const words = (text: string) => text.replace(/\s+/g, ' ').trim()
  for (const elements of [false, true]) {
    for (const changes of [false, true]) {
      for (const files of [false, true]) {
        const parts = { elements, changes }
        const off = instructionsFor(parts, files, false)
        const on = instructionsFor(parts, files, true)
        // The same text with one line more, right after the last "How to write" line.
        const last = /- When you suggest lines for the sheet[^]*?only in the Math guide's forms\.(?: The app does not run them\.)?/.exec(off)![0]
        const at = on.indexOf(last) + last.length
        const added = on.slice(at, at + on.length - off.length)
        expect(on.replace(added, '')).toBe(off)
        expect(added.startsWith('\n- ')).toBe(true)
        expect(words(added.slice(3))).toBe(words(quoted))
      }
    }
  }
})

it('the guide for the model is the English file, unchanged', () => {
  expect(guide).toBe(read('../../docs/math-guide.md'))
})
