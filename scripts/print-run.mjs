// The print run (docs/spec-v1.md section 11, Print, and section 14, Print; M5,
// #81): the built web app in `dist/`, in headless Chromium, prints through
// Print… into real PDFs, which `scripts/pdf-read.mjs` reads back. The browser's
// dialog can't be driven headless, so the page's `window.print` is replaced by
// one that waits: while it waits the run asks Chromium for the PDF
// (`page.pdf`, print media, the page's own `@page` size), exactly what the
// dialog's Save as PDF prints at its defaults, then lets it return.
//
// - The pump sheet (section 15; its heading in Nunito, Excalidraw text) and the
//   true-position sheet, opened by a drop as a file and printed from ☰ →
//   Print… and from Ctrl+P (real keys): every line, its result, every table
//   row and each plot's chart on paper, no math missing (KaTeX's fonts in the
//   PDF), no text twice in the PDF's text, the footer on each page (the file's
//   name, the date and `2 of 3`), the paper the Page setting's, A4 portrait and
//   Letter landscape. Under ☰ → Language → Português (0.6.0) the pump sheet's
//   footer reads `2 de 3` and the same ISO date, and an untitled sheet's name
//   is Sem título.
// - Formulas with symbols (section 9a, In the result cell and print; #404), in both builds: a
//   sheet with a symbols line, a formula in its result cell and one wider than 320 px, which
//   Chromium lays out on a row of its own, its sum broken into lines of 320 px at most. On
//   paper: the symbols line, both formulas and their units, nothing twice, the page not shrunk.
// - The window's title is the plain name while the dialog is open and comes
//   back with its `●` after; the scene (its recovery copy), the `●` and the undo history are as
//   they were, and the print view is gone.
// - The browser's own Print (no Print…) prints the one line "Use Export… from
//   the app's menu", on one page; under ☰ → Language → Português, "Use
//   Exportar… no menu do app" (0.6.0; Export's words from 0.14.0).
// - Section 17's web items for M5: a drawing taller than a page, an image in
//   a drawing and dark mode, in one PDF; KaTeX 0.16.47's fonts; and a
//   hand-set Scale (`page.pdf`'s `scale`, the dialog's own setting).
// - A sheet whose pages can't be built: no dialog, the notice, the sheet as it was.
// - The plugin's Print… (section 11, Changed on 2026-11-15 and 2026-11-16): the
//   built `dist-plugin/main.js` against the fake `obsidian`, with every request
//   blocked and logged, prints the pump sheet from the "Export…" command and the
//   true-position sheet from ☰ → Export…, each through Export pages…. The pages are built in the hidden
//   frame, whose `print()` is stood in for the same way; Chromium can't print a
//   frame by itself (`page.pdf` prints a page), so the run prints the frame's
//   document as it is at that moment, its HTML and its constructed style
//   sheets, from a page of its own, and reads that PDF. It also reads the frame
//   itself: standards mode, KaTeX's fonts loaded there, no family without a
//   font, and a stand-in for Obsidian's own print rules that never reaches it.
//   The notice names the paper, the window's title is the plain name while the
//   dialog is open, and afterwards the frame and the notice are gone, the
//   title is back, the vault was never written and no request was made.
//
// - The formula library (section 8a, #378), in a build with it on: a placed block with its
//   figure grouped beside it, on paper as it is.
// - A picture (section 11a; section 14, 0.14.0: Export; #488), in every build since 0.14.0
//   (#491): the probe's test sheet in dark mode,
//   the whole sheet and a selection, in both built homes with every request off this machine
//   blocked, each through ☰ → Export… and the chooser's Copy (#489): one `image/png` item on the
//   clipboard and nothing else, read back from it, and `Picture copied.` Each PNG is the size the
//   scale rule says, no `<style>` or `<link>` is added, nothing is requested (on the web, KaTeX's
//   faces from the app's own address, once), and its math is placed as the engine paints the same
//   copies (`scripts/picture-measure.mjs`), the copies read from the SVG the app decodes. Print…'s
//   routes above are Export… → Export pages…, and Ctrl+P still prints.
//
// Run: `node scripts/print-run.mjs` (`npm run test:print`), after `npm run
// build`. PRINT_RUN_PDFS=<folder> keeps each PDF.

import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { readPdf } from './pdf-read.mjs'
import { measurePlacement, pngSize, ruleScale } from './picture-measure.mjs'
import { chromium, dist, REQUIRE_SHIM, root, serve, web } from './plugin-page.mjs'


const fonts = join(root, 'node_modules/@excalidraw/excalidraw/dist/prod/fonts')
/** The probe's test sheet (docs/research/export-png-probe.md): math, tables, plots, 50%, rotated, text, an image. */
const PROBE_SHEET = await readFile(join(root, 'docs/research/export-png-probe/Export probe test.excalimathpad.txt'), 'utf8')
/** A line of the picture's own code, which each built home holds. */
const PICTURE_CODE = 'there is nothing to picture'
/** The most blocks the engine's paint inks that the picture may draw otherwise: the route measured 0 of 5,219. */
const PLACEMENT_SHARE = 0.005
const PDFS = process.env.PRINT_RUN_PDFS
if (PDFS) await mkdir(PDFS, { recursive: true })

// The plugin's page: the fake `obsidian` bundled for the browser, then the built main.js.
/** The window's title as Obsidian sets it, which the dialog's Save as names the PDF from (section 17, M5). */
const OBSIDIAN_TITLE = 'Pump-Sizing - Vault - Obsidian'
const pluginPage = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${OBSIDIAN_TITLE}</title>
<link rel="stylesheet" href="/plugin/styles.css">
<style>html,body{margin:0;height:100%}.workspace,.workspace-leaf,.workspace-leaf-content,.view-content{height:100%}
/* A stand-in for Obsidian's own print rules: were they to reach the frame, it would print nothing. */
@media print { body > * { display: none !important } .print-view { display: none !important } }</style>
</head><body>
<script src="/plugin/fake-obsidian.js"></script>
<script>
  ${REQUIRE_SHIM}
</script>
<script src="/plugin/main.js"></script>
<script>
  window.__open = async (path, sheet, manifest) => {
    const app = new FakeObsidian.App()
    app.vault.add(path, sheet)
    const plugin = new module.exports.default(app, manifest)
    await plugin.onload()
    const leaf = app.workspace.getLeaf()
    await leaf.openFile(new FakeObsidian.TFile(path))
    app.workspace.setActiveLeaf(leaf)
    window.__app = app
    window.__plugin = plugin
    window.__leaf = leaf
  }
