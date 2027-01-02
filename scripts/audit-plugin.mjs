// The bundle audit (docs/spec-v1.md section 12a, Data protection): what an
// install delivers is exactly `dist-plugin/`, nothing in it reaches the
// network or storage outside the vault, and no file outgrows its budget.
// Blocks every pull request through `npm run check`, and Release (#138).
//
// Run: `node scripts/audit-plugin.mjs [dir]` (`npm run audit:plugin`).
// `auditPlugin` is the same check for tests, which feed it bad bundles.

import { readdir, readFile, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PROVIDERS } from '../src/assistant/providers.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/** The three files an install delivers, and nothing else. */
export const FILES = ['main.js', 'manifest.json', 'styles.css']

/** Obsidian Sync Standard's per-file cap. */
export const MAX_BYTES = 5_000_000

/**
 * Each file's budget. For 1.0.0 (#564) both are set from the last beta's build
 * (0.17.0: main.js 4,995,747, styles.css 655,995): its size plus 5%, rounded up
 * to the next 1,000 bytes, and never above the cap (`MAX_BYTES`). main.js plus 5%
 * is 5,245,535, so its budget is the cap itself, 4,253 bytes above the build, and
 * a main.js over it is reported against the cap.
 *
 * How they got here: first set by #203's rule (main.js 3,403,718, styles.css
 * 555,370), and raised on `main` by the Math assistant, the Formulas tab, the Portuguese
 * Math guide and 0.7.0's release (#310 to #314, #373, #296: main.js
 * 3,705,000). Set again by the Excalidraw upgrade (#269), from its build on
 * the canary 0.18.0-9fbeaed with CodeMirror trimmed, before `main` was merged
 * in: main.js 3,904,270, styles.css 605,789. Set again by the merge (#273),
 * from the canary's build with `main` merged in at 0.7.1: main.js 4,224,654,
 * styles.css 619,068. Set again by the symbols release (0.11.0, #409), from its build: main.js
 * 4,729,215, budget 4,752,000.
 * Raise one only on purpose, in a commit that says what was added.
 */
export const BUDGET = {
  // Each feature's raise before 1.0.0, newest first.
  // What a sheet keeps and Links on the sheet (0.17.0) take main.js from 4,985,311 to 4,995,747, 10,436
  // more: the checks at each way in, the three messages and the Math guide's lines, in both languages.
  // The build plus a small margin: 4,996,000, 4,000 bytes under the cap. styles.css is unchanged.
  // Right results and safe work in two windows (0.17.0, #571) take main.js from 4,978,345 to
  // 4,985,311, 6,966 more. The temperature rules, a formula's values at its own line, the root check,
  // the messages and the guides in both languages add 25,167, which is over the cap (5,003,512).
  // `charset: 'utf8'` (`esbuild.plugin.mjs`) takes 18,201 off: letters such as ã as they are, not as
  // \xE3. The build plus a small margin: 4,986,000, 14,000 bytes under the cap. styles.css is unchanged.
  // The style panel's buttons (0.16.0) take main.js from 4,975,523 (with the opening page) to
  // 4,978,340, 2,817 more: the palette, Duplicate and Delete, and their words. The build plus 5% of
  // the growth, rounded up: 4,979,000, which leaves 21,000 bytes under the cap. styles.css goes from
  // 654,922 to 655,995: 657,000.
  // The opening page's hints (0.16.0) take main.js from 4,973,742 to 4,975,523, 1,781 more: the
  // quill, Open's icon and the hints' words in both languages. The build plus 5% of the growth,
  // rounded up, stays 4,976,000; styles.css is 654,922, inside 655,000.
  // Excalidraw's build of 2026-12-17 (0.16.0, 0.18.0-6917251) takes main.js from 4,942,165 (0.15.0,
  // #555) to 4,973,742, 31,577 more: Excalidraw's pie slices, the new right-click menu, PNGs drawn in
  // tiles and its collaboration code, and the web's command palette, whose entries the plugin carries
  // unused, less 36,098 for nerdamer sharing math.js's decimal.js. The build plus 5% of the growth,
  // rounded up: 4,976,000, which leaves 24,000 bytes under the cap. styles.css is 654,265.
  // The phone chat's one measured raise (0.15.0, #555), replacing both interim steps (#553's 4,939,000
  // and #554's 4,942,000): with its switch gone, the release build takes main.js from 4,936,374
  // (after #543) to 4,942,165, 5,791 more: the keyboard's top (#552, 441), the taller sheet, the tab
  // row that scrolls and the list that follows its newest message (#553, 1,297), Return, the growing
  // field and the device's words (#554, 3,082), and the two Math guides' lines, less the switch
  // (#555, 971). The build plus 5% of the growth, rounded up: 4,943,000, which leaves 57,000 bytes
  // under the cap. styles.css is 632,059.
  // The labels that drifted (with 0.15.0, #543) take main.js from 4,933,642 (0.14.1) to 4,936,374,
  // 2,732 more: the rows after the listing and the instructions' sentence. The build plus 5% of the
  // growth, rounded up: 4,937,000, which leaves 63,000 bytes under the cap for the phone chat.
  // An area for Export's picture (0.14.1, #546) takes main.js from 4,929,503 (0.14.0) to 4,933,642,
  // 4,139 more: the picker, its words and the two Math guides' lines. The build plus 5% of the
  // growth, rounded up: 4,934,000, which leaves 66,000 bytes under the cap for the phone chat.
  // styles.css is 631,058.
  // Export's one measured raise (0.14.0, #491), replacing both interim steps (#489's 4,925,000 and
  // #490's 4,930,000): with its switch gone, the release build takes main.js from 4,913,512 (main
  // before #488, 0.13.0) to 4,929,503, 15,991 more: the picture (#488, 6,124), the chooser and Copy
  // (#489, 5,241), Save… with its vault port and words (#490, 1,085), and the Math guide's Export
  // lines in both languages, carried twice, and the picture's font loading (#491, 3,466 and 577),
  // less the Print… fallbacks and their words that went (#491, 502).
  // The build plus 5% of the growth, rounded
  // up: 4,931,000, which leaves 69,000 bytes under the cap for the phone chat. styles.css is 629,131.
  // Before it, the formula library's measured raise (0.12.0, #394) set 4,921,000 from its build,
  // 4,911,374.
  'main.js': MAX_BYTES,
  'styles.css': 689_000,
}

