import { describe, expect, it } from 'vitest'
import { FEATURES, featureDefines, featureOn } from './featureSwitches.ts'

describe('the unfinished features’ build-time switches (section 12a, Releases; #413)', () => {
  it('turns a feature off in a release build and on in dev and the tests', () => {
    expect(featureOn('formulaLibrary', {}, true)).toBe(false)
    expect(featureOn('formulaLibrary', {}, false)).toBe(true)
  })

  it('lets a build say on or off, whatever its kind', () => {
    const variable = FEATURES.formulaLibrary.variable
    expect(featureOn('formulaLibrary', { [variable]: 'on' }, true)).toBe(true)
    expect(featureOn('formulaLibrary', { [variable]: 'off' }, false)).toBe(false)
    expect(featureOn('formulaLibrary', { [variable]: '' }, true)).toBe(false)
  })

  it('gives both builds one define per feature', () => {
    expect(featureDefines({}, true)).toEqual({
      __FORMULA_LIBRARY__: 'false',
      __PROPOSAL_ELEMENTS__: 'false',
      __PROPOSAL_CHANGES__: 'false',
    })
    expect(featureDefines({}, false)).toEqual({
      __FORMULA_LIBRARY__: 'true',
      __PROPOSAL_ELEMENTS__: 'true',
      __PROPOSAL_CHANGES__: 'true',
    })
  })
})