</script>
</body></html>`

const { server, origin } = await serve({ pages: { '/plugin.html': pluginPage }, pluginAt: '/plugin', webAt: '/' })

/** The acceptance sheets' lines (section 15), as their tables list them. */
const linesOf = async (file) =>
  [...(await readFile(join(root, 'docs/acceptance', file), 'utf8')).matchAll(/^\| (c|\d+[a-z]?) \| `(.+?)` \|(?: (`.+?`|—) \|)?/gm)].map(
    ([, , source, stored]) => (stored && stored !== '—' ? `${source} ${stored.slice(1, -1)}` : source),
  )
const PUMP = await linesOf('pump-sizing.md')
const TRUE_POSITION = await linesOf('true-position.md')

/**
 * A sheet for a formula's own row (section 9a, In the result cell and print): `sigma`'s formula
 * fits its result cell; `u`'s is twelve terms over `c`, wider than 320 px there, so it goes
 * under its equation, where its numerator breaks into lines.
 */
const FORMULAS = [
  'symbols N in kN, a in mm, b in mm, c in mm, d in mm, e in mm',
  'A = a b',
  'sigma = N / A',
  'P_1 = a b + 2 a c - 3 a d + 4 a e + 5 b c - 6 b d',
  'P_2 = 7 b e + 8 c d - 9 c e + 10 d e + 11 a^2 - 12 b^2',
  'u = (P_1 + P_2) / c in mm # per width',
  'k = 4 m',
]
/** The widest a formula is in its result cell, and a line of its own row (section 9a), in px. */
const FORMULA_CAP = 320
/** What an A4 portrait page holds across, in px: 210 mm less two 15 mm margins (section 11). */
const A4_ROOM = ((210 - 30) / 25.4) * 96

const heading = (id, x, y, text) => ({
  id, type: 'text', x, y, width: 220, height: 35, angle: 0, strokeColor: '#1e1e1e', backgroundColor: 'transparent',
  fillStyle: 'solid', strokeWidth: 2, strokeStyle: 'solid', roughness: 1, opacity: 100, groupIds: [], frameId: null,
  roundness: null, seed: 1, version: 1, versionNonce: 1, isDeleted: false, boundElements: null, updated: 1, link: null,
  locked: false, text, originalText: text, fontSize: 28, fontFamily: 6, textAlign: 'left', verticalAlign: 'top',
  containerId: null, lineHeight: 1.25, autoResize: true,
})
const math = (id, x, y, source) => ({ id, type: 'rectangle', x, y, width: 160, height: 60, customData: { kind: 'math', source } })
const sheetFile = (elements, { page, files = {} } = {}) =>
  JSON.stringify({
    type: 'excalidraw',
    version: 2,
    elements,
    appState: {},
    files,
    // Format 1: a clause in a line moves to its stored format as the sheet opens (section 7).
    excalimathpad: { format: 1, ...(page ? { settings: { page } } : {}) },
  })

const browser = await chromium.launch()
const results = []
const errors = []
const row = (where, check, ok, detail = '') => results.push({ where, check, ok: !!ok, detail })

/** A page on the web app, with the sheet `text` dropped on it as `name`. */
async function open(where, { name, text, width = 1280, height = 900 }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })
  // Nothing leaves this machine: Excalidraw's fonts come from its own package, not its CDN.
  await context.route((to) => !to.href.startsWith(origin), async (route) => {
    const font = route.request().url().match(/\/dist\/prod\/fonts\/(.+)$/)
    if (!font) return route.abort()
    try {
      return route.fulfill({ body: await readFile(join(fonts, decodeURIComponent(font[1]))), contentType: 'font/woff2' })
    } catch {
      return route.abort()
    }
  })
  const tab = await context.newPage()
  tab.on('pageerror', (error) => errors.push(`${where}: ${error.message}`))
  // The dialog, stood in for: `print()` waits until the run has its PDF.
  await tab.addInitScript(() => {
    window.__prints = []
    window.print = () =>
      new Promise((resolve) => {
        window.__prints.push({ title: document.title, view: !!document.querySelector('.print-view'), resolve })
      })
  })
  await tab.goto(`${origin}/`)
  await tab.waitForSelector('.excalidraw .main-menu-trigger', { timeout: 30_000 })
  if (text) {
    await tab.evaluate(([name, text]) => {
      const transfer = new DataTransfer()
      transfer.items.add(new File([text], name, { type: 'application/json' }))
      const event = new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true })
      document.querySelector('.excalidraw canvas').dispatchEvent(event)
    }, [name, text])
    await tab.waitForFunction((name) => document.querySelector('[data-testid="file-name"]')?.textContent?.includes(name), name, { timeout: 30_000 })
    await tab.waitForSelector('.math-element .katex', { timeout: 30_000 })
    await tab.waitForTimeout(1500)
  }
  return { context, tab }
}

/** The page's state: what printing must leave alone. */
const state = (tab) =>
  tab.evaluate(() => ({
    title: document.title,
    name: document.querySelector('[data-testid="file-name"]')?.textContent,
    undo: document.querySelector('[data-testid="button-undo"]')?.disabled ?? null,
    redo: document.querySelector('[data-testid="button-redo"]')?.disabled ?? null,
    view: !!document.querySelector('.print-view'),
    styles: document.adoptedStyleSheets.length,
    field: !!document.querySelector('.math-element__field'),
    toast: document.querySelector('.Toast__message')?.textContent ?? null,
  }))

/** What the overlay shows: each row's results, each table row's cells and each chart, for the PDF to hold. */
const shown = (tab) =>
  tab.evaluate(() =>
    [...document.querySelectorAll('.math-overlay > [data-anchor-id] [data-line]')].map((row) => ({
      line: row.getAttribute('aria-label'),
      results: [...row.querySelectorAll('[data-text]')].map((cell) => cell.getAttribute('data-text')),
      cells: [...row.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((td) => td.textContent).join('')),
      chart: row.querySelector('.math-element__plot-chart > svg') ? [...row.querySelectorAll('.math-element__plot-chart text')].map((t) => t.textContent) : null,
      legend: [...row.querySelectorAll('.math-element__legend, [class*="legend"] .katex')].length,
    })),
  )

/**
 * What each print page paints as text, from the DOM while the dialog is open:
 * every text node shown (visibility visible, laid out), KaTeX's hidden MathML
 * left out, in each page's box; and the footer's three parts.
 */
const painted = (tab, frame = null) =>
  tab.evaluate((frame) => {
    // The page itself on the web; the plugin's print frame there.
    const doc = frame ? document.querySelector(frame).contentDocument : document
    return [...doc.querySelectorAll('.print-view__page')].map((page) => {
      const walker = doc.createTreeWalker(page, NodeFilter.SHOW_TEXT)
      let text = ''
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const element = node.parentElement
        if (!element || element.closest('.katex-mathml, style, title, desc, metadata')) continue
        if (doc.defaultView.getComputedStyle(element).visibility !== 'visible' || element.getClientRects().length === 0) continue
        text += node.data
      }
      // The scale each slice of the sheet is drawn at (section 11, Scale): 1 unless the sheet is wider than the page.
      const scales = [...page.querySelectorAll('[style*="scale("]')].map((box) => Number(box.style.transform.match(/scale\(([^)]+)\)/)?.[1]))
      return { text, scales, footer: [...page.querySelectorAll('.print-view__footer > span')].map((span) => span.textContent) }
    })
  }, frame)

/** Text as searched: no spaces, no private-use glyphs (a font's alternate figures), the result's plain forms as KaTeX sets them. */
const SUPERSCRIPT = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '−' }
const norm = (text) =>
  text
    .replace(/[\s​-]/g, '')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]/g, (c) => SUPERSCRIPT[c])
    .replaceAll('^', '')
    .replaceAll('·', '⋅')
    .replaceAll('-', '−')
const count = (haystack, needle) => (needle ? haystack.split(needle).length - 1 : 0)
/** Each letter and how often it appears: the PDF's text and the page's painted text must hold the same. */
const letters = (text) => {
  const counts = new Map()
  for (const c of text.match(/\p{L}/gu) ?? []) counts.set(c, (counts.get(c) ?? 0) + 1)
  return counts
}
const lettersDiffer = (a, b) => {
  const x = letters(a)
  const y = letters(b)
  return [...new Set([...x.keys(), ...y.keys()])].filter((c) => (x.get(c) ?? 0) !== (y.get(c) ?? 0)).map((c) => `${c} ${x.get(c) ?? 0}/${y.get(c) ?? 0}`)
}

/** Starts Print… with `how`, waits for the dialog, prints the PDF meanwhile; returns it, what the page painted and the state then. */
async function printWith(tab, how, pdfOptions = {}) {
  const before = await tab.evaluate(() => window.__prints.length)
  await how()
  await tab.waitForFunction((n) => window.__prints.length > n, before, { timeout: 30_000 })
  const during = await tab.evaluate(() => ({
    title: window.__prints.at(-1).title,
    pages: document.querySelectorAll('.print-view__page').length,
    // Dark mode reaches no page: no filter on the view or above a copy, the drawings' SVG exported light.
    filters: [...document.querySelectorAll('.print-view .math-element, .print-view svg')].flatMap((node) => {
      const found = []
      for (let at = node; at && at !== document.documentElement; at = at.parentElement) {
        const filter = getComputedStyle(at).filter
        if (filter && filter !== 'none') found.push(filter)
      }
      return found
    }),
  }))
  const pages = await painted(tab)
  const pdf = await tab.pdf({ preferCSSPageSize: true, ...pdfOptions })
  await tab.evaluate(() => window.__prints.at(-1).resolve())
  await tab.waitForTimeout(400)
  return { pdf, during, pages, read: readPdf(pdf) }
}

/**
 * The sheet as the web app keeps it while dirty: its recovery copy in
 * IndexedDB (section 7), written 500 ms after each scene change, so a print
 * that touched the scene would leave a different one.
 */
async function recoveryCopy(tab) {
  await tab.waitForTimeout(1200)
  return tab.evaluate(
    () =>
      new Promise((resolve) => {
        const request = indexedDB.open('excalimathpad')
        request.onsuccess = () => {
          const get = request.result.transaction('recovery', 'readonly').objectStore('recovery').getAll()
          get.onsuccess = () => resolve(get.result.at(-1)?.text ?? null)
          get.onerror = () => resolve(null)
        }
        request.onerror = () => resolve(null)
      }),
  )
}

/** ☰ → Export… → Export pages… (section 11a: section 11's Print… exactly). */
const fromMenu = (tab) => async () => {
  await openChooser(tab)
  await tab.click('[data-testid="export-pages"]')
}
const fromKeys = (tab) => () => tab.keyboard.press('Control+P')
/** ☰ → Language → Português (section 8, Language), waiting for Excalidraw to show it, ☰ closed again. */
async function choosePortuguese(tab) {
  await tab.click('[data-testid="main-menu-trigger"]')
  await tab.selectOption('[data-testid="language-select"]', 'pt-BR')
  await tab.waitForFunction(() => document.querySelector('[data-testid="toolbar-rectangle"]')?.title.startsWith('Retângulo'), null, { timeout: 10_000 }).catch(() => null)
  await tab.keyboard.press('Escape')
}
const keep = async (name, pdf) => PDFS && writeFile(join(PDFS, `${name}.pdf`), pdf)
const PAPER = { A4: [210, 297], Letter: [215.9, 279.4] }
const paperOk = (read, size, orientation) => {
  const [a, b] = PAPER[size].map((mm) => (mm / 25.4) * 72)
  const [w, h] = orientation === 'portrait' ? [a, b] : [b, a]
  return read.pages.every((p) => Math.abs(p.width - w) < 1 && Math.abs(p.height - h) < 1)
}
const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** The checks every printed sheet answers (section 11; #81's acceptance). */
function checkSheet(where, name, rows, { read, pages, during }, { size = 'A4', orientation = 'portrait', of = 'of' } = {}) {
  const all = norm(read.pages.map((p) => p.text).join(''))
  row(where, `${read.pages.length} pages, ${size} ${orientation}, as many as the print view drew`, read.pages.length === during.pages && read.pages.length === pages.length && paperOk(read, size, orientation), read.pages.map((p) => `${Math.round(p.width)}×${Math.round(p.height)} pt`).join(', '))
  const differ = read.pages.map((p, i) => lettersDiffer(p.text, pages[i]?.text ?? ''))
  row(where, 'each page’s PDF text holds exactly the letters the page paints: no math missing, nothing twice', differ.every((d) => d.length === 0), differ.map((d, i) => `p${i + 1}: ${d.slice(0, 8).join(', ') || 'same'}`).join('; '))
  const results = rows.flatMap((r) => r.results).filter(Boolean)
  // A list's summary sets its `…` before its last value.
  const missing = results.filter((r) => !all.replaceAll('…', '').includes(norm(r).replaceAll('…', '')))
  row(where, `every result on paper (${results.length})`, results.length > 0 && missing.length === 0, missing.join(' | '))
  const cells = rows.flatMap((r) => r.cells)
  const wrong = cells.filter((c) => count(all, norm(c)) !== 1)
  row(where, `every table row on paper once (${cells.length})`, wrong.length === 0, wrong.slice(0, 5).join(' | '))
  const charts = rows.filter((r) => r.chart)
  // A chart's labels, letters and digits only: the system font sets some signs as alternate glyphs.
  const alnum = (text) => text.replace(/[^\p{L}\p{N}]/gu, '')
  const chartText = charts.flatMap((r) => r.chart).map(alnum).filter((t) => /\p{L}/u.test(t))
  const paper = alnum(all)
  row(where, `every chart on paper (${charts.length}), with its labels`, charts.length > 0 && chartText.every((t) => paper.includes(t)), chartText.filter((t) => !paper.includes(t)).join(' | '))
  row(where, 'KaTeX’s fonts are in the PDF', ['KaTeX_Main-Regular', 'KaTeX_Math-Italic'].every((f) => read.fonts.includes(f)), read.fonts.filter((f) => f.startsWith('KaTeX')).join(', '))
  const footers = pages.map((p) => p.footer)
  row(
    where,
    `the footer on each page: ${name}, ${today()}, "k ${of} ${pages.length}"`,
    footers.every((f, i) => f[0] === name && f[1] === today() && f[2] === `${i + 1} ${of} ${pages.length}`) &&
      read.pages.every((p, i) => norm(p.text).replace(/[−-]/g, '').includes(norm(`${name}${today().replaceAll('-', '')}${i + 1}${of}${pages.length}`).replace(/[−-]/g, ''))),
    footers.map((f) => f.join(' · ')).join(' / '),
  )
}

/**
 * The formulas sheet's rows as Chromium lays them out on screen: what each result cell and each
 * own row paints (KaTeX's hidden MathML and anything out of sight left out), and the widths
 * section 9a's rule reads.
 */
const formulaRows = (tab) =>
  tab.evaluate(() => {
    const paints = (node) => {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
      let text = ''
      for (let at = walker.nextNode(); at; at = walker.nextNode()) {
        const element = at.parentElement
        if (element.closest('.katex-mathml') || getComputedStyle(element).visibility !== 'visible') continue
        text += at.data
      }
      return text
    }
    return [...document.querySelectorAll('.math-overlay > [data-anchor-id] [data-line]')].map((row) => {
      const cell = row.querySelector('.math-element__result')
      const own = row.querySelector('.math-element__formula-row')
      const equation = row.querySelector('.math-element__equation')
      return {
        symbols: row.classList.contains('is-symbols') ? paints(row) : null,
        cell: cell ? paints(cell) : null,
        inCell: row.querySelector('.math-element__formula > .math-element__tex')?.offsetWidth ?? null,
        own: own && {
          paints: paints(own),
          under: own.offsetTop >= equation.offsetTop + equation.offsetHeight,
          width: own.querySelector('.math-element__formula-shown > .math-element__tex').offsetWidth,
          tex: own.querySelector('.math-element__formula-shown annotation').textContent,
        },
        body: row.closest('.math-element__body').offsetWidth,
      }
    })
  })

/** The checks the formulas sheet answers, on screen and on paper (section 9a; #404). */
function checkFormulas(where, rows, { read, pages, during }) {
  const [declared, , sigma, , , u] = rows
  row(where, 'the symbols line is drawn as math across its row', declared.symbols !== null && norm(declared.symbols).startsWith('symbolsNinkN,ainmm'), declared.symbols)
  row(where, `a formula of ${FORMULA_CAP} px or less stays in its result cell, its unit after it`, sigma.inCell > 0 && sigma.inCell <= FORMULA_CAP && sigma.own === null && norm(sigma.cell) === norm('a⋅b N Pa'), `${sigma.inCell} px, "${sigma.cell}"`)
  row(where, `a formula wider than ${FORMULA_CAP} px there is on its own row, under its equation: =, the formula, its unit`, u.inCell > FORMULA_CAP && u.own !== null && u.own.under && norm(u.own.paints).startsWith('=') && norm(u.own.paints).includes('a⋅b+2⋅a⋅c−3⋅a⋅d+4⋅a⋅e') && norm(u.own.paints).endsWith('mm'), `${u.inCell} px in the cell, "${u.own?.paints}"`)
  row(where, 'its result cell shows nothing', u.cell === '', `"${u.cell}"`)
  row(where, `its numerator is broken into lines under one bar, none wider than ${FORMULA_CAP} px`, u.own !== null && u.own.width <= FORMULA_CAP && /^\\displaystyle \\dfrac\{\\begin\{aligned\}.+\\\\.+\\end\{aligned\}\}\{c\}$/.test(u.own.tex), `${u.own?.width} px`)
  row(where, 'so the element is no wider than the page', u.body <= A4_ROOM, `${u.body} px of ${Math.round(A4_ROOM)}`)
  const scales = pages.flatMap((p) => p.scales)
  row(where, 'one A4 page, not shrunk: the sheet at 100%', read.pages.length === 1 && during.pages === 1 && paperOk(read, 'A4', 'portrait') && scales.length > 0 && scales.every((scale) => scale === 1), `${read.pages.length} pages, scale ${[...new Set(scales)].join(', ')}`)
  const differ = lettersDiffer(read.pages[0]?.text ?? '', pages[0]?.text ?? '')
  row(where, 'the PDF holds exactly the letters the page paints: no math missing, and the formula once', differ.length === 0, differ.slice(0, 8).join(', ') || 'same')
  const all = norm(read.pages.map((p) => p.text).join(''))
  const wanted = ['symbolsNinkN,ainmm', 'a⋅b+2⋅a⋅c−3⋅a⋅d+4⋅a⋅e', '+5⋅b⋅c−6⋅b⋅d+7⋅b⋅e', '+8⋅c⋅d−9⋅c⋅e+10⋅d⋅e', 'Pa', 'perwidth', '4m']
  row(where, 'the symbols line, the formula’s lines and both units are on paper', wanted.every((part) => all.includes(part)) && count(all, 'a⋅b+2⋅a⋅c−3⋅a⋅d+4⋅a⋅e') === 1, wanted.filter((part) => !all.includes(part)).join(' | '))
}

const FRAME = 'iframe.excalimathpad-print-frame'

/**
 * Excalidraw's own two messages as it puts its fonts inside the drawings' SVG
 * in the plugin, where font subsetting is trimmed (section 12a, One source, two
 * builds): it has no worker, its subsetting throws, and it falls back to the
 * whole font, a data: URL. The heading's Nunito in the PDF shows the fallback
 * works; any other console error fails the run.
 */
const excalidrawsFontFallback = (text) =>
  (text.startsWith('Failed to use workers for subsetting') && text.includes('WorkerUrlNotDefinedError')) ||
  (text.startsWith('Failed to fetch font family') && text.includes('is not in the plugin'))

/**
 * The plugin's page with `text` opened from the vault at `path`. Every request
 * that isn't to this page's own server is blocked and logged in `blocked`,
 * and every request at all after the sheet is up is logged in `late`.
 */
async function openPlugin(where, { path, text, width = 1400, height = 900 }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })
  const blocked = []
  await context.route('**/*', (route) => {
    const url = route.request().url()
    if (url.startsWith(`${origin}/`)) return route.continue()
    blocked.push(url)
    return route.abort('blockedbyclient')
  })
  context.on('websocket', (socket) => blocked.push(socket.url()))
  // The system's dialog, stood in for: the frame's `print()` waits until the run has its PDF.
  await context.addInitScript((frame) => {
    if (!window.frameElement?.matches(frame)) return
    const host = window.parent
    window.print = () =>
      new Promise((resolve) => {
        host.__framePrints = host.__framePrints ?? []
        host.__framePrints.push({ title: host.document.title, resolve })
      })
  }, FRAME)
  const tab = await context.newPage()
  tab.on('pageerror', (error) => errors.push(`${where}: ${error.message}`))
  tab.on('console', (message) => {
    if (message.type() !== 'error' || excalidrawsFontFallback(message.text())) return
    errors.push(`${where} console: ${message.text().slice(0, 300)}`)
  })
  await tab.goto(`${origin}/plugin.html`)
  const manifest = JSON.parse(await readFile(join(dist, 'manifest.json'), 'utf8'))
  await tab.evaluate(([path, text, manifest]) => window.__open(path, text, manifest), [path, text, manifest])
  await tab.waitForSelector('.math-element .katex', { timeout: 30_000 })
  await tab.waitForTimeout(1500)
  const late = []
  tab.on('request', (request) => late.push(request.url()))
  return { context, tab, blocked, late }
}

/** The plugin's state: what printing must leave alone, and what it shows. */
const pluginState = (tab) =>
  tab.evaluate((frame) => ({
    title: document.title,
    frames: document.querySelectorAll(frame).length,
    view: !!document.querySelector('.print-view'),
    styles: document.adoptedStyleSheets.length,
    data: window.__leaf.view.getViewData(),
    writes: window.__app.vault.writes.length,
    notices: [...FakeObsidian.notices],
    hidden: [...FakeObsidian.hiddenNotices],
  }), FRAME)

/**
 * The frame's document as it is while the dialog waits, printed from a page of
 * its own (Chromium's PDF prints a page, not a frame): its HTML, then its
 * constructed style sheets, its fonts loaded, at its own `@page` size. That
 * page is offline too.
 */
async function framePdf(tab) {
  const copy = await tab.evaluate((frame) => {
    const doc = document.querySelector(frame).contentDocument
    return {
      html: doc.documentElement.outerHTML,
      css: doc.adoptedStyleSheets.map((sheet) => [...sheet.cssRules].map((rule) => rule.cssText).join('\n')),
    }
  }, FRAME)
  const context = await browser.newContext({ deviceScaleFactor: 1 })
  await context.route('**/*', (route) => route.abort())
  try {
    const page = await context.newPage()
    await page.setContent(`<!doctype html>${copy.html}`)
    await page.evaluate(async (css) => {
      document.adoptedStyleSheets = css.map((text) => {
        const sheet = new CSSStyleSheet()
        sheet.replaceSync(text)
        return sheet
      })
      void document.body.offsetHeight
      await document.fonts.ready
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      await document.fonts.ready
    }, copy.css)
    return await page.pdf({ preferCSSPageSize: true })
  } finally {
    await context.close()
  }
}

/**
 * The plugin's "Export…" command, then the chooser's Export pages… (section 11a: section 11's
 * Print… exactly, with its paper notice).
 */
const fromCommand = (tab) => async () => {
  await tab.evaluate(() => {
    // Export… keeps Print…'s id (section 14, As built #489).
    const command = window.__plugin.commands.find(({ id }) => id === 'print')
    if (!FakeObsidian.runCommand(command)) throw new Error('Export… isn’t offered')
  })
  await tab.waitForSelector('.export-chooser [role="dialog"]', { timeout: 10_000 })
  await tab.click('[data-testid="export-pages"]')
}

/** Starts the plugin's Print… with `how`, waits for the frame's dialog, prints the frame meanwhile. */
async function printPluginWith(tab, how) {
  const before = await tab.evaluate(() => window.__framePrints?.length ?? 0)
  await how()
  await tab.waitForFunction((n) => (window.__framePrints?.length ?? 0) > n, before, { timeout: 30_000 })
  const during = await tab.evaluate((frame) => {
    const element = document.querySelector(frame)
    const doc = element.contentDocument
    const faces = [...doc.fonts].filter((face) => face.status === 'loaded').map((face) => face.family.replaceAll('"', ''))
    const known = new Set([...doc.fonts].map((face) => face.family.replaceAll('"', '')))
    // Every family KaTeX draws the pages in has its font in the frame (as the blocked run asks of the view).
    const drawn = [...doc.querySelectorAll('.print-view .katex, .print-view .katex *')]
      .filter((node) => node.childElementCount === 0 && node.textContent.trim() !== '')
      .map((node) => doc.defaultView.getComputedStyle(node).fontFamily.split(',')[0].replaceAll('"', '').trim())
    return {
      title: window.__framePrints.at(-1).title,
      pages: doc.querySelectorAll('.print-view__page').length,
      compat: doc.compatMode,
      inView: element.ownerDocument === document,
      katex: [...new Set(faces)].filter((face) => face.startsWith('KaTeX_')).sort(),
      unfonted: [...new Set(drawn)].filter((family) => family.startsWith('KaTeX_') && !known.has(family)),
      obsidianPrintRule: doc.adoptedStyleSheets.some((sheet) => [...sheet.cssRules].some((rule) => rule.cssText.includes('.print-view { display: none'))),
    }
  }, FRAME)
  const state = await pluginState(tab)
  const pages = await painted(tab, FRAME)
  const pdf = await framePdf(tab)
  await tab.evaluate(() => window.__framePrints.at(-1).resolve())
  await tab.waitForTimeout(400)
  return { pdf, during: { ...during, state }, pages, read: readPdf(pdf) }
}

/** The checks every plugin print answers besides `checkSheet`'s. */
function checkPlugin(where, notice, before, after, printed, { blocked, late }) {
  const { during } = printed
  row(where, 'the pages are in a hidden frame in the view’s own window, in standards mode, and not on the view’s page', during.inView && during.state.frames === 1 && during.compat === 'CSS1Compat' && !during.state.view && during.state.styles === before.styles, `${during.state.frames} frame, ${during.compat}`)
  row(where, 'KaTeX’s fonts are loaded inside the frame, and every family KaTeX draws there has one', ['KaTeX_Main', 'KaTeX_Math'].every((face) => during.katex.includes(face)) && during.unfonted.length === 0, `${during.katex.join(', ')}${during.unfonted.length ? `; no font: ${during.unfonted.join(', ')}` : ''}`)
  row(where, 'Obsidian’s own print rules don’t reach the frame: only the app’s style sheets are copied', !during.obsidianPrintRule && printed.read.pages.length > 0)
  row(where, `the notice before the dialog: "${notice}", shown until it closes`, during.state.notices.at(-1) === notice && !during.state.hidden.includes(notice) && after.hidden.includes(notice), during.state.notices.at(-1))
  row(where, 'the window’s title is the plain name while the dialog is open, and comes back after', during.title === 'pump-sizing' && before.title === OBSIDIAN_TITLE && after.title === before.title, `${before.title} → ${during.title} → ${after.title}`)
  row(where, 'afterwards the frame is gone, no styles are left, the sheet is as it was and the vault was never written', after.frames === 0 && !after.view && after.styles === before.styles && after.data === before.data && after.writes === 0 && !after.notices.includes("The pages couldn't be built, so nothing was printed."), `${after.frames} frames, ${after.writes} writes`)
  row(where, 'no request: none blocked, and none made at all while printing', blocked.length === 0 && late.length === 0, [...blocked, ...late].slice(0, 3).join(' | '))
}

/** Whether ☰ offers Export… (section 11a), ☰ closed again after. */
async function offersExport(tab) {
  await tab.click('[data-testid="main-menu-trigger"]')
  const offered = (await tab.locator('[data-testid="export-item"]').count()) > 0
  await tab.keyboard.press('Escape')
  return offered
}

/** ☰ → Export…, waiting for the chooser; returns its area line. */
async function openChooser(tab) {
  if (!(await tab.isVisible('[data-testid="export-item"]'))) await tab.click('[data-testid="main-menu-trigger"]')
  await tab.click('[data-testid="export-item"]')
  await tab.waitForSelector('.export-chooser [role="dialog"]', { timeout: 10_000 })
  return tab.textContent('[data-testid="export-area"]')
}

/**
 * Keeps the math's SVG each picture decodes (section 14, Compose: always from a `data:` URL): the
 * run's own record of what the picture was drawn from, so the math's placement can be measured
 * against the engine's paint of the same copies. It changes nothing the page does.
 */
const recordSvgs = (tab) =>
  tab.evaluate(() => {
    if (window.__svgs) return
    window.__svgs = []
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
    const prefix = 'data:image/svg+xml;charset=utf-8,'
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      ...src,
      set(value) {
        if (typeof value === 'string' && value.startsWith(prefix)) window.__svgs.push(decodeURIComponent(value.slice(prefix.length)))
        src.set.call(this, value)
      },
    })
  })

/**
 * The region a picture's math was laid out on, from its SVG, parsed in the page: its size, and the
 * slice's origin (`scale(…) translate(-x px, -y px)`, printView's `slice`). Null with the reason
 * when it can't be read, so a failing row says why.
 */
function regionIn(svg) {
  if (!svg) return { region: null, why: `${window.__svgs.length} SVGs recorded` }
  const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml')
  const root = parsed.documentElement
  const slice = parsed.querySelector('[class~="print-view__slice"]')
  const style = slice?.getAttribute('style') ?? ''
  const origin = /translate\(\s*(-?[\d.]+(?:e[-+]?\d+)?)px\s*,\s*(-?[\d.]+(?:e[-+]?\d+)?)px\s*\)/.exec(style)
  const width = parseFloat(root.getAttribute('width') ?? '')
  const height = parseFloat(root.getAttribute('height') ?? '')
  if (root.localName !== 'svg' || !origin || !(width > 0) || !(height > 0)) {
    return { region: null, why: `root <${root.localName}> ${root.getAttribute('width')} × ${root.getAttribute('height')}; slice ${slice ? `style "${style.slice(0, 120)}"` : 'not found'}` }
  }
  return { region: { x: -Number(origin[1]), y: -Number(origin[2]), width, height }, why: '' }
}

/**
 * One picture of the sheet as it is selected now, through ☰ → Export… → Copy (section 11a): the
 * chooser's area line, the notice, what the clipboard holds afterwards and its PNG, the region and
 * the scale it was drawn at (from the math's SVG, by the rule), the `<style>` and `<link>` elements
 * added to any document meanwhile, and the requests made meanwhile. With a `drag`, an area is
 * picked first (An area, 0.14.1).
 */
async function takePicture(tab, { vault, drag = null }) {
  await recordSvgs(tab)
  // The last picture's toast, closed, so the notice read below is this picture's.
  if (!vault && (await tab.locator('.Toast .close').count())) {
    await tab.click('.Toast .close')
    await tab.waitForSelector('.Toast', { state: 'detached', timeout: 10_000 })
  }
  let area = await openChooser(tab)
  if (drag) area = await pickArea(tab, drag)
  const requests = []
  // A data: URL is no request: the picture's own image and fonts are data: URLs.
  const listen = (request) => request.url().startsWith('data:') || requests.push(request.url())
  tab.on('request', listen)
  await tab.evaluate(() => {
    window.__svgs.length = 0
    window.__added = []
    window.__watch = new MutationObserver((records) => {
      for (const record of records) for (const node of record.addedNodes) if (node.nodeName === 'STYLE' || node.nodeName === 'LINK') window.__added.push(node.nodeName)
    })
    window.__watch.observe(document, { childList: true, subtree: true })
    if (window.FakeObsidian) FakeObsidian.notices.length = 0
    window.__copyStarted = performance.now()
  })
  await tab.click('[data-testid="export-copy"]')
  const closed = (await tab.locator('.export-chooser').count()) === 0
  const notice = await tab.waitForFunction(
    (vault) => (vault ? FakeObsidian.notices.at(-1) : document.querySelector('.Toast__message')?.textContent) ?? null,
    vault,
    { timeout: 30_000 },
  ).then((handle) => handle.jsonValue())
  const taken = await tab.evaluate(async () => {
    const ms = Math.round(performance.now() - window.__copyStarted)
    await new Promise((resolve) => setTimeout(resolve, 50))
    window.__watch.disconnect()
    const items = await navigator.clipboard.read()
    const types = items.map((item) => [...item.types])
    const png = items.length === 1 && items[0].types.includes('image/png') ? await items[0].getType('image/png') : null
    const bytes = png ? new Uint8Array(await png.arrayBuffer()) : new Uint8Array()
    let text = ''
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return { base64: btoa(text), type: png?.type ?? null, types, svg: window.__svgs.at(-1) ?? null, added: window.__added, ms, dark: !!document.querySelector('.excalidraw.theme--dark') }
  })
  tab.off('request', listen)
  const png = Buffer.from(taken.base64, 'base64')
  const { region, why } = await tab.evaluate(regionIn, taken.svg)
  const scale = region ? ruleScale(region.width, region.height) : NaN
  return { ...taken, area, closed, notice, png, size: pngSize(png), region, why, scale, requests }
}

/** Pick an area… in the open chooser, then one drag on the canvas, px in the page; returns the area line after it. */
async function pickArea(tab, { from, to }) {
  await tab.click('[data-testid="export-pick-area"]')
  await tab.waitForSelector('[data-testid="export-area-picker"]', { timeout: 10_000 })
  await tab.mouse.move(from.x, from.y)
  await tab.mouse.down()
  await tab.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2)
  await tab.mouse.move(to.x, to.y)
  if (PDFS) await writeFile(join(PDFS, 'picking-an-area.png'), await tab.screenshot())
  await tab.mouse.up()
  await tab.waitForSelector('.export-chooser [role="dialog"]', { timeout: 10_000 })
  if (PDFS) await writeFile(join(PDFS, 'area-picked.png'), await tab.screenshot())
  return tab.textContent('[data-testid="export-area"]')
}

/**
 * A drag that cuts the heading and the pump element's lines, 560 × 450 px, and the scene's box under it, found
 * from the pump's body as `selectPumpAndHeading` finds the heading. Drawn from the bottom right up.
 */
async function acrossThePump(tab) {
  const body = tab.locator('[data-anchor-id="pump"] .math-element__body')
  const box = await body.boundingBox()
  const zoom = box.width / (await body.evaluate((element) => element.offsetWidth))
  const scene = { x: 80, y: 50, width: 560 / zoom, height: 450 / zoom }
  const from = { x: box.x + (scene.x - 40) * zoom, y: box.y + (scene.y - 100) * zoom }
  const to = { x: from.x + scene.width * zoom, y: from.y + scene.height * zoom }
  return { drag: { from: to, to: from }, region: { ...scene, text: `the dragged box exactly, ${scene.width.toFixed(0)} × ${scene.height.toFixed(0)} units from (80, 50), with no margin` } }
}

/** The clipboard's part of a picture (section 11a, Copy and Save…): one image/png item and nothing else, and the notice. */
function checkCopy(where, what, picture) {
  row(where, `${what}: the chooser closes at once on Copy`, picture.closed)
  row(where, `${what}: one image/png item on the clipboard and nothing else`, picture.types.length === 1 && picture.types[0].length === 1 && picture.types[0][0] === 'image/png' && picture.type === 'image/png', JSON.stringify(picture.types))
  row(where, `${what}: then the notice Picture copied.`, picture.notice === 'Picture copied.', picture.notice)
}

/** The checks one picture answers (section 11a; section 14, 0.14.0: Export, Tests). */
async function checkPicture(where, what, picture, { region: expected, scale: below2 }) {
  checkCopy(where, what, picture)
  const { region, size, png } = picture
  if (!region) return row(where, `${what}: the math's SVG was decoded, so its region can be read`, false, picture.why)
  const rule = ruleScale(region.width, region.height)
  const wanted = { width: Math.round(region.width * rule), height: Math.round(region.height * rule) }
  row(
    where,
    `${what}: one PNG of the size the scale rule says, ${wanted.width} × ${wanted.height} px at ${rule.toFixed(3)}`,
    picture.type === 'image/png' && size && size.width === wanted.width && size.height === wanted.height && (below2 ? rule < 2 : rule === 2),
    `region ${region.width.toFixed(1)} × ${region.height.toFixed(1)} at (${region.x.toFixed(1)}, ${region.y.toFixed(1)}), ${size?.width} × ${size?.height} px, ${(png.length / 1e6).toFixed(2)} MB, ${picture.ms} ms`,
  )
  if (expected) {
    const near = (a, b) => b === undefined || Math.abs(a - b) <= 1.5
    row(where, `${what}: its region is ${expected.text}`, near(region.x, expected.x) && near(region.y, expected.y) && near(region.width, expected.width) && near(region.height, expected.height), `${region.x.toFixed(1)}, ${region.y.toFixed(1)}, ${region.width.toFixed(1)} × ${region.height.toFixed(1)}`)
  }
  row(where, `${what}: no <style> or <link> added to any document while drawing`, picture.added.length === 0, picture.added.join(', '))
  const placement = await measurePlacement(browser, picture)
  row(
    where,
    `${what}: its math placed as the engine paints the same copies (inked 8×8 blocks differing by over 40/255)`,
    placement.katex > 0 && placement.inked > 1000 && placement.differ <= placement.inked * PLACEMENT_SHARE,
    `${placement.differ} of ${placement.inked} blocks at shift (${placement.dx}, ${placement.dy}); ${placement.katex} KaTeX faces in the paint`,
  )
  if (PDFS) await writeFile(join(PDFS, `${where.replaceAll(' ', '-')}-${what.replaceAll(' ', '-')}.png`), png)
}