/**
 * Text that must not appear in any delivered file, and why. `localStorage` is
 * matched in any letter case (0.7.0), so Obsidian's `saveLocalStorage` and
 * `loadLocalStorage` are caught too: the Math assistant's setup is kept in the
 * secret storage and nowhere else. A name in the allowlist's `text` is taken
 * out before the count: it holds one of these words and is no use of it.
 */
export const FORBIDDEN = [
  ['./fonts/', 'a font path Excalidraw would fetch: every font is a data: URL or local:'],
  ['esm.sh', "Excalidraw's CDN fallback"],
  ['AIza', "a Google API key (excalidraw.com's Firebase config)"],
  ['indexedDB', 'browser storage outside the vault'],
  [/localstorage/gi, 'browser storage outside the vault'],
  ['new Function', 'code built from text at run time'],
]

const CREATE_ELEMENT = /createElement\(\s*["'`](style|link)["'`]\s*\)/g
// A host starts with a letter or a digit: the setup card's own words, "must start with https://.", name none.
const URL = /\bhttps?:\/\/([a-z0-9][a-z0-9.-]*)/gi
/** How far either side of a createElement to look for its library's mark. */
const MARK_WINDOW = 400

/** The hosts of the built-in providers' addresses (`src/assistant/providers.ts`). */
export const PROVIDER_HOSTS = PROVIDERS.map(({ address }) => new globalThis.URL(address).host)

/** The allowlist's `reached` hosts (0.7.0), its comment left out. */
export const reachedHosts = (allowlist) => Object.keys(allowlist.reached ?? {}).filter((key) => !key.startsWith('$'))

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Returns the problems found (empty when the bundle passes) and each file's
 * size. `files` maps a name to its text; `allowlist` is plugin-allowlist.json;
 * `providerHosts` the hosts of the built-in providers' addresses.
 */
export function auditBundle({ files, sizes, packageVersion, allowlist, providerHosts = PROVIDER_HOSTS }) {
  const problems = []
  // 0.7.0: `reached` is exactly the built-in providers' hosts, in either direction.
  const reached = reachedHosts(allowlist)
  for (const host of reached.filter((host) => !providerHosts.includes(host)).sort()) {
    problems.push(`plugin-allowlist.json's reached list names ${host}, which no built-in provider's address in src/assistant/ has`)
  }
  for (const host of providerHosts.filter((host) => !reached.includes(host)).sort()) {
    problems.push(`a built-in provider's address in src/assistant/ has ${host}, which plugin-allowlist.json's reached list doesn't name`)
  }
  const names = Object.keys(files).sort()
  if (names.join() !== [...FILES].sort().join()) {
    problems.push(`dist-plugin/ must hold exactly ${FILES.join(', ')}; it holds ${names.join(', ') || 'nothing'}`)
  }
  for (const [name, size] of Object.entries(sizes)) {
    const count = (bytes) => bytes.toLocaleString('en')
    if (size > MAX_BYTES) problems.push(`${name} is ${count(size)} bytes, over ${count(MAX_BYTES)}`)
    else if (Object.hasOwn(BUDGET, name) && size > BUDGET[name]) {
      problems.push(
        `${name} is ${count(size)} bytes, over its budget of ${count(BUDGET[name])}. ` +
          'If the growth is meant, raise BUDGET and say why.',
      )
    }
  }

  let version = null
  try {
    version = JSON.parse(files['manifest.json'] ?? 'null')?.version ?? null
  } catch {
    problems.push("manifest.json doesn't parse")
  }
  if (version !== packageVersion) {
    problems.push(`manifest.json's version ${version} isn't package.json's ${packageVersion}`)
  }

  const allowedText = Object.keys(allowlist.text ?? {}).filter((key) => !key.startsWith('$'))
  for (const [name, text] of Object.entries(files)) {
    if (name === 'manifest.json') continue
    const counted = allowedText.reduce((rest, allowed) => rest.replaceAll(allowed, ''), text)
    for (const [needle, why] of FORBIDDEN) {
      if (typeof needle === 'string') {
        const count = counted.split(needle).length - 1
        if (count > 0) problems.push(`${name}: ${count} × "${needle}" (${why})`)
        continue
      }
      // Each spelling found, as the file writes it.
      const found = new Map()
      for (const [spelling] of counted.matchAll(needle)) found.set(spelling, (found.get(spelling) ?? 0) + 1)
      for (const [spelling, count] of found) problems.push(`${name}: ${count} × "${spelling}" (${why})`)
    }
    for (const match of text.matchAll(CREATE_ELEMENT)) {
      const near = text.slice(Math.max(0, match.index - MARK_WINDOW), match.index + MARK_WINDOW)
      const known = Object.keys(allowlist.elementCreation).filter((key) => !key.startsWith('$'))
      if (!known.some((mark) => near.includes(mark))) {
        problems.push(`${name}: creates a <${match[1]}> element outside the known library sites, at ${match.index}`)
      }
    }
    // 0.7.0: only the provider's constant names a reached host's address, so a second
    // `https://` to it is a request the constant doesn't make.
    for (const host of reached) {
      const count = [...text.matchAll(new RegExp(`https?://${escape(host)}(?![a-z0-9.-])`, 'gi'))].length
      if (count > 1) problems.push(`${name}: names https://${host} ${count} times; only its provider's constant may name it, once`)
    }
    const hosts = new Set([...text.matchAll(URL)].map((match) => match[1].toLowerCase()))
    for (const host of [...hosts].sort()) {
      // `reached` (0.7.0): the built-in providers' hosts, which the Math assistant reaches on a press.
      if (!Object.hasOwn(allowlist.hosts, host) && !Object.hasOwn(allowlist.reached ?? {}, host)) problems.push(`${name}: names https://${host}, which isn't in the allowlist`)
    }
  }
  return problems
}

/** Reads `dir` and audits it. */
export async function auditPlugin(dir = join(root, 'dist-plugin')) {
  const files = {}
  const sizes = {}
  for (const name of await readdir(dir).catch(() => [])) {
    const path = join(dir, name)
    if (!(await stat(path)).isFile()) {
      files[`${name}/`] = ''
      continue
    }
    files[name] = await readFile(path, 'utf8')
    sizes[name] = (await stat(path)).size
  }
  const packageVersion = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')).version
  const allowlist = JSON.parse(await readFile(join(root, 'scripts/plugin-allowlist.json'), 'utf8'))
  return { problems: auditBundle({ files, sizes, packageVersion, allowlist }), sizes }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { problems, sizes } = await auditPlugin(process.argv[2])
  for (const name of FILES) {
    if (!(name in sizes)) continue
    const budget = name in BUDGET ? ` (budget ${BUDGET[name].toLocaleString('en')})` : ''
    console.log(`${name.padEnd(14)} ${sizes[name].toLocaleString('en').padStart(11)} bytes${budget}`)
  }
  if (problems.length) {
    console.error(`\nBundle audit failed (docs/spec-v1.md section 12a, Data protection):`)
    for (const problem of problems) console.error(`  - ${problem}`)
    process.exit(1)
  }
  const reached = `The only hosts reached are ${new Intl.ListFormat('en').format(PROVIDER_HOSTS)}, the Math assistant's built-in providers, on a press; every other host is named, never reached.`
  console.log('Bundle audit passed: three files, each under 5,000,000 bytes and within its budget. ' + reached)
}
