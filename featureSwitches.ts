/**
 * The unfinished features' build-time switches (docs/spec-v1.md section 12a, Releases; #413).
 * A feature still being built is merged on `main` as its tickets land, but a release build
 * leaves it out until the ticket that ships it removes its switch here. Each switch is off in a
 * release build (`vite build`, `node esbuild.plugin.mjs`, so the Release button) and on in dev
 * and the tests, and its environment variable turns it on or off in any build:
 * `EXCALIMATHPAD_FORMULA_LIBRARY=on npm run build`. The Playwright runs read the same variable,
 * so they check the form the build was made in. It is a constant of the build: no address,
 * setting or file changes it in a built home.
 */
export const FEATURES = {
  /** The formula library (section 8a): the Formulas tab. */
  formulaLibrary: { variable: 'EXCALIMATHPAD_FORMULA_LIBRARY', define: '__FORMULA_LIBRARY__' },
  /**
   * The Math assistant's proposals, one switch per part (section 8, Proposals; section 14,
   * 0.9.0): new math elements (`Title:` blocks) and line changes (`Change [E1:4]:` blocks).
   * Off, a part's mark isn't read and its blocks stay suggested lines.
   */
  proposalElements: { variable: 'EXCALIMATHPAD_PROPOSAL_ELEMENTS', define: '__PROPOSAL_ELEMENTS__' },
  proposalChanges: { variable: 'EXCALIMATHPAD_PROPOSAL_CHANGES', define: '__PROPOSAL_CHANGES__' },
} as const

export type Feature = keyof typeof FEATURES

/** Whether a feature is on: what its variable says, else off in a release build and on otherwise. */
export function featureOn(feature: Feature, env: Readonly<Record<string, string | undefined>>, release: boolean): boolean {
  const value = env[FEATURES[feature].variable]
  if (value === 'on') return true
  if (value === 'off') return false
  return !release
}

/** Each feature's define, for `vite.config.ts` and `esbuild.plugin.mjs`. */
export function featureDefines(env: Readonly<Record<string, string | undefined>>, release: boolean): Record<string, string> {
  return Object.fromEntries(
    (Object.keys(FEATURES) as Feature[]).map((feature) => [FEATURES[feature].define, JSON.stringify(featureOn(feature, env, release))]),
  )
}