/**
 * Selects the pump element and the heading, as a click and a Shift+click do (follow-run's way):
 * a click on the pump's first line, then the heading's middle, scene (150, 57), found from the
 * pump's body, whose top-left is its anchor's, scene (40, 100), at the canvas's zoom.
 */
async function selectPumpAndHeading(tab) {
  // A menu left open by Dark mode would take the first click.
  await tab.keyboard.press('Escape')
  const body = tab.locator('[data-anchor-id="pump"] .math-element__body')
  const box = await body.boundingBox()
  const zoom = box.width / (await body.evaluate((element) => element.offsetWidth))
  const line = await tab.locator('[data-anchor-id="pump"] [data-line="1"]').boundingBox()
  await tab.mouse.click(line.x + Math.min(60, line.width / 2), line.y + line.height / 2)
  await tab.waitForTimeout(250)
  await tab.keyboard.down('Shift')
  await tab.mouse.click(box.x + (150 - 40) * zoom, box.y + (57 - 100) * zoom)
  await tab.keyboard.up('Shift')
  await tab.waitForTimeout(300)
}

/** Dark mode from ☰, the canvas's own toggle, in either home. */
async function darkMode(tab) {
  await tab.click('[data-testid="main-menu-trigger"]')
  await tab.click('[data-testid="toggle-dark-mode"]')
  await tab.waitForTimeout(500)
}

