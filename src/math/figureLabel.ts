/**
 * A figure's label (docs/spec-v1.md section 8a, Figures): a symbol name as an SVG text node
 * tagged with it, `<text data-name="I_r" …>I<tspan …>r</tspan></text>`, written as the sheet
 * shows a name (`nameTex`, `typeset.ts`): the text after the first `_` is the subscript, and a
 * Greek word is its letter. Pure and with no imports, so the figure generator
 * (`scripts/figures.mjs`) and the insert's relabelling (`relabel`) write a label the same way.
 */

const GREEK: Readonly<Record<string, string>> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η',
  theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π',
  varpi: 'ϖ', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ', phi: 'φ',
  varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ',
  Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
}

/** The size of a label's subscript, against the figure's font size (`FIGURE_FONT_SIZE`). */
const SUB_SIZE = 0.72

/** The figures' one font, its size in px, and the subscript's drop. */
export const FIGURE_FONT = 'Helvetica, Arial, sans-serif'
export const FIGURE_FONT_SIZE = 13

/** Text escaped for SVG. */
function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** A name's base and subscript as the figure shows them: `sigma_b` is σ and b. */
export function labelParts(name: string): { base: string; sub: string } {
  const cut = name.indexOf('_')
  const base = cut === -1 ? name : name.slice(0, cut)
  const sub = cut === -1 ? '' : name.slice(cut + 1)
  return { base: GREEK[base] ?? base, sub: GREEK[sub] ?? sub }
}

/** The inside of a label's text node: the base, then the subscript in a smaller, dropped tspan. */
export function labelContent(name: string): string {
  const { base, sub } = labelParts(name)
  if (sub === '') return escape(base)
  return `${escape(base)}<tspan font-size="${round(FIGURE_FONT_SIZE * SUB_SIZE)}" dy="3">${escape(sub)}</tspan>`
}

/**
 * A label at (x, y), the baseline of its base, anchored at its `start`, `middle` or `end`.
 * Italic, as a name is set; `currentColor`, so it follows the theme where it is drawn inline.
 */
export function figureLabel(name: string, x: number, y: number, anchor: 'start' | 'middle' | 'end' = 'middle'): string {
  return `<text data-name="${escape(name)}" x="${round(x)}" y="${round(y)}" text-anchor="${anchor}">${labelContent(name)}</text>`
}

/** A number as a figure writes it: at most two decimals, no trailing zeros. */
export function round(value: number): string {
  return String(Math.round(value * 100) / 100)
}

/**
 * The figure with each renamed result relabelled (section 8a, Figures: "A renamed result is
 * relabelled at insert"): every label tagged `from` is written again as `to`, subscript included.
 * Nothing else in the SVG changes.
 */
export function relabel(svg: string, renames: Readonly<Record<string, string>>): string {
  return svg.replace(/<text data-name="([^"]*)"([^>]*)>(.*?)<\/text>/g, (whole, name: string, rest: string) => {
    const to = renames[name]
    return to === undefined ? whole : `<text data-name="${escape(to)}"${rest}>${labelContent(to)}</text>`
  })
}

/** The names a figure labels, in order. */
export function figureNames(svg: string): string[] {
  return [...svg.matchAll(/<text data-name="([^"]*)"/g)].map(([, name]) => name)
}

/**
 * What the book check's sixth check finds wrong with an entry's figure (section 8a, The book
 * check): none, or no figure at all, or a label naming something that is neither one of the
 * entry's inputs nor one of its results. Empty when the figure passes.
 */
export function figureProblems(
  entry: { id: string; inputs: readonly { name: string }[]; formulas: readonly { name: string }[] },
  svg: string | undefined,
): string[] {
  if (svg === undefined) return [`${entry.id}: no figure`]
  const names = new Set([...entry.inputs, ...entry.formulas].map(({ name }) => name))
  return figureNames(svg)
    .filter((name) => !names.has(name))
    .map((name) => `${entry.id}: the label ${name} names none of its inputs or results`)
}
