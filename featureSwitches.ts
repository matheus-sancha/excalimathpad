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
  /**
   * The Math assistant (section 8, Math assistant; #420): its tab and its More tools item, which
   * each home shows only when it passes App the assistant's ports. Off in a release build until
   * 0.7.0's last issue (#314) removes it, so `0.6.0` ships without the chat.
   */
  assistant: { variable: 'EXCALIMATHPAD_ASSISTANT', define: '__ASSISTANT__' },
  /** The formula library (section 8a): the Formulas tab. */
  formulaLibrary: { variable: 'EXCALIMATHPAD_FORMULA_LIBRARY', define: '__FORMULA_LIBRARY__' },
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
