/** The build's stamp, set by `vite.config.ts` from `buildStamp.ts`. */
declare const __BUILD_STAMP__: string
/** The version in `package.json`, set by both builds (section 4, Unexpected failures: Copy details). */
declare const __APP_VERSION__: string
/**
 * The formula library's build-time switch, set by both builds from `featureSwitches.ts`
 * (section 12a, Releases, #413): off in a release build until the library ships.
 */
declare const __FORMULA_LIBRARY__: boolean
/**
 * The Math assistant's proposals' two build-time switches, new math elements and line changes
 * (section 14, 0.9.0; `featureSwitches.ts`): each off in a release build until the issue that
 * proves its part turns it on.
 */
declare const __PROPOSAL_ELEMENTS__: boolean
declare const __PROPOSAL_CHANGES__: boolean
