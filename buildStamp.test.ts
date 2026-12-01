import { describe, expect, it } from 'vitest'
import { buildStamp } from './buildStamp.ts'

describe('buildStamp', () => {
  const now = new Date('2026-11-12T23:30:00Z')

  it('is the short commit and the UTC date', () => {
    expect(buildStamp('389dd51c0ffee0123456789abcdef0123456789a', now)).toBe('389dd51 · 2026-11-12')
  })

  it('keeps the -dirty marker of a build from uncommitted changes', () => {
    expect(buildStamp('abc1234def-dirty', now)).toBe('abc1234-dirty · 2026-11-12')
    expect(buildStamp('abc12-dirty', now)).toBe('abc12-dirty · 2026-11-12')
  })

  it('is dev when the build has no commit', () => {
    expect(buildStamp(undefined, now)).toBe('dev')
    expect(buildStamp('  ', now)).toBe('dev')
  })
})
