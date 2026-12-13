import { describe, expect, it } from 'vitest'
import { FORMULA_ENTRIES } from '../math/formulas.ts'
import { en } from '../text/en.ts'
import { ptBR } from '../text/ptBR.ts'
import { foldText, matchFormula, matchOwnFormula } from './formulasTab.ts'

/**
 * The Formulas tab's search (docs/spec-v1.md section 8a, Search; Testing the library, the tab's
 * search rules): `matchFormula` on Rectangle, in each language shown.
 */
const rectangle = FORMULA_ENTRIES.find((entry) => entry.id === 'rectangle')!
const inEnglish = (query: string) => matchFormula(query, rectangle, en, ptBR)
const inPortuguese = (query: string) => matchFormula(query, rectangle, ptBR, en)

describe('matchFormula', () => {
  it('matches every row with no line on an empty filter', () => {
    expect(inEnglish('')).toEqual({ through: null })
    expect(inEnglish('   ')).toEqual({ through: null })
  })

  it('ignores case and accents', () => {
    expect(foldText('Inércia')).toBe('inercia')
    expect(inPortuguese('INERCIA')).toEqual({ through: null })
    expect(inPortuguese('retangulo')).toEqual({ through: null })
  })

  it('needs every typed word to match somewhere in the row', () => {
    expect(inEnglish('rectangle area')).toEqual({ through: null })
    expect(inEnglish('rectangle torsion')).toBeNull()
    expect(inEnglish('pump')).toBeNull()
  })

  it('shows no line for a match on its name or description in the language shown', () => {
    expect(inEnglish('rect')).toEqual({ through: null })
    expect(inEnglish('section modulus')).toEqual({ through: null })
  })

  it('names the keyword a word matched through, in the language shown', () => {
    expect(inEnglish('inertia')).toEqual({ through: 'keyword: moment of inertia' })
    expect(inPortuguese('viga')).toEqual({ through: expect.stringMatching(/^palavra-chave: /) })
  })

  it('matches a symbol with or without its underscore, and names it', () => {
    expect(inEnglish('I_r')).toEqual({ through: 'symbol: I_r' })
    expect(inEnglish('Ir')).toEqual({ through: 'symbol: I_r' })
    expect(inPortuguese('W_r')).toEqual({ through: 'símbolo: W_r' })
  })

  it('matches the other language, and names what matched in it', () => {
    expect(inEnglish('retângulo')).toEqual({ through: 'Português: Retângulo' })
    expect(inPortuguese('rectangle')).toEqual({ through: 'English: Rectangle' })
  })

  it('lists each place once when several words matched outside the row’s own words', () => {
    expect(inEnglish('inertia h_r')).toEqual({ through: 'keyword: moment of inertia · symbol: h_r' })
  })
})

describe('matchOwnFormula (section 8a, Search: an own row)', () => {
  const bolt = { title: 'Bolt preload', source: 'F_b = 20 kN\n# Torque from the nut factor\nT_b = k_b * F_b * d_b' }

  it('matches its title and a word from its lines, ignoring case and accents, every word needed', () => {
    expect(matchOwnFormula('', bolt)).toBe(true)
    expect(matchOwnFormula('BOLT', bolt)).toBe(true)
    expect(matchOwnFormula('torque', bolt)).toBe(true)
    expect(matchOwnFormula('k_b', bolt)).toBe(true)
    expect(matchOwnFormula('bolt torque', bolt)).toBe(true)
    expect(matchOwnFormula('bolt pump', bolt)).toBe(false)
    expect(matchOwnFormula('pré', { title: 'Pré-carga', source: '' })).toBe(true)
    expect(matchOwnFormula('pre', { title: 'Pré-carga', source: '' })).toBe(true)
  })
})
