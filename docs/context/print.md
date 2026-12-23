# print

One module of Excalimathpad, as the code is today. [`CONTEXT.md`](../../CONTEXT.md) holds the
model, the terms and the load-bearing rules, and names every module; the behaviour is in
[the spec](../spec-v1.md), by the section numbers cited here. Read this file when an issue
touches this module, and keep it true in the pull request that changes the module.

**print** (`src/print/`) — the print pages (spec section 11, M5). `pages.ts` (pure) is
`printPages(input): PrintLayout`, the same in both homes, computed at print time and never
stored (spec section 2, Print pages). Its `PrintInput` is the scene's boxes, as plain numbers in
scene units: `drawings` (every drawing's axis-aligned bounds, Excalidraw text included, never a
math anchor), `elements` (`PrintElement`: each math element's id, its anchor's box and angle, and
its `rows`, `PrintRow`s from the element's top) and `page` (`PageSetting`, the file's
`settings.page`). It returns the paper and its furniture in CSS px (`paperOf`: margins
`MARGIN_MM`, the footer's band `FOOTER_MM`), the room a page holds, the `scale` (shrink only,
capped at 1), the content's bounds (its left edge prints at the left margin) and the `pages`:
each a slice of the scene from `top` to `bottom`, the table headers repeated above it
(`headers`, by element id and line, and the `headerRoom` they take) and how it `end`s (`last`,
`gap` or the fallback `cut`). The break rules are spec section 11, Page breaks and As built
(#80); `pages.test.ts` holds each one without a browser.

The rows come from the overlay: `printRows(body)` (`src/overlay/printRows.ts`) reads a math
element's laid-out body (the title, a failed element's notice, each line and comment row, a plot
line whole, a table line as its line, header row and rows), in scene units whatever the canvas's
zoom. A formula on its own row (spec section 9a, #404) is inside its line's row, so the line's
row is measured with it and no break falls between them; the copy the result cell keeps for
measuring is clipped in a box of no size, so it neither prints nor widens a page. jsdom lays nothing out, so `scripts/panel-run.mjs` bundles both and checks the breaks on
boxes Chromium lays out: the pump sheet on all four pages, staggered elements, a tall rectangle
and a heading (spec section 17, M5, in [the history](../spec-history.md#17-verify-first)).

**The print view** (`printView.ts`, M5, #81; spec section 11, As built (#81), and section 14,
Print) is plain DOM built into any document (`doc.importNode` of each copy), so the web's page and
the plugin's frame share it. `buildPrintView(doc, PrintParts)` takes the layout, the elements
(`PrintElementView`: place, laid-out size, rows and the overlay's `.math-element` to copy), each
page's drawings (`PageDrawings`: one SVG and its scene top-left, or null), the footer's name and date
(`printDate`, ISO in both languages; the page count, `2 of 3` or `2 de 3`, is the text tables'
`printView.pageOf`, read when the view is built), the overlay's `--math-*` colours and `rowNodes` (`printRowNodes`, so the Nth node of a
copy is its Nth measured row). It returns an unattached root (`PRINT_VIEW_CLASS`); each row is marked
shown or hidden for its page, and a split table's header is a copy with only that row shown.
`printCss(layout)` is the `@page` rule and section 14's recipe, and in print shows the view alone.

**Print…** (`printSheet.ts`): `printSheet(PrintRoute)` reads `SheetToPrint` (the drawings' boxes, the
elements, the Page, the colours, `drawingsOn(top, bottom)` and `rowNodes`), lays out with
`printPages`, exports each page's drawings, builds the view, adds its styles with `adoptStyles`
(constructed style sheets, never a `<style>`), awaits `doc.fonts.ready` and two frames, sets the
route's `title` to its plain name, calls `print()` and, when it returns, takes everything off and puts
the title back. A throw before the dialog calls `notify(printFailed())`, the text tables' `printView.failed`
in the language shown, and leaves nothing behind. The footer's name is the route's: on the web
App's `printOnTheWeb` gives the file's, or `words().file.untitled` (Sem título) unsaved.
`styles` is CSS the document lacks, for a frame. `printView.test.ts` and `printSheet.test.ts` hold it
in jsdom; the **print run** (`scripts/print-run.mjs`, read back by `scripts/pdf-read.mjs`) holds the
web's Print… in real Chromium PDFs. Its formulas sheet (spec section 9a, #404) is a symbols line
and a formula on its own row, in both builds: it reads the widths Chromium lays out and the scale
each page is drawn at.

The parts it is given come from the modules that know them: the drawings from `src/canvas/printScene.ts`
(`drawingBoxes`, `anchorPlaces`, `drawingsSvg`), the views and rows from `src/overlay/printRows.ts`
(`printViews`, `printRowNodes`), put together in App (`sheetToPrint`). The web's route is App's
`printOnTheWeb`: the page's own document, `window.print()`, `document.title` and Excalidraw's toast.

**A picture** (spec section 11a, What a picture holds, and section 14, 0.14.0: Export; #488),
drawn by the chooser's Copy (#489) and Save… (#490). `pictureRegion.ts` (pure):
`pictureRegion({ drawings, math, clip })`, the drawings' bounds with each math element's laid-out
box rotated as its anchor (`rotatedBox`), inside a single frame's `clip` when there is one, plus
`PICTURE_MARGIN` (16 units) round, or null for an empty sheet; `pictureScale(w, h)`, `min(2,
√(4096² / (w·h)), 8192 / w, 8192 / h)`; and `pictureSize`, the PNG's px, rounded as Excalidraw rounds
its canvas. `picture.ts`: `drawPicture(PictureRoute)` reads `SheetToPicture` (the pictured
drawings' bounds and clip, the pictured elements as `PrintElementView`s, the colours, `rowNodes`
and `drawingsOn(region, scale)`, Excalidraw's canvas), lays the math out with `buildPrintView` on
one page exactly the region (`pictureLayout`, no footer: `footer: null`), serialises it into an
SVG `foreignObject` (`mathSvg`) whose `<style>` is the app's sheets as text (`appSheets`: in a
vault the ones holding its cascade layer, on the web all the page's) with only KaTeX's
`@font-face` rules among the faces (`pictureStyles`; the web's woff2 read once through the route's
`ownFile` and inlined as `data:` URLs), decodes it from a `data:` URL, draws it over the drawings
at the scale on a white canvas of the view's own document, and resolves with
`toBlob('image/png')`, letting the canvas go. It adds no element to any document and touches no
scene. `SheetToPicture.area`, a picked area (0.14.1, #546), is the region itself when set. `pictureRegion.test.ts`, `picture.test.ts` and canvas's `pictureScene.test.ts` hold the
rules in jsdom; the print run draws it in both built homes, through ☰ → Export…
→ Copy, reads the PNG back from the clipboard, and measures the math's placement against
Chromium's own paint of the same copies (`scripts/picture-measure.mjs`), the copies and the region
read from the SVG the app decodes, which the run records on the page.

**Export…'s chooser** (spec section 11a, The chooser and Copy and Save…; section 13, Export; #489),
in every build since #491. `ExportChooser.tsx` is the dialog: **Picture**, its grey area line
(`PictureArea`: `selection`, `sheet` or `empty`, which dims Copy and Save…) and Copy and Save…, and
**Pages (PDF)** with Export pages…, a row only when it is given `onPages`. It closes on Esc, ✕, a
click whose press began outside it, and at once after an action, and stops its keys; App opens it
and the canvas draws it in Excalidraw's box, as the Math guide is. `chooserBox.ts` holds its class
and `isInExportChooser`, which the canvas's gestures ask (canvas's `canvasEvents.ts`).
**Pick an area…** (spec section 11a, An area; 0.14.1, #546) is `AreaPicker.tsx`, which App draws in the
chooser's place until one drag gives a box, in px from the canvas's top-left (`onPick`), or Esc or
Cancel; between drags it hands the wheel to the canvas (`forwardWheel`). `AreaBox` is its outline,
which the chooser draws too, behind its dialog (`picked`).
`copyPicture(view, picture, tell)` (`copyPicture.ts`) writes one `ClipboardItem` of `image/png`,
with the PNG still a promise, on `view`'s own clipboard inside the press's handler, then tells one
notice: `Picture copied.`, nothing copied when the picture failed, or the clipboard's reason.
**Save…** (#490) is `savePictureWith(save, picture, name, tell)` (`savePicture.ts`): once the
picture is made it hands the PNG to the home's `SavePicture(png, name)` port (the web's
`browserPictureSave`, [file](file.md); the vault's `vaultPictureSave`, [plugin](plugin.md)), then
tells one notice at most: the path a vault wrote, nothing saved when the picture failed (the port
never asked, so no picker opens and no file is made), or the write's failure with the name and its
reason; a save or a cancel on the web tells nothing. `pictureName(fileName)` is the sheet's file
name with `.png`, or `Untitled.png` in the language shown. `copyPicture.test.ts`,
`savePicture.test.ts` and `ExportChooser.excalidraw.test.tsx` hold it in jsdom, the vault's form
`plugin/test/export.test.ts`.

**The plugin's route** (spec section 11, Changed on 2026-11-16 and As built (#81, the plugin's route))
is `plugin/print.ts` ([plugin](plugin.md)): `printInFrame` makes a hidden `srcdoc` frame in the view's
window (`containerEl.doc`), calls `printSheet` with its document, `styles` (`appStyles`: the view
document's sheets that hold the app's cascade layer, as text), the window's title, Obsidian's `Notice`
and a `print` that shows the paper's notice (`paperNotice`), waits two frames and the frame's fonts, and
calls the frame's `contentWindow.print()`; then removes the frame. The print run holds it in the built
plugin, printing the frame's document from a page of its own; the pop-out run prints from each window.
Its Português passes (0.6.0) print the pump sheet and an untitled sheet under ☰ → Language →
Português and read `1 de 2`, the ISO date and Sem título from the PDF.
Depends on: text ([text](text.md): its words).
