# canvas

One module of Excalimathpad, as the code is today. [`CONTEXT.md`](../../CONTEXT.md) holds the
model, the terms and the load-bearing rules, and names every module; the behaviour is in
[the spec](../spec-v1.md), by the section numbers cited here. Read this file when an issue
touches this module, and keep it true in the pull request that changes the module.

**canvas** (`src/canvas/`) — everything that knows Excalidraw, which from `0.8.0` is the
pinned canary `0.18.0-6917251` (spec section 8, The Excalidraw upgrade; ADR 0001). A sentence
below that names 0.18.1 says what Excalidraw did there before the upgrade. `SheetCanvas`
is the official, unforked component; its `onReady` hands out a
`SheetCanvasHandle`: Excalidraw's imperative API plus `forwardWheel`,
`focusCanvas`, and `addMath` and `toggleSheetPanel`, what the two More tools
items do, and `openMathGuide`, what ☰ → Math guide does (M4d, #148). The ☰
menu holds Math guide just above Excalidraw's Help; its dialog
(`MathGuide`, in `src/guide/`) is portalled into `.excalidraw`, as the
bottom sheet is, and gives the canvas the keyboard back when it closes. With `vault` it marks its box `sheet-canvas--vault` (`VAULT_CLASS`
in `vaultItems.ts`), under which `SheetCanvas.css` hides the items
`VAULT_HIDDEN` names (Web Embed and Mermaid, one test id; the Generate
heading; Browse libraries; Copy to clipboard as SVG), and turns off
Excalidraw's AI items. From 0.14.0 (spec section 11a, #489) it marks its
box `sheet-canvas--export` too, in both homes (`EXPORT_CLASS`), under which the same rule hides
`EXPORT_HIDDEN` (Copy to clipboard as PNG), and `swallowCopyAsPngKey` stops that item's key
(`isCopyAsPngKey`: the C key's code with Shift and Alt, the pinned package's `keyTest`) on its box
in capture; `vaultItems.excalidraw.test.tsx` holds both, with Excalidraw copying as the control (the swallow mocked away, #491). Excalidraw renders its command palette
only where the host does: on the web `SheetCommandPalette` (`commandPalette.tsx`, 0.16.0, spec section 8,
Command palette), drawn when `fileMenu` is set. It adds the app's entries, takes Save to… and Copy as
PNG out through the public `registerAction`, and turns an opened `imageExport` dialog into Export…. In a
vault nothing renders it, and the view swallows its keys too; its own Ctrl+P only shows a toast naming the palette,
and on the web the app takes Ctrl+P first (Print…). After an Open, Excalidraw's
Undo button can stay lit: `history.clear()` (`sceneFile.ts`) doesn't notify it;
pressing it undoes nothing and puts it right. With `theme` (a `ThemeMemory`, `theme.ts`) it opens
in the mode last chosen, light until one is, and tells the memory each
change of `appState.theme`. **Language** (spec section 8, Language, 0.5.0):
`language.ts` holds `SheetLanguage` (`en`, `pt-BR`), `LANGUAGES` (the two
choices and their labels), the `LanguageMemory` port and
`storageLanguageMemory`, the web's (`localStorage` key
`excalimathpad.language`, handed in by `src/main.tsx`). `SheetCanvas`'s
`language` prop is that memory: it reads it once (English when unset), passes
Excalidraw `langCode`, and draws ☰'s Language row (`LanguageRow`: a
`MainMenu.ItemCustom` just below Dark mode, holding Excalidraw's own
`dropdown-select__language` `<select>`, `data-testid="language-select"`,
whose box stops every key's React propagation, as the panel's does). A
choice sets the state and tells the memory. Excalidraw keeps one language
for every editor in the window and changes it once its texts have loaded,
so `LanguageShown`, a child of the editor, hands back `useI18n`'s `langCode`
each time it changes and the canvas follows it: another tab's choice reaches
this one, and its toolbar draws again then (see CONTEXT.md, Load-bearing).
`LanguageShown` is also where the app's own words learn the language (0.6.0,
#290): it calls the reader's `showLanguage` ([text](text.md)) in a layout
effect, and hands the canvas Excalidraw's `t`, kept for the image-too-big
toast. The canvas's own chrome reads its words with `useWords()`: ☰'s items,
the Language row's label, the build stamp's tooltip, More tools' heading,
items and badge, and the welcome screen.
Excalidraw also writes the language into the window's `<html lang>` and
`dir`. **Preferences** (spec section 8, Preferences, #272): ☰ holds
Excalidraw's `MainMenu.DefaultItems.Preferences` below Language.
`preferences.ts` names the nine the app remembers, and from `0.16.0` `splitOnPaste` and the app's own `stylePanelOpen` (`Preferences`; Tool
lock is `activeTool.locked`, Canvas & Shape properties `stats.open`),
`readPreferences`, `preferencesAppState` (merged into the initial state over
`restoreAppState(null, null)`'s defaults), `cleanPreferences` for a stored
value, the `PreferencesMemory` port and `storagePreferencesMemory`, the web's;
with `preferences` the canvas starts with them and tells the memory each
change. `stylePanel.tsx` (0.16.0, spec section 8, Style panel buttons) is the palette, Duplicate and
Delete in Excalidraw's `Region`: it keeps `data-style-panel` (`open`, `closed`) on the box, under which
`SheetCanvas.css` hides `.App-menu__left`, and presses that panel's own two buttons; its
`computerFormFactor` is `UIOptions.getFormFactor`, so only a touch device gets the tablet's row. `viewMode.ts` reads View mode (`inViewMode`, `watchViewMode`):
`startPlacing` (`placing.ts`, for every payload) and the vault's image tool
ask it, and while it is on ☰ shows **Math settings** above Math guide (it opens
the panel; More tools is gone), and the slot's `viewMode` line (the text
table's `panel.viewMode`) is drawn at the panel's top (`sheet-panel__notice`, the
sidebar's and the bottom sheet's). `menuKeys.ts`
(`keepMenuKeys`) stops, in capture, a key from a focused entry of ☰, its
Preferences or More tools before Excalidraw's shortcuts, except the keys a menu
answers to. `loadScene` restores a file's saved app state over Excalidraw's
defaults only, never the previous sheet's, so the grid is the file's alone.
`vaultKeys.ts` is the keys of a vault tab:
`PASS_THROUGH_KEYS` and `SWALLOWED_KEYS` (tested constants), `vaultKeyRoute`,
and `confineKeys`, a capture listener on the view's container that stops a
core key Obsidian took (`defaultPrevented`) and every swallowed key; given
Export…'s opener (spec section 11a, #489), Ctrl+Shift+E (`EXPORT_KEY`) opens
the chooser as it stops.
`popoutBridge.ts` is the **pop-out bridge** (`bridgeWindow`, see
Load-bearing). `mathAnchor.ts` defines a math element's anchor (a rectangle
with `customData.kind === "math"` and `customData.source`, ADR 0002; a solid
`#ffffff01` fill, so clicks inside it select and drag it) and
`writeAnchorSource`, the only way source enters the scene, and
`writeAnchorTitle`, the same for the optional `customData.title`. An anchor
also carries its lines' **stored formats** (`MathAnchor.formats`,
`customData.formats`, spec section 7, M4e, #195): a string, one clause per
line of the source, no key when no line has one. `writeAnchorSource(api, id,
source, formats)` writes the two in one captured write, one undo step; with
`formats` left out they stay as they are, which only a write that keeps every
line in its place may do (a unit slot, a plot's settings, a save with a line
open). `writeAnchorSources(api, writes)` (0.5.0, #261) is the same write for
several anchors at once, a rename's: one `updateScene` holding every anchor
that changes, so one undo step, after each one's pending nudge or Link edit
is recorded as its own step; it returns the ids it wrote, and writes nothing
when none changes. `selection.ts`
holds `deselectAll`, the second Esc's write (`NEVER`, no undo step).
`anchorStyle.ts` keeps anchors in the fixed style (`ANCHOR_STYLE`, in
`mathAnchor.ts`) and a rectangle (spec section 2, Invariants; section 8,
With a math element, #271): `restoreAnchorStyles` finds them by their kind
(`isAnchorKind`: a rectangle, a diamond or an ellipse with the math kind;
`isMathAnchor` is only the rectangle the overlay draws) and writes the style
and `type: 'rectangle'` back with `NEVER`, so a diamond from Excalidraw's
shape switch, a file or a paste is the same box again.
`mathSelection.ts` marks the box Excalidraw fills with
`data-math-selection` (`one`, `several`) while only math is selected, and
with `data-math-touch` (`markTouch`) while the `touch` App passes
`SheetCanvas` is set; `SheetCanvas.css` uses the marks for the reduced panel
and the hint (the text table's `hint.selected`, or `hint.selectedTouch` under
the touch mark, set again on each change of language through `onLanguage`).
Under the lasso Excalidraw draws no `.HintViewer` for a selection, so
`data-math-lasso` (`lassoHint`: one math element, the lasso, Toolbar hints
on, not a phone) has `.App-toolbar::before` draw the hint in its place, in
its style; jsdom applies no stylesheet, so the follow run reads it.
`svgLayer.ts` (`placeSvgLayer`) puts Excalidraw's trail layer (`.SVGLayer`:
the laser pointer, the lasso, draw to shape, the eraser) back at the pointer:
Excalidraw fixes it at the window's top-left and draws in window
coordinates, so inside a box with `contain` or a transform, as an Obsidian tab
is, every trail sat that box's distance away. `data-math-view` makes it
`absolute` in `.excalidraw`, moved back by the canvas's `offsetLeft` and
`offsetTop` (`--math-view-left`, `--math-view-top`); the follow run holds it.
`SheetCanvas` starts new text in the Normal font (Nunito).
`canvasEvents.ts` (`listenToCanvas`) hands the canvas's double-clicks, presses,
clicks, pointer moves and keys to the gestures before Excalidraw hears them,
and stops the ones they take: a press only for the bucket on math (#271). On touch (M4d, #147) it follows Excalidraw's
own double tap (`TAP_TWICE_MS`, a second one-finger `touchstart` on the
canvas) and offers the second touch as a double-click (`PointAt`), stopping
and cancelling one the app takes; a touch's click is its `pointerup`, a task
later, and the browser's click after a touch is skipped; `anyPress` hears
every press under `root`, the panel's too. Keys are heard on a target it is given: the
page's document on the web, the view's container in a vault (`keyScope`,
through `MathOverlay` and `useSheetGestures`). `isCanvasElement` tells
Excalidraw's canvas by node name, so it holds in a pop-out window. `sceneFile.ts` is
the Excalidraw half of the sheet file: `serializeScene`, `loadScene` (no undo
step, clears history; `keepView` keeps scroll and zoom, for a vault's
outside change), `saveKey`, the key dirty is measured by, and `emptyScene`,
a New sheet's scene. `loadScene` restores a file through Excalidraw's `restoreElements`
and `restoreAppState` and then centres the view with `setViewport` on
`contentToShow(elements, appState)`: the whole sheet where it fits the view, else the
element nearest the point Excalidraw 0.18.1's `scrollToContent` measured from, since
`setViewport` centres whatever it is given (`contentToShow.test.ts`). The saved app
state (`SAVED_APP_STATE`) is the background, the grid's three keys and, since the canary,
`lockedMultiSelections`.
**What a sheet keeps** (spec section 7) is `keptContent.ts`, pure: `keptElements`, `keptFiles`, `keptLibrary` and `keepsAll`, asked at
every way in. `loadScene` asks it before Excalidraw's restore and before the scene is touched;
`sheetPaste.ts` (`keepPasted`) from Excalidraw's `onPaste`, with `notePastes`, a capture listener that reads
the clipboard while the event still holds it (the pop-out bridge's copy shares the clipboard object);
`sheetDrop.ts` (`keepDropped`) from a React `onDropCapture` on `SheetCanvas`'s box, which holds back a drop with files or
library items, reads them with Excalidraw's own readers and drops the same again with what is kept, or an empty `{}` for a
drawing or library that can't be read (a drop on the Math assistant's tab passes untouched); `keptLibrary` from `onLibraryChange`, which writes a cleaned library back and says so; and
`placedDrawings` and `ownFormulasOf` for My formulas. `keptContent.excalidraw.test.tsx` holds the ways in against the
installed Excalidraw. **A new way in asks it too.**
**Links** (spec section 8, Links on the sheet) are `sheetLinks.ts`: `sheetLink` says where a link leads, and
`openSheetLink` answers every `onLinkOpen`, always prevented, so Excalidraw never opens one itself;
`takeMiddleClicks` covers the popup's address, which `onLinkOpen` doesn't hear for the middle button.
`SheetCanvas`'s `notify` shows both files' messages on a phone, where Excalidraw draws no toast; elsewhere a message about
what was left out waits for Excalidraw's own toast to go, and replaces one of ours. The handle's `partLeftOut` gives it to `sceneFileFor`, for an opened file.
`SheetCanvas`'s `embeds={false}` passes Excalidraw `validateEmbeddable={false}`,
so no embed loads an iframe (the plugin's no-network rule); the web passes `validateEmbed` (`embeds.ts`), Excalidraw's
list less X, Reddit and gists, over `http` and `https` only. Excalidraw keeps that answer by element id, whatever the address becomes and across sheets. So
`renderEmbeddable` asks `drawsEmbed` again at each drawing, for a kept yes, and `askEmbedsAgain` takes a kept no out of
Excalidraw's own list (`embedsValidationStatus`, not public) once the embed's address is one that is drawn, so that Excalidraw asks again.
`SheetCanvas` also turns off Excalidraw's own open, save and export and draws
the ☰ menu with the app's file items and, as its last line, the build stamp
(`__BUILD_STAMP__`, plain text); its handle carries `root`, the box it
shares with the overlay. From 0.14.0 (spec section 11a, #489, #491) Export… is
in Print…'s place: `FileMenu.exportChooser` ends the web's ☰ file items
(Ctrl+Shift+E), and in a vault the `exportChooser` prop is the first ☰ item,
with no key, then a separator. There is no Print… item in either home, and
`exportDialog`, the chooser App hands it, is portalled into `.excalidraw` as the
Math guide is; a press, key or pointer move inside it isn't the canvas's
(`isInExportChooser`, `canvasEvents.ts`). `fileRoutes.ts` takes the file keys, Ctrl+P (Print…),
Ctrl+Shift+E (`exportChooser`, in place of Excalidraw's image export) and scene-file
drops from Excalidraw (in a vault, `ignoreSceneDrops` only stops the drops),
and measures the space beside the ☰ button (`useBesideMenu`). `imageTool.ts`
takes over Excalidraw's image tool in a vault (`takeOverImageTool`: the
`toolbar-image` press and the key 9, stopped in capture, so the operating
system's picker never opens) and copies a picked image in with the public
API (`insertImage`: a `files` entry named by the bytes' SHA-1 and an image
element sized as Excalidraw sizes a click-placed one, one undo step;
Excalidraw's own 4 MB cap, refused with its own `errors.fileTooBig` as it
shows it, which `SheetCanvas` words from Excalidraw's `t` and
`IMAGE_TOO_BIG_SIZE`). `layers.ts` records where overlay
content sits among Excalidraw's DOM layers, and the dark theme's filter.
**Placing** (spec section 8, Add math; 8a, Placing an entry) is `placing.ts`:
one public custom tool (`PLACING_TOOL`, still named `add-math`) that carries
what it places as a **payload**, `PlacingPayload`: `size`, the ghost box in
scene units, and `place(at)`, the click, called once with the press's scene
point (the top-left) after the tool has returned to selection, which writes
what is placed and does whatever follows. `startPlacing(api, payload)` keeps
the payload beside the tool, per editor (a `WeakMap` on the API, never in the
scene); started again while placing, it replaces the payload under way, so
only the last is placed. `cancelPlacing` (Esc) drops it uncalled, with no
undo step; `isPlacing(appState)` reads the tool and `placingPayload(api)` the
payload while it is active. `watchPlacing(api, root)` turns the placing
click into the payload's `place` and holds the crosshair (`setCanvasCursor`).
**By touch** (#376) the next tap places, and a tap that places cancels its own
compatibility mouse events at its touchend (still to come at Excalidraw's
`onPointerUp`), so Android's late `mousedown` doesn't take the focus off the line
the click opened. A tool picked in Excalidraw's toolbar ends placing by itself:
`setActiveTool` leaves the custom tool, so the payload is never called and no
step is added (`addMath.excalidraw.test.tsx`, `placeEntry.excalidraw.test.tsx`,
and the touch run on both devices and systems). The ghost (`PlacingGhost`) shows
for a mouse or a pen, never for a touch, which has no hover.
`addMath.ts` is Add math, one payload: `addMathPayload(api)`, sized
`NEW_ANCHOR_SIZE`, whose `place` writes the empty anchor with its selection
in one step and hands its id to what `watchAddMath(api, opened)` registered
(the overlay opens its first line); `startAddMath(api)` starts it, for M,
the More tools item and the vault's command.
**A proposal's Insert** (spec section 8, Proposals, Insert; section 14, 0.9.0; #319) is
`insertElements.ts`, the one creator of several anchors: `insertMathElements(api, elements,
root)` writes each `NewElement` (`source`, `formats`, `title`) as an anchor, selected, in one
`IMMEDIATELY` write, one undo step, at `columnPlace` (left on the leftmost math element, else the
leftmost thing; `COLUMN_GAP`, 24, below the lowest thing, drawings included; on an empty canvas
the middle-top of the view), scrolls to them, and returns their ids. Each is written at an
estimated height and the creator leaves a **column** per editor (a `WeakMap`, never in the
scene): `writeAnchorSizes` (`anchorSize.ts`) asks `stackColumn` and moves each element of it below
the one above, at its new height, in the same `NEVER` write as the sizes, so a redo brings them
back stacked; the overlay measures while `hasColumn` in a layout effect and renders that write at
once (`flushSync`, `useAnchorSizes.ts`). The next `pointerdown` or `keydown` in the document ends
the column. `insertElements.excalidraw.test.tsx` holds the step, the place and the column against
the installed package; the assistant run, the frames in Chromium. `selection.ts`'s
`showAnchors` is the card's Show on sheet: scroll to the live ones and select them, `NEVER`.
**Place on sheet's creator** (spec section 8a, Placing an entry, #374) is in the same file:
`placeMathElement(api, element, at, width?)` writes one `PlacedElement` (a `NewElement`, titled,
with its source and stored formats, and its `figure`, if any), its top-left at `at`, selected, in
one `IMMEDIATELY` write, one undo step, as Add math's. **A figure** (section 8a, Figures, #378;
`figureImage(svg)` reads its size from the SVG) is stored with `addFiles` as an `image/svg+xml`
file named by its own hash (the same figure placed twice is one file), and written as an image
element `BESIDE_GAP` (24) to the right of the block's `width`, top-aligned, in one group with
it, both selected (`selectedGroupIds`), in the same write; `insertImage` isn't used, since it
centres, measures and writes its own step.
`elementPayload(api, element, placed, atClick?)` is its placing payload: `size` the estimate
(`estimatedHeight`), `beside` the figure's box (`ghostBox` in `placing.ts` widens the ghost by
it), `preview` the element for the overlay to lay out, which writes its laid-out box to
`measured`, and the click hands the new id to `placed`, with the element written: `atClick(at)`'s,
when given, for "use yours" (#375). The figure goes beside `measured`'s width, else the estimate's:
when "use yours" makes the block wider or narrower than its ghost, the gap is off its 24 px by
that difference, and the figure isn't moved later. `PlacingPayload.preview`, `beside`, `around` and `measured` are optional;
Add math has none.
**An own entry's grouped drawings** (spec section 8a, My formulas, #388; `ownDrawings.ts`, pure):
`groupedDrawings(anchor, scene)` gives the live non-math elements in the anchor's outermost group
as JSON relative to its top-left (`OwnDrawing`), a binding to the anchor saved as `BLOCK`, one to
an element not saved dropped, the frame dropped; `'image'` when the group holds an image.
`placedDrawings(drawings, anchorId, at, group)` gives them new ids at their offsets, `group` last
in their groups, bindings remapped, and the anchor's `boundElements`. A `PlacedElement`'s
`drawings` make `placeMathElement` write block, drawings and their selection in one new group, one
step; `elementPayload` gives their box (`drawingsBox`, Excalidraw's `getCommonBounds`) as
`around`, `ghostBox` in `placing.ts` widens the ghost to cover it, and the click puts the block
where it sits in that box. `ownDrawings.test.ts` and `placeEntry.excalidraw.test.tsx` hold them.
`ownEntriesScene(entries, estimate)` (#389) lays own entries out as a sheet for Save as sheet…:
one column at x 0, each block at its estimated height with its drawings in a group of its own,
48 px between entries' boxes.
`mathAnchor.ts` also has `removeAnchor`, the one-step removal of an element
left empty. `SheetCanvas` draws the welcome screen (its hint naming the taps
while `touch` is set, spec section 13), and the app's two
items in Excalidraw's More tools dropdown: Add math and Math settings, which
opens the Sheet panel. `panelPresses.ts` holds `SHEET_SIDEBAR_CLASS`,
`isInSheetPanel` and `keepPanelPresses` (see Load-bearing), and `LINE_FIELD`
with `isLineField`, the mark the line's field shares with a rule's condition
field so the keyboard can pass between them (M4e, #197). The Sheet panel
(M4d, #143) has icon tabs, `SHEET_PANEL_TABS`: Format, Symbols,
Variables, Problems, Constants, Formulas (the formula library, spec section 8a,
#373: `SheetPanelSlot.formulas`, its icon `TabIcon`'s open book), Settings and
Math assistant, each drawn only where the slot fills it, each named by a label span (read
on all; shown only on the bottom sheet's active tab, and from 0.6.0 only if
it fits) and its `title`, both the text table's `panel.tabs` (#293), the
error badge on Problems; in the sidebar the shown tab's name is a heading
over its content (`.sheet-sidebar__heading`, M4e, #198). **The panel's
width** (spec section 8, M4e, #198): `panelWidth.ts` (pure) holds
`PANEL_WIDTH` (320), the range (280 to 480), the key step (16),
`clampPanelWidth` and `docksAbove(width)`, the docking width (640 px plus
the width), and the `PanelWidthMemory` port, which the slot's `width` takes
(`PanelMemory` is one). `SheetCanvas` holds the width as state, from the
memory once: it sets `--sheet-panel-width` on its own box, which
`SheetCanvas.css` hands to Excalidraw's `--right-sidebar-width`; it passes
`UIOptions.dockedSidebarBreakpoint` as `docksAbove(width)`, calls
Excalidraw's `refresh()` after each change (Excalidraw reads the prop after
its render and draws nothing again by itself), and the handle's
`panelDocks()` answers from the same value (never on a phone).
`PanelResizeHandle.tsx` is the drag handle, a `role="separator"` on the
sidebar's left edge inside `.sheet-sidebar__keys`: pointer capture on
itself, `onWidth` on each move, `onSettle` at the release, a double-click or
a key (← → by the step, Home), which is when the memory is told. It is the
one panel control with `tabIndex={0}`. The handle's `sheetPanel()` reads whether it is open and its tab,
and `showSheetPanel(state)` opens it on a tab or closes it with that tab as
the one Math settings opens next. `selection.ts`'s `scrollIntoArea` is
the follow rule (0.2.1, #191): it scrolls the canvas the least distance
that puts a row inside an area less `FOLLOW_MARGIN` (48 px), centring a row
the area has no room for, with `NEVER`; `visibleArea` is the canvas less
the Sheet panel where it covers it (floating or docked, at whatever width),
a phone's bottom sheet and the keyboard. **`keyboard.ts`** (0.15.0, #552, spec section 8, On a
phone) is the one reading of the on-screen keyboard: `keyboardTop`, the smaller of the visual
viewport's bottom and `innerHeight` less Obsidian's `--keyboard-height` (`keyboardHeight`), and
`onKeyboard`, which tells of each change (Obsidian's `keyboardWillShow` and `keyboardWillHide`, the
variable, the viewport, the window, and the size of the box given). The bottom sheet, `visibleArea`,
App's follow and the suggestions' side all read it. `onScreenKeyboard` (#554) tells whether Obsidian
reports a keyboard at all, for the Math assistant's Return.
**The bottom sheet** (`BottomSheet.tsx`, M4d, #147): with `phone`,
`SheetCanvas` draws the panel there instead of Excalidraw's `Sidebar`,
portalled into `.excalidraw` (Excalidraw's theme, above the overlay), with
the same tabs (`TabFace`) and contents, a ✕, and the slot's `quickKeys`
above the tab icons; it carries `SHEET_SIDEBAR_CLASS` and
`BOTTOM_SHEET_CLASS`, so presses there are the panel's. Its state is held in
`SheetCanvas`; the handle's `sheetPanel`, `showSheetPanel` and
`toggleSheetPanel`, and the Math settings item, act on it, and it reports
each change through the slot's `onChange`, as the sidebar does. It sits
above the on-screen keyboard (how far `keyboardTop` falls short of its box,
drawn with `flushSync` as Obsidian shortens that box) at about half the visible height, short while
`compact`, and 85% of it while the Math assistant's tab shows with no line open (`is-tall`, 0.15.0, #553).
Its active tab shows its name only if it fits (spec section 8, 0.6.0, #293):
`nameFits` measures, as the row is laid out and on each of its resizes, the
name with its icon beside the other tabs at 40 px, and the row takes
`is-icons` when it doesn't fit, so the pill is its icon alone. On a sheet too
narrow for every tab at 40 px and ✕ inside the bar's frame (eight tabs below
386 px, seven below 346 px, spec section 8a), `tight` gives the bar `is-tight`, which drops its
padding, gap and the row's border (`FRAME` mirrors them in `SheetCanvas.css`);
it reads the sheet's own width, which the frame doesn't change. Where they don't fit
without it either (eight below 360 px), the row scrolls sideways beside ✕, and
`showActive` brings the active tab into view, moving the row only. Its region,
tab row and ✕ are named by `panel.region`, `panel.tabList` and `panel.close`.
On a phone the slot's `offer` (0.5.0, #262: a rename's offer, as App draws it)
sits above the quick keys, at the very top. The sidebar takes `quickKeys` too, above its tab triggers. `moreTools.ts` finds the open dropdown
(`useMoreToolsSlot`, a box of the app's own appended to it; Math settings
sits in a `display: contents` wrapper carrying `sidebar-trigger`, so a
floating panel's outside click ignores it without Excalidraw's square-button
style, whose `line-height: 0` hid its label, #102), closes it
(`closeMoreTools`) and marks its button while it is closed (`markMoreTools`:
`data-math-placing`, `data-math-problems` and `--math-problems`). Excalidraw
has no slot for it, so `moreTools.excalidraw.test.tsx` pins the class names.
`anchorSize.ts` writes an anchor's size (`writeAnchorSizes`: `NEVER`, top-left
kept, the rotated top-left for a rotated anchor) and settles a resize on
release (`settleResizes`, from `onPointerUp`'s `originalElements`): a width
at or above the element's floor becomes its **chosen width**
(`customData.width`, `MathAnchor.chosenWidth`), with Excalidraw's `x` kept
and the top and height put back, written `NEVER` so it lands in the resize's
own undo step; below the floor it goes back to automatic; a height-only drag
snaps back. It also says when a size write waits (`sizeWritesWait`).
`printScene.ts` is the scene's half of the print view (spec section 11, M5, #81;
[print](print.md)): `drawingBoxes` (each drawing's box from `getCommonBounds`,
Excalidraw text included, never an anchor), `anchorPlaces`, and `drawingsSvg(api,
top, bottom)`, the drawings that cross a page as one SVG from `exportScene` (no
anchors, light, no background, the scene's images; `inlineFonts` for a frame), with
its scene top-left. It writes nothing.
`pictureScene.ts` is the scene's half of a picture (spec section 11a, 0.14.0, #488;
[print](print.md)): `picturedElements(scene, selectedElementIds)` is Excalidraw's own rule for
exporting a selection (`prepareElementsForExport`, not public, so taken step by step from
`@excalidraw/element`'s `getSelectedElements` and `getElementsOverlappingFrame`, the pinned
package's own element module at its version; `pictureScene.test.ts` holds the pinned function's
text, so an upgrade that changes the rule fails there): the drawings, the math anchors' ids and a single
selected frame, which clips; everything with nothing selected. `boundsOf` is `getCommonBounds`,
`sceneBox` a box drawn on the canvas as the scene's and `pickedArea` the area line for it (0.14.1, #546),
and `drawingsCanvas` the drawings on a canvas of the region at the scale, from `exportScene`,
the canvas made in the view's document and its text's fonts loaded there by `loadPictureFonts`
(Excalidraw's own loading less the faces with no source: the plugin's `local:` Xiaolai, #491).
It writes nothing. The only module that imports
Excalidraw at runtime; tests may too, and other modules may import its
types. This is ADR 0001's engineering rule as amended in ADR 0002. Depends
on: `@excalidraw/excalidraw` (and its `@excalidraw/element`), guide (the Math guide's dialog), print
(the chooser's box and area, `chooserBox.ts`; the page's box), text (its words).

**The scene's texts** (`sceneTexts.ts`, spec section 8, Math assistant, The listing, 0.7.0,
#308): `sceneTexts(elements)` is the one reader of Excalidraw's text elements for the
listing, a label inside a shape or on an arrow included: each live one's id, its text as
typed (`originalText`, not the wrapped `text`) and its box, for the reading order. The
listing itself is [assistant](assistant.md)'s.

**The Math assistant's tab and item** (spec section 8, 0.7.0, #306;
[assistant](assistant.md)): `SHEET_PANEL_TABS` ends in `assistant`, and a tab is drawn only
when its slot of `SheetPanelSlot` is filled, so the seventh tab is there only where App
fills `assistant`, on a phone's bottom sheet too (0.15.0). With it, More tools gets a third item
under Math settings, in the same `sidebar-trigger` wrapper: it opens the panel on that tab
(`toggleSidebar` with `force: true`; `showBottom` on a phone), or closes the panel when that tab is the one showing,
and reads as pressed while it shows. Its icon is `TabIcon`'s speech bubble. Math settings
still opens the tab last shown, the assistant's included.
