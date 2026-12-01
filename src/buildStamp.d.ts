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
 * The Math assistant's attachments, its third slice (section 14, 0.10.0), set by both builds from
 * `featureSwitches.ts`: off in a release build until the slice ships. Read once, by `AssistantTab`.
 */
declare const __ATTACHMENTS__: boolean
