import { describe, expect, it } from 'vitest'
import { FEATURES, featureDefines, featuresOn, switchOn } from './featureSwitches.ts'

describe('the unfinished features’ build-time switches (section 12a, Releases; #413)', () => {
  it('turns a switch off in a release build and on in dev and the tests', () => {
    expect(switchOn(undefined, true)).toBe(false)
    expect(switchOn(undefined, false)).toBe(true)
  })

  it('lets a build say on or off, whatever its kind', () => {
    expect(switchOn('on', true)).toBe(true)
    expect(switchOn('off', false)).toBe(false)
    expect(switchOn('', true)).toBe(false)
  })

  it('has Export’s one switch (section 11a, from #488), off in a release build and on otherwise', () => {
    expect(FEATURES).toEqual({ export: { variable: 'EXCALIMATHPAD_EXPORT', define: '__EXPORT__' } })
    expect(featureDefines({}, true)).toEqual({ __EXPORT__: 'false' })
    expect(featureDefines({}, false)).toEqual({ __EXPORT__: 'true' })
    expect(featureDefines({ EXCALIMATHPAD_EXPORT: 'on' }, true)).toEqual({ __EXPORT__: 'true' })
    expect(featuresOn({ EXCALIMATHPAD_EXPORT: 'off' }, false)).toEqual({ export: false })
    // A switch that has gone defines nothing: the formula library's (0.12.0, #394).
    expect(featureDefines({ EXCALIMATHPAD_FORMULA_LIBRARY: 'on' }, true)).toEqual({ __EXPORT__: 'false' })
  })
})