/**
 * The probe's whole sheet in Chromium: from the heading's top-left, (40, 40), to the far corner's
 * text, with 16 units round: 2,792 × 2,717 units, as the probe measured
 * (docs/research/export-png-probe.md), so the scale is lowered to 1.487.
 */
const WHOLE = { x: 24, y: 24, width: 2792, height: 2717, text: '2,792 × 2,717 units from (24, 24), as the probe measured' }

/** The pump element and its heading: from the heading's top-left with 16 units round, under 2048² units, so at 2×. */
const SELECTION = { x: 24, y: 24, text: 'from (24, 24): the heading and the pump element' }

/** Whether `url` is one of KaTeX's woff2 faces at the app's own address: a picture's only request (#488). */
const katexFace = (url) => url.startsWith(`${origin}/`) && /\/KaTeX_[^/]*\.woff2$/.test(new URL(url).pathname)

/** The pictures' part of the run, in both homes, for the form the build was made in. */
async function pictureChecks() {
  const bundle = await readFile(join(dist, 'main.js'), 'utf8')
  const webScripts = await readdir(join(web, 'assets')).then((names) => Promise.all(names.filter((name) => name.endsWith('.js')).map((name) => readFile(join(web, 'assets', name), 'utf8'))))
  const holds = { plugin: bundle.includes(PICTURE_CODE), web: webScripts.some((text) => text.includes(PICTURE_CODE)) }

  // The web app: the whole sheet twice (KaTeX's faces read once), then a selection.
  {
    const where = 'picture web'
    const { context, tab } = await open(where, { name: 'Export probe test.excalimathpad', text: PROBE_SHEET, width: 1600, height: 1000 })
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin })
    const offered = await offersExport(tab)
    row(where, '☰ offers Export…, and the build holds the picture', offered && holds.web, `offered ${offered}, in the build ${holds.web}`)
    await darkMode(tab)
    const whole = await takePicture(tab, { vault: false })
    row(where, 'the chooser says Of the whole sheet with nothing selected', whole.area === 'Of the whole sheet', whole.area)
    row(where, 'dark mode is on while it is drawn', whole.dark)
    await checkPicture(where, 'the whole sheet', whole, { region: WHOLE, scale: true })
    // AC 2 and section 14 (0.14.0: Export): no request, but that on the web KaTeX's woff2 faces
    // are read once from the app's own address. Any other request fails the row, the app's own
    // files included: Excalidraw's `exportScene` loads a font only when the scene's text isn't
    // loaded yet, and the sheet's text is drawn on screen before the picture.
    const faces = whole.requests.filter(katexFace)
    const others = whole.requests.filter((url) => !katexFace(url))
    row(where, 'the whole sheet: its only requests are KaTeX’s woff2 faces, from the app’s own address, each once', faces.length > 0 && others.length === 0 && new Set(faces).size === faces.length, `${whole.requests.length} requests, ${faces.length} KaTeX faces (${new Set(faces).size} different)${others.length ? `; others: ${others.slice(0, 3).join(' | ')}` : ''}`)
    const again = await takePicture(tab, { vault: false })
    row(where, 'a second picture requests nothing: the faces were read once', again.requests.length === 0 && again.size?.width === whole.size?.width, again.requests.slice(0, 3).join(' | '))
    await selectPumpAndHeading(tab)
    const selection = await takePicture(tab, { vault: false })
    row(where, 'the chooser says Of the selection', selection.area === 'Of the selection', selection.area)
    await checkPicture(where, 'the pump and its heading', selection, { region: SELECTION, scale: false })
    row(where, 'the selection requests nothing', selection.requests.length === 0, selection.requests.slice(0, 3).join(' | '))
    // An area (0.14.1), with the pump still selected: the selection doesn't count.
    const across = await acrossThePump(tab)
    const cut = await takePicture(tab, { vault: false, drag: across.drag })
    row(where, 'after the drag the chooser says Of the area you picked', cut.area === 'Of the area you picked', cut.area)
    await checkPicture(where, 'an area across the pump', cut, { region: across.region, scale: false })
    row(where, 'the area requests nothing', cut.requests.length === 0, cut.requests.slice(0, 3).join(' | '))
    await context.close()
  }

  // The plugin: the whole sheet, then a selection, every request off this machine blocked.
  {
    const where = 'picture plugin'
    const opened = await openPlugin(where, { path: 'Calcs/Export probe test.excalimathpad', text: PROBE_SHEET, width: 1600, height: 1000 })
    const { context, tab, blocked } = opened
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin })
    const offered = await offersExport(tab)
    row(where, '☰ offers Export…, and main.js holds the picture', offered && holds.plugin, `offered ${offered}, in main.js ${holds.plugin}`)
    await darkMode(tab)
    const whole = await takePicture(tab, { vault: true })
    row(where, 'dark mode is on while it is drawn', whole.dark)
    await checkPicture(where, 'the whole sheet', whole, { region: WHOLE, scale: true })
    await selectPumpAndHeading(tab)
    const selection = await takePicture(tab, { vault: true })
    await checkPicture(where, 'the pump and its heading', selection, { region: SELECTION, scale: false })
    // While drawing, not while clicking: the selection's own clicks aren't the picture's.
    const across = await acrossThePump(tab)
    const cut = await takePicture(tab, { vault: true, drag: across.drag })
    await checkPicture(where, 'an area across the pump', cut, { region: across.region, scale: false })
    const drawing = [...whole.requests, ...selection.requests, ...cut.requests]
    row(where, 'no request: none blocked, and none made at all while drawing', blocked.length === 0 && drawing.length === 0, [...blocked, ...drawing].slice(0, 3).join(' | '))
    await context.close()
  }
}

