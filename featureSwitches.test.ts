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

  it('has no switch since Export shipped (0.14.0, #491): no define, nothing left out', () => {
    expect(FEATURES).toEqual({})
    expect(featureDefines({ EXCALIMATHPAD_EXPORT: 'off' }, true)).toEqual({})
    expect(featuresOn({ EXCALIMATHPAD_EXPORT: 'off' }, true)).toEqual({})
  })
})
