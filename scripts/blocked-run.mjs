// The network-blocked run (docs/spec-v1.md section 12a, Data protection): the
// built `dist-plugin/main.js` loads in headless Chromium against the fake
// `obsidian` (plugin/test/obsidian.ts), with every non-local request blocked
// and logged, and opens the pump sheet: math, a table, a plot, an image and
// CJK text. It reads the ☰ stamp (the version) and opens ☰ → Math guide. It
// fails on any attempted request, any page error, a stamp that isn't the
// manifest's version, a guide that doesn't open, and any <style> or <link>
// the bundle adds at run time, and on any KaTeX class drawn in a family the
// bundle has no font for (section 14, M4e, Lighter plugin: four are dropped).
//
// Run: `node scripts/blocked-run.mjs` (`npm run test:blocked`), after
// `npm run build`. `--probe-request` makes the page try one request
// and `--probe-style` add a <style>, and `--probe-font` draws a KaTeX class
// whose font was dropped, to show the run fails on each (the deliberate
// failing cases). `--screenshot
// <file>` saves what the run saw.
//
// It then chooses ☰ → Language → Português (section 8, Language, 0.5.0) and
// checks, in Portuguese, that the texts came from the bundle with no request,
// that the choice is in `data.json`, and that what the app finds in
// Excalidraw's DOM (More tools' Math items, the image tool, the plugin's
// hidden items, the reduced properties panel and the canvas hint) it still
// finds: none of it goes by Excalidraw's English text (section 14, 0.5.0).
// From 0.6.0 the app's own ☰ items, More tools' Cálculo items and the canvas
// hint read in Portuguese too, from the text tables in `main.js`.
//
// From 0.7.0 it also opens the Math assistant's tab from More tools, types in
// the setup card (a built-in's key and model, then another provider's, then a
// typed address), saves nothing, and still sees no request: it stays the proof
// of "not set up, no request" (section 12a, Checked on every pull request).
// The secret storage is read and never written.
//
// From 0.14.0 (section 11a) it also runs the "Export…" command and
// presses Copy, then again and presses Save…, and still sees no request: one
// image/png item on the clipboard and Picture copied., then one PNG written by
// `vault.createBinary` at the path the fake's attachment setting gives, and
// its notice (section 12a, Reach: the one new write, nothing listed).
//
// From 0.17.0 (section 7, What a sheet keeps) it also opens a second sheet, in a page of its
// own, that holds a page as an element and a picture that is only an address, and brings the
// same in by a paste, a paste from a web page and a drop: none is drawn or saved, the rest is,
// and still no request.
//
// It then opens sheets with embeds in the built web app (section 12a, Data protection), one after
// the other under one element id, with every site answered by a page of the run's own: each embed
// drawn is a page of another site, never of the app's, and the others show their address.
//
// The page also carries a stand-in for Obsidian's global rules for buttons,
// inputs and selects (plugin/test/obsidian-globals.css), on a dark-theme body:
// the run fails if a Sheet panel row takes any of them (the view's guard in
// plugin/styles.css). `--probe-guard` drops the guard, to show it fails.

import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium, dist, REQUIRE_SHIM, root, serve } from './plugin-page.mjs'

const args = process.argv.slice(2)
const probe = args.includes('--probe-request')
const probeStyle = args.includes('--probe-style')
const probeGuard = args.includes('--probe-guard')
const probeFont = args.includes('--probe-font')
const screenshotAt = args.indexOf('--screenshot')
const screenshot = screenshotAt >= 0 ? args[screenshotAt + 1] : null
const SHEET = 'Calcs/pump-sizing.excalimathpad'

const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="/obsidian-globals.css">
<link rel="stylesheet" href="/styles.css">
<style>html,body{margin:0;height:100%}.workspace,.workspace-leaf,.workspace-leaf-content{height:100%}
.view-content{height:100%;padding:16px;box-sizing:border-box}</style>
</head><body class="theme-dark">
<script src="/fake-obsidian.js"></script>
<script>
  // Everything the bundle adds to the document from here on.
  window.__added = []
  new MutationObserver((records) => {
    for (const record of records) for (const node of record.addedNodes) {
      if (node.nodeName === 'STYLE' || node.nodeName === 'LINK') window.__added.push(node.outerHTML.slice(0, 200))
    }
  }).observe(document, { childList: true, subtree: true })
  ${REQUIRE_SHIM}
