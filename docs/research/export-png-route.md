Research for wayfinder ticket [#478](https://github.com/matheus-sancha/excalimathpad/issues/478), 2026-12-04,
on the map [#477](https://github.com/matheus-sancha/excalimathpad/issues/477) (Export in place of Print…).

# Which route draws a sheet's math and drawings into a PNG offline?

**What was run.** The built plugin (`dist-plugin/main.js`, 4,702,321 bytes, from `main` at `19396a1`)
against the fake `obsidian`, every request off the machine blocked, in Playwright 1.63's headless
Chromium 158 and in Playwright's WebKit 26.6 (its Linux build: WebCore's SVG and canvas code, but not
iOS's graphics stack). Also the built web app (`dist/`) in Chromium, and three DOM rasterisers bundled
with esbuild. The probes and their output are in [`export-png-route/`](export-png-route/).
**Nothing was run in Obsidian, on a phone or on iOS.** Each line below says whether it was measured, read
from a primary source, or inferred.

## Answer

**The route: no library. Excalidraw draws the drawings onto a canvas, and the math is drawn over them from
an SVG `foreignObject` that the app writes itself.**

1. **The drawings:** the canary's `exportScene({ type: 'canvas' })`, already in `main.js`. It gets the
   drawings (every element that isn't a math anchor, with the scene's files), the region as `x`, `y`,
   `width` and `height` with `padding: 0` and `fit: 'none'`, `scale: 2`,
   `canvasBackgroundColor: '#ffffff'` and `theme: 'light'`. Its config takes all of these (read from the
   canary's types, `@excalidraw/excalidraw/dist/types/excalidraw/scene/export.d.ts` at `0.18.0-9fbeaed`:
   `ExportSizeOptions`, and `scale` "Can be a function … e.g. to cap the output by a pixel budget";
   the region export is also in [excalidraw-nine-items](excalidraw-nine-items.md)).
   Excalidraw's own canvas renderer draws the drawings, their images and their fonts, with the fonts the
   document has already loaded.
2. **The math:** the print view's copies of the overlay's elements (`buildPrintView`'s parts,
   `src/print/printView.ts`), laid out as one page that is exactly the region at scale 1, with no margins
   and no footer, on a transparent background. They are serialised with `XMLSerializer` into
   `<svg><foreignObject><div xmlns=XHTML><style>…</style>…</div></foreignObject></svg>`. The `<style>` is
   the document's CSS as text, keeping only KaTeX's `@font-face` rules, and every KaTeX font is a
   `data:` URL. The SVG is decoded as an `<img>` from a **`data:` URL, never a `blob:` URL**.
3. **Compose:** draw the math image over the drawings' canvas at 2× (the math is above the drawings on
   screen too), then `canvas.toBlob('image/png')`. The math layer comes second because the overlay sits
   over Excalidraw's canvas (CONTEXT.md).
4. **Bytes:** the rasterising core measured **1,619 bytes minified (980 gzip)**
   ([`rasterise.js.txt`](export-png-route/rasterise.js.txt)). It holds the CSS reader, the SVG writer, the
   draw and the PNG. The rest of Export's picture path (the region, the one-page view, Copy and Save) is
   **inferred under 10 KB**, since `exportScene`, `buildPrintView` and the print parts are already in
   `main.js`. That is well inside the ~0.2 MB Export shares with the phone chat.
5. **In both homes:** the plugin's `styles.css` already holds KaTeX's 12 faces as `data:` URLs
   (measured), so nothing is fetched. The web's KaTeX faces are file URLs (`./KaTeX_*.woff2` in Vite's
   CSS), and an SVG drawn as an image loads nothing by URL, so on the web the woff2 files are fetched
   once from the app's own address and inlined. Section 12a already allows that: "The web app also loads
   its own files from its address".
6. **What can't be drawn:** anything inside the math that is loaded by URL (nothing is today: plots are
   inline SVG), and the content of a live `<canvas>` or a form field's typed value (the copies have
   none). A KaTeX face that isn't a `data:` URL falls back to a system font. The pasted letters of the
   four dropped KaTeX families draw in a system font, as they already do on screen in the plugin. The
   picture also leaves out everything print leaves out: chrome, hover, selection, the `⚠`. A very large
   region can't stay at 2×; see the phone risks.
