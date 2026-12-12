# overlay

One module of Excalimathpad, as the code is today. [`CONTEXT.md`](../../CONTEXT.md) holds the
model, the terms and the load-bearing rules, and names every module; the behaviour is in
[the spec](../spec-v1.md), by the section numbers cited here. Read this file when an issue
touches this module, and keep it true in the pull request that changes the module.

**overlay** (`src/overlay/`) — renders math elements over the canvas, each
as a typeset grid (`MathElementView`, spec section 4): rows are CSS subgrids
of one grid per element (gutter, equation, result after a rule, note), each
with its own box for the line hit. The equation is one cell holding the
line's name, `≔` and expression inline, flush left, so `≔` doesn't line up
between lines (#62). Cells hold KaTeX's HTML,
loaded lazily by `katex.ts`; until it loads, a line shows as its source.
`texToHtml` is the one place the app's KaTeX is drawn; the plugin has no font
for four of its families, and `katexFonts.test.tsx` holds the grid, the
legends and the panel's rows out of them (section 14, Lighter plugin). Rows
are named by their source (`aria-label`) and result cells carry their text
(`data-text`). `useAnchorSizes` measures each body after every render and on
a `ResizeObserver` (fonts), waits while `sizeWritesWait`, and writes the
sizes through the session's `keepClean`. The same hook restores the fixed
anchor style at every scene change that broke it, also through `keepClean`.
Each row is drawn at its anchor's opacity (`--math-opacity`), the edited row
at full. In Excalidraw's dark theme the
overlay takes its canvas filter.
The **unit slot** (spec section 5): a result's unit is drawn in its own
`[data-unit-slot]` span, outlined on its hovered row (a chosen unit has no
mark, from M4c) (an empty one for a plain input or a dimensionless value).
The gestures find a slot from the slots' screen boxes (`slotAt`), open its
field on the canvas's click when the element hasn't moved, and follow hover
from `pointerMove`; `suggest.ts` (pure) is the suggestions while a line is
typed (spec section 4): `wordAt` (null on a symbols line's names but after `in`, by
`isSymbolsLine`, spec section 9a, #403), `suggest` and `accept` over the sheet's
names above the line (`sheetNames`), the constants, the functions and line
forms (`functionSuggestions`, built from the Symbols catalogue's entries
spelled as names, Greek left out) and the units, each detail worded from the
text table given (0.6.0, #293: `suggest`, the kinds, the symbols' hints and
the constants' descriptions), which `MathOverlay` builds again from
`useWords()` when the language changes; `MathOverlay` builds the sources for the open line and
`LineField` draws the list and takes its keys (Tab, ↓ ↑, Enter, Esc), and
opens it above the field (`listGoesAbove`, M4d) when below it the on-screen
keyboard (`visualViewport`) or a phone's bottom sheet would cover it; after
`@` it holds the format words, and on a clause at the start of a line, a
comment's, the comment words and never `if` (M4d);
`UnitField` (the field and list, one of the overlay's
controls that take pointer events) hands back a unit, and `MathOverlay`
writes it with `writeDisplayUnit` as one line commit. Its names and **Sheet units** are the
text tables' `unitSlot` group, and `PlotSettings`' labels and choices their `plotSettings`
group, read with `useWords()` ([text](text.md), 0.6.0); unit symbols and a plot's clause words
stay as typed. The engine gives each
line its `unitSlot` (kind, chosen unit, value in the system and in each
unit of the kind).
A **comment line's row** (spec section 4, Typeset grid, M4d) carries its
format as classes, a math line's (`is-bold`, `is-underline`, the band, the
text colour) and `is-upright` and `is-size-S|L|XL`; `MathOverlay.css` sets
the size, a line height 1.6 times it, and the width the comment asks for,
scaled by its size (`--math-comment-request`). Its gutter shows only for its
clause's error, so a comment row is laid out as before.
A **symbols line's row** (`is-symbols`, spec section 9a, The symbols line, #399) has a comment's
slot, `.math-element__symbols` (`grid-column: 2 / -1`, `--math-quiet`), drawn as KaTeX from its
`typeset.tex`, with no result cell and the gutter only for an error; its note follows the TeX
in the same slot, a `.math-element__note` that isn't a grid item there (#400). A **formula
result** sits in `ResultCell` as a number does (`is-formula`, `data-text` its math.js text and its
unit), its `tex` drawn by `texToHtml`, then its `unit` in a `SlotBox` (#401; an empty one on hover
for a pure number). Its slot's list comes from the engine with no values (`display.nameSlot`), so
`UnitField` shows each unit by name, and a choice writes `in <unit>` as for a number.
**A formula's own row** (spec section 9a, In the result cell and print; #404): `MathCells` passes
the cell's typeset formula to `useIsWide`, which reads its `offsetWidth` against `FORMULA_CAP`
(320) in a layout effect and again from a `ResizeObserver` (a font arriving). When it is wider,
the cell is `is-moved`: its formula stays in `.math-element__formula.is-moved`, a box of no size
that clips it, so the width can still be read, and `FormulaRow` draws
`.math-element__formula-row` after the note, inside the line's row (`grid-column: 2 / -1`, a
second grid row, as `TableBlock` is), with a grey `=`, the formula at display size and the unit's
`SlotBox` and `UnitField`. With `result.breaks`, `FormulaRow` measures each term in
`.math-element__formula-terms` (clipped the same way; its first child is the indent) and
`formulaRow.ts` packs them (`lineStarts`) and writes the TeX (`brokenTex`, an `aligned` block
under `\dfrac` and `\sqrt` where the formula has them). A line sample never moves its formula.
jsdom lays nothing out, so the tests give the widths (`layOutWidths`, `src/test/layout.ts`), and
the print run reads the real ones in Chromium.
The colour classes (`is-yellow`, `is-text-red` and the rest) are one palette in
`MathOverlay.css`: each sets `--math-highlight` or `--math-line` on a title, a row, a table row or
a rule's chip (`SheetPanel.css` reads the same two), and each of those reads them on its own class,
so a row's band never reaches a table inside it.
A **warning at rest** (spec section 4, Problems, M4d): an element's `⚠`
marks show only while one of its lines or its title is open (`edit` in
that element; being selected is not), or on its line while a jump flashes
it (`flash`, a `FlashLines`: the lines to flash at once and the key that
restarts them, one line for a jump and every changed line after a rename,
spec section 4, 0.5.0). Otherwise `TypesetRow` hands the gutter no warnings: the cell
keeps its fixed 10 px column, empty and with no `data-tip`, so rows don't
shift when an edit opens. An error's `●` always shows.
A line's error, its warnings and a failed point or cell come from the engine as codes
(`EngineMessage`, ADR 0007): `Gutter`, `ResultCell` and `TableBlock` word them while they
render, with `wordMessage(useWords().engine, …)` (`src/text/engine.ts`), so ☰ → Language
re-words them at once from the same results (0.6.0, #291). A chart's failed points are
worded by `tipFailures` (`plotDrawing.ts`), from an effect of `PlotChart` apart from the
drawing. The chart itself is drawn again on a language change, since its tick numbers group
thousands in the language's form (`drawChart(module, plot, language)`, #292); its legend
names a plot of two single values' dot from its `against` (`H_s em função de Q_s`).
A **problem's message on hover** (spec section 4, Problems): the gutter mark
and an error's result cell carry it as `data-tip`, never a `title` (the
overlay takes no pointer events, so a title never shows). The gestures find
the mark under the pointer from its screen box (`tipAt`, the error cell only
while it is cut short) on each `pointerMove` over the canvas, and `HoverTip`
shows it after a rest, short of the Sheet panel; a press, a drag, leaving the
canvas or a scene or viewport change hides it. **On touch** (M4d, #147) a
tap shows the same tip at once (`showNow`), until the next press anywhere
(`anyPress`), above a phone's bottom sheet; with `touch` set, every selected
math element (the scene snapshot's `selected`) shows its rows as hovered
(`UnitSlots.revealed`): slots outlined, each plot's ⚙. On touch a slot opens
its field only on a tap on an element selected before the press. Screen only. A **solve's
details** (spec section 4) use the same tip: a value with `solveDetails`
sits in a `math-element__detailed` span, dotted underline, whose `data-tip`
reads `Brent, 5 iterations`, the residual and the bracket; a range solve's
reads `Scan + Brent, roots found in 1 .. 30 L / s`, the 200 points and each
root with its residual, worded from the table's `results.details` (`detailsText`). A solved value with several roots is a `roots`
result: up to five written out (`RootsContent`, the unit once in the last
root's slot), else a count summary (`13 roots, …`), with the details on
hover. A solve line's range or guess and a range's step are their own TeX
(`TypesetLine.aside`), set small and grey after the expression. A list's summary (`math-element__summary`, `SummaryContent`) is a
code (#292): its count in the language's words (`results.listCount`), then its first and last
values typeset; a list of texts and a matrix's size show as their words. Its `data-tip` is
the line's `listPreview`: three points from each end with their index, one row each, a failed
point's row a code worded with the rest (`wordPreview`).
`MathOverlay` subscribes to the scene (`onChange`, `onScrollChange`) and
places each element from its anchor's scene position via `viewport.ts`
(`sceneToStage`, pure). It reads source from the anchors and holds the sheet's
one **line edit**; `lineEdit.ts` (pure) decides what each way of leaving a
line writes. It owns the sheet's evaluation: it sorts anchors with
`readingOrder.ts` (pure; it sorts any `Placed` box, and the Math assistant's listing puts
the scene's texts in among the anchors with it; `sheetAround` splits the sheet above and below a
block about to be placed, for "use yours", spec section 8a) and runs `evaluateSheet` on every keystroke,
every source change and every change of order, then hands each
`MathElementView` its lines. The overlay takes no pointer events except the open field:
Excalidraw gets every click and drag. There is no bar beside the open line
or title (M4d, #144): the Format tab formats them, and the field's Ctrl+B,
Ctrl+U and Ctrl+I (italic on a comment line and the title; nothing on a math
line) are a Format tab press. **A line's format is stored beside it** (spec
section 3, M4e, #195): `MathOverlay` hands the engine each anchor's
`formats` with its source, and a press (`pressLine`) writes the open line's
typed text and its stored clause in one `writeAnchorSource`, leaving the
field alone; only when the press changed the line's text (a clause typed in
it moved out) does it mount a new field on the rewritten text
(`LineEdit.revision`). `lineEdit.ts` carries the formats through every
move: `commitTypedLine` moves a typed clause out at the commit, a split
keeps the format on the first half, a join keeps the upper line's or else
the lower's. `commitLine` (a save with the line open) writes the typed text
as it is, clause and all; the clause moves out when the edit leaves the
line. `EditTarget.stored` is the open line's stored clause, for the panel.
`MathElementView` exports `LineSample` and `TitleSample`, one row or a
header, for the tab's sample. **A line's sample is smaller and wraps** (spec
section 4, Format tab, M4e, #199): `LineSample` draws the sheet's own row
(`TypesetRow` with `sample` set: `'panel'` or `'phone'`), so its format
classes, its result, its note and its ⚠ are the sheet's, and
`.math-element__body.is-line-sample` (`MathOverlay.css`) lays it out anew at
13 px with 20 px rows: the row a wrapping flex line of equation, result and
note, so the result drops to a row of its own with its rule; the equation
inline content, where KaTeX's top-level `.base` boxes break, the name and its
`≔` held together in `.math-element__lhs`, a box only the sample has; text
(a note, a comment, source, an error's message) wrapping; a mark's column
only on a row that `has-mark`. What can't break sticks out of the row, and
the panel's box scrolls. With `sample` set a row never draws `PlotCell`, and
a table is drawn in `ScaledTable` (`'panel'` only): laid out at its own
width, then a `transform: scale` to its box's `clientWidth` with the box's
height set to match, measured again on a `ResizeObserver` of both; no floor.
The sheet's rows are untouched by any of it. `useSheetGestures` opens, moves and
leaves the line edit from the events `listenToCanvas` hands it, starts Add
math's placing (M), cancels any placing (Esc), watches the placing click
(`watchPlacing`) and opens the first line of an element Add math placed
(`watchAddMath`). `PlacingGhost` draws the ghost box at the pointer while
placing, at the size it is given: the scene snapshot's `placing` is the
payload's `size` and `preview` (`placingPayload`, [canvas](canvas.md)), or null when
nothing is being placed, so a second placing redraws it at the new size. A payload
with a `preview` (Place on sheet's block, spec section 8a) is laid out unseen by
`PlacingMeasure`, evaluated on its own, and the ghost takes its measured body's
size; where nothing is laid out (jsdom) it keeps the payload's estimate. While
placing, a press inside the edited element is no click on it, and Esc in the open
line's field cancels placing and keeps the line (section 8a). `LineEditControl.openAt`
opens a line with the caret at a given place (a placed entry's first input value). A
leave that finds the element with no text (`hasText`, in `lineEdit.ts`)
removes it instead of writing the line. The open line
is a field over the equation's cells, beside its live result as
plain text; a hidden copy of its text widens the cell. **The field wraps**
(spec section 4, While editing a line, M4e, #196): `LineField` is a
`<textarea>` laid over that copy, which gives the cell its width and, past
the cell's `max-width`, its rows. `MathOverlay` measures that room as the
line opens (`measureWrap`, a layout effect on the open anchor and line, so
the line is drawn once without it and again before the paint) and keeps it
until the line closes: `wrapRoom.ts` gives the wrap width
(`wrapWidthTo`: the element's left edge to `visibleArea`'s right less
`FOLLOW_MARGIN`, in scene units, at least 240; or the chosen width) and the
field's share of it (`fieldRoom`: the body laid out for a moment as
`is-measuring-wrap`, the cell asking for nothing). `control.rewrap()`
measures again, which App calls when the panel the edit opened is drawn.
`caretPlace` (`caretRow.ts`) says which row of the field the caret is on,
from a second copy split at the caret (`offsetTop`, so any zoom and
rotation; null in jsdom, where a field is one row): ↑ and ↓ are left to the
browser between rows, reporting `onCaretRow` so App follows the caret, and
move the edit only from the first or last row; the suggestion list hangs
under that row (`--math-suggest-below`, `--math-suggest-above`). **The paste is
read in `LineField`'s `onPaste`** (spec section 4, A paste of several lines becomes
lines, 0.7.0, #313): `pastedLines` (`lineEdit.ts`, pure) gives the clipboard's lines, or
null with no newline, when the browser pastes at the caret with the field's own Ctrl+Z.
On a line it hands `MathOverlay`'s `moveEdit` a `paste` move, one line commit like a split:
`applyLineMove` commits the open line whole (or drops it when blank), commits each pasted
line as typed (its clause moves out, none stored), and ends on the last with a new
`revision`, since the field may stay on the same line. On the title a pasted newline is
typed in as a space (`insertText`). A line break with no key (`beforeinput`) splits the
line, and a newline that got in by a drop is the one case the field's value is set from
code. The title's field is the same element and never wraps. `gestures.ts`
(pure) decides when a double-click, a click, Enter or Esc is math's, under
a tool that `selects` (the selection tool or the lasso; Esc under the
selection tool only), and, from the Excalidraw upgrade (spec section 8, With
a math element, #271), takes Tab with math in the selection (`swallow`) and a
bucket press on a point math owns (`bucketOwner`, which `useSheetGestures`
stops before Excalidraw arms its fill); `drawingHit.ts` (pure,
`insideDrawing`) says when a drawing on top holds the point instead. And
`lineHit.ts` (pure) finds the
element and line under a point from geometry and the rows' `offsetTop` and
`offsetHeight` (spec section 4, Gestures, section 14). Its `control` lets the
sheet file commit the line (Ctrl+S keeps it open) or leave it (Open). From M4d (#143) the Sheet
panel acts on it too: `setFormat`, `setCommentFormat` (#144),
`setTitleFormat`, `moveTo('title' | 'first')`, `move('up' | 'down')` and
`openLast(anchorId)` (#144), `setRules(rows)`, `typeRules(rows)`,
`saveRules()` and `suggest(text, caret)` (the Rules list, #145 and, M4e,
#197: `setRules` is a press, `pressRules` through `pressLine`, so every row
goes to the stored clause and a rule typed in the line moves out of its
text; `typeRules` keeps the rows as `LineEdit.stored`, the open line's
stored format while a condition is being typed, which the sheet is evaluated
from (`withTypedFormat`), `EditTarget.stored` reports, and every write of
the line takes: `saveRules`, the next press, `commitLine` and each move of
the edit; `suggest` is the open line's own list, for the condition's field)
and `insert(symbol, anchorId)` (#146: a Symbols
or Constants button; `symbolInsert.ts`'s pure `planInsert` gives the range,
the text and the caret by the insert's mode, typed by
`execCommand('insertText')`, which keeps the field's Ctrl+Z, then
`setSelectionRange`; a title, a comment line or a note (`isPlainAt`) takes
it as plain text; with nothing open, `anchorId` opens that element's last
line, and a layout effect types the insert once its field has mounted),
through the line relay (`createLineRelay<LineEditControl>`). `onEdit` reports what is
open (`EditTarget`: anchor, line or `'title'`, text) on each change, and
null when the edit ends. The line and title fields carry
`data-prevent-outside-click`, so a press in them keeps a floating panel, and
turn off spelling, capitals and corrections. They also carry `LINE_FIELD`
(`data-line-field`, M4e, #197), as a rule's condition field in the panel
does: a blur whose `relatedTarget` carries it doesn't leave the line, and a
line's field mounted while such a field has the keyboard doesn't take it.
**Unexpected failures** (spec section 4, #193): `MathOverlay` wraps each
`MathElementView` in a `Boundary` (reset by its source, its lines, the open
line's index and its title), whose fallback is `FailedElement.tsx`: the
notice with Copy details and Report this error (they take pointer events; the notice is
`FailedNotice`, in the language shown),
the title and the lines as plain text, each row with its `data-line` box so
the gestures still open it, and the open line as `PlainField`, a bare input
with the line's moves. It imports nothing from `MathElementView`. `PlotChart`
is a `Boundary` around the chart, whose fallback keeps the chart's box. A
line's unexpected error shows its raw text under its message in the gutter's
and the result cell's `data-tip`, on every hover. `onTyped` hands App the
open text as it is set, before the render that draws it.
`printRows.ts` reads a laid-out body's rows for the print pages (spec section
11, M5, #80; [print](print.md)): the title, a failed element's notice, each
line and comment, a plot line whole, a table line as its line, header row and
rows, from the body's top in scene units, the canvas's zoom taken out.
`formulaRow.ts` is a formula's own row without the page (spec section 9a, #404): the 320 px
`FORMULA_CAP`, `displayTex`, a term with its sign (`termTex`), the lines' packing (`lineStarts`)
and the broken TeX (`brokenTex`); `formulaRow.test.ts` holds them, and that KaTeX renders it.
`printRowNodes(body)` gives the same rows' nodes in the same order, which the
print view reads in its copies; `printViews(stage)` gives each drawn element's
view, laid-out size and rows, by anchor id, and the overlay's `--math-*` colours
(#81).
**A rename's offer** (spec section 4, The offer, on a committed line, 0.5.0,
#262): `MathOverlay` holds `offers` (`RenameOffer`: anchor, line, `from`,
`to`, `key`), UI state. `changeEdit` notes the name a line assigns as its edit
opens (`opened`, from the scene, `assignedName`); `moveEdit` compares it with
the name written, for the moves `makesOffer` allows (↑ / ↓, leave, and a split
only at the end of the line), and `noteCommit` (`renameOffer.ts`, pure) makes,
re-asks or drops an offer. On every render `followOffers` runs the offers on
the scene's own sources in reading order (`planOffer` without its check):
one whose element is gone, whose line no longer assigns `to` or that has no
line left to change is dropped, and one whose line moved with a split or join
follows it when its element assigns `to` on one line; an effect prunes the
state to match. `OfferCard.tsx` draws one: the question with the count as a
button that opens the list (`offerLines`, as the form lists them, the element
named as `elementLabel` names it), the amber "This changes" from
`planOffer`'s check in a deferred render of the scene's blocks, and Rename and
Keep, all `tabIndex={-1}`, and the card prevents `mousedown`, so an open line
keeps its field, text and caret. The cards are the overlay's fourth part that
takes pointer events; a press on one never reaches the canvas, its sibling.
`placeCards`, a layout effect after each render, puts each card to the right
of its element's body at its row where `visibleArea` has room, else under the
row, then under the open field if it would cover it, then under an earlier
card. `answerOffer` (also on the control, for a phone's row) drops the offer;
for Rename it leaves the open line (`moveEdit` leave, its own step), plans
again on the scene and hands `onRenameOffer` the plan. With `phone` no card is
drawn and `onOffers` reports `OffersShown`. The card's words are the text tables' `offer`
group (section 13, Rename and Language; [text](text.md), 0.6.0): `question` hands back the
words with the two names and the count button where the language puts them, and `offerLines`
names each line's place (`Bloco 2, linha 1`) through `words()`. The toast after a rename, from
the form or the offer, is `offer.renamed`, worded by App when it shows: Ctrl+Z, or
Excalidraw's own Undo (Desfazer) after a touch press.
`caretRow.ts` gives the follow rule its row (0.2.1, #191): the open
field's box and, in a wrapped field, the row the caret is on; narrowed to
the caret, measured on the field's hidden copy, when the row is wider than
the room. Depends on: canvas (anchor, size, selection and layer contracts, API types),
math, print (`PrintRow`), failure, text, `katex` (lazily).
