// The public copy (docs/spec-v1.md section 12a, Releases): the files that go to
// the organization's repository, and the check that none of them names the
// maintainer's personal account.
//
// Run: `node scripts/public-copy.mjs <dir>`, where <dir> is a clone of the
// public repository. Everything in it but `.git` is replaced.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * What is public: a path ending in `/` is a folder with all it holds. A list of
 * what goes, not of what stays, so a new file is private until it is named here.
 */
const PUBLIC = [
  'src/',
  'plugin/',
  'public/',
  'scripts/',
  'docs/acceptance/',
  'docs/math-guide.md',
  'docs/math-guide.pt-BR.md',
  // The sheet `scripts/print-run.mjs` prints.
  'docs/research/export-png-probe/Export probe test.excalimathpad.txt',
  '.github/assets/',
  '.github/ISSUE_TEMPLATE/bug.yml',
  '.github/ISSUE_TEMPLATE/config.yml',
  '.github/ISSUE_TEMPLATE/idea.yml',
  '.github/workflows/public-release.yml',
  '.gitattributes',
  '.gitignore',
  '.npmrc',
  '.oxlintrc.json',
  'CODE_OF_CONDUCT.md',
  'LICENSE',
  'README.md',
  'SECURITY.md',
  'buildStamp.test.ts',
  'buildStamp.ts',
  'esbuild.plugin.mjs',
  'eslint.config.mjs',
  'featureSwitches.test.ts',
  'featureSwitches.ts',
  'index.html',
  'manifest.json',
  'package-lock.json',
  'package.json',
  'tsconfig.app.json',
  'tsconfig.json',
  'tsconfig.node.json',
  'tsconfig.plugin.json',
  'versions.json',
  'vite.config.ts',
  'vitest.probe.config.ts',
]

/** Inside a public folder, but about files that aren't public. */
const PRIVATE = [
  'scripts/docs.test.mjs',
  'scripts/public-copy.mjs',
  'scripts/public-copy.test.mjs',
  'scripts/release.test.mjs',
  // Tests that read the spec or the Release button, which stay here.
  'scripts/release-models.test.mjs',
  'src/assistant/instructions.test.ts',
  'src/assistant/repair.test.ts',
]

/** The tracked files that are public, as paths from the root. */
export function publicFiles() {
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean)
  const missing = PUBLIC.filter((entry) => !tracked.some((path) => matches(path, entry)))
  if (missing.length > 0) throw new Error(`The public copy names files that aren't tracked: ${missing.join(', ')}`)
  return tracked.filter((path) => PUBLIC.some((entry) => matches(path, entry)) && !PRIVATE.includes(path))
}

const matches = (path, entry) => (entry.endsWith('/') ? path.startsWith(entry) : path === entry)

/** The maintainer's name or account, or a personal mail address. */
const PERSONAL = /matheus|sancha|[\w.+-]+@(?:gmail|hotmail|outlook|icloud)\.com/i

/** Each `path` or `path:line` that names the maintainer, in the file's name or its bytes. */
export function personalMentions(files, read = (path) => readFileSync(join(root, path))) {
  return files.flatMap((path) => {
    const lines = read(path).toString('latin1').split('\n')
    const inside = lines.flatMap((line, i) => (PERSONAL.test(line) ? [`${path}:${i + 1}`] : []))
    return PERSONAL.test(path) ? [path, ...inside] : inside
  })
}

/** Replaces what `dir` holds, `.git` aside, with the public files. */
export function writePublicCopy(dir) {
  if (!existsSync(join(dir, '.git'))) throw new Error(`${dir} isn't a clone: nothing was changed.`)
  if (resolve(dir) === resolve(root)) throw new Error('The public copy is never written over this repository.')
  const files = publicFiles()
  const mentions = personalMentions(files)
  if (mentions.length > 0) {
    throw new Error(`These lines name the maintainer, so nothing was copied:\n  ${mentions.join('\n  ')}`)
  }
  for (const name of readdirSync(dir)) {
    if (name !== '.git') rmSync(join(dir, name), { recursive: true })
  }
  for (const path of files) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    cpSync(join(root, path), join(dir, path))
  }
  return files
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2]
  if (!dir) throw new Error('Usage: node scripts/public-copy.mjs <clone of the public repository>')
  console.log(`Public copy written: ${writePublicCopy(dir).length} files, none naming the maintainer.`)
}
