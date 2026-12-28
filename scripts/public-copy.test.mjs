import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { FILES } from './audit-plugin.mjs'
import { personalMentions, publicFiles, writePublicCopy } from './public-copy.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const files = publicFiles()

describe('the public copy (docs/spec-v1.md section 12a, Releases)', () => {
  it('names the maintainer nowhere', () => {
    expect(personalMentions(files)).toEqual([])
  })

  it('finds a name, an account and a mail address, in a text, a binary and a path', () => {
    const texts = {
      'a.ts': 'x\n// Matheus chose it',
      'b.md': 'https://github.com/matheus-sancha/x',
      'c.png': Buffer.from([0x89, 0xff, ...Buffer.from('some.one@gmail.com')]),
      'matheus.txt': '',
      'd.ts': 'nothing here',
    }
    expect(personalMentions(Object.keys(texts), (path) => Buffer.from(texts[path]))).toEqual([
      'a.ts:2',
      'b.md:1',
      'c.png:1',
      'matheus.txt',
    ])
  })

  it('leaves out the spec, the history, the ADRs and the notes', () => {
    const kept = ['CLAUDE.md', 'CONTEXT.md', 'CONTRIBUTING.md', 'docs/spec-v1.md', 'docs/spec-history.md', 'docs/lessons.md']
    expect(files.filter((path) => kept.includes(path) || /^docs\/(adr|context)\//.test(path))).toEqual([])
    expect(files).toContain('manifest.json')
    expect(files).toContain('src/main.tsx')
  })

  it('lands every relative link of its documents on a file it holds', () => {
    const broken = files
      .filter((path) => path.endsWith('.md'))
      .flatMap((path) =>
        [...read(path).matchAll(/\]\(([^)\s]+)\)/g)]
          .map((match) => match[1].split('#')[0])
          .filter((href) => href !== '' && !/^[a-z]+:/i.test(href))
          .map((href) => posix.join(posix.dirname(path), href))
          .filter((target) => !files.includes(target))
          .map((target) => `${path}: ${target}`),
      )
    expect(broken).toEqual([])
  })

  it('replaces what a clone holds and keeps its history', () => {
    const dir = mkdtempSync(join(tmpdir(), 'public-copy-'))
    expect(() => writePublicCopy(dir)).toThrow(/isn't a clone/)
    execFileSync('git', ['init', '-q', dir])
    mkdirSync(join(dir, 'old'))
    writeFileSync(join(dir, 'old/gone.txt'), 'gone')
    writePublicCopy(dir)
    expect(existsSync(join(dir, 'old'))).toBe(false)
    expect(existsSync(join(dir, '.git/HEAD'))).toBe(true)
    expect(readFileSync(join(dir, 'manifest.json'), 'utf8')).toBe(read('manifest.json'))
  })

  it("drafts the public release with the audit's three files, from a pushed tag, and never publishes it", () => {
    const workflow = read('.github/workflows/public-release.yml')
    const attached = [...workflow.matchAll(/dist-plugin\/([\w.]+)/g)].map((match) => match[1])
    expect(attached.sort()).toEqual([...FILES].sort())
    expect(workflow).toMatch(/^ {2}push:\n {4}tags:/m)
    expect(workflow).toMatch(/gh release create "\$VERSION"[\s\S]*--draft/)
  })
})