</script>
<script src="/main.js"></script>
<script>
  window.__open = async (sheet, manifest) => {
    const app = new FakeObsidian.App()
    app.vault.add(${JSON.stringify(SHEET)}, sheet)
    const Plugin = module.exports.default
    const plugin = new Plugin(app, manifest)
    await plugin.onload()
    const leaf = app.workspace.getLeaf()
    await leaf.openFile(new FakeObsidian.TFile(${JSON.stringify(SHEET)}))
    window.__app = app
    window.__plugin = plugin
    window.__view = leaf.view
    return leaf.view.getViewType()
  }
</script>
</body></html>`

const { server, origin } = await serve({
  pages: { '/': page },
  route: async (path) => {
    if (path === '/obsidian-globals.css') return readFile(join(root, 'plugin/test/obsidian-globals.css'))
    if (path === '/styles.css' && probeGuard) return (await readFile(join(dist, path), 'utf8')).replace(/all: revert-layer;/, '')
  },
})

const browser = await chromium.launch()
const failures = []
const blocked = []
try {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
  // Every request that isn't to this page's own server is blocked and logged.
  await context.route('**/*', (route) => {
    const url = route.request().url()
    if (url.startsWith(`${origin}/`)) return route.continue()
    blocked.push(url)
    return route.abort('blockedbyclient')
  })
  context.on('websocket', (socket) => blocked.push(socket.url()))
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin })
  const newTab = async () => {
    const page = await context.newPage()
    page.on('pageerror', (error) => failures.push(`page error: ${error.message}`))
    page.on('console', (message) => {
      if (message.type() === 'error') failures.push(`console error: ${message.text()}`)
    })
    await page.goto(`${origin}/`)
    return page
  }
  const tab = await newTab()

  const sheet = await readFile(join(root, 'plugin/test/pump-sizing.excalimathpad'), 'utf8')
  const manifest = JSON.parse(await readFile(join(dist, 'manifest.json'), 'utf8'))
  const viewType = await tab.evaluate(([text, m]) => window.__open(text, m), [sheet, manifest])
  if (probe) await tab.evaluate(() => fetch('https://example.com/probe').catch(() => {}))
  if (probeStyle) await tab.evaluate(() => document.head.append(document.createElement('style')))

  // The sheet as the web app shows it: typeset, with results, the table and the plot.
  await tab.waitForFunction(() => document.querySelectorAll('.math-element .katex').length > 20, null, { timeout: 30_000 })
  await tab.waitForFunction(
    () => [...document.querySelectorAll('.math-element__result')].some((cell) => cell.dataset.text === '18.81 L / s'),
    null,
    { timeout: 30_000 },
  )
  await tab.waitForSelector('.math-element__plot svg', { timeout: 30_000 })
  if (probeFont) {
    await tab.evaluate(() => {
      const math = document.querySelector('.math-element .katex')
      math.insertAdjacentHTML('beforeend', '<span class="mathcal">L</span>')
    })
  }
  await tab.evaluate(() => document.fonts.ready)
  // Every family KaTeX draws the sheet in has its font in the bundle: one
  // without would show in a fallback font, with no error and no request.
  const unfonted = await tab.evaluate(() => {
    const faces = new Set([...document.fonts].map((face) => face.family.replaceAll('"', '')))
    const drawn = [...document.querySelectorAll('.katex, .katex *')]
      .filter((element) => element.childElementCount === 0 && element.textContent.trim() !== '')
      .map((element) => getComputedStyle(element).fontFamily.split(',')[0].replaceAll('"', '').trim())
    return [...new Set(drawn)].filter((family) => family.startsWith('KaTeX_') && !faces.has(family)).sort()
  })
  for (const family of unfonted) failures.push(`KaTeX draws in ${family}, which has no font in styles.css`)
  // Excalidraw draws the image on its static canvas: the fixture's gradient
  // (red 30, green and blue above 100) has to be in its pixels.
  await tab.waitForFunction(
    () => {
      const canvas = document.querySelector('canvas.excalidraw__canvas.static')
      const data = canvas?.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data
      if (!data) return false
      let found = 0
      for (let i = 0; i < data.length; i += 16) {
        if (Math.abs(data[i] - 30) < 6 && data[i + 1] > 110 && data[i + 2] > 110 && data[i + 3] > 250) found++
      }
      return found > 200
    },
    null,
    { timeout: 30_000 },
  )
  // The CJK text is on the canvas in the scene, and no font file was asked for it.
  const report = await tab.evaluate(() => ({
    fonts: [...document.fonts].filter((face) => face.status === 'loaded').map((face) => face.family.replaceAll('"', '')),
    tables: document.querySelectorAll('.math-element__table, [class*="table"]').length,
    added: window.__added,
  }))
  // Obsidian's global control rules stay out of the view: a Sheet panel row is
  // the app's transparent grid, not Obsidian's 30 px dark button.
  const row = await tab.evaluate(() => {
    const element = document.querySelector('.sheet-panel__row')
    if (!element) return null
    const style = getComputedStyle(element)
    return { display: style.display, background: style.backgroundColor, shadow: style.boxShadow, height: style.height }
  })
  if (!row) failures.push("the Sheet panel's Variables rows didn't show")
  else if (row.display !== 'grid' || row.background !== 'rgba(0, 0, 0, 0)' || row.shadow !== 'none' || row.height === '30px') {
    failures.push(`Obsidian's global CSS reached the view: a panel row is ${JSON.stringify(row)}`)
  }
  // The plugin's stamp (section 12, Hosted build): the ☰ menu's last line is
  // the version, the number Obsidian's plugin list shows, not a commit.
  await tab.click('[data-testid="main-menu-trigger"]')
  const stamp = await tab
    .waitForSelector('[data-testid="build-stamp"]', { timeout: 10_000 })
    .then((element) => element.textContent())
    .catch(() => null)
  if (stamp?.trim() !== manifest.version) failures.push(`the ☰ stamp reads ${JSON.stringify(stamp)}, not the version ${manifest.version}`)
  // ☰ → Math guide (section 8, Math guide): the guide opens from the bundle,
  // inside the view, with its sections listed, and asks for nothing: 20, Formulas with symbols
  // among them since 0.11.0 and the Formulas tab since 0.12.0.
  const guideSections = 20
  await tab.click('[data-testid="math-guide-item"]')
  const guide = await tab
    .waitForSelector('.view-content .math-guide [role="dialog"]', { timeout: 10_000 })
    .then((dialog) => dialog.evaluate((box) => ({
      contents: box.querySelectorAll('.math-guide__body ol:first-of-type a').length,
      sections: box.querySelectorAll('.math-guide__body h2').length,
    })))
    .catch(() => null)
  if (!guide) failures.push("☰ → Math guide didn't open the guide inside the view")
  else if (guide.contents !== guideSections || guide.sections !== guideSections + 1) failures.push(`the Math guide shows ${JSON.stringify(guide)}, not its ${guideSections} sections and Contents`)
  await tab.keyboard.press('Escape')
  if (await tab.$('.math-guide')) failures.push("Esc didn't close the Math guide")
  await notSetUp(tab)
  await exportOffline(tab)
  await portuguese(tab, manifest)
  // Let late work (fonts, the plot's chunk, image decoding) try anything it would.
  await tab.waitForTimeout(1500)
  if (screenshot) await tab.screenshot({ path: screenshot })
  await keepsItsOwn(await newTab(), manifest)
  await embedsOfOtherSites()

  for (const node of report.added) failures.push(`added at run time: ${node}`)
  for (const url of blocked) failures.push(`request attempted: ${url}`)
  const faces = [...new Set(report.fonts)].sort()
  console.log(`view: ${viewType}; fonts loaded from data: URLs: ${faces.join(', ')}`)
  for (const face of ['Excalifont', 'Nunito', 'KaTeX_Main']) {
    if (!faces.includes(face)) failures.push(`font ${face} didn't load`)
  }
} catch (error) {
  failures.push(`the run didn't finish: ${error.message.split('\n')[0]}`)
  for (const url of blocked) failures.push(`request attempted: ${url}`)
} finally {
  await browser.close()
  server.close()
}

