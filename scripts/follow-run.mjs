// The follow run (docs/spec-v1.md section 4, While editing a line: the math
// is always drawn on its box, and the view follows the caret; 0.2.1, #191):
// the built `dist-plugin/main.js` in headless Chromium against the fake
// `obsidian`, with real keys and mouse.
//
// On a 14-inch laptop's window (1366 × 768) it opens the last line of the
// true-position sheet, placed so the element ends near the window's bottom,
// types the 146-character plot line, presses Enter and then Esc. At each step
// it checks that nothing has been scrolled by the browser (the overlay, any
// box around it, or the field itself), that the element's content is drawn
// where the overlay put it, on its box, and that the caret is inside the
// visible area less the 48 px margin. Then: a pan by hand is left alone until
// the next keystroke, and ↑ from a line above the window brings it back. On a
// small window (1000 × 800) the panel the edit opens covers the canvas's right
// (from M4e, #198, it docks there; it floated until then), and a line opened
// under it moves clear by the same rule.
//
// The field wraps (M4e, #196): at 1280 px and at 880 px wide (where, from
// #198, an edit opens no panel) the plot line continues on the field's next
// rows short of the panel or the window's edge, the element grows
// taller and its anchor with it, the field and the hidden copy that sizes it
// break at the same places, ↑ and ↓ move between the field's rows and leave
// the line only from the first or the last, the suggestions open under the
// caret's row, a paste of one line goes in at the caret, the field's Ctrl+Z takes
// typing and the paste back, and a pan during the edit doesn't re-wrap. An element
// with a chosen width wraps at that width.
//
// A paste of several lines becomes lines (0.7.0): with the real clipboard and
// Ctrl+V on the last line, near the window's bottom, the lines go in below it,
// the edit ends on the last of them with the caret at its end and in view, the
// anchor grows to the content once, and after Esc one Ctrl+Z takes them all back.
//
// A rule's condition (M4e, #197): with a line open and half-typed, + Add rule
// puts the keyboard in the new row's field, a condition is typed there with
// its suggestions and its live state, and Enter saves it, the line still open
// with its text and its caret; a press back in the line continues the edit,
// with the field's own Ctrl+Z; and after Esc one Ctrl+Z takes the condition
// back.
//
// The Excalidraw upgrade's new tools with a math element (section 8, With a
// math element; section 14, the probes become checks): Tab twice on a math
// element, alone and with a drawing, opens no shape switch (with only a drawing
// selected it does, the control); the bucket (B) inside a math element and on a
// line of the pump sheet adds nothing, and inside a drawing fills it, the one on
// top of a math element included; a lasso round a math element and a locked
// one selects the first and shows its hint, Enter and a double-click edit under
// it, and a drag begun inside one moves nothing; and a sticky note placed on a
// math element lies under the math and takes the double-click there; and in a
// contained box away from the window's corner, as an Obsidian tab is, the
// laser's trail is drawn at the pointer. It fails on any check that doesn't
// hold, and on any page error.
//
// The same paste in the built web app (`dist/`): an element placed with M and a
// click, its first line open, takes the lines, and one Ctrl+Z after Esc takes them back.
//
// Run: `node scripts/follow-run.mjs` (`npm run test:follow`), after
// `npm run build` (both homes). FOLLOW_RUN_SHOTS=<folder> keeps a screenshot of each step.

