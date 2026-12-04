Probe for wayfinder ticket [#479](https://github.com/matheus-sancha/excalimathpad/issues/479), 2026-12-04,
on the map [#477](https://github.com/matheus-sancha/excalimathpad/issues/477) (Export in place of Print…).
It checks the route ruled in [#478](https://github.com/matheus-sancha/excalimathpad/issues/478)
([Export's PNG route](export-png-route.md)).

# Does the PNG route hold in the built plugin, offline, on a computer and a phone?

**Answer: go.** The route holds in the built plugin, offline, on a computer (measured here) and on
Matheus's iPhone and iPad (his run, 2026-12-04): the math is placed and drawn in KaTeX's fonts in both
variants, the PNG is written beside the sheet, and Copy puts a PNG on the clipboard that pastes into Notes.

## What was built

A throwaway build of the plugin, never merged: [`probe.patch.txt`](export-png-probe/probe.patch.txt)
applied to `daf83d4` (with `version` set to `0.10.0-probe.479` in `package.json` and `manifest.json`, and
the manifest's name to "Excalimathpad (export probe #479)"), built with `node esbuild.plugin.mjs`. The
patch adds `plugin/exportProbe.ts` and makes ☰ → Print… open the probe's panel instead of printing, **on
every device**, phone and tablet included; App hands the view Excalidraw's API with the sheet.

The panel has five buttons. Each draw button draws by the ruled route: `exportScene({ type: 'canvas' })`
for the drawings; the print view's copies of the math laid out as one page the size of the region,
serialised into an SVG `foreignObject` with the app's own sheets as text (only KaTeX's `@font-face`
kept), decoded from a `data:` URL and drawn over the drawings; then `toBlob('image/png')`.

- **Draw selection / Draw whole sheet (3 variants):** `plain` (SVG at 1×, `drawImage` at the scale),
  `zoom` (SVG at the picture's size, the HTML enlarged by CSS `zoom`, drawn 1:1) and `twice` (plain,
  drawn again two frames later). Each PNG is saved beside the sheet as `<sheet> - probe <area>
  <variant>.png` with `vault.adapter.writeBinary`.
- **Copy selection / Copy whole sheet:** `navigator.clipboard.write([new ClipboardItem({ 'image/png':
  promise })])` called inside the tap, the picture still being drawn (the `plain` variant).
- Every press appends to `Export probe report.md` beside the sheet: the device's user agent, the window,
  the region, the scale, the picture's size, each step's milliseconds, the PNG's bytes, any error, and
  any `<style>` or `<link>` added to the document while the panel was open.

The probe's choices are not decisions: 16 scene units of room around the content (#481 decides what a
picture holds), and the scale is 2, lowered so the picture stays under 4096² px and 8192 px a side.

The test sheet, [`Export probe test.excalimathpad`](export-png-probe/Export%20probe%20test.excalimathpad.txt)
(rename without `.txt`; made by [`make-test-sheet.mjs`](export-png-probe/make-test-sheet.mjs.txt)): the
pump sheet (fractions, a root, a 30-row table, a plot), the true-position sheet (a point, a circle, a
piecewise `check`), an element at 50% opacity, an element with a fraction, a square root and a cube root,
an element rotated by 0.35 rad, an Excalidraw heading, a rectangle, a PNG image, and a far rectangle with
text so the whole sheet is 2,792 × 2,717 scene units, over 2048².

## On the computer (measured)

[`run-computer.mjs`](export-png-probe/run-computer.mjs.txt) loads the probe build in Playwright 1.63's
headless Chromium 158 against the fake `obsidian`, every request off the machine blocked and logged, with
`theme-dark` on the body. It selects the pump element and the heading with a marquee, opens ☰ → Print…,
and presses Draw selection, Draw whole sheet and Copy selection. `PHONE=1` runs it again with the fake's
`Platform` set to an iOS phone, a 390 × 844 touch viewport at 3×, and the whole-sheet buttons.
Summaries: [desktop](export-png-probe/summary-chromium.json),
[phone-sized](export-png-probe/summary-phone-viewport.json); the probe's own
[report](export-png-probe/report-chromium.md).

| What | Result |
|---|---|
| Requests while drawing, saving and copying | none (desktop and phone-sized) |
| `<style>` or `<link>` added to the document | none |
| Selection (pump + heading): region 1,061 × 2,354, scale 2, 2,122 × 4,708 px | plain 349 ms, zoom 294 ms, twice 157 ms; PNG 0.96 MB ([picture](export-png-probe/chromium-selection-plain.png), downscaled) |
| Whole sheet: region 2,792 × 2,717, scale lowered to 1.487, 4,152 × 4,041 px (16.8 Mpx) | plain 429 ms, zoom 452 ms, twice 376 ms; PNG 1.05 MB ([picture](export-png-probe/chromium-whole-plain.png), downscaled; [the screen](export-png-probe/chromium-screen.png)) |
| The math SVG | 0.80 to 0.86 M characters |
| Copy selection | written, 415 ms tap to clipboard; the clipboard then holds one `image/png` |
| Phone-sized run | the panel opens from ☰ and fits; whole sheet 1.5 s plain, 1.6 s zoom, 1.4 s twice (compose about 1.3 s each); copy 1.4 s |
| Placement, looked at by eye | every fraction, root, superscript, table row, the plot, the point and circle, the 50% element and the rotated one where the screen has them; the `⚠`-free print look on white, light colours with dark mode on |
| Bundle audit on the probe build | every rule passes except the size budget (4,708,927 bytes against 4,705,000), as a probe must |

**Bytes.** The probe build's `main.js` is 4,708,927 bytes, 6,606 more than the `main.js` of the same
commit without the patch (4,702,321); that already drops `printInFrame`'s route, which the probe
replaces. `plugin/exportProbe.ts` alone, minified with its imports left out, is 8,049 bytes, its panel,
report and three variants included. **Inferred:** Export's own picture path (region, one-page view,
compose, Copy and Save, one variant) is under 5 KB, inside the ~0.2 MB.

**Seen once, not looked into:** the run's page logs "Permissions policy violation: unload is not
allowed in this document" while opening the sheet; it is not from the probe's buttons.

**Not run on the computer:** Obsidian itself (Electron is a Chromium, inferred to match), and
Playwright's WebKit (the [route's research](export-png-route.md) drew the same route there, 0 of 5,177
blocks differing).

## On the iPhone and the iPad (Matheus)

Delivered as a GitHub **pre-release for BRAT**, `0.10.0-probe.479`, with the plugin's three files and the
test sheet. It replaces Excalimathpad in the vault it is installed in.

**Before:** BRAT installs a repository's newest release, pre-releases included, so a tester whose BRAT
tracks Excalimathpad could be offered the probe while it is published. Publish it, run the checklist,
then delete the release (or mark it a draft again) and put `0.10.0` back with BRAT.

1. **Install.** In a test vault on the iPhone: BRAT → Add beta plugin with frozen version →
   `matheus-sancha/excalimathpad`, version `0.10.0-probe.479`. Turn Excalimathpad on; ☰'s last line reads
   `0.10.0-probe.479`. Put `Export probe test.excalimathpad` from the release in a folder of the vault.
2. **Airplane mode on.** Open the sheet. Dark mode on (Obsidian's Appearance). Take a screenshot of the
   sheet as it shows.
3. **Selection.** Draw a marquee or lasso round the "Pump sizing" heading and the long pump element. ☰ →
   Print… opens "Export probe (#479)". Press **Draw selection (3 variants)** and wait for "Written to
   Export probe report.md".
4. **Whole sheet.** Press **Draw whole sheet (3 variants)**; wait the same way.
5. **Copy.** Press **Copy whole sheet**. Then paste into Notes, and save into Photos (or paste where
   Photos takes it). Press **Copy selection** and paste into Notes again.
6. **Look.** Open the six PNGs beside the sheet (in Obsidian, or Files) next to the screenshot. For each:
   is any fraction, root, superscript, table row, the plot, the point or circle, the 50% "faint"
   element or the rotated "tilt" element moved, clipped or in a fallback font? Are the heading, the
   rectangle, the image and "far corner" there?
7. **The iPad:** steps 1 to 6 again (two minutes is enough: whole sheet and copy).
8. **Send back:** `Export probe report.md` (both devices append to it if it syncs, or one each), the
   screenshot and any PNG that looks wrong, attached to #479. Write what pasted in Notes and Photos, and
   any notice Obsidian showed.

### What the phone run found (2026-12-04)

Matheus ran it from the published pre-release (after a first upload of `main.js` arrived cut off at
1,000,033 bytes and failed to load: the chat's file transfer stopped at 1 MB; a zip carried it whole). The
iPhone's report and PNGs reached his vault's repository; the iPad's did not, so its row is his account.

| Check | iPhone (Obsidian 1.15.1; the user agent reads the frozen "iPhone OS 18_7") | iPad |
|---|---|---|
| `plain` places everything (whole sheet) | **yes**: at full resolution, the nested fractions of `Hs(Q)`, √, ∛, the piecewise braces, superscripts, the 30-row table, both plots, the 50% element and the rotated one, in KaTeX's fonts | yes (Matheus) |
| `zoom` places everything | **yes**, the same by eye | not reported |
| `twice` differs from `plain` (late fonts) | no: byte-identical to `plain` (922,171 bytes) | not reported |
| Whole sheet (3,221 × 2,772) at a lowered scale | 1.371, 4,415 × 3,800 px, no error | worked (Matheus) |
| Time from tap to PNG, whole sheet | 0.24 to 0.36 s (drawings 2 to 7 ms, SVG and decode 11 to 97 ms, compose and PNG 0.18 to 0.25 s) | not reported |
| `<style>` or `<link>` added | none | not reported |
| Copy: `ClipboardItem` there, written, no `NotAllowedError` | **yes**, 0.24 and 0.36 s | yes |
| Pasted into Notes / into Photos | Notes **yes**; Photos has no paste action | Notes yes; saved to Photos from Notes |
| PNG written beside the sheet (`vault.adapter.writeBinary`) | **yes** | yes |
| Selection | not run (the same code with a smaller region) | not run |

Crops of the iPhone's `plain` PNG at full resolution: [fractions](export-png-probe/iphone-crop-fractions.png),
[true position](export-png-probe/iphone-crop-tp.png), [the 50%, rotated and root elements](export-png-probe/iphone-crop-misc.png).

Seen alongside: on the iPhone, Obsidian's floating bottom bar covers Excalidraw's bottom toolbar in an
Excalimathpad view. It is not the probe's (the patch changes only ☰ → Print…); it was suggested as a task
of its own.

**Go** for 0.14.0 when the `plain` or the `zoom` variant places everything on the iPhone and the iPad, and
the PNG is written there (Copy failing alone moves Copy, not Export). **No-go** when neither variant
places KaTeX right on iOS: then, per [the route's ruling](export-png-route.md), Picture hidden on iOS is
the last fallback before the map's rule, "All of Export waits".

## Not covered

- Android (no device; its WebView is a Chromium, inferred to behave as the desktop run).
- A pop-out window, and the web app's route (KaTeX's woff2 fetched from its own address and inlined:
  measured in [the route's research](export-png-route.md), not in this probe).
- The real Copy and Save flows: names, the Save picker, toasts. Those are #480 and #482's.
