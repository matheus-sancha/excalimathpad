import { onTestFinished, vi } from 'vitest'

/**
 * Export's switch off for one test (`featureSwitches.ts`; docs/spec-v1.md section 11a, 0.14.0):
 * the tests' build has it on, and the code reads `__EXPORT__` as it runs, so a stubbed global
 * turns it off. Call it before the app or the plugin is mounted.
 */
export function exportSwitchOff() {
  vi.stubGlobal('__EXPORT__', false)
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
}
