// The plugin build (docs/spec-v1.md section 12a, One source, two builds; ADR 0006).
//
// One CommonJS `main.js` and one `styles.css` in `dist-plugin/`, with a copy
// of `manifest.json`: everything an install delivers. The web build stays on
// Vite and is untrimmed; everything below is the plugin's alone.
//
// - No splitting: the KaTeX and Plot `import()`s fold into `main.js`.
// - Fonts are `data:` URLs: KaTeX's through its CSS (woff2 only), Excalidraw's
//   by rewriting the `./fonts/…` strings it resolves at run time.
// - Trims: Mermaid to Excalidraw, the code editor of its dialog (CodeMirror),
//   the locales but English and Brazilian Portuguese (☰ → Language, 0.5.0),
//   font subsetting, math.js's help texts and nerdamer's `buildFunction` are
//   stubbed; nerdamer shares math.js's decimal.js; Xiaolai's paths
//   become `local:`, so CJK text uses system fonts; four KaTeX font families
//   are dropped (`src/overlay/katexFonts.ts`).
// - Network and storage: the `esm.sh` fallback, excalidraw.com's service URLs
//   and its Firebase config (`AIza…`) are blanked, and every `localStorage`
//   read and write in Excalidraw's packages is taken out.
// - Each trim and rewrite is counted (`TALLY`), and the build fails on one
//   that found nothing: an upgrade that moves the text stops here.
//   `scripts/audit-plugin.mjs` then checks the result.
//
// Run: `node esbuild.plugin.mjs` (`npm run build:plugin`).

import { build } from 'esbuild'
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { featureDefines, featuresOn } from './featureSwitches.ts'
import { GUIDE_QUERY, GUIDE_TEXT_QUERY, guideAsBuilt, guideModule, guideTextModule } from './src/guide/markdown.ts'
import { neutralise } from './scripts/neutralise.mjs'
import { trimKatexCss } from './src/overlay/katexFonts.ts'

const root = dirname(fileURLToPath(import.meta.url))
const out = join(root, 'dist-plugin')
const excalidrawDist = join(root, 'node_modules/@excalidraw/excalidraw/dist/prod')
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))

/**
 * math.js's help texts (`embeddedDocs.js`), read only by `help()`, which the
 * engine disables: the module both builds put in their place
 * (docs/spec-v1.md section 14, M4e, Lighter plugin; `vite.config.ts` aliases it).
 */
const HELP_TEXTS = /[\\/]expression[\\/]embeddedDocs[\\/]embeddedDocs\.js$/
const NO_HELP_TEXTS = join(root, 'src/math/noHelpTexts.ts')

/**
 * nerdamer's compiler to a JavaScript function (`buildFunction`), its only
 * `new Function`. The bridge never calls it (docs/spec-v1.md section 9a, How
 * it is built), and the audit forbids the text, so the plugin stubs it.
 */
const NERDAMER_BUILD = /[\\/]nerdamer[\\/]output[\\/]core[\\/]functions[\\/]build[\\/]index\.js$/

/**
 * decimal.js, which math.js imports as `decimal.mjs` and nerdamer requires as
 * `decimal.js`: the same library, bundled twice (about 33 kB each). nerdamer
 * is given a clone of math.js's copy, with decimal.js's defaults. A clone,
 * because nerdamer changes the precision of the one it holds.
 */
const DECIMAL = join(root, 'node_modules/decimal.js/decimal.mjs')

/** The Excalidraw locales the plugin keeps: the two ☰ → Language offers (`src/canvas/language.ts`). */
const KEPT_LOCALES = ['en', 'pt-BR']

/**
 * A path inside the production build of one of Excalidraw's packages. From
 * the canary its code is in several (`excalidraw`, `common`, `element`,
 * `math`), and the storage and the environment values are in more than one.
 */
const inExcalidraw = (path) => /\/@excalidraw\/[^/]+\/dist\/prod\//.test(path.replaceAll('\\', '/'))