/**
 * Export…'s Copy and Save… with the network blocked (section 11a, Copy and Save…; section 12a,
 * Reach), in the release build: each through the "Export…" command, each ending in its
 * notice. Copy puts one image/png item on the clipboard; Save… writes one PNG, through
 * `createBinary`, at the path the attachment setting gives (the folder made), and writes nothing
 * else. Any request is in the run's own log.
 */
async function exportOffline(tab) {
  const press = async (button) => {
    await tab.evaluate(() => {
      FakeObsidian.notices.length = 0
      // Export… keeps Print…'s id (section 14, As built #489).
      const command = window.__plugin.commands.find(({ id }) => id === 'print')
      if (!FakeObsidian.runCommand(command)) throw new Error('Export… isn’t offered')
    })
    await tab.waitForSelector('.export-chooser [role="dialog"]', { timeout: 10_000 })
    await tab.click(`[data-testid="${button}"]`)
    await tab.waitForFunction(() => FakeObsidian.notices.length > 0, null, { timeout: 30_000 })
    return tab.evaluate(() => [...FakeObsidian.notices])
  }

  const copied = await press('export-copy')
  const clipboard = await tab.evaluate(async () => (await navigator.clipboard.read()).map((item) => [...item.types]))
  if (copied.join() !== 'Picture copied.' || clipboard.length !== 1 || clipboard[0].join() !== 'image/png') {
    failures.push(`Export…'s Copy, offline: notices ${JSON.stringify(copied)}, clipboard ${JSON.stringify(clipboard)}`)
  }

  const before = await tab.evaluate(() => {
    window.__app.fileManager.attachmentFolder = 'Attachments'
    const vault = window.__app.vault
    return { writes: vault.writes.length, creates: vault.creates.length }
  })
  const saved = await press('export-save')
  const after = await tab.evaluate(() => {
    const vault = window.__app.vault
    return {
      writes: vault.writes.length,
      creates: vault.creates.length,
      binaries: vault.binaryCreates.map(({ path, data }) => ({ path, png: [...new Uint8Array(data, 0, 4)].join() })),
      folders: window.__app.fileManager.madeFolders,
    }
  })
  const path = 'Attachments/pump-sizing.png'
  if (
    saved.join() !== `Saved ${path}` ||
    after.binaries.length !== 1 ||
    after.binaries[0].path !== path ||
    // A PNG's signature: 0x89 'P' 'N' 'G'.
    after.binaries[0].png !== '137,80,78,71' ||
    after.folders.join() !== 'Attachments' ||
    after.writes !== before.writes ||
    after.creates !== before.creates
  ) {
    failures.push(`Export…'s Save…, offline: notices ${JSON.stringify(saved)}, the vault after ${JSON.stringify(after)}`)
  }
}

