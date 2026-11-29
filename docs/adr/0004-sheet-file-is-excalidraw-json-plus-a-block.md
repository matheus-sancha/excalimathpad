# 0004. The sheet file is Excalidraw JSON plus one block, saved as `.excalimathpad`

- **Status**: accepted, built in M1 (#42)
- **Date**: 2026-11-03
- **Amended**: 2026-11-14 (M4d, #124; built in #136): in a vault, the file follows Obsidian's
  autosave; the web app keeps explicit save.
  2026-11-15 (M4e, #182; built in #195): format 2, the first migration.

## Context

ADR 0001 and ADR 0002 left persistence open. A saved file outlives any code change:
once sheets exist on disk, the app has to read them for as long as they matter, so the
format is the hardest v1 choice to reverse. It also decides what other tools can open.

Decided by Matheus on 2026-11-01 (#12). The file's behaviour is in
[`docs/spec-v1.md`](../spec-v1.md) section 7.

## Decision

Decided by Matheus: a sheet is the JSON Excalidraw itself writes (`type: "excalidraw"`,
`elements`, `appState`, `files`), with one extra top-level key, `excalimathpad`, holding
`format` (an integer, 1 in v1) and the sheet's `settings`. Each anchor's source is in its
`customData`. The extension is `.excalimathpad`, and the installed app registers it.

- An **older** `format` is upgraded in memory on open, one step at a time.
- A **newer** `format` is refused, so an old app never overwrites a newer file.
- A file with **no block** opens as format 1 with default settings.
- The file changes only on Save or Save as. A recovery copy lives in the browser between
  saves.

Engineering rules (Engineer's):

- Serialize with `serializeAsJSON(…, "local")`, then add the block. Excalidraw's own save
  drops the block, so its save, open and export are never reachable. In 0.18 turning off
  `canvasActions` leaves three routes open (#42): Ctrl+Shift+S, Ctrl+Shift+E and a dropped
  scene file. The app takes those keys, with Ctrl+S and Ctrl+O, and those drops on the
  window in the capture phase (`src/canvas/fileRoutes.ts`, with contract tests), before
  Excalidraw hears them.
- An open is never an undo step and clears the undo history (`src/canvas/sceneFile.ts`), so
  Ctrl+Z never reaches into the previous sheet. A refused file leaves the sheet as it was.
- Dirty is a key of what a save writes: element versions plus the kept app state. Selection,
  scroll and zoom never make a sheet dirty. Writes that mustn't (auto-size, style restore) go
  through the session's `keepClean`.
- A migration is a pure function from format *n* to *n + 1*, one per step.
- Results are never saved: they are derived on every run (ADR 0003).

Amended on 2026-11-14 for M4d, decided by Matheus (#124). Built in #136 (`src/file/vaultSheet.ts`,
`plugin/SheetView.ts`):

- **In a vault, the file follows Obsidian's autosave; the web app keeps explicit save.** The
  plugin's view writes the same file, in the same format, through `TextFileView.requestSave()`
  after a line commit or scene change, and at once on close, only when `saveKey` changed. There is
  no recovery copy, dirty mark or leave question there: the file is its own copy. An outside change
  reloads an idle tab and writes a conflict copy beside a busy one. Nothing Obsidian-specific is
  added to the file, so a sheet moves between the two homes unchanged.

Amended on 2026-11-15 for M4e, decided by Matheus (#182). Built in #195 (`moveFormatsOut` in
`src/file/sheetFormat.ts`, run by `readSheet`, which every open path goes through):

- **Format 2, the first migration.** A line's format moves out of its text into the anchor's
  `customData.formats` (ADR 0002). On open, a format 1 sheet is migrated in memory, on every
  open path, the recovery copy included; the file changes at the next save. A format 2 sheet
  is refused by 0.2.x with the "newer Excalimathpad" message, so an older app never
  overwrites it. Accepted cost: a vault synced between a 1.0.0 device and a 0.2.x device.
- Rejected: folding the words away in the open line's field with nothing stored, which needed
  no migration and was the session's recommendation. Matheus chose storing from a prototype
  of both, so the line's text holds only math and a rule's condition has its own field.

Amended for the Excalidraw upgrade (0.8.0), built in #270 (`raiseForTheUpgrade` in
`src/file/sheetFormat.ts`):

- **Format 3, every sheet the upgraded Excalidraw saves.** The upgraded Excalidraw writes
  elements an older build drops with no word: a sticky note opened by 0.4.1 lost the note and
  kept its text loose, and the next save wrote the file without it
  ([the canary](../research/excalidraw-canary.md)). So the format rises for every sheet, not
  only for one that holds a note, and every build before the upgrade refuses the sheet with the
  "newer Excalimathpad" message instead. The step changes nothing in a format 2 sheet, which
  opens as it is and is written at format 3 at its next save. Checked in Chromium: the
  published 0.6.0 plugin refuses a format 3 sheet holding a note, a drawn shape and a fill, and
  leaves the file byte for byte as it was (probe 13 of the canary). Accepted cost, as for
  format 2: a vault synced between devices takes the upgrade on every device before one saves.

## Alternatives considered

- **Plain `.excalidraw`.** Opens anywhere, but it has no format number or settings of
  ours, and PWA file handling needs an extension of its own (#22).
- **Our own wrapper around the scene.** Clean to version, but Excalidraw couldn't read it,
  losing the fallback below for no gain.
- **Autosave to the file,** in place of Ctrl+S with a recovery copy. The file on disk would
  change without being asked. Matheus chose saving on purpose, as in Mathcad.
- **Other names:** `.calc`, `.xmath` and `.excalimath` were offered. `.excalimathpad` was
  Matheus's own pick.

## Consequences

- Renamed to `.excalidraw`, a file opens in plain Excalidraw or Obsidian Excalidraw as a
  drawing with empty dashed rectangles. That's a fallback, not a round trip: saving it back
  from those tools may lose the block.
- Every format change needs a migration and a test, and the app must keep them.
- The format inherits Excalidraw's own scene format, so an Excalidraw upgrade that changes
  it reaches our files through its `restore`.
- Display units, comments and plot settings live in each line's source, so adding those
  needs no format change (ADR 0005).