/**
 * What each trim and each rewrite found, by name, in one build. Every one is
 * needed against the pinned Excalidraw (and math.js), so `buildPlugin` fails
 * on a zero: the text has moved, and the rule that named it does nothing.
 */
const TALLY = {
  'Mermaid to Excalidraw': 0,
  "the Mermaid dialog's code editor (CodeMirror)": 0,
  "the locales ☰ → Language doesn't offer": 0,
  'font subsetting': 0,
  "math.js's help texts": 0,
  "nerdamer's buildFunction": 0,
  "nerdamer's own decimal.js": 0,
  'localStorage reads': 0,
  'localStorage writes': 0,
  'the esm.sh font fallback': 0,
  "excalidraw.com's environment values": 0,
}

/** The kept locales the build met: one missing means Excalidraw renamed or moved it. */
const localesKept = new Set()

/** The plugin-only trims, as one esbuild plugin. */
const trims = {
  name: 'excalimathpad-plugin-trims',
  setup(b) {
    // Mermaid to Excalidraw: hidden in the plugin (section 8), so its dialog never runs.
    b.onResolve({ filter: /^@excalidraw\/mermaid-to-excalidraw$/ }, () => {
      TALLY['Mermaid to Excalidraw']++
      return { path: 'mermaid-to-excalidraw', namespace: 'trimmed' }
    })
    // The code editor of that dialog's Mermaid tab (CodeMirror, about 296 kB,
    // with a <style> made at run time): Excalidraw loads it only when the
    // dialog opens, which it can't in the plugin. The stub fails to load, the
    // case Excalidraw itself answers with a plain text box.
    b.onResolve({ filter: /^\.\/components\/TTDDialog\/CodeMirrorEditor-[^/]+\.js$/ }, (args) => {
      if (!inExcalidraw(args.importer)) return undefined
      TALLY["the Mermaid dialog's code editor (CodeMirror)"]++
      return { path: args.path, namespace: 'trimmed-editor' }
    })
    // The locales ☰ → Language doesn't offer (section 12a, Trims): English is
    // bundled, and Brazilian Portuguese folds in, so choosing it makes no request.
    b.onResolve({ filter: /^\.\/locales\/[^/]+\.js$/ }, (args) => {
      if (!inExcalidraw(args.importer)) return undefined
      const kept = KEPT_LOCALES.find((locale) => args.path.startsWith(`./locales/${locale}-`))
      if (kept) {
        localesKept.add(kept)
        return undefined
      }
      TALLY["the locales ☰ → Language doesn't offer"]++
      return { path: args.path, namespace: 'trimmed-locale' }
    })
    // Font subsetting: only Excalidraw's own image export embeds fonts with it.
    b.onResolve({ filter: /^\.\/subset-(worker|shared)\.chunk\.js$/ }, (args) => {
      if (!inExcalidraw(args.importer)) return undefined
      TALLY['font subsetting']++
      return { path: args.path, namespace: 'trimmed' }
    })
    b.onLoad({ filter: /.*/, namespace: 'trimmed' }, (args) => ({
      contents: `const trimmed = () => { throw new Error(${JSON.stringify(`${args.path} is not in the plugin`)}) }
        export const parseMermaidToExcalidraw = trimmed
        export const subsetToBase64 = trimmed
        export const subsetToBinary = trimmed
        export const toBase64 = trimmed
        export const subsetWorker = trimmed
        export default trimmed`,
      loader: 'js',
    }))
    b.onLoad({ filter: /.*/, namespace: 'trimmed-locale' }, () => ({ contents: 'export default {}', loader: 'js' }))
    b.onLoad({ filter: /.*/, namespace: 'trimmed-editor' }, (args) => ({
      contents: `throw new Error(${JSON.stringify(`${args.path} is not in the plugin`)})`,
      loader: 'js',
    }))

    // Excalidraw's own code: no storage, no service URLs, no Firebase key.
    b.onLoad({ filter: /\.js$/ }, async (args) => {
      if (!inExcalidraw(args.path)) return undefined
      return { contents: neutralise(await readFile(args.path, 'utf8'), TALLY), loader: 'js' }
    })

    // math.js's help texts: one empty module, from wherever math.js imports them.
    b.onResolve({ filter: /embeddedDocs\.js$/ }, (args) => {
      if (!HELP_TEXTS.test(join(args.resolveDir, args.path))) return undefined
      TALLY["math.js's help texts"]++
      return { path: NO_HELP_TEXTS }
    })

    // nerdamer's `buildFunction`: a module whose `build` throws, from wherever nerdamer imports it.
    b.onLoad({ filter: NERDAMER_BUILD }, () => {
      TALLY["nerdamer's buildFunction"]++
      return {
        contents: 'exports.build = () => { throw new Error("buildFunction is not in the plugin") }',
        loader: 'js',
      }
    })

    // nerdamer's decimal.js: a clone of the copy math.js imports.
    b.onResolve({ filter: /^decimal\.js$/ }, (args) => {
      if (!/[\\/]nerdamer[\\/]/.test(args.importer)) return undefined
      TALLY["nerdamer's own decimal.js"]++
      return { path: 'decimal.js', namespace: 'shared-decimal' }
    })
    b.onLoad({ filter: /.*/, namespace: 'shared-decimal' }, () => ({
      contents: `const Decimal = require(${JSON.stringify(DECIMAL)}).default.clone({ defaults: true })
        module.exports = Decimal.default = Decimal.Decimal = Decimal`,
      resolveDir: root,
      loader: 'js',
    }))

    // KaTeX's CSS lists woff2, woff and ttf for each face; browsers that run
    // Obsidian read woff2, so only it is kept (and inlined), and the four
    // families the app never asks for have no face at all.
    b.onLoad({ filter: /katex(\.min)?\.css$/ }, async (args) => ({
      contents: trimKatexCss(await readFile(args.path, 'utf8')),
      loader: 'css',
    }))
  },
}