try {
  // A picture (section 11a; #488): in both homes.
  await pictureChecks()

  // The pump sheet (section 15), from ☰ → Export… → Export pages…: its heading is Excalidraw text in Nunito.
  {
    const where = 'pump'
    const { context, tab } = await open(where, {
      name: 'pump-sizing.excalimathpad',
      text: sheetFile([heading('heading', 40, 40, 'Pump sizing'), math('calc', 40, 100, PUMP.join('\n'))]),
    })
    const rows = await shown(tab)
    const before = await state(tab)
    const printed = await printWith(tab, fromMenu(tab))
    await keep('pump', printed.pdf)
    checkSheet(where, 'pump-sizing.excalimathpad', rows, printed)
    row(where, 'the sheet: every line, a table of 30 rows and the plot', rows.length === PUMP.length && rows.flatMap((r) => r.cells).length === 30 && rows.some((r) => r.chart), `${rows.length} lines`)
    row(where, 'the heading prints in Nunito, as Excalidraw text (section 17)', printed.read.fonts.some((f) => /^Nunito/.test(f)) && norm(printed.read.pages[0].text).startsWith('Pumpsizing'), printed.read.fonts.filter((f) => /Nunito/.test(f)).join(', '))
    row(where, 'a table split by a break repeats its header row', printed.pages.length > 1 && printed.pages.slice(1).some((p) => norm(p.text).startsWith(norm('Qs L/s'))), printed.pages.map((p) => norm(p.text).slice(0, 12)).join(' / '))
    const after = await state(tab)
    row(where, 'the title is the plain name while the dialog is open', printed.during.title === 'pump-sizing', printed.during.title)
    row(where, 'afterwards the pages and their styles are gone, and the sheet is as it was', !after.view && after.styles === before.styles && after.title === before.title && after.name === before.name && after.undo === before.undo && after.redo === before.redo, JSON.stringify(after))
    await context.close()
  }

  // In Português (section 11, Furniture; section 8, Language, 0.6.0): the pump sheet's
  // footer counts its pages with `de`, the date stays ISO, and an untitled sheet is Sem título.
  {
    const where = 'português'
    const { context, tab } = await open(where, {
      name: 'pump-sizing.excalimathpad',
      text: sheetFile([heading('heading', 40, 40, 'Pump sizing'), math('calc', 40, 100, PUMP.join('\n'))]),
    })
    await choosePortuguese(tab)
    const rows = await shown(tab)
    const printed = await printWith(tab, fromMenu(tab))
    await keep('pump-pt-BR', printed.pdf)
    checkSheet(where, 'pump-sizing.excalimathpad', rows, printed, { of: 'de' })
    row(where, 'the PDF reads "1 de N" and no "of"', norm(printed.read.pages[0].text).includes(`1de${printed.read.pages.length}`) && !printed.pages.some((p) => p.footer[2].includes('of')), printed.pages.map((p) => p.footer[2]).join(', '))
    await context.close()
  }
  {
    const where = 'sem título'
    const { context, tab } = await open(where, {})
    await choosePortuguese(tab)
    // A math element placed by hand: the sheet stays untitled.
    await tab.mouse.click(300, 750)
    await tab.waitForTimeout(300)
    await tab.keyboard.press('m')
    await tab.waitForTimeout(300)
    await tab.mouse.move(400, 300)
    await tab.waitForTimeout(100)
    await tab.mouse.click(400, 300)
    await tab.waitForSelector('.math-element__field')
    await tab.keyboard.type('a = 2 m\nb = a * 3')
    await tab.keyboard.press('Escape')
    await tab.waitForSelector('.math-element .katex', { timeout: 30_000 })
    await tab.waitForTimeout(400)
    const printed = await printWith(tab, fromMenu(tab))
    const text = norm(printed.read.pages.map((p) => p.text).join(''))
    const footer = printed.pages[0]?.footer ?? []
    row(
      where,
      `an untitled sheet's footer: Sem título, ${today()}, "1 de 1", on paper`,
      printed.read.pages.length === 1 && footer[0] === 'Sem título' && footer[1] === today() && footer[2] === '1 de 1' && text.replace(/[−-]/g, '').includes(norm(`Sem título${today().replaceAll('-', '')}1de1`).replace(/[−-]/g, '')),
      `${printed.read.pages.length} pages, ${footer.join(' · ')}`,
    )
    row(where, 'the window title is the plain Sem título while the dialog is open', printed.during.title === 'Sem título', printed.during.title)
    row(where, 'its math on paper', text.includes('2m') && text.includes('a⋅3') && text.includes('6m'), text.slice(0, 40))
    await context.close()
  }

  // The true-position sheet (section 15), from Ctrl+P with real keys, on Letter landscape.
  {
    const where = 'true position'
    const { context, tab } = await open(where, {
      name: 'true-position.excalimathpad',
      text: sheetFile([math('calc', 40, 40, TRUE_POSITION.join('\n'))], { page: { size: 'Letter', orientation: 'landscape' } }),
    })
    const rows = await shown(tab)
    const printed = await printWith(tab, fromKeys(tab))
    await keep('true-position', printed.pdf)
    checkSheet(where, 'true-position.excalimathpad', rows, { ...printed }, { size: 'Letter', orientation: 'landscape' })
    row(where, 'Pass, its point and its circle on paper', norm(printed.read.pages.map((p) => p.text).join('')).includes('Pass') && rows.some((r) => r.chart), '')
    await context.close()
  }

  // Formulas with symbols (section 9a, In the result cell and print; #404): a formula on its own row.
  {
    const where = 'formulas'
    const { context, tab } = await open(where, {
      name: 'formulas.excalimathpad',
      text: sheetFile([math('calc', 40, 40, FORMULAS.join('\n'))]),
    })
    const rows = await formulaRows(tab)
    const printed = await printWith(tab, fromMenu(tab))
    await keep('formulas', printed.pdf)
    checkFormulas(where, rows, printed)
    await context.close()
  }

  // Printing leaves the sheet as it was: a dirty sheet with an undo step, Ctrl+P with a line open.
  {
    const where = 'leaves alone'
    const { context, tab } = await open(where, {
      name: 'pump-sizing.excalimathpad',
      text: sheetFile([math('calc', 40, 40, 'a = 2 m\nb = a * 3')]),
    })
    // A rectangle drawn: the sheet is dirty and has an undo step.
    await tab.click('[data-testid="toolbar-rectangle"]', { force: true })
    await tab.mouse.move(600, 300)
    await tab.mouse.down()
    await tab.mouse.move(700, 380, { steps: 5 })
    await tab.mouse.up()
    await tab.keyboard.press('Escape')
    await tab.waitForTimeout(400)
    const before = await state(tab)
    const kept = await recoveryCopy(tab)
    const printed = await printWith(tab, fromKeys(tab))
    const after = await state(tab)
    const keptAfter = await recoveryCopy(tab)
    row(where, 'a dirty sheet: the title drops its ● while the dialog is open', before.title === '● pump-sizing' && printed.during.title === 'pump-sizing', `${before.title} → ${printed.during.title}`)
    row(where, 'and gets it back afterwards; the file name’s ● and the undo history as they were', after.title === before.title && after.name === before.name && after.name.startsWith('●') && after.undo === false && after.undo === before.undo && after.redo === before.redo, `${after.title}, ${after.name}, undo ${after.undo ? 'off' : 'on'}`)
    row(where, 'the scene as it was: the sheet’s recovery copy unchanged, no palette hint from Excalidraw', kept !== null && kept === keptAfter && JSON.parse(kept).elements.length === 2 && after.toast === null, `copy ${kept === null ? 'missing' : `${kept.length} chars`}, toast ${after.toast}`)
    // A line open and unchanged: Print… ends it first, and the sheet stays as it was.
    const box = await tab.locator('[data-anchor-id="calc"] [data-line="1"]').boundingBox()
    await tab.mouse.dblclick(box.x + 20, box.y + box.height / 2)
    await tab.waitForSelector('.math-element__field')
    const withLine = await printWith(tab, fromKeys(tab))
    const closed = await state(tab)
    row(where, 'Ctrl+P with a line open ends the line first, then prints it', !closed.field && withLine.pages.length === 1 && norm(withLine.read.pages[0].text).includes('a⋅3'), norm(withLine.read.pages[0].text).slice(0, 40))
    row(where, 'and the sheet’s title and undo are still as they were', closed.title === before.title && closed.undo === before.undo, closed.title)
    await context.close()
  }

  // The browser's own Print (section 11, Changed on 2026-11-15): the one line, on one page.
  {
    const where = 'browser print'
    const { context, tab } = await open(where, {
      name: 'pump-sizing.excalimathpad',
      text: sheetFile([math('calc', 40, 40, 'a = 2 m')]),
    })
    const read = readPdf(await tab.pdf({ preferCSSPageSize: true }))
    row(where, 'the browser’s own Print prints the one line', read.pages.length === 1 && norm(read.pages[0].text) === norm("Use Export… from the app's menu"), `${read.pages.length} page, "${read.pages[0]?.text.replace(/\s+/g, '')}"`)
    // In Português (section 13, App, 0.6.0): the line is CSS `content`, set from the text table.
    await tab.click('[data-testid="main-menu-trigger"]')
    await tab.selectOption('[data-testid="language-select"]', 'pt-BR')
    await tab.waitForFunction(() => document.querySelector('[data-testid="toolbar-rectangle"]')?.title.startsWith('Retângulo'), null, { timeout: 10_000 }).catch(() => null)
    await tab.keyboard.press('Escape')
    const portuguese = readPdf(await tab.pdf({ preferCSSPageSize: true }))
    row(where, 'and in Português, the line in Português', portuguese.pages.length === 1 && norm(portuguese.pages[0].text) === norm('Use Exportar… no menu do app'), `${portuguese.pages.length} page, "${portuguese.pages[0]?.text.replace(/\s+/g, '')}"`)
    await context.close()
  }

  // Section 17, M5, for the web: a drawing taller than a page, an image in a drawing, dark mode.
  {
    const where = 'drawings'
    // A 2 × 2 PNG.
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg=='
    const { context, tab } = await open(where, {
      name: 'drawings.excalimathpad',
      text: sheetFile(
        [
          { id: 'tall', type: 'rectangle', x: 20, y: 20, width: 500, height: 2600, strokeColor: '#1e1e1e', backgroundColor: 'transparent' },
          heading('label', 560, 60, 'Beside the frame'),
          { id: 'picture', type: 'image', x: 560, y: 160, width: 160, height: 160, fileId: 'png1', status: 'saved', scale: [1, 1] },
          math('calc', 60, 60, Array.from({ length: 70 }, (_, i) => `x_${i} = ${i} m`).join('\n')),
        ],
        { files: { png1: { id: 'png1', mimeType: 'image/png', dataURL: png, created: 1 } } },
      ),
    })
    // Dark mode, from ☰.
    await tab.click('.main-menu-trigger')
    await tab.click('[data-testid="toggle-dark-mode"]')
    await tab.waitForTimeout(500)
    const dark = await tab.evaluate(() => !!document.querySelector('.excalidraw.theme--dark'))
    const rows = await shown(tab)
    const printed = await printWith(tab, fromMenu(tab))
    await keep('drawings', printed.pdf)
    const differ = printed.read.pages.map((p, i) => lettersDiffer(p.text, printed.pages[i]?.text ?? ''))
    row(where, 'a rectangle taller than a page prints across the pages, the math beside it whole', printed.read.pages.length >= 2 && differ.every((d) => d.length === 0) && rows.length === 70, `${printed.read.pages.length} pages`)
    row(where, 'the image in the drawing is on paper, and nothing else is a picture', printed.read.images >= 1 && printed.read.images <= 2, `${printed.read.images} image objects`)
    row(where, 'dark mode: no page takes the canvas’s filter (a white page in light colours)', dark && printed.during.filters.length === 0, `dark ${dark}, filters ${printed.during.filters.join(', ') || 'none'}`)
    await context.close()
  }

  // The formula library (section 8a, Figures; Testing the library, the print run; #378): a placed
  // block with its figure grouped beside it, as Place on sheet writes them, prints as it is.
  const where = 'formula block'
  const svg = (await readFile(join(root, 'src/figures/rectangle.svg'), 'utf8')).trimEnd()
  const figure = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
  const block = ['# Example values: replace them', 'b_r = 50 mm # width', 'h_r = 100 mm # height', 'A_r = b_r * h_r # area', 'I_r = b_r * h_r^3 / 12 # second moment of area']
  const { context, tab } = await open(where, {
    name: 'rectangle.excalimathpad',
    text: sheetFile(
      [
        { ...math('block', 40, 40, block.join('\n')), groupIds: ['formula-1'], customData: { kind: 'math', source: block.join('\n'), title: 'Rectangle' } },
        { id: 'figure', type: 'image', x: 380, y: 40, width: 240, height: 206, fileId: 'figure1', status: 'saved', scale: [1, 1], groupIds: ['formula-1'] },
      ],
      { files: { figure1: { id: 'figure1', mimeType: 'image/svg+xml', dataURL: figure, created: 1 } } },
    ),
  })
  const rows = await shown(tab)
  const printed = await printWith(tab, fromMenu(tab))
  await keep('formula-block', printed.pdf)
  const text = printed.read.pages.map((p) => p.text).join(' ')
  // The figure's labels (I_r, b_r, h_r) are on paper too, as letters of their own.
  const labels = ' I r b r h r'
  const differ = printed.read.pages.map((p, i) => lettersDiffer(p.text, (printed.pages[i]?.text ?? '') + labels))
  row(where, 'the block prints whole: its title and every line', printed.read.pages.length === 1 && differ.every((d) => d.length === 0) && rows.length === block.length && text.replace(/\s+/g, '').includes('Rectangle'), `${printed.read.pages.length} page, ${rows.length} rows${differ.flat().length ? `; letters differ: ${differ.flat().join(', ')}` : ''}`)
  // Chromium prints the SVG as vector drawing, so its labels are text on the page.
  row(where, 'its figure is on paper beside it, its labels as text', /I\s*r\s*b\s*r\s*h\s*r/.test(text.replace(/\s+/g, ' ')), `${printed.read.images} image objects; labels ${/I\s*r\s*b\s*r\s*h\s*r/.test(text) ? 'found' : 'missing'}`)
  await context.close()

  // Section 17, M5: a hand-set Scale in the dialog, as Chromium's own `scale`.
  {
    const where = 'scale 50%'
    const { context, tab } = await open(where, {
      name: 'pump-sizing.excalimathpad',
      text: sheetFile([heading('heading', 40, 40, 'Pump sizing'), math('calc', 40, 100, PUMP.join('\n'))]),
    })
    const printed = await printWith(tab, fromMenu(tab), { scale: 0.5 })
    await keep('scale-50', printed.pdf)
    const differ = printed.read.pages.map((p, i) => lettersDiffer(p.text, printed.pages[i]?.text ?? ''))
    row(where, 'at 50% each app page is still one sheet of paper, with everything on it', printed.read.pages.length === printed.during.pages && differ.every((d) => d.length === 0), `${printed.read.pages.length} PDF pages for ${printed.during.pages} app pages`)
    await context.close()
  }

  // The pages can't be built: no dialog, the notice, the sheet as it was.
  {
    const where = 'failure'
    const { context, tab } = await open(where, {
      name: 'pump-sizing.excalimathpad',
      text: sheetFile([math('calc', 40, 40, 'a = 2 m')]),
    })
    await tab.evaluate(() => {
      CSSStyleSheet.prototype.replaceSync = () => {
        throw new Error('a stand-in failure')
      }
    })
    const before = await state(tab)
    await fromMenu(tab)()
    await tab.waitForSelector('.Toast__message', { timeout: 10_000 })
    const after = await state(tab)
    const prints = await tab.evaluate(() => window.__prints.length)
    row(where, 'no dialog; the notice says the pages couldn’t be built; nothing left behind', prints === 0 && after.toast === "The pages couldn't be built, so nothing was printed." && !after.view && after.title === before.title && after.undo === before.undo, `${prints} dialogs, "${after.toast}"`)
    await context.close()
  }

  // The plugin's Print… (section 11, Changed on 2026-11-15): the pump sheet from the "Export…" command's Export pages….
  {
    const where = 'plugin pump'
    const opened = await openPlugin(where, {
      path: 'Calcs/pump-sizing.excalimathpad',
      text: sheetFile([heading('heading', 40, 40, 'Pump sizing'), math('calc', 40, 100, PUMP.join('\n'))]),
    })
    const { context, tab } = opened
    const rows = await shown(tab)
    const before = await pluginState(tab)
    const printed = await printPluginWith(tab, fromCommand(tab))
    await keep('plugin-pump', printed.pdf)
    const after = await pluginState(tab)
    checkSheet(where, 'pump-sizing.excalimathpad', rows, printed)
    row(where, 'the heading prints in Nunito: Excalidraw’s fonts inside the drawings’ SVG', printed.read.fonts.some((f) => /^Nunito/.test(f)) && norm(printed.read.pages[0].text).startsWith('Pumpsizing'), printed.read.fonts.filter((f) => /Nunito/.test(f)).join(', '))
    checkPlugin(where, 'Choose A4, portrait in the print dialog.', before, after, printed, opened)
    await context.close()
  }

  // The plugin's ☰ → Export… (its first item) → Export pages…: the true-position sheet on Letter landscape.
  {
    const where = 'plugin ☰'
    const opened = await openPlugin(where, {
      path: 'Calcs/pump-sizing.excalimathpad',
      text: sheetFile([math('calc', 40, 40, TRUE_POSITION.join('\n'))], { page: { size: 'Letter', orientation: 'landscape' } }),
    })
    const { context, tab } = opened
    const rows = await shown(tab)
    const before = await pluginState(tab)
    await tab.click('[data-testid="main-menu-trigger"]')
    const first = await tab.evaluate(() => document.querySelector('.dropdown-menu-item')?.textContent?.trim())
    row(where, 'Export… is the first ☰ item, with no key', first === 'Export…' && (await tab.locator('[data-testid="export-item"] .dropdown-menu-item__shortcut').count()) === 0, first)
    const printed = await printPluginWith(tab, fromMenu(tab))
    await keep('plugin-true-position', printed.pdf)
    const after = await pluginState(tab)
    checkSheet(where, 'pump-sizing.excalimathpad', rows, printed, { size: 'Letter', orientation: 'landscape' })
    checkPlugin(where, 'Choose Letter, landscape in the print dialog.', before, after, printed, opened)
    await context.close()
  }

  // The plugin's own-row formula (section 9a; #404): the same sheet, from the "Export…" command.
  {
    const where = 'plugin formulas'
    const opened = await openPlugin(where, { path: 'Calcs/formulas.excalimathpad', text: sheetFile([math('calc', 40, 40, FORMULAS.join('\n'))]) })
    const { context, tab } = opened
    const rows = await formulaRows(tab)
    const printed = await printPluginWith(tab, fromCommand(tab))
    await keep('plugin-formulas', printed.pdf)
    checkFormulas(where, rows, printed)
    row(where, 'no request: none blocked, and none made at all while printing', opened.blocked.length === 0 && opened.late.length === 0, [...opened.blocked, ...opened.late].slice(0, 3).join(' | '))
    await context.close()
  }
} finally {
  await browser.close()
  server.close()
}

for (const { where, check, ok, detail } of results) {
  console.log(`${where.padEnd(14)} ${ok ? 'yes' : 'NO '}  ${check}${detail ? `  (${detail})` : ''}`)
}
const failed = results.filter(({ ok }) => !ok)
if (failed.length || errors.length || results.length === 0) {
  console.error('Print run failed (docs/spec-v1.md section 11, Print):')
  for (const { where, check } of failed) console.error(`  - ${where}: ${check}`)
  for (const error of errors) console.error(`  - ${error}`)
  process.exit(1)
}
console.log(`Print run passed: the pump and true-position sheets through Print…, the footer, the title, the sheet left alone, the one line, section 17’s web items, a formula on its own row, the plugin’s Print… in its frame, and Export… in both homes: Copy’s picture, and Export pages… for Print….`)
