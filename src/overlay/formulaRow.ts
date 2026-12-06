import type { FormulaBreaks } from '../math/evaluate.ts'

/**
 * A formula's own row (docs/spec-v1.md section 9a, In the result cell and print): the TeX the
 * row draws, and how its terms are packed into lines. The overlay measures and draws
 * (`MathElementView.tsx`); nothing here reads the page.
 */

/** The width, in px, past which a formula leaves the result cell, and the most a line of its own row is. */
export const FORMULA_CAP = 320

/** TeX at display size, where a fraction's halves are as large as the line. */
export const displayTex = (tex: string): string => `\\displaystyle ${tex}`

/** A term as a broken sum measures and draws it: with its sign, except a first term that adds. */
export function termTex(term: FormulaBreaks['terms'][number], first: boolean): string {
  if (first) return term.minus ? `-${term.tex}` : term.tex
  return `{}${term.minus ? '-' : '+'}${term.tex}`
}

/**
 * The index each line starts at: the terms, by their measured widths, packed in order into lines
 * no wider than `cap`. A line after the first is indented by `indent`; a term wider than a line
 * has a line to itself.
 */
export function lineStarts(widths: readonly number[], cap: number, indent: number): number[] {
  const starts = [0]
  let width = 0
  widths.forEach((termWidth, at) => {
    if (at > starts[starts.length - 1] && width + termWidth > cap) {
      starts.push(at)
      width = indent
    }
    width += termWidth
  })
  return starts
}

/** The formula with its sum on the lines that start at `starts`, under its bar and its root if it has them. */
export function brokenTex(breaks: FormulaBreaks, starts: readonly number[]): string {
  const lines = starts.map((start, at) => {
    const terms = breaks.terms.slice(start, starts[at + 1]).map((term, i) => termTex(term, start + i === 0))
    return `&${at === 0 ? '' : '\\quad '}${terms.join('')}`
  })
  const sum = `\\begin{aligned}${lines.join('\\\\')}\\end{aligned}`
  const whole = breaks.denominator === null ? sum : `\\dfrac{${sum}}{${breaks.denominator}}`
  return breaks.root ? `\\sqrt{${whole}}` : whole
}
