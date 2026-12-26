/** The build's stamp, set by `vite.config.ts` from `buildStamp.ts`. */
declare const __BUILD_STAMP__: string
/** The version in `package.json`, set by both builds (section 4, Unexpected failures: Copy details). */
declare const __APP_VERSION__: string
/**
 * The phone chat's build-time switch (`featureSwitches.ts`; section 14, 0.15.0): off in a release
 * build, on in dev and the tests, `EXCALIMATHPAD_PHONE_CHAT=on` or `off` in any build.
 */
declare const __PHONE_CHAT__: boolean