/**
 * What a sheet keeps (section 7), in the built plugin: a sheet with a page as an element and a
 * picture that is only an address opens, then the same comes in by a paste, by a paste from a
 * web page and by a drop of a drawing under another name. What the tab would save after each
 * holds the rectangles and the text and neither of the two; any request is in the run's own log.
 */
async function keepsItsOwn(tab, manifest) {
  const element = (id, type, x, more = {}) => ({
    id, type, x, y: 0, width: 200, height: 120, angle: 0, strokeColor: '#1e1e1e', backgroundColor: 'transparent',
    fillStyle: 'solid', strokeWidth: 2, strokeStyle: 'solid', roughness: 1, opacity: 100, groupIds: [], frameId: null,
    roundness: null, seed: 1, version: 1, versionNonce: 1, isDeleted: false, boundElements: null, updated: 1, link: null,
    locked: false, ...more,
  })
  const drawing = (from) => ({
    elements: [
      element(`${from}-box`, 'rectangle', 0),
      element(`${from}-page`, 'iframe', 250, {
        customData: { generationData: { status: 'done', html: `<img src="https://example.com/${from}-page.png">` } },
      }),
      element(`${from}-picture`, 'image', 500, { fileId: `${from}-file`, status: 'saved', scale: [1, 1] }),
    ],
    files: { [`${from}-file`]: { id: `${from}-file`, mimeType: 'image/png', dataURL: `https://example.com/${from}.png`, created: 1 } },
  })
  const scene = (from) => JSON.stringify({ type: 'excalidraw', version: 2, appState: {}, ...drawing(from) })
  const check = async (after, expected) => {
    await tab.waitForTimeout(1500)
    const { elements, files } = JSON.parse(await tab.evaluate(() => window.__view.getViewData()))
    const types = elements.map(({ type }) => type).sort().join()
    if (types !== expected) failures.push(`after ${after} the sheet holds ${types}, not ${expected}`)
    if (Object.keys(files ?? {}).length > 0) failures.push(`after ${after} the sheet holds a picture that is only an address`)
    if (await tab.locator('iframe').count()) failures.push(`after ${after} the sheet draws a page as an element`)
  }
  const paste = async (data) => {
    await tab.evaluate(async (types) => {
      const blobs = Object.fromEntries(Object.entries(types).map(([type, text]) => [type, new Blob([text], { type })]))
      await navigator.clipboard.write([new ClipboardItem(blobs)])
    }, data)
    await tab.keyboard.press('Control+v')
  }

  await tab.evaluate(([text, m]) => window.__open(text, m), [scene('file'), manifest])
  await tab.waitForSelector('.excalidraw canvas.interactive', { timeout: 30_000 })
  await tab.waitForTimeout(1500)
  if (await tab.locator('iframe').count()) failures.push('an opened sheet draws a page as an element')
  // The user is told, in Excalidraw's toast on a computer.
  const told = (message) =>
    tab
      .locator('.Toast__message', { hasText: message })
      .waitFor({ timeout: 20_000 })
      .catch(() => failures.push(`no message says “${message}”`))
  await told('Part of it was left out')
  await tab.mouse.move(700, 700)
  await tab.mouse.click(700, 700)
  await paste({ 'text/plain': JSON.stringify({ type: 'excalidraw/clipboard', ...drawing('paste') }) })
  await check('a paste', 'image,image,rectangle,rectangle')
  await paste({ 'text/html': '<p>Web text</p><img src="https://example.com/web.png">', 'text/plain': 'Web text' })
  await check('a paste from a web page', 'image,image,rectangle,rectangle,text')
  await told('A picture was left out')
  await tab.evaluate((text) => {
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File([text], 'drawing.txt', { type: 'text/plain' }))
    const canvas = document.querySelector('.excalidraw canvas.interactive')
    canvas.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer, clientX: 700, clientY: 500 }))
  }, scene('drop'))
  // Excalidraw's own: such a drop takes the drawing's place.
  await check('a drop', 'image,rectangle')
}

