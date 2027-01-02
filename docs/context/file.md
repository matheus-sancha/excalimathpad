# file

One module of Excalimathpad, as the code is today. [`CONTEXT.md`](../../CONTEXT.md) holds the
model, the terms and the load-bearing rules, and names every module; the behaviour is in
[the spec](../spec-v1.md), by the section numbers cited here. Read this file when an issue
touches this module, and keep it true in the pull request that changes the module.

**file** (`src/file/`) — the sheet file (ADR 0004, spec section 7).
`sheetFormat.ts` (pure) reads and writes the `excalimathpad` block, settings
and migrations. `FORMAT` is 3 (the Excalidraw upgrade, #270): `MIGRATIONS` holds two steps.
`raiseForTheUpgrade` (2 to 3) changes nothing but the number, so a sheet saved before the
upgrade opens as it is and every save after it is refused by a build before the upgrade (spec
section 7). `moveFormatsOut` (1 to 2, M4e, #195) moves each line's format clause out of a math
element's `customData.source` into `customData.formats` (`commitFormat`, in
`src/math/lineForm.ts`), one entry per line, leaving an element with no
clause untouched. `readSheet` runs it on a format 1 file and on a drawing
with no block, so every open path migrates in memory: the session's Open…, a
dropped file, the recovery copy and a kept sheet, and the vault's first read
and an outside change (`plugin/SheetView.ts`). Nothing is written by an open:
the clean mark is taken from the loaded scene. For a scene that Excalidraw can't restore or draw
(`isRestorable`) `readSheet` answers `not-a-sheet`, so nothing of the open sheet is replaced. The session's state carries the settings, and
`setSettings` changes them. `sheetSession.ts` is the deep module: save, save as, open,
startup with the recovery offers, one at a time until one is restored, the clean mark and the recovery copy, over
ports (scene, file access, recovery store, dialogs, line), so it knows no
Excalidraw, React or DOM. Its `onOpened` is called once another sheet has loaded in this
one's place, which ends the Math assistant's conversation (0.7.0, #310). `fileAccess.ts` wraps the File System Access API,
with a download and file-input fallback. From 0.14.0 it also gives **the
web's picture port** (spec section 11a, Copy and Save…; #490): `browserPictureSave(window)`, the
`SavePicture` App takes as `savePicture` (print's `savePicture.ts`), passed by `src/main.tsx` so the
module stays out of the plugin's bundle. It is `showSaveFilePicker` with the suggested name, the
type `PNG picture` worded when it opens, and `id: 'picture'`, its own folder memory beside the
sheet's `sheet`; or a download under the same name where there is no picker. It resolves with null
(nothing to tell), a cancel included, and throws any other failure. From 0.17.0 (#571) `save(handle, text, onDisk)` takes
the `fingerprint` of the text this window last read from or wrote to the file, reads the file again and
resolves with false, nothing written, when it isn't that any more (a file that is gone is written);
null writes without looking. The session keeps the fingerprint with the handle and asks
`askOverwrite` on a false: Save as…, write over it, or Cancel. `recovery.ts` keeps one copy for each
window in IndexedDB, under a key the window takes a **Web Lock** on
(`excalimathpad-recovery-<key>`) for as long as it lives: `read` gives the newest copy whose window
is gone and makes it this window's, `write` and `clear` touch this window's own only, `leave` lets it go but keeps it stored (one from a newer version), and the key
`current`, the one copy up to 0.16.0, is offered last. Without Web Locks every copy but its own is
offered. The copy also holds its time and its file's fingerprint. From 0.12.0 the same file keeps My formulas beside them (`indexedDbFormulas`, spec section 8a, My formulas,
#385): one database, `excalimathpad`, at version 2, whose upgrade adds whichever of its two stores,
`recovery` and `formulas`, is missing, so a database from before keeps its copies; the whole list is one
value under the key `all`. `formulaStore.ts` (pure) is the port App knows, `FormulaStore` (`list`,
`save` at the end, `replace` in place, and from #386 `rename` in place, `remove`, and `restore` at an
index, a remove's Undo, which gives Keep both's name to a title taken meanwhile; each write a
`StoreResult` with the reason it failed; `renameRefusal` is the check before a rename), built over
one kept list by `listedFormulaStore` in both homes; `OwnFormula` is a titled math element's
`title`, `titleFormat`, `source` and `formats` as `customData` holds them, and from #388 its
`drawings` (canvas's `OwnDrawing`, kept as they are; one that can't be read, or that a sheet doesn't keep, is dropped, an entry
from before has no key; `drawingCount` leaves out bound text); `keptBothTitle` names Keep
both's copy ("Bolt preload (2)", then "(3)"), and `lineCount` an own row's count.
`formulasSheet.ts` (#389) is Save as sheet…: `formulasSheet(entries, text)` gives the file's name
in the language shown (`panel.formulas.sheetName`) and its text, written by `writeSheet` with the
default settings over canvas's `ownEntriesScene` (one column, drawings grouped per entry, none
overlapping); App hands it to `FileAccess.saveAs` (the picker or a download, both named so) or the
vault's `newSheet`. Its `ownFormulaOf(element, scene)` is a titled element as Save saves it (with
`groupedDrawings`, or `'image'`), and `sheetFormulas(scene)` every one on a sheet with the titles
skipped for an image, for Add this sheet's formulas (#390); `formulaStore.ts`'s `mergeImport`,
`importClashes` and `addAll` (one write) are its store side. `vaultSheet.ts` is the vault's counterpart (M4d): the same
clean-key rule and `keepClean` over the scene and line ports, but it never
writes itself; the view asks it what is `unwritten()` (an open line
committed first), tells it what was `written`, asks if it is `busy()`, and
`reload`s it after an outside change. The line relay's `isOpen` is how it
knows a line is open. **A failed view** (spec section 4, Unexpected failures, #193): both
sheets have `fail()`, which returns a `KeptSheet` (the file's text as the
scene is, without committing the open line; whether it is dirty; on the web
its name and handle) and ends that sheet's writes for good: the session
writes the kept text as its recovery copy if it is dirty, then no copy, save
or clean mark; the vault's `unwritten()` is null from then on. A session
given `resume` loads it in `start` in place of the recovery offer; a vault
sheet given `unwrittenAtStart` asks for a save once loaded.
`FileChrome.tsx` shows the name and title, asks the two questions
and asks before leaving while dirty. From M6 (#431) it asks a third, the update question
(section 12, Updates), when `App`'s `updates` port (`AppUpdates`, `dialogs.ts`; the service
worker's, `src/pwa.ts`) says a new deploy waits, once `start` has settled the recovery offer;
the dialog host asks one question at a time, a second waiting for the first's answer. A
file Windows opens the installed app with (`LaunchedFiles`, `fileAccess.ts`'s
`browserLaunchedFiles` over `launchQueue`, #432) goes to `session.open` once `start` settles; an unsaved sheet's name there, and the
browser's own Print line (`--math-print-line` on `<html>`, for `src/index.css`),
are in the language shown, read with `useWords()`, and `displayName` and the
save picker's file type read `words()` when worded ([text](text.md), 0.6.0). **The words of
the file** (section 13, App; 0.6.0) are the text tables' `dialogs` group: a `PendingDialog`
holds its `kind` and `name`, and `FileDialog` words the question (`dialogTitle`) and its
buttons as it draws, so a choice in ☰ reaches an open one. `MESSAGES` (`sheetSession.ts`, also
read by the vault's view) words the four file messages when each is read; a `<reason>` the
browser gives passes through, and the reasons the app throws itself (`fileAccess.ts`'s three,
`recovery.ts`'s three) are worded from `dialogs.reasons` when thrown. `suggestedName` gives
an untitled sheet `Untitled.excalimathpad` or `Sem título.excalimathpad`, by the language
shown when Save as asks. It answers the keys and drops that
`canvas/fileRoutes.ts` takes, Ctrl+P through its `print` prop (App's Print…). Opening picks the file before it asks about
unsaved changes: Chromium allows one picker per gesture. Depends on: canvas
(file routes, layers), text (its words).