/** A guide's text as this build carries it: less the section of a feature whose switch is off (section 12a, Releases). */
const guideText = async (path) => guideAsBuilt(await readFile(path, 'utf8'), featuresOn(process.env, true))

/**
 * `docs/math-guide.md?guide`: the Math guide, turned into elements at build
 * time, as `vite.config.ts` does for the web (docs/spec-v1.md section 8).
 */
const mathGuide = {
  name: 'excalimathpad-math-guide',
  setup(b) {
    b.onResolve({ filter: /\.md\?guide$/ }, (args) => ({
      path: resolve(args.resolveDir, args.path.slice(0, -GUIDE_QUERY.length)),
      namespace: 'math-guide',
    }))
    b.onLoad({ filter: /.*/, namespace: 'math-guide' }, async (args) => ({
      contents: guideModule(await guideText(args.path)),
      loader: 'js',
      watchFiles: [args.path],
    }))
    // `?text`: the guide's own text, for the Math assistant's model (section 14, 0.7.0).
    b.onResolve({ filter: /\.md\?text$/ }, (args) => ({
      path: resolve(args.resolveDir, args.path.slice(0, -GUIDE_TEXT_QUERY.length)),
      namespace: 'math-guide-text',
    }))
    b.onLoad({ filter: /.*/, namespace: 'math-guide-text' }, async (args) => ({
      contents: guideTextModule(await guideText(args.path)),
      loader: 'js',
      watchFiles: [args.path],
    }))
  },
}

/**
 * The cascade layer the app's and Excalidraw's CSS sit in, in the plugin
 * (docs/spec-v1.md section 12a, The view is confined to itself).
 */
export const APP_LAYER = 'excalimathpad'

