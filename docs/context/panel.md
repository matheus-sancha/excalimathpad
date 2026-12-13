# panel

One module of Excalimathpad, as the code is today. [`CONTEXT.md`](../../CONTEXT.md) holds the
model, the terms and the load-bearing rules, and names every module; the behaviour is in
[the spec](../spec-v1.md), by the section numbers cited here. Read this file when an issue
touches this module, and keep it true in the pull request that changes the module.

**panel** (`src/panel/`) — the Sheet panel's tabs (spec section 8), drawn
inside Excalidraw's sidebar, which `SheetCanvas` frames (`SheetPanelSlot`:
the badge's `errors`, the tabs' content, `onChange`). `sheetPanel.ts` (pure)
turns the evaluated sheet (`EvaluatedElement`s, which `MathOverlay` hands
out through `onEvaluated`) into Variables groups and Problems rows (every
error and warning), and `errorCount`, the Problems badge (errors only, M4d);
`SheetPanel.tsx` renders them, and a click asks App to jump. **A symbol's row and a
formula's** (spec section 9a, Everywhere else, #405) come from the line's `variables`
([math](math.md)): a `symbol` is a `VariableRow` of kind `symbol`, its value the
table's `panel.variables.symbol` and its unit the declared one, drawn as a function's
row is (`is-symbol`); a `formula` is one of kind `formula`, its `valueTex` the formula
as the result cell typesets it, its `value` the same as math.js text (the row's
accessible name) and its `unit` the one beside it in the cell. `VariablesTab` draws a
formula and its unit in one box, `.sheet-panel__formula`, in a row that wraps
(`is-formula`, flex): too wide for the row, the box goes under the name, at the
right; wider than the panel, the formula scrolls sideways in its own
`.sheet-panel__value` and the unit stays shown. A Problems row names a formula's line
by its name, and a symbols line by its line alone. `SheetPanel.test.tsx` holds the
two rows as drawn, `scripts/panel-run.mjs` their layout at 280 px in both languages
and both builds. **The words**
(0.6.0, #293): every word the tabs show is the text table's `panel` group
([text](text.md)), read with `useWords()` while each tab renders, and the
catalogues' own words are the tables' `constants`, `symbols` and `kinds`
groups, keyed by the catalogue; so a choice in ☰ → Language words an open tab
again at once. The pure modules (`sheetPanel.ts`, `formatTab.ts`,
`renameForm.ts`) take the table as a last argument, the one shown by
default: `elementLabel` (`panel.element`), a row's or a form's line
(`panel.line`), a function's or an error's value. **Longer text wraps**
(spec section 8, 0.6.0): no label is cut or ends in an ellipsis; a link's
arrow stays on its last word's line (`withArrow`, a no-break space), and a
condition quoted in a rule's note is one box (`KeepWhole`,
`.sheet-panel__whole`, an inline-block with its full stop) that moves to
the next line whole. A Problems row's `message` is the engine's code (`EngineMessage`, ADR 0007), worded as
the tab renders (`wordMessage(w.engine, …)`, `src/text/engine.ts`), as are the rename form's
`reason` and a rule's warning state in the Rules list (0.6.0, #291). **The rename
form** (spec section 4, Renaming a name: The form, on a Variables row; 0.5.0,
#261): every Variables row ends in a ✎ (`.sheet-panel__rename`, outside the
row's jump button), and `VariablesTab` holds which row's form is open, one at
a time (`renaming`: the row's key and its `RenameTarget`). `renameForm.ts`
(pure) is the form as a view of `planRename`: `renameFormView(sheet, target,
typed, settings)` gives the lines to write, each named by its element
(`elementLabel`) with its text cut into marked parts (and its stored clause
where the name stands in it), the reason under the field (the refusal, or
the shadow warning), the lines whose result would differ, `also` (a symbol's
later assignments, the plan's, each with its place and its text; spec section 9a, Everywhere
else, #406), `canRename`, and
the `plan` itself; null when the line no longer assigns the name.
The form's words are the table's `panel.rename` (its heading's words before
and after the name, which is code and never breaks), and the toast's are
`offer.renamed` ([overlay](overlay.md)); the lines' marks are the engine's `markParts`. The sheet it
reads is a `RenameElement`: the panel's element with its `source` and
`formats`, which `EvaluatedElement` carries. `RenameForm.tsx` draws it: a
`type="text"` field that takes the keyboard as it mounts, the old name
selected (so an open line is left, section 8), Enter and Esc on the field,
and Rename and Cancel; under the count, one `.sheet-rename__also` sentence for each of the
view's `also` lines, from the table's `panel.rename.also` (its words before the line, which is
code, and after it with the place). The view is made from `useDeferredValue` of the
field's text, so a key is drawn before its check runs the engine twice
(spec section 14, 0.5.0); Rename plans again if the check shown is for an
older text. It writes nothing: `onRename` hands App a `RenameRequest` (the
target, the new name, the plan), `onCancel` says the form closed unwritten,
and `onGone` that its line stopped assigning the name. By touch
(`[data-math-touch]`) and in the bottom sheet the ✎ and the buttons are
40 px (`SheetPanel.css`); `scripts/panel-run.mjs` holds the form on the pump
sheet and at 280 px, and, in a build with formulas with symbols on, a symbol's rename at 280 px
in both languages (its sentence, its refusal, the write across two elements and its undo);
`scripts/touch-run.mjs` by touch. A row of a
line the app itself failed on (`ProblemRow.unexpected`, spec section 4,
Unexpected failures) shows the failure's raw text under its message, and
`FailureActions` after its button. **The Symbols
tab** (#146, `SymbolsTab.tsx`): a filter box (`filterSymbols`; the Variables, Constants,
Symbols and Formulas tabs share `FilterBox.tsx`), then the
catalogue's groups (named by the table's `symbols.groups`), Greek in its
three rows, each entry an `InsertButton` showing its label, its hover
`symbolHover` (the hint in the language shown), a dot on a letter that is
also a constant. An `InsertButton` is a no-focus button that stays hoverable when
dimmed (`aria-disabled`, not `disabled`). The Constants tab's rows are
`InsertButton`s too, inserting the short name, else math.js's, as a `name`
insert ("Insert c"); a row's description and group are the table's
`constants.description` and `constants.groups`, by math.js's name and the
group's `id`, and the filter matches the description in the language shown. Both take `InsertProps`: `canInsert` (a line or the
title open, or one math element selected; otherwise the buttons are dimmed
under `panel.openALine`) and `onInsert`, which App maps onto the line
relay's `insert`, with the selected element when nothing is open. **The Format tab**
(#144): `formatTab.ts` (pure) turns the evaluated sheet (`FormatElement`:
the panel's element and its `titleFormat`, which `EvaluatedElement` carries)
and what is open (`FormatTarget`, the overlay's `EditTarget`) into a
`FormatView`: none, a title, a math line (its plain format and the
"A rule sets …" notes), a comment line, or a blank one (a symbols line too, by
`isSymbolsLine`: spec section 9a, #403), each read from the
line's typed text with its stored format behind it (`FormatTarget.stored`,
M4e, #195: as a condition being typed has it; a rule typed in the text comes
before the stored ones); with its caption
("Math line — Pipe flow, line 3", shown in capitals) and its link, a key
of `panel.format.links` (`editTitle`, `addTitle`, `firstLine`); a note is a
`RuleNote`, its text and the condition it quotes. `FormatTab.tsx` renders it: the sample in a
light box (the dark theme's filter on it; see The sample, below), the link, Done, ↑ and ↓, then a
labelled row per property, every control a no-focus button but a rule's
condition; with nothing
open, the hint, and Edit while one math element is selected. Its presses are
`FormatActions`, which App maps onto the line relay; App holds what is open
(from `onEdit`) and the one selected math element (`mathSelection`). Its
rows are `formatControls.tsx` (`Row`, `Toggle`, `SizeRow`, `TextRow`,
`HighlightRow`, `PanelButton`; `locked` keeps a rule's last property).
**The Rules list** (#145, `RulesList.tsx`) sits under a math line's rows:
one row per rule (a chip in its format that opens its Text, Highlight and
Style rows, its condition, ↑ ↓ ✕ and its live state), and + Add rule, whose
new rule is the last row, its controls open. **A rule's condition is a text
field** (spec section 4, Rules list, M4e, #197; `ConditionField.tsx`), the
one control in the panel that takes the keyboard and keeps the line open: it
carries `LINE_FIELD` (`canvas/panelPresses.ts`), is `type="text"`, and shows
the line's own suggestions (`RulesActions.suggest`) in a list under it. The
list holds only the text as typed (`typing`: a rule's own condition is
trimmed) and the row + Add rule should give the keyboard to; the condition
itself lives in the overlay's line edit. Its presses are `RulesActions`:
`setRules(rows)` writes the rows (`RuleRow`s: a rule the list didn't change
keeps its `text`), `typeRules(rows)` hands over the rows at each keystroke
with nothing written, `saveRules()` writes them (Enter, or the keyboard gone
back to the line or to another condition), and `leave()` ends the edit when
the keyboard went anywhere else. A field is a new element each time it loses
the keyboard, which keeps what was typed in it out of the browser's text
undo (spec section 14). An empty condition's row reads
`panel.rules.noCondition`.
**The sample** (spec section 4, Format tab, M4e, #199): the tab draws the
overlay's `TitleSample` or `LineSample` in `.sheet-format__drawing`. A
title's is as before. A line's box is `is-line`: as tall as its line up to
150 px, then it scrolls inside, and sideways for math that can't break, so it
is the one part of the sample that takes pointer events; `has-table` raises
the height to 300 px, and `is-phone` (the `phone` prop, which App passes from
the vault's) lowers it to 72 px. The line's own layout, 13 px and wrapped, is
the overlay's ([overlay](overlay.md)). Under the box of a plot line (a line
with a `plot`), `panel.format.chartOnSheet`, left out on a phone. jsdom lays
nothing out: `scripts/panel-run.mjs` holds the sizes, the wrapping, the
sideways scroll and the scaled table at 320 px and 280 px, and
`scripts/touch-run.mjs` the bottom sheet's 72 px with no chart or table.
**The Português passes** (spec section 14, 0.6.0, #293): the panel run's
280 px loop runs a third time with Português in `data.json`, and the touch
run once more on the phone at 360 and 320 px (and in English at 320 px):
nothing cut, the bottom sheet's active name whole or not shown, Custom's
options whole, the link's arrow with its word and a rule's note on one line.
They press by class, role and place, never by English text.
`panelWords.test.ts` holds that every constant, symbol, kind and quick key
is worded in both tables, and `panelLanguage.excalidraw.test.tsx` draws
each tab and the rename form in Português against the real Excalidraw.
**The quick keys** (M4d, #147): `quickKeys.ts` is `QUICK_KEYS`, the pinned
row's keys in order, each named by its key in `panel.keys` and a `SymbolInsert` (`(` with `alone`: it wraps a
selection, else types only itself); `QuickKeys.tsx` draws them as no-focus
`InsertButton`s.
`ConstantsTab` lists `listConstants(settings)`: every built-in constant with
its value in the sheet's system; a value too long for its row at a narrow
panel goes under its symbol (`SheetPanel.css`, flex wrap). A rule's ↑ ↓ ✕ sit
under its condition for the same reason (M4e, #198: every tab is usable at
280 px, which `scripts/panel-run.mjs` holds in Chromium).
`panelMemory.ts` is the `PanelMemory` port for the open/closed state and,
from M4e (#198), the panel's width (`rememberedWidth`, `rememberWidth`; a
second key in `localStorage` on the web, given by `src/main.tsx`;
`sheetPanelWidth` in the plugin's `data.json`) and, from the formula library
release (#373), the Formulas tab's open groups (`rememberedFormulaGroups`,
`rememberFormulaGroups`: a JSON list of group ids in a third key on the web,
`formulaGroups` in `data.json`; anything but a list of strings reads as none,
`formulaGroupsOf`). The memory keeps what it is
told; `SheetCanvas` brings a remembered width into range.
**The Formulas tab** (spec section 8a, The Formulas tab, #373;
`FormulasTab.tsx`; App mounts it only while `__FORMULA_LIBRARY__` is on, which a release build
leaves off until the library ships: `featureSwitches.ts`, spec section 12a, Releases, #413): the filter box,
**My formulas** (`own`, spec section 8a, My formulas, #385: a group like the others, id `MINE`,
open when nothing is remembered, its rows the entry's title and its line count, opened its lines as
text in `.sheet-formulas__lines`, its drawings counted in `.sheet-formulas__drawings` (`drawingCount`, #388), and Place on sheet, `onPlaceOwn`, dimmed when unset (#387); empty, `panel.formulas.mineEmpty`), then
the seven groups of `FORMULA_ENTRIES` (`formulaGroups` in
`formulasTab.ts`, pure), each a header with its count that folds, read from the
memory once as the tab mounts and told it at each fold (`FormulaGroupMemory`,
the part of `PanelMemory` it needs; App passes its own). A row is the entry's
name and description (`entryWords`, `src/text/words.ts`); one row is open at a
time (`openRow`), and folding its group closes it. Opened, `formulaRowView`
gives every result's line as the engine typesets it (`evaluateSheet` over
`formulaLines`, once per entry), each drawn in display style in its own
`.sheet-formulas__formula` box that scrolls sideways at full size, then the
input names, the source (`panel.formulas`), the `figure` slot (by default `entryFigure`: the entry's SVG from
`FIGURES`, drawn in `currentColor` at the row's width, 240 px at most, `aria-hidden`) and Place on
sheet, a no-focus button that hands `onPlace(entry)` to App and is dimmed
while App passes none. One row is open across own and built-in rows (an own row's key is `own:` and
its title). **An own row** (#386) ends with ✎ and 🗑 (`RowButton`: no-focus, `.sheet-panel__rename`'s
size, so 40 px by touch and in the bottom sheet; dimmed while App passes no `onRenameOwn` or
`onRemoveOwn`). ✎ puts `OwnRenameField` in the row's place: a typed field that takes the keyboard (so
it leaves an open line, as the rename form's does), the name selected, Enter or Rename to rename and
Esc or Cancel to keep it, an empty or taken name refused under it (`renameRefusal`; `renameEmpty`,
`taken`). 🗑 hands App the entry, which removes it and shows the toast with Undo. The filter matches
an own row by its title and lines (`matchOwnFormula`, `formulasTab.ts`: folded, every word
somewhere), My formulas shown open with a match and hidden with none, its folding untouched. The `footer` slot comes last: App's `FormulasFooter` (`MyFormulas.tsx`), pinned
(`position: sticky` at the bottom of the tab's scroll), with Save to my formulas (a no-focus
button, dimmed with `saveUntitled`, `saveImage` or `saveSelect` under it unless App's `SaveState` is `ready`), the
question on a name already taken (Replace, Keep both), a failed save's `role="alert"` line, where
the library is kept (`keptWeb`, `keptVault`), then Save as sheet… (`onSaveSheet`, #389; dimmed with
`saveSheetEmpty` under it without `hasEntries`), and Add this sheet's formulas (`AddSheetButton`,
#390; dimmed with `addSheetNone` without `canAddSheet`; also beside an empty My formulas' sentence,
`onAddSheet` on the tab) with its one question (`importTaken`, Replace, Keep both, Skip). The hook's
`importAll(incoming, done)` asks first when `importClashes` finds a name kept, then writes once
(`FormulaStore.addAll`, `mergeImport`) and calls `done` with the count for App's toast. `useMyFormulas` (`myFormulas.ts`) holds the list as
read from App's `FormulaStore` ([file](file.md)), the clash and the failure. **The filter** (spec section 8a,
Search, #377): `matchFormula(query, entry, words, otherWords)` (`formulasTab.ts`, pure) folds
case and accents (`foldText`) and needs every typed word somewhere in the row: its name,
description or keywords in the language shown or the other table (the tab passes `en` and
`ptBR` the other way round), or a symbol name with or without its underscore. It gives null, or
`through`: null for the row's own name or description, else the `panel.formulas.through*`
lines joined by " · ", drawn under the description (`.sheet-formulas__through`). While the
filter has text only matching rows show, every group with one open and the rest hidden, and a
header press does nothing; folding and its memory are untouched, so clearing it brings them
back. `panel.formulas.noMatch` when no row matches. Own rows join it with My formulas. Its presses keep an open
line by the panel's rule (`App.test.tsx`); `FormulasTab.test.tsx` holds the
folding, its memory, the opened row, the filter, My formulas, the footer and `useMyFormulas`, `formulasTab.test.ts` the matcher; `scripts/panel-run.mjs` the layout at
280 and 320 px in both languages, the opened Rectangle row and a wide
formula's sideways scroll. The frame the tabs
are drawn in, the icon tabs, each tab's heading and the drag handle are the
canvas's ([canvas](canvas.md)). `SettingsTab.tsx` (a `<fieldset>`, disabled
whole with `readOnly` while View mode is on, spec section 8, #272)
edits the unit system, Custom's kind → unit table (each kind named by the
table's `kinds.name`; its default option shows the system's unit or range
only, from 0.6.0, the system being named in Starts from), Digits, the Result
colour (`settings.resultColor`, one of the six text colours; App hands it to
`MathOverlay`, which sets `--math-result` on the overlay) and, from M5 (#80),
the Page row (`settings.page`, spec section 11: two selects, Paper size over
Orientation, in a group named Page, so both fit at 280 px; the panel run
measures them) through the
session's `setSettings` (saved with the sheet, dirty, not in undo); App
hands the session's settings to `MathOverlay`, which evaluates with them. App does the jump
(`jumpToAnchor` in `canvas/selection.ts`: scroll, select with `NEVER`) and
the flash (`MathOverlay`'s `flash`, a row class), and writes a rename
([app](app.md)). Depends on: math, overlay (KaTeX), print (`PageSetting`).
