import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildFigures } from '../../scripts/figures.mjs'
import { figureLabel, figureNames, figureProblems, relabel } from '../math/figureLabel.ts'
import { FORMULA_ENTRIES } from '../math/formulas.ts'
import { FIGURES } from './figures.ts'

/**
 * The figures (docs/spec-v1.md section 8a, Figures; The book check, check 6; Testing the
 * library, the figures): the committed SVGs are what the generator builds, every entry has one,
 * and every label names one of its entry's inputs or results.
 */
const root = join(import.meta.dirname, '..', '..')

describe('the generator', () => {
  it('builds the committed files byte for byte', async () => {
    for (const [path, text] of Object.entries(buildFigures())) {
      expect(await readFile(join(root, path), 'utf8'), `${path}: run node scripts/figures.mjs`).toBe(text)
    }
  })

  it('draws each figure 240 px wide in currentColor, with one font, at about 2 kB', () => {
    for (const [id, svg] of Object.entries(FIGURES)) {
      expect(svg, id).toMatch(/^<svg [^>]*viewBox="0 0 240 \d+" width="240" height="\d+"/)
      expect(svg, id).toContain('stroke="currentColor"')
      expect(svg, id).not.toMatch(/#[0-9a-f]{3,6}\b|black|white/i)
      expect(svg.length, id).toBeLessThan(3000)
    }
  })
})

describe('the book check, figures (check 6)', () => {
  it('has one figure per entry, all 42, and none more', () => {
    expect(Object.keys(FIGURES).sort()).toEqual(FORMULA_ENTRIES.map(({ id }) => id).sort())
    expect(Object.keys(FIGURES)).toHaveLength(42)
  })

  it('every entry has a figure, and every label names one of its inputs or results', () => {
    expect(FORMULA_ENTRIES.flatMap((entry) => figureProblems(entry, FIGURES[entry.id]))).toEqual([])
  })

  it('fails an entry with no figure, and a label that names something else', () => {
    const rectangle = FORMULA_ENTRIES.find(({ id }) => id === 'rectangle')!
    expect(figureProblems(rectangle, undefined)).toEqual(['rectangle: no figure'])
    const stray = FIGURES.rectangle.replace('</g>', `${figureLabel('E_y', 0, 0)}</g>`)
    expect(figureProblems(rectangle, stray)).toEqual(['rectangle: the label E_y names none of its inputs or results'])
  })
})

describe('labels', () => {
  it('tag each label with its name, the subscript in a tspan', () => {
    expect(figureLabel('I_r', 10, 20)).toBe(
      '<text data-name="I_r" x="10" y="20" text-anchor="middle">I<tspan font-size="9.36" dy="3">r</tspan></text>',
    )
    expect(figureLabel('sigma_b', 0, 0)).toContain('>σ<tspan')
    expect(figureNames(FIGURES.rectangle)).toEqual(['I_r', 'b_r', 'h_r'])
  })

  it('relabel writes a renamed result again, subscript included, and nothing else', () => {
    const renamed = relabel(FIGURES.rectangle, { I_r: 'I_r_2' })
    expect(figureNames(renamed)).toEqual(['I_r_2', 'b_r', 'h_r'])
    expect(renamed).toContain('>I<tspan font-size="9.36" dy="3">r_2</tspan></text>')
    expect(renamed.replace(/<text data-name="I_r_2".*?<\/text>/, '')).toBe(
      FIGURES.rectangle.replace(/<text data-name="I_r".*?<\/text>/, ''),
    )
    expect(relabel(FIGURES.rectangle, {})).toBe(FIGURES.rectangle)
  })
})