import { build } from 'esbuild'
import { createServer } from 'node:http'
import { mkdir, readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist-plugin')
const webDist = join(root, 'dist')
const FILE = 'Calcs/follow.excalimathpad'
const SHOTS = process.env.FOLLOW_RUN_SHOTS
const MARGIN = 48

const fake = await build({
  absWorkingDir: root,
  entryPoints: ['plugin/test/obsidian.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'FakeObsidian',
  write: false,
  target: ['es2022'],
})

const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="/styles.css">
<style>html,body{margin:0;height:100%}.workspace,.workspace-leaf,.workspace-leaf-content,.view-content{height:100%}</style>
</head><body>
<script src="/fake-obsidian.js"></script>
<script>
  var module = { exports: {} }, exports = module.exports
  window.require = (name) => {
    if (name === 'obsidian') return FakeObsidian
    throw new Error('main.js required ' + name)
  }
</script>
<script src="/main.js"></script>
<script>
  // \`data\`: a data.json from an earlier start, as Obsidian gives a plugin after a restart.
  window.__start = async (sheet, manifest, data = null) => {
    const app = new FakeObsidian.App()
    app.vault.add(${JSON.stringify(FILE)}, sheet)
    const plugin = new module.exports.default(app, manifest)
    plugin.dataJson = data
    window.__plugin = plugin
    await plugin.onload()
    const leaf = app.workspace.getLeaf()
    await leaf.openFile(new FakeObsidian.TFile(${JSON.stringify(FILE)}))
    window.__leaf = leaf
  }
  // The calc element's source and stored formats, from the view's file as the app holds it.
  window.__calc = () => JSON.parse(window.__leaf.view.getViewData()).elements.find((e) => e.id === 'calc' && !e.isDeleted)?.customData
  // What the checks read, in the window's px.
  window.__state = () => {
    const box = (element) => {
      if (!element) return null
      const { left, top, right, bottom } = element.getBoundingClientRect()
      return { left, top, right, bottom }
    }
    const element = document.querySelector('[data-anchor-id="calc"]')
    const body = element.querySelector('.math-element__body')
    // Every box the browser has scrolled, from the content up to the page.
    const scrolled = []
    for (let e = document.querySelector('.math-element__field') ?? body; e; e = e.parentElement) {
      if (e.scrollLeft || e.scrollTop) scrolled.push((String(e.className) || e.tagName) + ' ' + e.scrollLeft + ',' + e.scrollTop)
    }
    if (window.scrollX || window.scrollY) scrolled.push('window ' + window.scrollX + ',' + window.scrollY)
    // Where the overlay put the element: its translate, from the stage's corner.
    const at = /translate\\((-?[\\d.e+-]+)px, (-?[\\d.e+-]+)px\\)/.exec(element.style.transform)
    const stage = box(document.querySelector('.app-shell__stage'))
    const field = document.querySelector('.math-element__field')
    let caret = null
    let wrapped = null
    if (field) {
      const copyBox = field.parentElement.querySelector('.math-element__field-text')
      const copy = copyBox.firstChild
      const fieldBox = box(field)
      // The caret: the left of the character it stands before, or the right of the last one.
      let x = fieldBox.left
      let top = fieldBox.top
      let bottom = fieldBox.bottom
      const at = field.selectionStart
      if (copy && copy.length > 0) {
        const range = document.createRange()
        const end = at >= copy.length
        range.setStart(copy, end ? copy.length - 1 : at)
        range.setEnd(copy, end ? copy.length : at + 1)
        const rects = range.getClientRects()
        const rect = end ? rects[rects.length - 1] : rects[0]
        x = end ? rect.right : rect.left
        // In a field of several rows, the caret's own row.
        if (field.offsetHeight > 36) {
          top = rect.top
          bottom = rect.bottom
        }
      }
      caret = { x, top, bottom, at, focused: document.activeElement === field }
      wrapped = {
        rows: Math.round(field.offsetHeight / 24),
        // The field breaks where the copy does when its own text is as tall as the copy.
        fieldText: field.scrollHeight,
        copyText: copyBox.offsetHeight,
        line: Number(field.closest('[data-line]')?.dataset.line ?? -1),
        value: field.value,
      }
    }
    const list = document.querySelector('.math-suggest')
    const canvas = document.querySelector('.excalidraw')
    const panel = document.querySelector('.sheet-sidebar')
    return {
      scrolled,
      body: box(body),
      put: at && { left: stage.left + Number(at[1]), top: stage.top + Number(at[2]) },
      field: box(field),
      caret,
      wrapped,
      list: box(list),
      // The anchor's size, as the overlay last read it, and the content's.
      anchor: { width: parseFloat(element.style.width), height: parseFloat(element.style.height) },
      content: { width: body.offsetWidth, height: body.offsetHeight },
      canvas: box(canvas),
      panel: box(panel),
    }
  }
</script>
</body></html>`

const types = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://127.0.0.1').pathname
  try {
    let body
    if (path === '/') body = page
    else if (path === '/fake-obsidian.js') body = fake.outputFiles[0].text
    else if (['/main.js', '/styles.css', '/manifest.json'].includes(path)) body = await readFile(join(dist, path))
    else if (path.startsWith('/web/')) {
      // The built web app, under its relative base, for the paste in the web home.
      const file = normalize(path.slice('/web/'.length) || 'index.html')
      if (file.startsWith('..')) throw new Error('not found')
      body = await readFile(join(webDist, file))
    } else throw new Error('not found')
    response.writeHead(200, { 'content-type': types[extname(path) || '.html'] ?? 'application/octet-stream' })
    response.end(body)
  } catch {
    response.writeHead(404)
    response.end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`

// The true-position sheet of the map (#172), its plot line last.
const SOURCE = `# True position, RFS (ASME Y14.5)
dx = 0.08 mm
dy = -0.05 mm
T_p = 0.25 mm
TP = 2 sqrt(dx^2 + dy^2) in mm
check = if(TP <= T_p, "Pass", "Fail") @text-green if result == "Pass" @text-red if result == "Fail"
used = TP / T_p * 100
margin = T_p - TP in mm
# Graph: tolerance zone and the measured point
r_t = T_p / 2 in mm
theta = 0 .. 2 pi step pi / 90
zone_x = r_t cos(theta) in mm
zone(a) = r_t sin(a)
measured(a) = dy + 0 mm * a
plot(zone_x in mm, zone(theta) in mm, measured(theta) in mm), mark dx, x -2.3 r_t .. 2.3 r_t, y -1.2 r_t .. 1.2 r_t, size L, title "True position"`
const PLOT = SOURCE.split('\n').at(-1)
const LAST = SOURCE.split('\n').length - 1
// The sheet above its plot line, for the paste below its last line; with no format, so
// what the file holds before the paste is what the view opened (format 1 keeps a clause in the text).
const ABOVE = SOURCE.split('\n').slice(0, -1).join('\n').replace(/ @text-green.*$/m, '')
// The same sheet with a short last line, as it is before the plot line is typed.
const SHORT = `${SOURCE.split('\n').slice(0, -1).join('\n')}\nplot(zone_x, zone(theta))`
const sheetAt = (x, y, source, more = {}) =>
  JSON.stringify({
    type: 'excalidraw',
    version: 2,
    elements: [{ id: 'calc', type: 'rectangle', x, y, width: 160, height: 60, customData: { kind: 'math', source, ...more } }],
    appState: {},
    files: {},
    excalimathpad: { format: 1 },
  })

const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch()
const manifest = JSON.parse(await readFile(join(dist, 'manifest.json'), 'utf8'))
const results = []
const errors = []
if (SHOTS) await mkdir(SHOTS, { recursive: true })

/** Opens `sheet` in a window of `viewport` and runs `act` with the step checks. */
async function run(where, viewport, sheet, act) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  const tab = await context.newPage()
  tab.on('pageerror', (error) => errors.push(`${where}: ${error.message}`))
  tab.on('console', (message) => {
    if (message.type() === 'error') errors.push(`${where} console: ${message.text().slice(0, 300)}`)
  })
  const row = (check, ok, detail = '') => results.push({ where, check, ok, detail })
  const px = (n) => Math.round(n)
  const state = () => tab.evaluate(() => window.__state())
  // The three checks of the issue, at one step.
  const step = async (name, { open = true } = {}) => {
    await tab.waitForTimeout(600)
    if (SHOTS) await tab.screenshot({ path: join(SHOTS, `${where}-${name}.png`) })
    const s = await state()
    row(`${name}: nothing was scrolled by the browser`, s.scrolled.length === 0, s.scrolled.join('; '))
    row(
      `${name}: the content is drawn on its box`,
      s.put !== null && Math.abs(s.body.left - s.put.left) < 1 && Math.abs(s.body.top - s.put.top) < 1,
      `drawn at ${px(s.body.left)}, ${px(s.body.top)}; put at ${s.put && px(s.put.left)}, ${s.put && px(s.put.top)}`,
    )
    if (!open) {
      row(`${name}: no line is open`, s.caret === null)
      return s
    }
    // The visible area: the canvas less the Sheet panel, which covers its right, docked or floating.
    const area = { ...s.canvas }
    if (s.panel && s.panel.left > area.left) area.right = Math.min(area.right, s.panel.left)
    const c = s.caret
    row(
      `${name}: the caret is inside the visible area less ${MARGIN} px`,
      c !== null &&
        c.focused &&
        c.x >= area.left + MARGIN - 1 &&
        c.x <= area.right - MARGIN + 1 &&
        c.top >= area.top + MARGIN - 1 &&
        c.bottom <= area.bottom - MARGIN + 1,
      c && `caret x ${px(c.x)}, row ${px(c.top)}–${px(c.bottom)}; area ${px(area.left)}–${px(area.right)} by ${px(area.top)}–${px(area.bottom)}`,
    )
    return s
  }
  try {
    await tab.goto(`${origin}/`)
    await tab.evaluate(([text, m]) => window.__start(text, m), [sheet, manifest])
    await tab.waitForSelector('[data-anchor-id="calc"] .katex', { timeout: 30_000 })
    await tab.waitForTimeout(800)
    const lineBox = async (line) => {
      const box = await tab.locator(`[data-anchor-id="calc"] [data-line="${line}"]`).boundingBox()
      if (!box) throw new Error(`line ${line} isn't drawn`)
      return box
    }
    // Puts `text` on the real clipboard with a real Ctrl+C, from a field of its own: before a
    // line opens, since the copy takes the keyboard (section 4, A paste of several lines).
    const copy = async (text) => {
      await tab.evaluate((t) => {
        const from = document.body.appendChild(document.createElement('textarea'))
        from.id = 'copy-from'
        from.value = t
        from.focus()
        from.select()
      }, text)
      await tab.keyboard.press('ControlOrMeta+c')
      await tab.evaluate(() => document.getElementById('copy-from').remove())
    }
    await act({ tab, row, step, state, lineBox, px, copy })
  } catch (error) {
    errors.push(`${where}: the run didn't finish: ${error.message.split('\n')[0]}`)
    if (SHOTS) await tab.screenshot({ path: join(SHOTS, `${where}-stopped.png`) }).catch(() => {})
  } finally {
    await context.close()
  }
}

try {
  // The issue's steps. The element's last line sits near the window's bottom.
  await run('laptop', { width: 1366, height: 768 }, sheetAt(40, 300, SHORT), async ({ tab, row, step, lineBox, px }) => {
    const last = await lineBox(LAST)
    // Its row holds a chart, which runs past the window: the press is on the row's first 24 px.
    row('the last line starts near the window’s bottom', last.y > 768 - 150 && last.y + 12 < 768, `at y ${px(last.y)}`)
    await tab.mouse.dblclick(last.x + 30, last.y + 10)
    const opened = await step('the line opens')
    await tab.keyboard.press('ControlOrMeta+a')
    await tab.keyboard.type(PLOT, { delay: 5 })
    const typed = await step('the plot line is typed')
    // From M4e the field wraps, so the long line grows down and the view follows it up, not sideways.
    row('the field wrapped, and the view followed the caret’s row up as the field grew', typed.wrapped.rows > 1 && typed.body.top < opened.body.top - 20 && Math.abs(typed.body.left - opened.body.left) < 1, `${typed.wrapped.rows} rows; content moved from y ${px(opened.body.top)} to ${px(typed.body.top)}`)
    await tab.keyboard.press('Enter')
    const entered = await step('Enter')
    await tab.keyboard.press('Escape')
    const left = await step('Esc', { open: false })
    row(
      'the view doesn’t scroll back when the edit ends',
      Math.abs(left.body.left - entered.body.left) < 1 && Math.abs(left.body.top - entered.body.top) < 1,
      `content at ${px(left.body.left)}, ${px(left.body.top)} after Esc; ${px(entered.body.left)}, ${px(entered.body.top)} before`,
    )
  })

  // A pan by hand is left alone until the caret next moves; ↑ follows upwards.
  await run('laptop, panned', { width: 1366, height: 768 }, sheetAt(300, 200, SHORT), async ({ tab, row, step, state, lineBox, px }) => {
    const line = await lineBox(3)
    await tab.mouse.dblclick(line.x + 30, line.y + line.height / 2)
    const opened = await step('a line in view opens')
    row('a line already in view moves nothing', Math.abs(opened.field.top - line.y) < 2, `row at ${px(opened.field.top)}, was ${px(line.y)}`)
    await tab.mouse.move(700, 600)
    await tab.mouse.wheel(0, 500)
    await tab.waitForTimeout(600)
    const panned = await state()
    row('a pan by hand during the edit is left alone', panned.field.bottom < 0, `row at ${px(panned.field.top)}`)
    await tab.keyboard.type('0')
    await step('a keystroke after the pan')
    await tab.mouse.wheel(0, 500)
    await tab.waitForTimeout(300)
    await tab.keyboard.press('ArrowUp')
    await step('↑ to a line above the window')
    await tab.keyboard.press('Escape')
    await step('Esc after ↑', { open: false })
  })

  // A small window: the panel the edit opens covers the canvas's right, and a line opened under it moves clear.
  await run('small window', { width: 1000, height: 800 }, sheetAt(700, 200, 'a = 2 m\nb = a * 3'), async ({ tab, row, step, lineBox, px }) => {
    const line = await lineBox(1)
    await tab.mouse.dblclick(line.x + 20, line.y + line.height / 2)
    const s = await step('a line under the panel opens')
    row('the panel covers the canvas’s right', s.panel !== null && s.panel.left > 0 && s.panel.left < 1000, s.panel ? `panel from x ${px(s.panel.left)}` : 'no panel')
    row('the line moved the least distance, not to the middle', s.panel !== null && Math.abs(s.field.right - (s.panel.left - MARGIN)) < 2, `row’s right at ${px(s.field.right)}`)
  })

  // The field wraps (M4e, #196): the true-position sheet's longest line, at two window widths.
  for (const width of [1280, 880]) {
    await run(`wrap, ${width} px`, { width, height: 800 }, sheetAt(40, 60, SHORT), async ({ tab, row, step, state, lineBox, px, copy }) => {
      await copy(' # one line here')
      // The sheet opens centred: pan it so the element starts near the window's
      // left edge, its last line clear of Excalidraw's own controls.
      await tab.mouse.move(600, 300)
      await tab.mouse.wheel((await state()).body.left - 40, (await lineBox(LAST)).y - 400)
      await tab.waitForTimeout(400)
      const last = await lineBox(LAST)
      await tab.mouse.dblclick(last.x + 30, last.y + 10)
      await tab.waitForTimeout(600)
      const opened = await state()
      await tab.keyboard.press('ControlOrMeta+a')
      await tab.keyboard.type(PLOT, { delay: 5 })
      const typed = await step('the plot line is typed')
      const area = { ...typed.canvas }
      if (typed.panel && typed.panel.left > area.left) area.right = Math.min(area.right, typed.panel.left)
      row(
        'the longest line wraps inside the window, short of the panel',
        typed.wrapped.rows > 1 && typed.wrapped.value === PLOT && typed.field.right <= area.right - MARGIN + 1 && typed.field.left >= area.left,
        `${typed.wrapped.rows} rows, field ${px(typed.field.left)}–${px(typed.field.right)}; visible to ${px(area.right)}`,
      )
      // At 880 px the other lines already need more than the wrap width: there the field wraps at their equations' width.
      if (width === 1280) row('the whole element is inside the visible area less the margin', typed.body.right <= area.right - MARGIN + 1, `element’s right at ${px(typed.body.right)}`)
      row('the view didn’t move sideways', Math.abs(opened.body.left - 40) < 2 && Math.abs(typed.body.left - opened.body.left) < 1, `element’s left at ${px(opened.body.left)}, then ${px(typed.body.left)}`)
      row(
        'the field and its copy break at the same places',
        typed.wrapped.fieldText === typed.wrapped.copyText && typed.wrapped.copyText === typed.wrapped.rows * 24,
        `field’s text ${typed.wrapped.fieldText} px tall, copy ${typed.wrapped.copyText} px`,
      )
      row(
        'the element grew taller, and its anchor with it',
        Math.abs(typed.anchor.height - typed.content.height) <= 0.5 && Math.abs(typed.anchor.width - typed.content.width) <= 0.5,
        `anchor ${px(typed.anchor.width)} × ${px(typed.anchor.height)}, content ${px(typed.content.width)} × ${px(typed.content.height)}`,
      )

      // ↑ moves between the field's rows, and leaves the line only from the first.
      const rows = typed.wrapped.rows
      let ups = 0
      let s = typed
      while (ups < rows + 2 && s.wrapped?.line === LAST) {
        const before = s.caret
        await tab.keyboard.press('ArrowUp')
        await tab.waitForTimeout(80)
        s = await state()
        ups += 1
        // At a row's end the caret counts as on the next row's start: it has still moved back in the text.
        if (s.wrapped?.line === LAST && !(s.caret.at < before.at)) {
          row('↑ moves the caret up a row', false, `press ${ups}: caret at ${before.at} then ${s.caret.at}`)
        }
      }
      row('↑ leaves the line only from its first row', ups === rows && s.wrapped?.line === LAST - 1, `${ups} presses for ${rows} rows; now on line ${s.wrapped?.line}`)
      // ↓ goes back, and moves down the rows; from the last row it has nowhere to go and stays.
      await tab.keyboard.press('ArrowDown')
      await tab.waitForTimeout(300)
      await tab.keyboard.press('ControlOrMeta+Home')
      s = await state()
      row('↓ opens the long line again, wrapped as before', s.wrapped?.line === LAST && s.wrapped.rows === rows && s.caret.at === 0, `line ${s.wrapped?.line}, ${s.wrapped?.rows} rows`)
      for (let down = 1; down < rows; down += 1) {
        const before = s.caret
        await tab.keyboard.press('ArrowDown')
        await tab.waitForTimeout(80)
        s = await state()
        if (s.wrapped?.line !== LAST || !(s.caret.top > before.top + 12)) {
          row('↓ moves the caret down a row', false, `press ${down}: row top ${px(before.top)} then ${px(s.caret.top)}`)
        }
      }
      row('↓ stays in the line until its last row', s.wrapped?.line === LAST && s.caret.top > s.field.bottom - 30, `caret’s row at ${px(s.caret.top)}, field’s bottom ${px(s.field.bottom)}`)
      await step('after ↑ and ↓')

      // The suggestions hang under the caret's row, not under the whole field.
      // `mark dx` is on a middle row: with its `x` taken out, `d` offers the sheet's names.
      await tab.keyboard.press('ControlOrMeta+Home')
      for (let i = 0; i < PLOT.indexOf('mark dx') + 'mark dx'.length; i += 1) await tab.keyboard.press('ArrowRight')
      await tab.keyboard.press('Backspace')
      await tab.waitForTimeout(300)
      s = await state()
      row(
        'the suggestions open under the caret’s row',
        s.list !== null && s.list.top >= s.caret.bottom && s.list.top <= s.caret.bottom + 12 && s.list.top < s.field.bottom - 20 && s.caret.top > s.field.top + 20,
        s.list ? `list’s top ${px(s.list.top)}, caret’s row ${px(s.caret.top)}–${px(s.caret.bottom)}, field’s bottom ${px(s.field.bottom)}` : 'no list',
      )
      await tab.keyboard.press('Escape')
      s = await state()
      row('Esc closes the list and keeps the line', s.list === null && s.wrapped?.line === LAST)
      // The field's own Ctrl+Z takes the typing back.
      await tab.keyboard.press('ControlOrMeta+z')
      await tab.waitForTimeout(200)
      s = await state()
      row('the field’s own Ctrl+Z takes the typing back', s.wrapped?.value === PLOT, `field: ${s.wrapped?.value.slice(0, 24)}…`)

      // A paste of one line goes in at the caret, from the real clipboard.
      await tab.keyboard.press('ControlOrMeta+End')
      await tab.keyboard.press('ControlOrMeta+v')
      await tab.waitForTimeout(200)
      s = await state()
      row('a paste of one line goes in at the caret', s.wrapped?.value === `${PLOT} # one line here` && s.wrapped.line === LAST, `field ends: ${s.wrapped?.value.slice(-24)}`)
      row('after the paste the field and its copy still break at the same places', s.wrapped.fieldText === s.wrapped.copyText)
      await tab.keyboard.press('ControlOrMeta+z')
      await tab.waitForTimeout(200)
      s = await state()
      row('the field’s own Ctrl+Z takes the paste back', s.wrapped?.value === PLOT)

      // A pan during the edit doesn't re-wrap: the wrap width was measured when the line opened.
      await tab.mouse.move(600, 300)
      await tab.keyboard.down('Shift')
      await tab.mouse.wheel(0, 200)
      await tab.keyboard.up('Shift')
      await tab.waitForTimeout(400)
      s = await state()
      row('a pan during the edit doesn’t re-wrap', Math.abs(s.body.left - opened.body.left) > 50 && s.wrapped.rows === rows, `element’s left at ${px(s.body.left)}, ${s.wrapped.rows} rows`)
      await tab.keyboard.press('Escape')
      await step('Esc', { open: false })
    })
  }

  // A chosen width is the wrap width: the field wraps at the element's own width.
  await run('wrap, chosen width', { width: 1280, height: 800 }, sheetAt(40, 60, 'a = 2 m\nb = a * 3', { width: 320 }), async ({ tab, row, step, lineBox, px }) => {
    const line = await lineBox(1)
    await tab.mouse.dblclick(line.x + 20, line.y + line.height / 2)
    await tab.waitForTimeout(600)
    // A note is the field's text and leaves the result as it was when the line opened.
    await tab.keyboard.type(' # three times a, with a note long enough to need more rows', { delay: 5 })
    const s = await step('a long line is typed')
    row('the line wraps at the chosen width', s.wrapped.rows > 1 && Math.abs(s.content.width - 320) <= 1, `${s.wrapped.rows} rows, element ${px(s.content.width)} px wide`)
    row('the field and its copy break at the same places', s.wrapped.fieldText === s.wrapped.copyText)
    // Spaces at a row's end, and a word longer than a row, break alike in both.
    await tab.keyboard.type(' '.repeat(60) + 'x'.repeat(90), { delay: 2 })
    const odd = await step('spaces and a long word are typed')
    row(
      'spaces and a long word break at the same places in the field and its copy',
      odd.wrapped.fieldText === odd.wrapped.copyText && odd.wrapped.rows > s.wrapped.rows && Math.abs(odd.content.width - 320) <= 1,
      `${odd.wrapped.rows} rows; field’s text ${odd.wrapped.fieldText} px tall, copy ${odd.wrapped.copyText} px; element ${px(odd.content.width)} px wide`,
    )
  })

  // A rule's condition is typed in the Rules list, the line still open (M4e, #197).
  await run('condition', { width: 1366, height: 768 }, sheetAt(300, 200, 'v_max = 3 m/s\nv = 4 m/s\nw = v'), async ({ tab, row, step, lineBox, px }) => {
    const rules = () =>
      tab.evaluate(() => {
        const active = document.activeElement
        const line = document.querySelector('.math-element__field')
        const fields = [...document.querySelectorAll('.sheet-rules__field')]
        const box = (element) => {
          if (!element) return null
          const { left, top, right, bottom } = element.getBoundingClientRect()
          return { left, top, right, bottom }
        }
        return {
          line: line && { value: line.value, caret: line.selectionStart, focused: active === line },
          conditions: fields.map((field) => ({
            value: field.value,
            caret: field.selectionStart,
            focused: active === field,
            box: box(field),
            scrolls: field.scrollWidth > field.clientWidth,
          })),
          states: [...document.querySelectorAll('.sheet-rules__state')].map((state) => state.textContent),
          options: [...document.querySelectorAll('.sheet-rules__option-name')].map((option) => option.textContent),
          list: box(document.querySelector('.sheet-rules__suggest')),
          panel: box(document.querySelector('.sheet-sidebar')),
          rowRed: document.querySelector('[data-anchor-id="calc"] [data-line="1"]')?.classList.contains('is-text-red') ?? false,
          active: document.activeElement?.className ?? null,
        }
      })
    // The element as the file would hold it. Reading it is a save, which commits
    // what is typed (the line's text, and a condition's): only read after a write.
    const calc = () => tab.evaluate(() => window.__calc())
    const pressPanel = async (name) => {
      const button = tab.locator(`.sheet-sidebar [aria-label="${name}"]`)
      await button.scrollIntoViewIfNeeded()
      const box = await button.boundingBox()
      await tab.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      await tab.waitForTimeout(300)
    }
    const line = await lineBox(1)
    await tab.mouse.dblclick(line.x + 30, line.y + line.height / 2)
    await step('the line opens')
    // Half-typed: a factor still to come, and the caret back inside the text.
    await tab.keyboard.type(' * 2 *')
    for (let i = 0; i < 4; i += 1) await tab.keyboard.press('ArrowLeft')
    const HALF = 'v = 4 m/s * 2 *'
    const CARET = HALF.length - 4

    await pressPanel('+ Add rule')
    let s = await rules()
    row(
      '+ Add rule puts the keyboard in the new row’s field, after the line’s name',
      s.conditions.length === 1 && s.conditions[0].focused && s.conditions[0].value === 'v ' && s.conditions[0].caret === 2,
      JSON.stringify(s.conditions[0]),
    )
    row(
      'the line is still open, with its half-typed text and its caret',
      s.line !== null && s.line.value === HALF && s.line.caret === CARET && !s.line.focused,
      JSON.stringify(s.line),
    )
    let file = await calc()
    row('nothing was written into the line: the rule is stored beside it', file.source.split('\n')[1] === HALF && file.formats === '\n@text-red if v\n', JSON.stringify(file))

    // The line is half-typed, so it has no value yet: finish it from the line, then go on in the condition.
    await tab.keyboard.type('> v_')
    await tab.waitForTimeout(200)
    s = await rules()
    row(
      'the field offers the sheet’s names, in a list inside the panel',
      s.options[0] === 'v_max' && s.list !== null && s.list.top >= s.conditions[0].box.bottom && s.list.right <= s.panel.right && s.list.left >= s.panel.left,
      `options: ${s.options.join(', ')}`,
    )
    await tab.keyboard.press('Tab')
    await tab.waitForTimeout(200)
    s = await rules()
    row('Tab takes the suggestion', s.conditions[0].value === 'v > v_max' && s.options.length === 0 && s.conditions[0].focused, s.conditions[0].value)

    // A press back in the line continues the edit: the line is finished there, with the same field.
    const fieldBox = await tab.locator('.math-element__field').boundingBox()
    await tab.mouse.click(fieldBox.x + fieldBox.width - 3, fieldBox.y + fieldBox.height / 2)
    await tab.waitForTimeout(200)
    s = await rules()
    file = await calc()
    row('a press back in the line gives it the keyboard, and saves the condition', s.line?.focused === true && s.line.value === HALF && file.formats === '\n@text-red if v > v_max\n', JSON.stringify(file.formats))
    await tab.keyboard.press('End')
    await tab.keyboard.type(' 1')
    await tab.waitForTimeout(200)
    s = await rules()
    row('the edit continues, and the rule’s live state follows the line', s.line.value === `${HALF} 1` && s.states[0] === 'true' && s.rowRed === false, `${s.line.value}; state ${s.states[0]}`)
    await step('after the press back in the line')

    // The live state follows the condition's field as it is typed, before anything is saved.
    const condition = tab.locator('.sheet-rules__field').first()
    await condition.click()
    await tab.keyboard.press('ControlOrMeta+a')
    await tab.keyboard.type('v > 100 m/s')
    await tab.waitForTimeout(200)
    s = await rules()
    const typedFalse = s.states[0]
    await tab.keyboard.press('ControlOrMeta+a')
    await tab.keyboard.type('v > 3 kg')
    await tab.waitForTimeout(200)
    s = await rules()
    const typedWarning = s.states[0]
    await tab.keyboard.press('ControlOrMeta+a')
    await tab.keyboard.press('Backspace')
    await tab.waitForTimeout(200)
    s = await rules()
    const typedEmpty = s.states[0]
    await tab.keyboard.type('v > 5 m/s')
    await tab.waitForTimeout(200)
    s = await rules()
    row(
      'the live state follows the field as it is typed',
      typedFalse === 'false' && typedWarning.startsWith('⚠') && typedWarning.includes('Units do not match') && typedEmpty === '⚠ a rule needs a condition' && s.states[0] === 'true',
      `${typedFalse} / ${typedWarning} / ${typedEmpty} / ${s.states[0]}`,
    )
    await tab.keyboard.press('Enter')
    await tab.waitForTimeout(300)
    s = await rules()
    file = await calc()
    row(
      'Enter saves the condition, and the line is still open with its text and its caret',
      file.formats === '\n@text-red if v > 5 m/s\n' && s.conditions[0].focused && s.line?.value === `${HALF} 1` && s.line.caret === `${HALF} 1`.length,
      `${JSON.stringify(file.formats)}; line ${JSON.stringify(s.line)}`,
    )

    // A long condition scrolls sideways inside its field, which stays in the panel.
    await tab.keyboard.press('End')
    await tab.keyboard.type(' and v < 1000000 m/s and v_max > 0.000001 m/s and v_max < 1000000 m/s')
    await tab.waitForTimeout(200)
    s = await rules()
    row('a long condition scrolls sideways inside its field', s.conditions[0].scrolls && s.conditions[0].box.right <= s.panel.right && s.conditions[0].box.left >= s.panel.left, `field ${px(s.conditions[0].box.left)}–${px(s.conditions[0].box.right)}, panel to ${px(s.panel.right)}`)
    await tab.keyboard.press('Enter')

    // Back in the line: its own Ctrl+Z still takes its typing back, since the field was never rewritten.
    await tab.mouse.click(fieldBox.x + 20, fieldBox.y + fieldBox.height / 2)
    await tab.keyboard.press('ControlOrMeta+z')
    await tab.waitForTimeout(200)
    s = await rules()
    row('the line’s own Ctrl+Z still takes its typing back', s.line?.focused === true && s.line.value !== `${HALF} 1` && s.line.value.startsWith('v = 4 m/s'), `line: ${s.line?.value}; active ${s.active}`)
    await tab.keyboard.press('ControlOrMeta+Shift+z')
    await tab.waitForTimeout(200)

    // The condition's own Ctrl+Z, with nothing typed in it, doesn't go on to the line's typing.
    await condition.click()
    await tab.keyboard.press('ControlOrMeta+z')
    await tab.waitForTimeout(200)
    s = await rules()
    row('with nothing typed in it, the condition’s Ctrl+Z leaves the line’s text alone', s.conditions[0].focused && s.line?.value === `${HALF} 1`, `line: ${s.line?.value}; active ${s.active}`)
    await tab.mouse.click(fieldBox.x + 20, fieldBox.y + fieldBox.height / 2)

    // Esc leaves the line, which was written with the condition; one Ctrl+Z takes the condition back.
    await tab.keyboard.press('Escape')
    await step('Esc', { open: false })
    const saved = (await calc()).formats
    await tab.keyboard.press('ControlOrMeta+z')
    await tab.waitForTimeout(400)
    file = await calc()
    row(
      'one Ctrl+Z takes the condition back',
      saved.startsWith('\n@text-red if v > 5 m/s and v < 1000000 m/s') && file.formats === '\n@text-red if v > 5 m/s\n',
      `${JSON.stringify(saved.slice(0, 40))}… → ${JSON.stringify(file.formats)}`,
    )
  })

  // A paste of several lines becomes lines (section 4, 0.7.0), near the window's bottom.
  await run('paste', { width: 1366, height: 768 }, sheetAt(40, 300, ABOVE), async ({ tab, row, step, state, lineBox, px, copy }) => {
    const calc = () => tab.evaluate(() => window.__calc())
    const pasted = ['c = b + 1 m', '', '# Area', 'A = a * b @bold', 'P = 2 (a + b)', 'k = A / P', 'big = A * 100', 'w = A / 2 m', 'h = w / 2', 'q = h + w', 'r = q * 2', 'd = sqrt(A)']
    await copy(`${pasted.join('\r\n')}\r\n`)
    const start = await calc()
    const last = await lineBox(LAST - 1)
    await tab.mouse.dblclick(last.x + 30, last.y + last.height / 2)
    const opened = await step('the line opens')
    // The caret inside the text: the lines still go below it, whole.
    await tab.keyboard.press('ArrowLeft')
    await tab.keyboard.press('ControlOrMeta+v')
    const s = await step('the lines are pasted')
    const file = await calc()
    row(
      'the lines go in below the line, whole, a clause moved to its stored format',
      file.source === `${ABOVE}\n${pasted.join('\n').replace(' @bold', '')}` && file.formats === `${'\n'.repeat(LAST + 3)}@bold${'\n'.repeat(pasted.length - 4)}`,
      `${JSON.stringify(file.source.slice(0, 60))}…; formats ${JSON.stringify(file.formats)}`,
    )
    row(
      'the edit ends on the last pasted line, the caret at its end',
      s.wrapped?.line === LAST - 1 + pasted.length && s.wrapped.value === 'd = sqrt(A)' && s.caret.at === 'd = sqrt(A)'.length,
      `line ${s.wrapped?.line}, ${JSON.stringify(s.wrapped?.value)}, caret ${s.caret?.at}`,
    )
    // The element ran past the window's bottom: the view followed the line the edit ends on.
    row('the view followed the last pasted line up', s.body.top < opened.body.top - 100, `content from y ${px(opened.body.top)} to ${px(s.body.top)}`)
    row('the anchor is the content’s size', Math.abs(s.anchor.height - s.content.height) < 0.5 && s.content.height > opened.content.height + 100, `anchor ${px(s.anchor.height)}, content ${px(s.content.height)}`)
    await tab.keyboard.press('Escape')
    await step('Esc', { open: false })
    await tab.keyboard.press('ControlOrMeta+z')
    await tab.waitForTimeout(400)
    const back = await calc()
    row('one Ctrl+Z takes every pasted line back', back.source === start.source && !back.formats && !start.formats, JSON.stringify(back.source.slice(-40)))
    const after = await state()
    row('the element shrinks back to its size', Math.abs(after.anchor.height - opened.anchor.height) < 0.5, `anchor ${px(after.anchor.height)}, before ${px(opened.anchor.height)}`)
  })

  // The same paste in the web home: a new element's first line takes the lines.
  await (async () => {
    const where = 'paste, web'
    const row = (check, ok, detail = '') => results.push({ where, check, ok, detail })
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 })
    // Excalidraw's canvas fonts come from its CDN: nothing leaves this machine.
    await context.route((to) => !to.href.startsWith(origin), (route) => route.abort())
    const tab = await context.newPage()
    tab.on('pageerror', (error) => errors.push(`${where}: ${error.message}`))
    try {
      await tab.goto(`${origin}/web/`)
      await tab.waitForSelector('.excalidraw .App-toolbar', { timeout: 30_000 })
      await tab.waitForTimeout(500)
      const pasted = ['D = 50 mm', 'A = pi D^2 / 4 in mm^2', '', 'Q = 2 L/s', 'v = Q / A in m/s']
      // The real clipboard, by a real Ctrl+C before the line opens.
      await tab.evaluate((t) => {
        const from = document.body.appendChild(document.createElement('textarea'))
        from.id = 'copy-from'
        from.value = t
        from.focus()
        from.select()
      }, `${pasted.join('\r\n')}\r\n`)
      await tab.keyboard.press('ControlOrMeta+c')
      await tab.evaluate(() => document.getElementById('copy-from').remove())
      // Add math: M, then a click places the element with its first line open.
      await tab.mouse.click(300, 700)
      await tab.waitForTimeout(300)
      await tab.keyboard.press('m')
      await tab.waitForTimeout(300)
      await tab.mouse.move(300, 200)
      await tab.waitForTimeout(100)
      await tab.mouse.click(300, 200)
      await tab.waitForSelector('.math-element__field', { timeout: 5000 })
      await tab.keyboard.press('ControlOrMeta+v')
      await tab.waitForTimeout(500)
      const read = () =>
        tab.evaluate(() => {
          const rows = [...document.querySelectorAll('.math-element [data-line]')]
          const field = document.querySelector('.math-element__field')
          return {
            rows: rows.length,
            line: field ? Number(field.closest('[data-line]')?.dataset.line ?? -1) : null,
            value: field?.value ?? null,
            caret: field?.selectionStart ?? null,
            results: [...document.querySelectorAll('.math-element [data-text]')].map((cell) => cell.dataset.text),
          }
        })
      let s = await read()
      row(
        'a new element’s blank first line takes the pasted lines, the edit on the last',
        s.rows === pasted.length && s.line === pasted.length - 1 && s.value === pasted.at(-1) && s.caret === pasted.at(-1).length,
        `${s.rows} rows, line ${s.line}, ${JSON.stringify(s.value)}, caret ${s.caret}`,
      )
      row('the sheet ran on the pasted lines', s.results.includes('1.019 m / s'), s.results.join(' | '))
      await tab.keyboard.press('Escape')
      await tab.waitForTimeout(300)
      await tab.keyboard.press('ControlOrMeta+z')
      await tab.waitForTimeout(500)
      s = await read()
      row('after Esc one Ctrl+Z takes every pasted line back, the placed element left', s.rows === 1 && s.line === null, `${s.rows} rows`)
    } catch (error) {
      errors.push(`${where}: the run didn't finish: ${error.message.split('\n')[0]}`)
    } finally {
      await context.close()
    }
  })()

  // The condition's field going away, its rule removed or the tab changed, doesn't leave the line.
  await run('condition, gone', { width: 1366, height: 768 }, sheetAt(300, 200, 'v = 4 m/s\nw = v'), async ({ tab, row, lineBox }) => {
    const read = () =>
      tab.evaluate(() => ({
        line: document.querySelector('.math-element__field')?.value ?? null,
        conditions: [...document.querySelectorAll('.sheet-rules__field')].map((field) => field.value),
        focused: document.activeElement?.classList.contains('sheet-rules__field') ?? false,
        scrolled: [...document.querySelectorAll('.excalidraw, .app-shell__stage, .app-shell__overlay, body, html')].filter((e) => e.scrollTop || e.scrollLeft).map((e) => e.className || e.tagName),
      }))
    const pressPanel = async (selector) => {
      const button = tab.locator(`.sheet-sidebar ${selector}`)
      await button.scrollIntoViewIfNeeded()
      const box = await button.boundingBox()
      await tab.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      await tab.waitForTimeout(300)
    }
    const line = await lineBox(0)
    await tab.mouse.dblclick(line.x + 30, line.y + line.height / 2)
    await tab.waitForTimeout(600)
    await pressPanel('[aria-label="+ Add rule"]')
    await tab.keyboard.type('> 3 m/s')
    await pressPanel('[aria-label="+ Add rule"]')
    let s = await read()
    row('a second rule is added while the first is being typed, which saves it', s.conditions.join(' | ') === 'v > 3 m/s | v ' && s.focused && s.line === 'v = 4 m/s', s.conditions.join(' | '))
    await pressPanel('[aria-label="Remove rule 2"]')
    s = await read()
    row('removing the rule whose condition has the keyboard keeps the line open', s.line === 'v = 4 m/s' && s.conditions.join(' | ') === 'v > 3 m/s', `line: ${s.line}; ${s.conditions.join(' | ')}`)
    await tab.locator('.sheet-rules__field').first().click()
    await pressPanel('.sheet-tab[title="Symbols"]')
    s = await read()
    row('changing the tab while a condition has the keyboard keeps the line open', s.line === 'v = 4 m/s' && s.conditions.length === 0, `line: ${s.line}`)
    row('nothing around the sheet was scrolled by the browser', s.scrolled.length === 0, s.scrolled.join(', '))
    // A press on the canvas leaves the line, as it always does.
    await tab.mouse.click(500, 600)
    await tab.waitForTimeout(400)
    s = await read()
    row('a press on the canvas leaves the line', s.line === null)
  })
  // The Excalidraw upgrade's new tools with math (section 8, With a math element;
  // section 14: the probes become checks): Tab twice, the bucket, the lasso and
  // a sticky note, with real keys and mouse, beside each control.
  const pumpLines = [...(await readFile(join(root, 'docs/acceptance/pump-sizing.md'), 'utf8')).matchAll(/^\| (c|\d+[a-z]?) \| `(.+?)` \|/gm)].map(([, , line]) => line)
  const drawing = (id, x, y, width, height) => ({ id, type: 'rectangle', x, y, width, height, strokeColor: '#1e1e1e', backgroundColor: 'transparent', strokeWidth: 2 })
  const toolsSheet = JSON.stringify({
    type: 'excalidraw',
    version: 2,
    elements: [
      { id: 'calc', type: 'rectangle', x: 40, y: 120, width: 160, height: 60, customData: { kind: 'math', source: 'a = 2 m\nb = a * 3\nc = b / 4 s' } },
      drawing('onTop', 150, 140, 40, 40),
      drawing('beside', 300, 120, 160, 100),
      { id: 'lone', type: 'rectangle', x: 40, y: 330, width: 160, height: 60, customData: { kind: 'math', source: 'k = 5 N\nm = k * 2' } },
      { id: 'locked', type: 'rectangle', x: 260, y: 330, width: 160, height: 60, locked: true, customData: { kind: 'math', source: 'q = 1' } },
      { id: 'pump', type: 'rectangle', x: 700, y: 120, width: 160, height: 60, customData: { kind: 'math', source: pumpLines.join('\n') } },
    ],
    appState: {},
    files: {},
    excalimathpad: { format: 3 },
  })
  await run('new tools', { width: 1366, height: 768 }, toolsSheet, async ({ tab, row, px }) => {
    // The sheet as the view holds it, and where a scene point is on the page (from calc's box).
    const scene = () => tab.evaluate(() => JSON.parse(window.__leaf.view.getViewData()).elements.filter((e) => !e.isDeleted))
    // The view's text is the file's until the sheet changes, so sizes come from the page:
    // a body's offsetWidth is in scene units, and calc's top-left never moves.
    const sceneAt = async () => {
      const box = await tab.locator('[data-anchor-id="calc"] .math-element__body').boundingBox()
      const width = await tab.evaluate(() => document.querySelector('[data-anchor-id="calc"] .math-element__body').offsetWidth)
      const zoom = box.width / width
      return (x, y) => ({ x: box.x + (x - 40) * zoom, y: box.y + (y - 120) * zoom })
    }
    const at = await sceneAt()
    const lineOf = async (id, line) => {
      const box = await tab.locator(`[data-anchor-id="${id}"] [data-line="${line}"]`).boundingBox()
      return { x: box.x + Math.min(60, box.width / 2), y: box.y + box.height / 2 }
    }
    const click = async ({ x, y }) => {
      await tab.mouse.click(x, y)
      await tab.waitForTimeout(250)
    }
    const press = async (key) => {
      await tab.keyboard.press(key)
      await tab.waitForTimeout(250)
    }
    const shapeSwitch = () => tab.locator('.ConvertElementTypePopup').count()
    const typeOf = async (id) => (await scene()).find((e) => e.id === id)?.type
    const field = () => tab.evaluate(() => document.querySelector('.math-element__field')?.value ?? null)
    const lassoHint = () =>
      tab.evaluate(() => {
        const toolbar = document.querySelector('.App-toolbar')
        return toolbar && !toolbar.querySelector(':scope > .HintViewer') ? getComputedStyle(toolbar, '::before').content : null
      })
    const moreTools = async (name) => {
      await tab.locator('.App-toolbar__extra-tools-trigger').click()
      await tab.locator('.dropdown-menu-item', { hasText: name }).click()
      await tab.waitForTimeout(250)
    }

    // Tab: math in the selection opens no switch; drawings alone keep it (the control).
    await click(await lineOf('calc', 1))
    await press('Tab')
    const firstTab = await shapeSwitch()
    await press('Tab')
    row('Tab twice on a selected math element opens no shape switch and leaves it a rectangle', firstTab === 0 && (await shapeSwitch()) === 0 && (await typeOf('calc')) === 'rectangle', `switch ${firstTab}; type ${await typeOf('calc')}`)
    await tab.keyboard.down('Shift')
    await click(at(300, 170))
    await tab.keyboard.up('Shift')
    await press('Tab')
    row('with a drawing too, Tab opens none', (await shapeSwitch()) === 0 && (await typeOf('beside')) === 'rectangle')
    await press('Escape')
    await press('Escape')
    await click(at(300, 170))
    await press('Tab')
    const drawingSwitch = await shapeSwitch()
    await press('Tab')
    row('control: with only a drawing selected, Tab is Excalidraw’s switch', drawingSwitch === 1 && (await typeOf('beside')) === 'diamond', `switch ${drawingSwitch}; type ${await typeOf('beside')}`)
    await press('Escape')
    await press('ControlOrMeta+z')
    await press('Escape')

    // The bucket: B, then clicks inside math fill nothing; inside a drawing they do.
    const count = async () => (await scene()).length
    const before = await count()
    await click(at(400, 500))
    await press('b')
    await click(await lineOf('calc', 2))
    await click(await lineOf('pump', 5))
    row('the bucket inside a math element, and on a line of the pump sheet, adds no element', (await count()) === before, `${before} → ${await count()}`)
    await click(at(170, 160))
    await click(at(400, 200))
    const fills = (await scene()).filter((e) => e.type === 'line' && e.polygon)
    row(
      'a click inside a drawing fills it, the one on top of a math element included, and the bucket stays',
      fills.length === 2 && fills.every((f) => f.width < 170),
      fills.map((f) => `${px(f.width)} × ${px(f.height)}`).join(', '),
    )
    await press('Escape')

    // The lasso: a loop round lone and locked selects lone alone; Enter and a double-click edit under it.
    await moreTools('Lasso selection')
    const lasso = async () => {
      const loop = [at(20, 310), at(440, 310), at(440, 420), at(20, 420), at(20, 315)]
      await tab.mouse.move(loop[0].x, loop[0].y)
      await tab.mouse.down()
      for (const point of loop.slice(1)) await tab.mouse.move(point.x, point.y, { steps: 8 })
      await tab.mouse.up()
      await tab.waitForTimeout(400)
    }
    await lasso()
    const hint = await lassoHint()
    row('a lasso round a math element and a locked one selects the first, and its hint shows', hint === JSON.stringify('Double-click a line or press Enter to edit'), String(hint))
    await press('Enter')
    row('Enter under the lasso opens its last line', (await field()) === 'm = k * 2', String(await field()))
    await press('Escape')
    await press('Escape')
    // Esc under the lasso goes back to the selection tool, as Excalidraw's own Esc does.
    await moreTools('Lasso selection')
    const lone = (await scene()).find((e) => e.id === 'lone')
    await tab.mouse.move(...Object.values(await lineOf('lone', 0)))
    await tab.mouse.down()
    await tab.mouse.move((await lineOf('lone', 0)).x + 80, (await lineOf('lone', 0)).y + 60, { steps: 8 })
    await tab.mouse.up()
    await tab.waitForTimeout(300)
    const moved = (await scene()).find((e) => e.id === 'lone')
    row('a lasso drag begun inside a math element moves nothing', moved.x === lone.x && moved.y === lone.y, `${px(moved.x)}, ${px(moved.y)}`)
    await lasso()
    const first = await lineOf('lone', 0)
    await tab.mouse.dblclick(first.x, first.y)
    await tab.waitForTimeout(400)
    row('a double-click under the lasso opens the line clicked', (await field()) === 'k = 5 N', String(await field()))
    await press('Escape')
    await press('Escape')

    // A sticky note placed on a math element: under the math, and its double-click is the note's.
    await press('n')
    await click(await lineOf('calc', 1))
    await press('Escape')
    await press('Escape')
    const note = (await scene()).find((e) => e.type === 'stickynote')
    const order = (await scene()).map((e) => e.id)
    row('a sticky note is placed on the math element, above it in the scene', note !== undefined && order.indexOf(note.id) > order.indexOf('calc'))
    const drawnOver = await tab.evaluate(() => {
      const canvas = document.querySelector('canvas.interactive')
      const math = document.querySelector('[data-anchor-id="calc"]')
      return Boolean(canvas.compareDocumentPosition(math) & Node.DOCUMENT_POSITION_FOLLOWING)
    })
    row('the math is drawn over the note', drawnOver)
    const under = await lineOf('calc', 1)
    await tab.mouse.dblclick(under.x, under.y)
    await tab.waitForTimeout(400)
    const editing = await tab.locator('textarea.excalidraw-wysiwyg').count()
    row('a double-click on the note over math is the note’s', editing === 1 && (await field()) === null)
    await press('Escape')
    await press('Escape')

    // The trails (laser pointer, lasso, draw to shape) at the pointer, with the view inside a
    // contained box away from the window's corner, as an Obsidian tab is (svgLayer.ts).
    await tab.evaluate(() => {
      Object.assign(document.querySelector('.workspace').style, { position: 'absolute', left: '300px', top: '80px', right: '0', bottom: '0', height: 'auto', contain: 'strict' })
      window.dispatchEvent(new Event('resize'))
    })
    await tab.waitForTimeout(500)
    await click({ x: 1000, y: 600 })
    await press('k')
    await tab.mouse.move(900, 500)
    await tab.mouse.down()
    await tab.mouse.move(1000, 560, { steps: 12 })
    const trail = await tab.evaluate(() => {
      const path = [...document.querySelectorAll('.SVGLayer path')].find((p) => p.getAttribute('d'))
      if (!path) return null
      const { right, bottom } = path.getBoundingClientRect()
      return { right, bottom }
    })
    await tab.mouse.up()
    row(
      'in a contained box away from the window’s corner, the laser’s trail ends at the pointer',
      trail !== null && Math.abs(trail.right - 1000) < 30 && Math.abs(trail.bottom - 560) < 30,
      trail ? `trail ends at ${px(trail.right)}, ${px(trail.bottom)}; pointer at 1000, 560` : 'no trail',
    )
  })
  // ☰ → Preferences (section 8, Preferences; section 14, the probes become checks): the
  // twelve entries, a change kept in data.json and back after a restart, View mode
  // read-only for M, and the grid not remembered per device.
  await run('preferences', { width: 1366, height: 768 }, sheetAt(300, 200, 'a = 2 m\nb = a * 3'), async ({ tab, row }) => {
    const press = async (key) => {
      await tab.keyboard.press(key)
      await tab.waitForTimeout(300)
    }
    const openPreferences = async () => {
      await tab.locator('.main-menu-trigger').click()
      await tab.locator('.dropdown-menu-item', { hasText: 'Preferences' }).first().click()
      await tab.waitForSelector('.excalidraw-main-menu-preferences-submenu')
    }
    const entries = () =>
      tab.evaluate(() =>
        [...document.querySelectorAll('.excalidraw-main-menu-preferences-submenu .dropdown-menu-item, .excalidraw-main-menu-preferences-submenu .dropdown-menu-item-base')]
          .filter((item) => !item.parentElement.closest('.dropdown-menu-item, .dropdown-menu-item-base'))
          .map((item) => (item.querySelector('.dropdown-menu-item__text') ?? item).textContent.trim()),
      )
    const choose = async (label) => {
      await openPreferences()
      await tab.locator('.excalidraw-main-menu-preferences-submenu .dropdown-menu-item', { hasText: label }).first().click()
      await tab.waitForTimeout(300)
      await press('Escape')
      await press('Escape')
    }
    const data = () => tab.evaluate(() => window.__plugin.dataJson)
    const anchors = () => tab.evaluate(() => document.querySelectorAll('[data-anchor-id]').length)

    await openPreferences()
    const listed = await entries()
    row('☰ → Preferences holds Excalidraw’s twelve entries', listed.length === 12 && listed.includes('Minimap') && listed.includes('View mode'), listed.join(', '))
    await press('Escape')
    await press('Escape')

    // The grid first: Excalidraw turns Snap to objects off when the grid goes on.
    await choose('Toggle grid')
    await choose('Minimap')
    await choose('Snap to objects')
    const kept = await data()
    row(
      'Minimap and Snap to objects are kept in data.json, the grid isn’t',
      kept?.preferences?.minimapEnabled === true && kept.preferences.objectsSnapModeEnabled === true && !('gridModeEnabled' in (kept.preferences ?? {})),
      JSON.stringify(kept),
    )

    // View mode by its key: M then a click places nothing; Alt+R again and M places.
    await tab.mouse.click(1000, 600)
    await press('Alt+r')
    const before = await anchors()
    await press('m')
    await tab.mouse.click(900, 500)
    await tab.waitForTimeout(400)
    row('in View mode, M then a click places no math element', (await anchors()) === before, `${before} → ${await anchors()}`)
    row('the Sheet panel can still be opened from ☰ while More tools is gone', await tab.evaluate(async () => {
      document.querySelector('.main-menu-trigger').click()
      await new Promise((resolve) => setTimeout(resolve, 300))
      const item = document.querySelector('[data-testid="math-settings-item"]')
      item?.click()
      await new Promise((resolve) => setTimeout(resolve, 400))
      return !!item && /View mode is on/.test(document.querySelector('.sheet-panel__notice')?.textContent ?? '')
    }))
    await tab.mouse.click(1000, 600)
    await press('Alt+r')
    await press('m')
    await tab.mouse.click(900, 500)
    await tab.waitForTimeout(600)
    row('Alt+R turns it off, and M places again', (await anchors()) === before + 1, `${before} → ${await anchors()}`)

    // A restart: the same data.json, a fresh page.
    await tab.goto(`${origin}/`)
    await tab.evaluate(([sheet, m, d]) => window.__start(sheet, m, d), [sheetAt(300, 200, 'a = 2 m'), manifest, kept])
    await tab.waitForSelector('[data-anchor-id="calc"] .katex', { timeout: 30_000 })
    await tab.waitForTimeout(800)
    row('after a restart the minimap is back, and View mode is off', await tab.evaluate(() => !!document.querySelector('.excalidraw .minimap') && !document.querySelector('.sheet-panel__notice')))
  })
} finally {
  await browser.close()
  server.close()
}

for (const { where, check, ok, detail } of results) {
  console.log(`${where.padEnd(15)} ${ok ? 'yes' : 'NO '}  ${check}${detail ? `  (${detail})` : ''}`)
}
const failed = results.filter(({ ok }) => !ok)
if (failed.length || errors.length || results.length === 0) {
  console.error('Follow run failed (docs/spec-v1.md section 4, While editing a line):')
  for (const { where, check } of failed) console.error(`  - ${where}: ${check}`)
  for (const error of errors) console.error(`  - ${error}`)
  process.exit(1)
}
console.log('Follow run passed: the math stays on its box and the view follows the caret.')
