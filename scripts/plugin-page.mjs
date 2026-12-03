// What the Playwright runs share (`*-run.mjs`): the built plugin with the fake
// `obsidian` (plugin/test/obsidian.ts) on a page of their own, and the built
// web app, served from one local server. Each run writes its own page.

import { build } from 'esbuild'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = join(dirname(fileURLToPath(import.meta.url)), '..')
/** The built plugin: `main.js`, `styles.css` and `manifest.json`. */
export const dist = join(root, 'dist-plugin')
/** The built web app. */
export const web = join(root, 'dist')

export const { chromium } = createRequire(import.meta.url)('playwright')

/**
 * A page's script, before `main.js` loads: `require('obsidian')` in the bundle
 * gets the fake, and any other module it asks for fails the run.
 */
export const REQUIRE_SHIM = `var module = { exports: {} }, exports = module.exports
  window.require = (name) => {
    if (name === 'obsidian') return FakeObsidian
    throw new Error('main.js required ' + name)
  }`

/** The fake `obsidian`, bundled for the browser as the global `FakeObsidian`. */
async function buildFake() {
  const fake = await build({
    absWorkingDir: root,
    entryPoints: ['plugin/test/obsidian.ts'],
    bundle: true,
    format: 'iife',
    globalName: 'FakeObsidian',
    write: false,
    target: ['es2022'],
  })
  return fake.outputFiles[0].text
}

const TYPES = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
}

/**
 * Serves a run on a free local port, and gives its origin. A path is answered,
 * in order, by `pages` (the run's own HTML, by path), by `route` (anything
 * else of the run's own; undefined passes it on), then the fake at
 * `<pluginAt>/fake-obsidian.js`, the built plugin's three files under
 * `pluginAt`, and the built web app under `webAt`, with `index.html` for its
 * root. Anything else is a 404.
 */
export async function serve({ pages = {}, route = () => undefined, pluginAt = '', webAt = '/web/' } = {}) {
  const fake = await buildFake()
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname)
    try {
      let body = pages[path] ?? (await route(path))
      if (body !== undefined) {
        // Answered by the run itself.
      } else if (path === `${pluginAt}/fake-obsidian.js`) body = fake
      else if (['main.js', 'styles.css', 'manifest.json'].some((file) => path === `${pluginAt}/${file}`)) {
        body = await readFile(join(dist, path.slice(pluginAt.length + 1)))
      } else if (path.startsWith(webAt)) {
        const file = normalize(path.slice(webAt.length) || 'index.html')
        if (file.startsWith('..')) throw new Error('not found')
        body = await readFile(join(web, file))
      } else throw new Error('not found')
      response.writeHead(200, { 'content-type': TYPES[extname(path) || '.html'] ?? 'application/octet-stream' })
      response.end(body)
    } catch {
      response.writeHead(404)
      response.end()
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return { server, origin: `http://127.0.0.1:${server.address().port}` }
}
