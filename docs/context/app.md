# App

One module of Excalimathpad, as the code is today. [`CONTEXT.md`](../../CONTEXT.md) holds the
model, the terms and the load-bearing rules, and names every module; the behaviour is in
[the spec](../spec-v1.md), by the section numbers cited here. Read this file when an issue
touches this module, and keep it true in the pull request that changes the module.

**App** (`src/App.tsx`) — the view's boundary around the composition root
(spec section 4, Unexpected failures, #193). The default export, `App`, wraps
`Sheet`, the root itself, in a `Boundary` and gives `FailureContext` its
home (the version, the stamp, web or plugin with `vault.device`) and the
sheet's words. A `FailureBox` (`createFailureBox`) passes between them: `Sheet` writes into it
the open line's text as it is typed (`MathOverlay`'s `onTyped`, before the
render), the sheet as last evaluated, and the sheet file's `fail`; on a
failure outside every smaller boundary, `onFail` calls that `fail` during
the render and notes what was being typed, and `FailureScreen` replaces the
view. Reload the sheet mounts `Sheet` again (a new `key`) with `resume`, the
kept sheet: the web's session loads it without asking, and a vault's sheet
starts from it, unwritten if it held changes. `Sheet` gives each panel tab
its own boundary (`tab`).
**Sheet** — the composition root. Decides what fills each shell
slot and wires the sheet file to the canvas and the line edit, and the
sheet's evaluation to the Sheet panel (opened at launch on a wide window,
on Problems only for an error: once the sheet's `start` has resolved and an
evaluation covers every math anchor in the scene, since the first runs
before the scene loads). The untitled
sheet starts empty, on the welcome screen. It runs in one of two **homes**.
On the web it takes `files` and `recovery` (required; tests pass fakes) and
mounts the session with `FileChrome`. With `vault` (a `VaultHome`: the
view's container and the sheet as the view read it) it mounts no file
chrome, no file keys and no ☰ file items, loads the sheet through
`createVaultSheet` (`src/file/vaultSheet.ts`) and hands it to the view
(`vault.connect`), which writes it back; it ignores a dropped sheet file
(`ignoreSceneDrops`), routes Excalidraw's image tool to the vault's picker
(`vault.pickImage`), shows a rename's toast and the image tool's refusal through
`vault.notify` where it is set (a phone, where the canary draws no toast; spec section 8,
On a phone), binds the gestures' keys and the flash's click to the
view's container, and turns Excalidraw's embeds off. It also confines the
keys to the view (`confineKeys`), bridges the view when it is in a pop-out
window (`bridgeWindow`, again after `vault.onWindowMigrated`), hands the
view its `SheetCommands` (Add math, Toggle Math settings, Open Math guide, and
Export…) through `vault.commands`, and passes the canvas `vault` and `vault.theme` (where
light or dark is remembered) and `preferences` (nine of ☰ → Preferences: `vault.preferences`, the
plugin's `data.json`, or the web's `preferences` prop, browser storage, #272). App watches View mode
(`watchViewMode`): the Settings tab is `readOnly` and takes no change, and the slot's `viewMode`
draws the panel's line (the text table's `panel.viewMode`). `panelMemory` is where the panel's open state and its width live
(a port: `storagePanelMemory` on the web, `data.json` in the plugin, this
page only if unset); `formulas` is where My formulas are kept (a `FormulaStore`, spec section 8a, My
formulas, #385: `indexedDbFormulas` from `src/main.tsx`, `data.json` from the plugin,
`sessionFormulaStore` if unset), read through `useMyFormulas` (`src/panel/myFormulas.ts`), and Save to
my formulas reads the one selected anchor's `customData` (`ownFormulaOf`, in `formulasSheet.ts`) once it has a title, the anchor
alone or through its group (`saveTarget`), with its group's drawings (`groupedDrawings`; an image
makes `SaveState` `'image'`, #388), so a
save writes the store alone: no undo step, and the sheet stays clean; so do a rename and a remove
(#386), whose toast (`removeOwn`) holds its Undo, a no-focus button in Excalidraw's toast (its
`message` is a node), or on a phone the vault's `notify` with a `ToastAction`; and so does Save as
sheet… (`saveFormulasSheet`, #389: `formulasSheet` to `files.saveAs` or `vault.newSheet`, a
failure on the web a toast), and Add this sheet's formulas (`addSheetFormulas`, #390:
`sheetFormulas` to the hook's `importAll`, then one toast, `added` and `skippedImage`); App hands it to the canvas as the slot's `width`, and
holds no width itself. `language` (a `LanguageMemory`, spec section 8,
Language, 0.5.0) is where ☰ → Language is kept, the same way: browser
storage on the web, `data.json` in the plugin; App passes it to the canvas
as it is. Whether the panel docks is the canvas's answer
(`panelDocks()`, spec section 8, M4e, #198): the launch opens the panel only
where it docks, a jump closes it where it doesn't, and only a docked panel's
open state is remembered. **An edit opens the panel on Format** (M4d, #143):
from `MathOverlay`'s `onEdit`, App notes the panel's state when an edit
starts and opens it on Format where it docks, on a phone, or when it is
already open (M4e, #198: on an editor too narrow to dock an edit opens
nothing; scrolling the line clear of the panel by the follow rule), and puts
it back when the edit ends, unless it was
closed meanwhile or the edit ended from a press in the panel. What it opens
or restores itself (`automatic`) is never remembered as the user's choice.
**Place on sheet** (spec section 8a, Placing an entry, #374): the Formulas tab's
`onPlace(entry)` is `placeEntry`, unset in View mode (the button dims). It plans the
block in the language shown (`planEntryInsert`) for the ghost, notes the panel as it is (on
Formulas), and starts placing `elementPayload` with an `atClick` that plans it again at the
click, against the sheet around the point (`sheetAround`, overlay's `readingOrder.ts`), so
"use yours" sees where the block lands (#375); a `belowOnly` list is one toast (the vault's
`notify`, else Excalidraw's). On a phone it closes the bottom sheet while placing waits
for its tap, and the click's restore opens it again (#376); with no line open the canvas takes
the keyboard, so Esc reaches placing, and an open line keeps it, so Esc there
cancels placing and keeps the line. The click's press leaves that line as its own
step (the overlay's gesture), the creator writes the block and its selection as
one; then App puts the panel back as noted, before `openAt` opens the first
input line, so that edit switches it to Format and its end comes back to
Formulas. `App.test.tsx` holds the click, Esc, the two steps, the panel, and a reused input
with the toast.
**Place on sheet for an own entry** (spec section 8a, My formulas, #387): the tab's
`onPlaceOwn(entry)` is `placeOwn`, unset in View mode. It is `placeEntry` with
`planOwnInsert` and no figure: the element carries the plan's `formats` and `titleFormat`
(`NewElement.titleFormat`, written by `createMathAnchorElements` as `customData.titleFormat`). Its
`drawings` ride on the element written (#388).
**A rename** (spec section 4, Renaming a name, 0.5.0, #261): the Variables
tab's form hands App a `RenameRequest`, and `rename` leaves an open line
(its own step), applies the plan's lines to the scene's anchors
(`applyRename`) and writes them in one `writeAnchorSources`, one undo step;
then the keyboard goes to the canvas, Excalidraw's toast says it
(the text table's `offer.renamed`, "Undo" on touch), and every changed line flashes
through the overlay's `flash`, with no scroll and no selection. **The offer's
Rename** (#262) comes the same way: `MathOverlay`'s `onRenameOffer` hands
`rename` an `OfferRename` (the same shape as a `RenameRequest`) once the open
line is left. On a phone the overlay draws no card: `onOffers` hands App the
offers waiting (`OffersShown`), App draws the newest as an `OfferCard` with
`row` in the panel's `offer` slot, answers it through the line relay's
`answerOffer`, and opens the bottom sheet (`showAutomatically`) when a new
offer comes.
**Touch** (M4d, #147): App holds `touch`, whether the last press in the
view was a touch (`pointerType`, so a mouse or a pen that hovers turns it
back), and hands it to the overlay and the Format tab's hint; on touch, while
a line or the title is open, it fills the panel's `quickKeys` (`QuickKeys`,
inserting through the line relay as the Symbols tab does). With
`vault.phone` the canvas draws the panel as the bottom sheet (`compact`
while something is open). **The view follows the caret** (0.2.1, #191):
on each `onEdit` with a target, `followCaret` waits a frame, then scrolls
the canvas by `scrollIntoArea` so the open field's `caretRow` is inside
`visibleArea` less 48 px; again when the panel reports it opened during an
edit, when ↑ or ↓ moves the caret between a wrapped field's rows
(`onCaretRow`, M4e, #196), and on a phone as the keyboard (`onKeyboard`) or the canvas
resizes. When the panel the edit itself opened is drawn, App also has the
overlay measure the line's wrap width again (`rewrap`). Only while
the open field has the keyboard. The launch and a jump open and close the panel through the
handle, so they work on the bottom sheet too.
**Print…** (spec section 11, M5, #81; [print](print.md)): on the web, Export…'s
Export pages… and Ctrl+P (`FileChrome`'s `print`) run `printOnTheWeb`:
the open line leaves, a frame passes, and `printSheet` builds the pages on the
page itself from `sheetToPrint` (the scene's drawings and anchors, the overlay's
views), with the window's title, `window.print()` and Excalidraw's toast for the
notice; one print at a time. In a vault `vault.print` is the view's route, set
on a computer only: Export…'s Export pages… runs `printInVault`, which leaves the line the same way and hands the
route `sheetToPrint` with `inlineFonts` and the Page. Unset (a phone or tablet), there is no
Pages row. From 0.14.0 ☰'s item and the command are Export…'s in both homes, with no Print… item.
**Export…** (spec section 11a, 0.14.0, #488 to #491; [print](print.md)), in every build since
its switch went (#491): `openExport` leaves the open line as Print… does, then reads the chooser's area line
(`pictureArea`, canvas) and opens `ExportChooser`, which the canvas draws in Excalidraw's box
(`exportDialog`), or `AreaPicker` in its place while an area is picked (0.14.1, #546): the box it
gives becomes the scene's (`sceneBox`) and `sheetToPicture`'s `area`, until the chooser closes. It is `FileMenu.exportChooser` and `FileChrome`'s Ctrl+Shift+E on the web, and in
a vault the canvas's `exportChooser` (the first ☰ item), `SheetCommands.exportChooser` (the
command, on every device) and `confineKeys`' Ctrl+Shift+E. App always hands it over (before the
canvas is there it opens nothing), so no item, key or command falls back to Print…. Its Pages row is `print` where Print…
is (the web, a computer in a vault); Copy is `copyPicture` on the press's window with
`drawPicture` from `sheetToPicture` (what the selection pictures, `pictureSelection`; the
overlay's views of those math elements; the drawings' canvas), its notice Excalidraw's toast on
the web and `VaultHome.notice` (Obsidian's `Notice`) in a vault; Save… is `savePictureWith` with
the same picture, named `pictureName` of the session's name or `VaultHome.fileName()` when pressed,
through the home's port: `AppProps.savePicture` on the web (the Save picker, from `src/main.tsx`), `VaultHome.savePicture` in a vault; with neither, Save… saves nothing
and closes the chooser (#490). `AppProps.ownFile` is the web's port for the app's own files
(KaTeX's faces), passed by `src/main.tsx`; a vault passes none.
App imports none of the browser ports at run time, so
the plugin's bundle holds none. `initialElements` gives tests a sheet.
Depends on: shell, canvas, overlay, file.

**The Math assistant** (spec section 8, Math assistant, Its place; section 14, 0.7.0;
[assistant](assistant.md)): `AppProps.assistant?: AssistantPorts` is handed in by each home,
as the file pickers are, and never imported. With it, Sheet fills the panel's `assistant`
slot with `AssistantTab` in a tab boundary; without it the slot is unset, and the canvas
draws no seventh tab and no More tools item. **An edit keeps the chat** (section 8, Sheet
panel): `onEdit` still notes the panel's state in `beforeEdit` when a line or the title
opens, but asks for nothing when the panel is open on `assistant`, so the panel stays there;
the edit's end restores that same state, as for any tab. App never reads the build-time
switch. **The conversation** (#310) is held by Sheet, not the tab: `createConversation()`
once per Sheet, ended by the web session's `onOpened` (another sheet opened) and by Sheet's
unmount (a reload, a closed vault tab). **What the assistant reads** is `AssistantSheet`
(`assistantSheet`): `now()` is `sheetNow` over the last evaluation, the anchors' boxes,
`sceneTexts` and the settings, the same object until a cheap key changes (the evaluations
counted in an effect, the language, each text's and anchor's version); `subscribe` is
Excalidraw's `onChange` and those evaluations; `leaveLine` is the line relay's.
