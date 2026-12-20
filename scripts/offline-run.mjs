// The offline run (docs/spec-v1.md section 12, Offline PWA; #431): the built web app in `dist/`,
// served under a sub-path in headless Chromium, as an installed app meets it.
//
// 1. First launch online: the service worker installs and precaches. Every file of `dist/` the
//    precache should hold is in it (the entry chunk too, which is over workbox's 2 MiB
//    default), and the Xiaolai CJK font is not. The manifest names the 192 and 512 px PNG icons
//    install needs (#433) and opens a `.excalimathpad` from Windows (#432).
// 2. Offline: a reload draws the app from the cache alone. The pump sheet, dropped on it, shows
//    its typeset lines (the lazy KaTeX chunk) and its plot (the lazy Plot chunk), in
//    Excalidraw's fonts, and no request reaches the network.
// 3. A redeploy, online: the browser's update check finds a new service worker, and the app
//    asks (section 13, App). Later keeps the page: the same sheet, no reload.
// 4. The next launch asks again; Reload moves the page onto the new deploy.
//
// It fails on any page error. Run: `node scripts/offline-run.mjs` (`npm run test:offline`), after
// `npm run build:web`. `--probe-limit` serves a precache that left the entry chunk out, to show
// the run fails on it (the deliberate failing case).

import { createServer } from 'node:http'
import { readdir, readFile } from 'node:fs/promises'
import { extname, join, normalize, relative } from 'node:path'
import { chromium, root, web } from './plugin-page.mjs'

const probeLimit = process.argv.includes('--probe-limit')
const AT = '/app/'
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
}
const PRECACHED = new Set(['.js', '.css', '.html', '.svg', '.woff2'])

/** Every file of `dist/`, relative, with `/`. */
async function filesOf(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true })
  return entries.filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath, e.name)).replaceAll('\\', '/'))
}

const files = await filesOf(web)
const entry = files.find((file) => /^assets\/index-.+\.js$/.test(file))
let sw = await readFile(join(web, 'sw.js'), 'utf8')
if (probeLimit) sw = sw.replace(new RegExp(`\\{url:"${entry.replaceAll('.', '\\.')}",revision:null\\},`), '')
let indexHtml = await readFile(join(web, 'index.html'), 'utf8')
/** Requests the server answered, to see the offline reload ask it nothing. */
const served = []

/** A redeploy: a changed page and a service worker whose precache names it by a new revision. */
function redeploy() {
  indexHtml = indexHtml.replace('<head>', '<head><meta name="deploy" content="2">')
  sw = sw.replace(/\{url:"index\.html",revision:"[0-9a-f]+"\}/, '{url:"index.html",revision:"redeployed"}')
}

