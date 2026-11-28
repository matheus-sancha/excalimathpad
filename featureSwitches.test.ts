import { describe, expect, it } from 'vitest'
import { FEATURES, featureDefines, featureOn } from './featureSwitches.ts'

describe('the unfinished features’ build-time switches (section 12a, Releases; #413)', () => {
  it('turns a feature off in a release build and on in dev and the tests', () => {
    expect(featureOn('formulaLibrary', {}, true)).toBe(false)
    expect(featureOn('formulaLibrary', {}, false)).toBe(true)
    // The Math assistant is off in a release build until 0.7.0 ships it (#420).
    expect(featureOn('assistant', {}, true)).toBe(false)
    expect(featureOn('assistant', {}, false)).toBe(true)
    expect(featureOn('assistant', { EXCALIMATHPAD_ASSISTANT: 'on' }, true)).toBe(true)
  })

  it('lets a build say on or off, whatever its kind', () => {
    const variable = FEATURES.formulaLibrary.variable
    expect(featureOn('formulaLibrary', { [variable]: 'on' }, true)).toBe(true)
    expect(featureOn('formulaLibrary', { [variable]: 'off' }, false)).toBe(false)
    expect(featureOn('formulaLibrary', { [variable]: '' }, true)).toBe(false)
  })

  it('gives both builds one define per feature', () => {
    expect(featureDefines({}, true)).toEqual({ __ASSISTANT__: 'false', __FORMULA_LIBRARY__: 'false' })
    expect(featureDefines({}, false)).toEqual({ __ASSISTANT__: 'true', __FORMULA_LIBRARY__: 'true' })
  })
})
