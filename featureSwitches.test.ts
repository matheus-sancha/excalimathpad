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

  it('has no switch since the phone chat shipped (0.15.0, #555): no define, nothing left out', () => {
    expect(FEATURES).toEqual({})
    expect(featureDefines({ EXCALIMATHPAD_PHONE_CHAT: 'off' }, true)).toEqual({})
    expect(featuresOn({ EXCALIMATHPAD_PHONE_CHAT: 'off' }, true)).toEqual({})
  })
})
