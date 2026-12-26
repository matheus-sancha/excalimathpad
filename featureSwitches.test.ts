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

  it('has the phone chat’s one switch (0.15.0, #553), off in a release build and on otherwise', () => {
    expect(FEATURES).toEqual({ phoneChat: { variable: 'EXCALIMATHPAD_PHONE_CHAT', define: '__PHONE_CHAT__' } })
    expect(featureDefines({}, true)).toEqual({ __PHONE_CHAT__: 'false' })
    expect(featureDefines({}, false)).toEqual({ __PHONE_CHAT__: 'true' })
    expect(featureDefines({ EXCALIMATHPAD_PHONE_CHAT: 'on' }, true)).toEqual({ __PHONE_CHAT__: 'true' })
    expect(featuresOn({ EXCALIMATHPAD_PHONE_CHAT: 'off' }, false)).toEqual({ phoneChat: false })
    // A switch that has gone defines nothing: Export's (0.14.0, #491).
    expect(featureDefines({ EXCALIMATHPAD_EXPORT: 'on' }, true)).toEqual({ __PHONE_CHAT__: 'false' })
  })
})