/**
 * The web app's embeds (section 12a, Data protection): Excalidraw keeps an element's frame when its
 * address changes, so each kind comes after each other one, under one id. A frame's page tells
 * where it runs: never at the app's own address.
 */
async function embedsOfOtherSites() {
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 }, serviceWorkers: 'block' })
  await context.route('**/*', (route) =>
    route.request().url().startsWith(`${origin}/`) ? route.continue() : route.fulfill({ contentType: 'text/html', body: '<p>A page</p>' }),
  )
  const tab = await context.newPage()
  await tab.goto(`${origin}/web/`)
  await tab.waitForSelector('.excalidraw canvas.interactive', { timeout: 30_000 })
  const video = 'https://www.youtube.com/watch?v=abcdefghijk'
  const [gif, gist, post] = ['https://giphy.com/embed/abc', 'https://gist.github.com/a/abcdef', 'https://x.com/a/status/1234567890']
  let opened = 0
  for (const link of [video, gif, gist, video, gist, gif, post, video, post]) {
    const name = `embed-${++opened}`
    const element = { id: 'embed', type: 'embeddable', x: 0, y: 0, width: 400, height: 300, strokeWidth: 2, opacity: 100, version: 1, versionNonce: opened, link }
    await tab.evaluate(([text, file]) => {
      const dataTransfer = new DataTransfer()
      dataTransfer.items.add(new File([text], file))
      const canvas = document.querySelector('.excalidraw canvas.interactive')
      canvas.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer, clientX: 600, clientY: 400 }))
    }, [JSON.stringify({ type: 'excalidraw', version: 2, elements: [element], appState: {}, files: {} }), `${name}.excalimathpad`])
    await tab.locator('[data-testid="file-name"]', { hasText: name }).waitFor({ timeout: 10_000 })
    await tab.waitForTimeout(500)
    const pages = await Promise.all(tab.frames().filter((frame) => frame !== tab.mainFrame()).map((frame) => frame.evaluate(() => self.origin)))
    const drawn = link === video || link === gif
    if (pages.length !== (drawn ? 1 : 0) || pages.includes(origin)) {
      failures.push(`the web app draws the embed ${link} (sheet ${opened}) as ${JSON.stringify(pages)}`)
    }
  }
  await context.close()
}

