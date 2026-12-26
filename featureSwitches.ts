/**
 * The unfinished features' build-time switches (docs/spec-v1.md section 12a, Releases; #413).
 * A feature still being built is merged on `main` as its tickets land, but a release build
 * leaves it out until the ticket that ships it removes its switch here. Each switch is off in a
 * release build (`vite build`, `node esbuild.plugin.mjs`, so the Release button) and on in dev
 * and the tests, and its environment variable turns it on or off in any build:
 * `EXCALIMATHPAD_<FEATURE>=on npm run build`. The Playwright runs read the same variable,
 * so they check the form the build was made in. It is a constant of the build: no address,
 * setting or file changes it in a built home.
 *
 * One now: `phoneChat`, the Math assistant on a phone and a tablet (section 14, 0.15.0), from its
 * first ticket (#553) to the one that ships it (#555). The plugin alone reads it, for the ports it
 * passes on Obsidian's mobile app; a computer's chat never does. A later feature's switch joins
 * here with its first ticket.
 */
export const FEATURES: Readonly<Record<string, { variable: string; define: string }>> = {
  phoneChat: { variable: 'EXCALIMATHPAD_PHONE_CHAT', define: '__PHONE_CHAT__' },
}

export type Feature = keyof typeof FEATURES

/** Whether a switch is on: what its variable says, else off in a release build and on otherwise. */
export function switchOn(value: string | undefined, release: boolean): boolean {
  if (value === 'on') return true
  if (value === 'off') return false
  return !release
}

/** Whether a feature is on, by its variable in `env`. */
export function featureOn(feature: Feature, env: Readonly<Record<string, string | undefined>>, release: boolean): boolean {
  return switchOn(env[FEATURES[feature].variable], release)
}

/** Whether each feature is on, for what a build leaves out by name (the Math guide's sections). */
export function featuresOn(env: Readonly<Record<string, string | undefined>>, release: boolean): Record<Feature, boolean> {
  return Object.fromEntries(Object.keys(FEATURES).map((feature) => [feature, featureOn(feature, env, release)]))
}

/** Each feature's define, for `vite.config.ts` and `esbuild.plugin.mjs`. */
export function featureDefines(env: Readonly<Record<string, string | undefined>>, release: boolean): Record<string, string> {
  return Object.fromEntries(Object.keys(FEATURES).map((feature) => [FEATURES[feature].define, JSON.stringify(featureOn(feature, env, release))]))
}