7. **The risks on the phone** (Matheus's are an iPhone on iOS 27 and an iPad,
   [the 0.6.0 hand check](../spec-history.md)), in order:
   1. **WebKit misplaces "layered" HTML inside a `foreignObject`**: `position: relative`, `opacity`,
      `transform`. This is [bug 23113](https://bugs.webkit.org/show_bug.cgi?id=23113), still NEW and
      last touched 2026-11-23, and its duplicate [291732](https://bugs.webkit.org/show_bug.cgi?id=291732)
      (Safari 18, "elements with position: relative or opacity are misplaced", with the layer "painted
      without the SVG scale"). KaTeX sets `position: relative` throughout its CSS
      ([katex.css](https://unpkg.com/katex@0.16.47/dist/katex.css): `.katex`, `.base`, `.vlist`,
      `.vlist>span`), an element has its anchor's opacity (`src/overlay/MathOverlay.css`) and a copy is
      placed by `transform` (`printView.ts`). Playwright's WebKit 26.6 drew all of it correctly in the
      probe, at 2× and at 50% opacity (measured). **iOS is not verified; this is the go/no-go.**
   2. **WebKit may draw before the SVG's own fonts and images have decoded.**
      [modern-screenshot](https://unpkg.com/modern-screenshot@4.7.0/dist/index.mjs) redraws once per
      embedded resource in Safari and Firefox (`fixSvgXmlDecode`, `drawImageCount`). The drawings carry
      no images inside the SVG on this route; for the fonts, draw, wait two frames and draw again.
   3. **The canvas area:** WebKit caps one canvas at 8192 × 8192 on iOS
      ([CanvasBase.cpp](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/html/CanvasBase.cpp),
      `maxCanvasArea`; raised from 4096 × 4096 in
      [bug 271002](https://bugs.webkit.org/show_bug.cgi?id=271002), March 2024). Above the cap the canvas
      is unusable ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas#maximum_canvas_size)).
      Cap the picture at 16,777,216 px (4096²) and lower the scale below 2 for a region larger than
      about 2048 × 2048 scene units.
   4. **Copy on iOS needs the tap's activation**
      ([MDN, Clipboard API](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API#security_considerations):
      in Safari "writing requires transient activation"). So `navigator.clipboard.write` must be called
      inside the tap with a `ClipboardItem` whose PNG is a `Promise<Blob>`
      ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/ClipboardItem/ClipboardItem)), not after
      the picture is drawn.
   5. **Time and memory:** 0.29 s for an A4-sized page in Chromium and 0.87 s in WebKit on a desktop
      (measured). The SVG string is about 0.85 MB, mostly the app's CSS and KaTeX's fonts. A phone is
      unmeasured.

**Ruling:** Export's picture is drawn by the app's own ~2 KB route: `exportScene` to a canvas for the
drawings, the print view's copies in a `data:`-URL SVG `foreignObject` for the math, composed at 2×. No
DOM library is added. **Why:** it is the only route measured to draw KaTeX, tables, plots, a 50% element,
Excalidraw text and an image correctly and offline in both engines. It adds no `<style>`, no request and
no host for the audit, and its bytes are a rounding error of the 0.2 MB. html-to-image is 13 KB, makes a
`<style>` the audit refuses and took 8.9 s against 0.19 s; html2canvas-pro is 283 KB. **If wrong:** the
library routes share the same `foreignObject` and so the same WebKit risk. If iOS misplaces the math, the
fallbacks are the `zoom` variant (below), then hiding Picture on iOS, and then the map's rule, "All of
Export waits". That is one Sunday of #479's probe, not a rewrite.

## Measured

Page 1 of the print view of a test sheet, drawn at 2× (1588 × 1800 px). The sheet holds the pump sheet
(30-row table, plot), the true-position sheet (point, circle, legend, a piecewise `check`), a third element
at 50% opacity, a heading in Nunito (Excalidraw text), a rectangle and a PNG image.
Reports: [Chromium](export-png-route/report-chromium.json), [WebKit](export-png-route/report-webkit.json),
[web fonts](export-png-route/report-web-fonts.json). "Blocks" is [`blocks.py.txt`](export-png-route/blocks.py.txt):
the share of inked 8 × 8 blocks whose mean darkness differs by more than 40/255 from the engine's own paint
of the same page at `deviceScaleFactor: 2`, at the best shift of up to 3 px. A misplaced glyph moves whole
blocks of ink; antialiasing and hinting don't, so raw pixel counts (up to 0.96 of ink in WebKit) don't
judge placement.

| What | Chromium 158 | WebKit 26.6 (Linux) |
|---|---|---|
| Route A: the whole page, drawings' SVG included, one `foreignObject`, `data:` URL | drawn, canvas readable, 0.19 s, 0 of 5,219 blocks differ | drawn, readable, 0.72 s, 0 of 5,177 |
| Route B: `exportScene` canvas under, math-only `foreignObject` over | 0.29 s (drawings 0.10 s), 0 of 5,219 | 0.87 s (drawings 0.56 s), 0 of 5,177 |
| Route A with KaTeX's `@font-face` removed (the control) | 1,023 of 6,905 blocks differ: the math falls back to a serif | 944 of 6,806 |
| The `zoom` variant: SVG at 2× size, the HTML enlarged by CSS `zoom: 2`, drawn 1:1 | 1 of 5,284 blocks (rows drift a pixel or so) | 0 of 5,323 |
| The same SVG from a `blob:` URL | **canvas tainted**: `getImageData` throws `SecurityError` | not judged: the probe's own route aborted the `blob:` load |
| Requests made while drawing; `<style>` or `<link>` added to a document | none; none | none; none |
| An SVG image whose `foreignObject` names a font and an image on other hosts | drawn, readable, nothing requested | the same |
| html-to-image 1.11.13 `toBlob`, KaTeX's faces handed in (`fontEmbedCSS`) | drawn, 8.9 s, 3 of 5,143 blocks, **1 `<style>` created** | failed (an image `error` event; cause not looked into) |
| Web app (`dist/`): a math element with the page's KaTeX CSS as it is | math in a fallback serif ([picture](export-png-route/web-katex-as-is.png)) | not run |
| Web app: KaTeX's 19 woff2 fetched from the app's own address and inlined | KaTeX's fonts ([picture](export-png-route/web-katex-inlined.png)), fetching took 0.07 to 0.12 s locally | not run |

Pictures: [route B in Chromium](export-png-route/chromium-route-b.png),
[route B in WebKit](export-png-route/webkit-route-b.png), [the control with no KaTeX
faces](export-png-route/chromium-no-katex-fonts.png).

Sizes in the plugin: the frame's CSS is 707,452 characters, 576,872 once only KaTeX's faces are kept
(12 faces). The route B math SVG is 844,435 characters, and its PNG for this page is 0.33 to 0.41 MB.

## The routes compared

| | (a) The app's own `foreignObject` | (b) A DOM library | (c) `exportScene` alone |
|---|---|---|---|
| Bytes added (minified, as `main.js` is) | 1,619 for the core (measured); under 10 KB for the path (inferred) | html-to-image 13,175 (gzip 5,291; unminified 28,409); modern-screenshot 24,085 (9,552; 50,934); html2canvas-pro 282,974 (72,418; 506,936), all measured ([script](export-png-route/measure-libraries.sh.txt)). All MIT. | 0: already in `main.js` |
| Bundle audit | passes: the `<style>` is text inside an image, never `createElement('style')` (the audit's `CREATE_ELEMENT`, `scripts/audit-plugin.mjs`) | html-to-image has 2 `createElement("style")` sites (`es/clone-pseudos.js`, `es/embed-webfonts.js`), modern-screenshot 2 and `new Worker`, and html2canvas-pro 1. Each needs an allowlist mark, so the audit's rule is amended. Section 14 allows that "only if there is no other way". | passes |
| Requests | none: `data:` URLs only (measured) | html-to-image `fetch`es every non-`data:` `url()` in the document's sheets unless `fontEmbedCSS` is given; in a vault that includes a theme's fonts (read from its source) | none for drawings |
| KaTeX's fonts offline | plugin: already `data:`; web: inline the app's own woff2 | the same work, by the library | n/a: draws a math element as its empty dashed box ([excalidraw-nine-items](excalidraw-nine-items.md)) |
| Excalidraw's fonts | route B: the document's, as Excalidraw's own canvas uses them | inside the clone's SVG | the document's |
| 2× | `drawImage` at 2× of a vector image | `pixelRatio: 2` | `scale: 2` |
| Speed (desktop, one A4 page) | 0.19 to 0.29 s Chromium, 0.72 to 0.87 s WebKit | html-to-image 8.9 s Chromium: it copies every node's computed style | 0.10 s |
| WebKit's `foreignObject` risk | yes | yes for both `foreignObject` libraries; html2canvas-pro has its own renderer, which is why [Print](https://github.com/marijnbent/obsidian-print)'s iOS path uses it ([obsidian-print](obsidian-print.md)) | none |
| Verdict | **ruled** | refused: bytes, a `<style>` the audit refuses, and the same WebKit risk (html2canvas-pro is over the budget alone) | the drawings' half of (a) |

## Why each part

- **`data:`, not `blob:`.** All engines draw a `foreignObject` SVG from a `data:` URL without tainting
  the canvas. From a `blob:` URL, Chromium and WebKit taint it and Gecko doesn't
  ([Intent to Ship](https://groups.google.com/a/chromium.org/g/blink-dev/c/JpA2vmA9XT8), 2024; its release
  note sits at [Chrome 170](https://chromestatus.com/release-notes/170)). Chromium 158 still taints it here
  (measured). WebKit stopped tainting `data:` SVGs with a `foreignObject` in r226599, January 2018
  ([bug 180301](https://bugs.webkit.org/show_bug.cgi?id=180301)).
- **Fonts as `data:` inside the SVG.** In an image, "External resources (e.g., images, stylesheets) cannot
  be loaded, though they can be used if inlined through `data:` URLs"
  ([MDN, SVG as an image](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image)).
  Measured both ways: with no KaTeX faces the math falls back; a face named on another host is never
  requested. The document's own loaded fonts don't reach the image (the control).
- **Only KaTeX's faces.** The plugin's sheets hold Excalidraw's UI font (Assistant) and others as
  `data:` too. The math doesn't need them, and keeping them all made the SVG 0.97 MB instead of 0.86.
  The faces sit inside the `excalimathpad` cascade layer, so a filter must look inside grouping rules
  (`cssOf` reads the whole text).
- **Excalidraw draws the drawings (route B, not A).** Both measured equal. B keeps the scene's images
  and Excalidraw's fonts out of the SVG image, where WebKit may decode them late (risk 2). It uses
  Excalidraw's own region export (what its Copy as PNG uses), and makes the SVG smaller. A stays one
  switch away: leave the drawings' SVG in the copy.
- **A relative `url()` resolves against its sheet** (the web's are in `/assets/`), not the page. A first
  try that used the page's address fetched 404s and drew fallback fonts.
- **No library.** What a library adds (computed-style inlining, resource fetching) is what this app
  doesn't need. The print view's copies are already styled by the app's own CSS, which travels as text.

## The probe for #479

Run it in the **built plugin**, with a probe-only command behind a build switch so the release bundle
never carries it. Use one test sheet: a math element with a fraction, a root and a piecewise line; a
30-row table; a plot with a legend, a point and a circle; a second element at 50% opacity; a rotated
element; Excalidraw text, a rectangle and an image; a selection that cuts across two elements; and dark
mode on.

1. **On the computer, offline** (the network-blocked run's harness, `scripts/blocked-run.mjs`): Picture
   of the selection and of the whole sheet. Record each PNG beside a screenshot; no request; no `<style>`
   or `<link>` added; the audit passes; `main.js` before and after (the bytes added).
2. **On the iPhone (iOS 27) and the iPad, in airplane mode**, the same sheet, from ☰:
   - **Draw** three variants and save each as a PNG beside the sheet (`vault.createBinary`, the probe's
     only write; a new Data protection rule if kept): plain (SVG at 1×, `drawImage` at 2×); `zoom` (SVG at
     2×, `zoom: 2`, drawn 1:1); and plain drawn twice, two frames apart. Look at each in Files or Photos
     beside a screenshot. The question: is any fraction, root, superscript, table row, the 50% element or
     the rotated one moved?
   - **Copy:** `navigator.clipboard.write([new ClipboardItem({ 'image/png': drawing })])`, called inside
     the tap with the drawing still a promise. Paste into Notes and Photos. Record any `NotAllowedError`.
   - **Size:** a whole sheet over 2048 × 2048 scene units. Is the picture drawn, at what scale, and in how
     many seconds?
   - **Record** the time from tap to file, and whether Obsidian showed any error.
3. **Go** when the plain or the `zoom` variant places everything on iOS, and Copy or Save works there.
   **No-go** when neither variant places KaTeX right on iOS: then all of Export waits (the map's Notes).

## Not covered

- iOS itself. Playwright's WebKit is the Linux build (WPE/GTK graphics), with the same WebCore SVG code.
  Bug 23113's symptoms may still show on iOS; the probe's first question is that.
- Android (Obsidian's Android app runs in the system WebView, a Chromium; inferred to behave as
  Chromium did here) and Obsidian's Electron on a computer (a Chromium too).
- Whether `navigator.clipboard` is offered in Obsidian's mobile app at all (a secure context, its
  permissions), and whether an image written there pastes elsewhere.
- Route B ran with a second copy of `exportScene` whose fonts came from the package over the local
  server. In the plugin they are the bundle's `data:` URLs, the same ones the canvas already draws the
  heading's Nunito with (inferred, not run).
- A `data:` URL's length limit in WebKit: none was found documented; 0.85 MB decoded fine on the desktop.