/**
 * Not set up, no request (section 12a, Data protection, 0.7.0): the Math
 * assistant's tab opens from More tools and the setup card is typed in, with
 * nothing saved. Each check that fails is added to `failures`; any request is
 * in the run's own log.
 */
async function notSetUp(tab) {
  await tab.click('.App-toolbar__extra-tools-trigger')
  const item = tab.locator('.App-toolbar__extra-tools-dropdown .dropdown-menu-item', { hasText: 'Math assistant' })
  if (!(await item.count())) {
    failures.push('More tools has no Math assistant item in the built plugin')
    await tab.keyboard.press('Escape')
    return
  }
  await item.click()
  const card = await tab.waitForSelector('[data-testid="assistant-tab"] .assistant-card', { timeout: 10_000 }).catch(() => null)
  if (!card) {
    failures.push("the Math assistant's tab didn't show its setup card")
    return
  }
  const provider = tab.locator('.assistant-card select').first()
  const key = tab.locator('.assistant-card input[type="password"]')
  const model = tab.locator('.assistant-card__row.is-wrapping input')
  // A built-in: a key and a model typed, a character at a time.
  await key.pressSequentially('sk-blocked-run-0000', { delay: 5 })
  await model.fill('')
  await model.pressSequentially('a-model', { delay: 5 })
  // Another built-in, then a typed address: nothing is saved, so no confirm asks.
  await provider.selectOption('google')
  await key.pressSequentially('AQ.blocked', { delay: 5 })
  await provider.selectOption('other')
  await tab.locator('.assistant-card__field input[type="text"]').first().pressSequentially('https://llm.example.com/v1', { delay: 5 })
  await tab.waitForTimeout(500)
  const state = await tab.evaluate(() => ({
    writes: window.__app.secretStorage.calls.filter((call) => call.startsWith('setSecret')),
    secrets: [...window.__app.secretStorage.secrets.keys()],
    saved: !!document.querySelector('[data-testid="assistant-saved-key"]'),
  }))
  if (state.writes.length || state.secrets.length || state.saved) {
    failures.push(`typing in the setup card saved something: ${JSON.stringify(state)}`)
  }
  // Back to the Variables tab for the rest of the run.
  await tab.locator('.sheet-sidebar .sheet-tab').first().click().catch(() => {})
}

/**
 * ☰ → Language → Português, in the built plugin (section 8, Language). Each
 * check that fails is added to `failures`; the requests are the run's own log.
 */
