import { describe, expect, it } from 'vitest'
import { groupedNumber, regroup } from './grouped.ts'

describe('the app’s own grouped numbers (section 5, Separators; section 8, Language)', () => {
  it('groups with a comma in English and a narrow no-break space in Português', () => {
    expect(groupedNumber(10000, 'en')).toBe('10,000')
    expect(groupedNumber(10000, 'pt-BR')).toBe('10 000')
    expect(groupedNumber(1234567, 'pt-BR')).toBe('1 234 567')
    expect(groupedNumber(999, 'pt-BR')).toBe('999')
  })

  it('regroups English-grouped text, keeping the decimal point and a sign', () => {
    expect(regroup('12,500.25', 'pt-BR')).toBe('12 500.25')
    expect(regroup('−2,500', 'pt-BR')).toBe('−2 500')
    expect(regroup('0.0001', 'pt-BR')).toBe('0.0001')
    expect(regroup('12,500.25', 'en')).toBe('12,500.25')
  })
})