/** Excalidraw's run-time font paths: data URLs, except Xiaolai, which is `local:`. */
async function inlineFonts(code) {
  const paths = [...new Set(code.match(/\.\/fonts\/[^"'`]+?\.woff2/g) ?? [])]
  let inlined = 0
  for (const path of paths) {
    const replacement = path.startsWith('./fonts/Xiaolai/')
      ? 'local:Xiaolai'
      : `data:font/woff2;base64,${(await readFile(join(excalidrawDist, path))).toString('base64')}`
    if (!replacement.startsWith('local:')) inlined++
    code = code.replaceAll(`"${path}"`, `"${replacement}"`).replaceAll(`'${path}'`, `'${replacement}'`)
  }
  return { code, inlined, local: paths.length - inlined }
}

export async function buildPlugin({ outDir = out, log = console.log } = {}) {
  await rm(outDir, { recursive: true, force: true })
  await mkdir(outDir, { recursive: true })
  for (const name of Object.keys(TALLY)) TALLY[name] = 0
  localesKept.clear()
  const result = await build({
    absWorkingDir: root,
    entryPoints: ['plugin/main.ts'],
    outfile: join(outDir, 'main.js'),
    bundle: true,
    format: 'cjs',
    platform: 'browser',
    target: ['es2022'],
    splitting: false,
    minify: true,
    // Letters such as ã as they are, not as \xE3 (0.17.0): Obsidian reads main.js as UTF-8.
    charset: 'utf8',
    conditions: ['production'],
    external: ['obsidian'],
    tsconfig: 'tsconfig.plugin.json',
    jsx: 'automatic',
    legalComments: 'eof',
    loader: { '.woff2': 'dataurl', '.woff': 'dataurl', '.ttf': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl' },
    define: {
      'process.env.NODE_ENV': '"production"',
      'import.meta.env.DEV': 'false',
      'import.meta.env.PROD': 'true',
      'import.meta.env.MODE': '"production"',
      // Section 12, Hosted build: the plugin's stamp is its version.
      __BUILD_STAMP__: JSON.stringify(pkg.version),
      // Section 4, Unexpected failures: Copy details names the version.
      __APP_VERSION__: JSON.stringify(pkg.version),
      // Section 12a, Releases: every plugin build is a release build, so an unfinished feature is off (#413).
      ...featureDefines(process.env, true),
    },
    plugins: [mathGuide, trims],
    metafile: true,
    logLevel: 'warning',
  })

  const missed = Object.keys(TALLY).filter((name) => TALLY[name] === 0)
  if (missed.length) {
    throw new Error(
      `The plugin build found nothing to trim or rewrite for: ${missed.join('; ')}. ` +
        "Excalidraw's or math.js's text has moved; redo the rule against it (esbuild.plugin.mjs).",
    )
  }
  for (const locale of KEPT_LOCALES.filter((locale) => locale !== 'en' && !localesKept.has(locale))) {
    throw new Error(`Excalidraw's ${locale} locale wasn't found: ☰ → Language would show English (section 12a, Trims)`)
  }

  const mainPath = join(outDir, 'main.js')
  const fonts = await inlineFonts(await readFile(mainPath, 'utf8'))
  if (!fonts.inlined || !fonts.local) {
    throw new Error(`The plugin build inlined ${fonts.inlined} fonts and made ${fonts.local} paths local: both must be found`)
  }
  await writeFile(mainPath, fonts.code)

  // esbuild writes the CSS the JS imports beside it as main.css: that, in the
  // app's cascade layer, and the view's own rules are the one styles.css.
  // `plugin/styles.css`'s guard sends every property inside the view back to
  // this layer, past Obsidian's global rules for buttons, inputs and the rest.
  const cssPath = join(outDir, 'main.css')
  const app = (await readFile(cssPath, 'utf8')).replace(/^@charset "UTF-8";\s*/, '')
  const css = `@charset "UTF-8";\n@layer ${APP_LAYER} {\n${app}\n}\n${await readFile(join(root, 'plugin/styles.css'), 'utf8')}`
  await writeFile(join(outDir, 'styles.css'), css)
  await rm(cssPath)
  await copyFile(join(root, 'manifest.json'), join(outDir, 'manifest.json'))

  log(`dist-plugin/: main.js with ${fonts.inlined} fonts inlined and ${fonts.local} paths local:`)
  log(Object.entries(TALLY).map(([name, count]) => `  ${String(count).padStart(3)} × ${name}`).join('\n'))
  return result
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await buildPlugin()
}