const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname)
  served.push(path)
  try {
    if (!path.startsWith(AT)) throw new Error('not found')
    const file = normalize(path.slice(AT.length) || 'index.html')
    if (file.startsWith('..')) throw new Error('not found')
    const body = file === 'sw.js' ? sw : file === 'index.html' ? indexHtml : await readFile(join(web, file))
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' })
    response.end(body)
  } catch {
    response.writeHead(404)
    response.end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`
const results = []
const errors = []
const row = (step, check, ok, detail = '') => results.push({ step, check, ok: !!ok, detail })

const browser = await chromium.launch()
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })
  const outside = []
  await context.route('**/*', (route) => {
    const url = route.request().url()
    if (url.startsWith(origin)) return route.continue()
    outside.push(url)
    return route.abort('blockedbyclient')
  })
  const tab = await context.newPage()
  tab.on('pageerror', (error) => errors.push(`page error: ${error.message}`))
  const ready = () => tab.waitForSelector('.excalidraw .main-menu-trigger', { timeout: 30_000 })

  // 1. First launch: installed and precached.
  await tab.goto(`${origin}${AT}`)
  await ready()
  // It controls the page from the next launch: a prompt-type worker doesn't claim the first.
  await tab.evaluate(() => navigator.serviceWorker.ready)
  const cached = await tab.evaluate(async () => {
    const urls = []
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) urls.push(new URL(request.url).pathname)
    }
    return urls
  })
  const cachedFiles = new Set(cached.map((path) => path.slice(path.indexOf('/app/') + 5)))
  const want = files.filter((file) => PRECACHED.has(extname(file)) && !file.startsWith('fonts/Xiaolai/') && file !== 'sw.js' && !file.startsWith('workbox-'))
  const missing = want.filter((file) => !cachedFiles.has(file))
  row('1 online', 'the service worker is installed and active', await tab.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated'))
  row('1 online', `every file the precache should hold is in it (${want.length})`, missing.length === 0, missing.slice(0, 5).join(', '))
  row('1 online', `the entry chunk is precached (${entry})`, cachedFiles.has(entry))
  row('1 online', 'the Xiaolai CJK font is not', ![...cachedFiles].some((file) => file.startsWith('fonts/Xiaolai/')))
  const manifest = await tab.evaluate(async () => (await fetch(document.querySelector('link[rel="manifest"]').href)).json())
  // Chrome's install needs a 192 and a 512 px PNG (section 12, Icons; #433). Headless Chromium's
  // own installability check passes even with no icon, so the run reads each PNG's size itself.
  for (const size of [192, 512]) {
    const icon = manifest.icons?.find((i) => i.type === 'image/png' && i.sizes === `${size}x${size}` && (i.purpose ?? 'any') === 'any')
    const png = icon ? await readFile(join(web, icon.src)).catch(() => null) : null
    const [width, height] = png ? [png.readUInt32BE(16), png.readUInt32BE(20)] : [0, 0]
    row('1 online', `the manifest names a ${size} px PNG icon, and it is ${size} × ${size}`, width === size && height === size, icon ? `${icon.src}: ${width} × ${height}` : 'none')
  }
  const handler = manifest.file_handlers?.[0]
  row('1 online', 'the manifest opens a .excalimathpad from Windows in a window of its own (#432)', handler?.action === './' && Object.values(handler.accept ?? {}).flat().includes('.excalimathpad') && handler.launch_type === 'multiple-clients')

  // 2. Offline: the app and the pump sheet from the cache alone.
  await context.setOffline(true)
  const before = served.length
  await tab.reload()
  await ready()
  const text = await readFile(join(root, 'plugin/test/pump-sizing.excalimathpad'), 'utf8')
  await tab.evaluate((text) => {
    const transfer = new DataTransfer()
    transfer.items.add(new File([text], 'pump-sizing.excalimathpad', { type: 'application/json' }))
    document.querySelector('.excalidraw canvas').dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true }))
  }, text)
  await tab.waitForFunction(() => document.querySelector('[data-testid="file-name"]')?.textContent?.includes('pump-sizing'), null, { timeout: 30_000 })
  const katex = await tab.waitForSelector('.math-element .katex', { timeout: 30_000 }).then(() => true, () => false)
  const plot = await tab.waitForSelector('.math-element__plot-chart > svg', { timeout: 30_000 }).then(() => true, () => false)
  await tab.evaluate(() => document.fonts.ready)
  const faces = await tab.evaluate(() => [...document.fonts].filter((face) => face.status === 'loaded').map((face) => face.family.replaceAll('"', '')))
  row('2 offline', 'the app reloads offline', true)
  row('2 offline', 'the sheet’s lines typeset with KaTeX (its lazy chunk)', katex)
  row('2 offline', 'its plot draws (the lazy Plot chunk)', plot)
  for (const face of ['Excalifont', 'Nunito', 'KaTeX_Main']) row('2 offline', `font ${face} loaded`, faces.includes(face))
  row('2 offline', 'nothing reached the server', served.length === before, served.slice(before, before + 3).join(', '))
  await context.setOffline(false)

  // 3. A redeploy: the app asks; Later keeps the page and its sheet.
  redeploy()
  await tab.evaluate(() => {
    window.__samePage = true
  })
  await tab.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update())
  const asked = await tab.waitForSelector('[role="alertdialog"]', { timeout: 30_000 }).then(() => true, () => false)
  const question = asked ? await tab.textContent('[role="alertdialog"]') : ''
  row('3 redeploy', 'the app asks: “A new version of Excalimathpad is ready. Reload to use it?”', question.includes('A new version of Excalimathpad is ready. Reload to use it?'), question)
  if (asked) await tab.click('[role="alertdialog"] button:has-text("Later")')
  await tab.waitForTimeout(1500)
  row('3 redeploy', 'Later keeps the page and its sheet', await tab.evaluate(() => window.__samePage === true && !!document.querySelector('.math-element .katex') && !document.querySelector('[role="alertdialog"]')))
  row('3 redeploy', 'the page is still the first deploy', !(await tab.$('meta[name="deploy"]')))

  // 4. The next launch asks again; Reload takes the new deploy.
  await tab.reload()
  await ready()
  const again = await tab.waitForSelector('[role="alertdialog"]', { timeout: 30_000 }).then(() => true, () => false)
  row('4 next launch', 'it asks again', again)
  if (again) {
    await Promise.all([tab.waitForEvent('load', { timeout: 30_000 }), tab.click('[role="alertdialog"] button:has-text("Reload")')])
    await ready()
  }
  row('4 next launch', 'Reload moves the page onto the new deploy', !!(await tab.$('meta[name="deploy"][content="2"]')))
  row('all', 'no request left this machine', outside.length === 0, outside.slice(0, 3).join(', '))
  await context.close()
} catch (error) {
  errors.push(`the run didn't finish: ${error.message.split('\n')[0]}`)
} finally {
  await browser.close()
  server.close()
}

for (const { step, check, ok, detail } of results) {
  console.log(`${step.padEnd(14)} ${ok ? 'yes' : 'NO '}  ${check}${detail && !ok ? `  (${detail})` : ''}`)
}
const failed = results.filter(({ ok }) => !ok)
if (failed.length || errors.length || results.length === 0) {
  console.error('Offline run failed (docs/spec-v1.md section 12, Offline PWA):')
  for (const { step, check } of failed) console.error(`  - ${step}: ${check}`)
  for (const error of errors) console.error(`  - ${error}`)
  process.exit(1)
}
console.log('Offline run passed: precached on first launch, the pump sheet typeset and plotted offline, a redeploy asked for, Later kept the sheet, and Reload took the new deploy.')