async function portuguese(tab, manifest) {
  const choose = async () => {
    await tab.click('[data-testid="main-menu-trigger"]')
    await tab.selectOption('[data-testid="language-select"]', 'pt-BR')
  }
  await choose()
  const translated = await tab
    .waitForFunction(
      () => document.querySelector('[data-testid="toolbar-rectangle"]')?.title.startsWith('Retângulo'),
      null,
      { timeout: 10_000 },
    )
    .then(() => true)
    .catch(() => false)
  if (!translated) failures.push("☰ → Language → Português didn't put Excalidraw's toolbar in Portuguese")
  const menu = await tab.evaluate(() => ({
    entries: [...document.querySelectorAll('.dropdown-menu .dropdown-menu-item__text')].map((item) => item.textContent.trim()),
    label: document.querySelector('.language-row__label')?.textContent,
    stamp: document.querySelector('[data-testid="build-stamp"]')?.textContent.trim(),
  }))
  // Excalidraw's own ☰ items in Portuguese, and the app's with them (0.6.0), from the bundle.
  if (!menu.entries.includes('Modo escuro')) failures.push(`☰ isn't in Portuguese under Português: ${JSON.stringify(menu.entries)}`)
  if (!menu.entries.includes('Guia de cálculo') || !menu.entries.includes('Exportar…') || menu.label !== 'Idioma' || menu.stamp !== manifest.version) {
    failures.push(`the app's own ☰ text isn't in Portuguese under Português: ${JSON.stringify(menu)}`)
  }
  const data = await tab.evaluate(() => window.__plugin.dataJson)
  if (data?.language !== 'pt-BR') failures.push(`data.json holds ${JSON.stringify(data)}, not the language chosen`)
  await tab.keyboard.press('Escape')

  // More tools: the app's Cálculo heading and two items, and the plugin's hidden items still hidden.
  await tab.click('.App-toolbar__extra-tools-trigger')
  await tab.waitForSelector('.math-tools__heading', { timeout: 10_000 }).catch(() => null)
  const tools = await tab.evaluate(() => {
    const shown = (element) => !!element && getComputedStyle(element).display !== 'none'
    const dropdown = document.querySelector('.App-toolbar__extra-tools-dropdown')
    return {
      heading: dropdown?.querySelector('.math-tools__heading')?.textContent,
      items: [...(dropdown?.querySelectorAll('.math-tools__heading ~ * .dropdown-menu-item__text, .math-tools__heading ~ .dropdown-menu-item .dropdown-menu-item__text') ?? [])].map(
        (item) => item.childNodes[0]?.textContent.trim(),
      ),
      embed: shown(dropdown?.querySelector('[data-testid="toolbar-embeddable"]')),
      generate: shown(dropdown?.querySelector('.dropdown-menu-container > div:not([class])')),
    }
  })
  const expected = ['Adicionar cálculo', 'Configurações de cálculo', 'Assistente de cálculo']
  if (tools.heading !== 'Cálculo' || tools.items.join() !== expected.join()) {
    failures.push(`More tools' Math items under Português: ${JSON.stringify(tools)}`)
  }
  if (tools.embed || tools.generate) failures.push(`a hidden More tools item shows under Português: ${JSON.stringify(tools)}`)

  // The image tool opens the vault's picker, never the system's. From the canary it is
  // More tools' Insert image (section 8, The Excalidraw upgrade), so More tools stays open.
  let chooser = false
  tab.once('filechooser', () => (chooser = true))
  await tab.click('.App-toolbar__extra-tools-dropdown [data-testid="toolbar-image"]')
  await tab.waitForTimeout(300)
  const picker = await tab.evaluate(() => FakeObsidian.modals.filter((modal) => modal.isOpen).length)
  if (chooser || picker !== 1) failures.push(`the image tool under Português: ${picker} vault picker(s), system chooser ${chooser}`)
  await tab.evaluate(() => FakeObsidian.modals.forEach((modal) => modal.close()))

  // One math element selected: the reduced properties panel and the app's hint, in Portuguese.
  const box = await tab.locator('.math-element').first().boundingBox()
  await tab.mouse.click(box.x + 6, box.y + 6)
  await tab.waitForSelector('[data-math-selection="one"]', { timeout: 10_000 }).catch(() => null)
  const selected = await tab.evaluate(() => {
    const column = document.querySelector('.App-menu__left .selected-shape-actions')
    const children = column ? [...column.children] : []
    const opacity = children.findIndex((child) => child.matches('label.control-label'))
    const hint = document.querySelector('.HintViewer')
    return {
      before: children.slice(0, Math.max(opacity, 0)).filter((child) => getComputedStyle(child).display !== 'none').length,
      opacity: opacity >= 0 ? children[opacity].textContent.trim() : null,
      hint: hint ? getComputedStyle(hint, '::after').content : null,
    }
  })
  if (selected.opacity === null || selected.before !== 0) failures.push(`the reduced properties panel under Português: ${JSON.stringify(selected)}`)
  if (selected.hint !== JSON.stringify('Clique duas vezes em uma linha ou pressione Enter para editar')) {
    failures.push(`the canvas hint under Português reads ${selected.hint}`)
  }

  // Copy to clipboard as SVG stays hidden in Excalidraw's right-click menu.
  await tab.mouse.click(box.x + 6, box.y + 6, { button: 'right' })
  const copyAsSvg = await tab
    .waitForSelector('.context-menu', { timeout: 10_000 })
    .then(() =>
      tab.evaluate(() => {
        const item = document.querySelector('.context-menu [data-testid="copyAsSvg"]')
        return item ? getComputedStyle(item).display : 'missing'
      }),
    )
    .catch(() => 'no menu')
  if (copyAsSvg !== 'none') failures.push(`Copy to clipboard as SVG under Português: ${copyAsSvg}`)
  await tab.keyboard.press('Escape')
}

if (failures.length) {
  console.error('Network-blocked run failed (docs/spec-v1.md section 12a, Data protection):')
  for (const failure of [...new Set(failures)]) console.error(`  - ${failure}`)
  process.exit(1)
}
console.log(
  `Network-blocked run passed: math, a table, a plot, an image, CJK text, the Math guide, the Math assistant's setup card typed in and nothing saved, Export…'s Copy and Save…, Português, and a sheet, two pastes and a drop that keep only their own content, and no request.`,
)
