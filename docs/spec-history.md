# Spec history

What [`docs/spec-v1.md`](spec-v1.md) no longer needs to say for a build session: the issue orders of the
milestones already built, the results of its Verify first items, the index of the tickets it came from, and the
log of its changes since agreed. The first three were moved here by M4e (#192), the log by #205, unchanged apart
from links. The spec keeps its sections 16, 17 and 18, with
the milestones still being built, the finish line and the items still open. This file is read only on
demand. It records what happened, so it isn't edited to match later behaviour: the spec is.

## 16. Milestones and finish line

The milestone table, the orders of M4e and M5, the road to 1.0.0 and the finish line are in
[section 16](spec-v1.md#16-milestones-and-finish-line) of the spec.

**M1's issue order:**

1. Source in `customData` + undo steps + bare line field and its keys
2. Save, open, recovery copy, ☰ items
3. Gestures and Esc's second press
4. KaTeX grid with the edit field's final layout, auto-size, comments
5. Add math (M), empty removal
6. Reduced panel + hint, Normal font

**M2's issue order** (M1's six are built, #41 to #46):

1. App units and number format, with the pump sheet's CI test (#55)
2. Display unit (`in <unit>`) and unit systems (#56)
3. Warnings: a name that shadows a unit, a fallback to the unit, a body name not defined above (#7)
4. Function and reserved-name messages (#57)
5. Sheet button and panel, with Variables and Problems (#58)
6. Settings tab: unit system, Custom, Digits (#59)
7. Unit slot (#60)

The first four change only what the sheet computes and shows, so the panel and the slot are built on values
that are already right. The slot is last: its list needs the unit systems, and its Sheet units entry the
Settings tab.

**M3's issue order** (M2's seven are built, #55 to #60 and #7):

1. Solver and the value form (#70)
2. Solve functions and nested solves, with the pump sheet's lines 14-28 in CI (#71)
3. Solve typeset and hover details (#72)

The engine comes first, so the nested solve, the open risk below, surfaces in the first two issues; the
typeset form and the hover are built on values that are already right.

**M4's issue order** (M3's three are built, #70 to #72):

1. Ranges and lists, with the pump sheet's `Hs(Q_s)`, `Hp(Q_s)` and 5" column in CI (#74)
2. Range typeset and list hover (#75)
3. Tables (#76)
4. Plots (#77)
5. Plot settings popover (#78)

Lists come first, since tables and plots only show them. The table comes before the plot: it is the simpler
display of the same lists, and it settles the column units the plot axes reuse. The popover is last: it only
writes clauses the plot already reads.

**M4b's issue order** (added on 2026-11-12, built before M5):

1. Deploy on merge to Cloudflare Pages (#83)
2. Build stamp in the ☰ menu (#84)
3. Work-laptop check (#85): closed on 2026-11-14 as superseded. The hosted app doesn't open on the
   work laptop (#115), and M4d's BRAT beta there is the check.

The deploy comes first, since the other two need an address. The check is Matheus's, by hand, and comes
last so the stamp can tell him which build each machine runs. It is done before M5 so a blocked laptop is
known before more is built on it.

**M4c's issue order** (added on 2026-11-13 from Matheus's [improvements batch](https://github.com/matheus-sancha/excalimathpad/issues/88), built before M5):

1. A value out of a list: the index `x_r[1]` (#104)
2. Range solve: the roots found in a range, with the pump sheet's line 26 rewritten in CI (#105)
3. Roots shown, the range typeset, and a range solve's details on hover (#106)
4. Text colours on a line, and the bar's second row (#107)
5. Result colour in Settings; a chosen unit loses its tint (#108)
6. Rules: conditional formats (#109)
7. Chosen width (#110)
8. Title format (#111)

The solve comes first: it carries the milestone's one open risk (its cost is projected, not measured),
and it is the only part that changes what a saved sheet computes. The index comes before it, because a
solve's roots are read with it. The colours follow, since rules and the title's bar reuse the six names;
rules come after both colour issues, since they apply the same words. The width comes before the title,
whose alignment needs a width to align in.

The batch's other items held no decision and went straight to the Engineer, outside this milestone: #98
and #99, both built, and #102.

**M4d's issue order** (added on 2026-11-14 from Matheus's second batch, on the map
[Spec for the second improvements batch and the Obsidian plugin, before M5](https://github.com/matheus-sancha/excalimathpad/issues/114); M4c's eight are built, #104 to #111; built before M5):

1. The plugin bundle: one source, two builds, audited (#135)
2. A sheet in a vault: autosave, New sheet, outside changes (#136)
3. Inside an Obsidian tab: chrome, keys, theme, confinement (#137)
4. Releases: one version, the Release button, the stamp (#138)
5. Warnings show only while editing (#139)
6. `if()` and text: the engine, with the pump sheet's check line in CI (#140)
7. Conditionals typeset as one brace; text and `true` / `false` upright (#141)
8. Comment-line formats (#142)
9. Panel footing: presses keep the line, six icon tabs, open then restore (#143)
10. The Format tab replaces the bars (#144)
11. The Rules list, and joined words (#145)
12. The Symbols tab (#146)
13. Touch: phone and tablet (#147)
14. The Math guide (#148)
15. The community listing (#149)
16. Clean the history, then submit, by hand (#150)

The plugin comes first ("Plugin first"): it carries the milestone's open risks (the bundle, the app
inside an Obsidian view, the review), and once it lands its audits, the network-blocked run and the
zero-warning lint guard every later pull request. The first issue therefore also renames UI text
to sentence case, which the lint needs, so later panel text is born in it. The fourth gives Matheus
a beta on the work laptop, the reason the plugin exists, before the panel work starts; the
work-laptop check of M4b ([#85](https://github.com/matheus-sancha/excalimathpad/issues/85),
closed) is that beta. The first release, `0.1.0`, therefore has no Format tab, so the listing's
screenshot is taken for the version submitted.

The engine follows: the warning rule is the smallest change, then `if()` and text, then their
typesetting, and comment-line formats, all usable typed before any panel exists. The panel footing
comes before every tab that acts on the open line, and the Format tab before the Rules list that sits
in it and the Symbols tab that shares its footing. Touch comes after both the plugin and the panel,
since its controls live in the Format tab and its bottom sheet in the plugin. The Math guide describes
the finished app, so it is the last build issue, and the listing points to it. The history is rewritten
last, once everything is merged, then the plugin is submitted.

**Along the way:**

- **M1's line 2:** `mu = 1.002 cP` shows an unknown-unit error until M2 registers the app units. Results keep
  today's formatting until M2. M1's check doesn't judge values, so neither blocks it.
- **Line 6's warning** is checked at M2, when the shadow warning lands.
- **Settings:** the Settings tab arrives in M2, its Page row in M5. The Print… menu item arrives in M5.
- **Line 26** keeps its guess in the [pump sheet](acceptance/pump-sizing.md) until M4c's second issue,
  which rewrites it as `Q_op = solve Hp(Q) = Hs(Q), for Q = 1 L/s .. 30 L/s in L/s` in the same PR as
  the code: CI reads the sheet's lines from that file. Line 14, the Colebrook function, doesn't change,
  and neither does any expected value.
- **The seed:** until Add math (the fifth issue), the untitled sheet started with two seeded elements,
  loaded clean, because an empty sheet had no other way to get a math element. Add math removed them (#45):
  the untitled sheet starts empty, on the welcome screen.

## 17. Verify first

The items with a recorded result. Those still open are in
[section 17](spec-v1.md#17-verify-first) of the spec.

**M1**

- A duplicated or copied anchor keeps its source. **Passed (#41):** Ctrl+D, Alt+drag, copy and
  paste, cut and paste, and a paste after a page reload each give a new id with the same
  `customData`, in Chromium. Ctrl+D used real keys; the others used dispatched events. Alt+drag
  leaves the copy in place, and the dragged anchor keeps its id. Ctrl+D and copy and paste are
  contract tests in `src/canvas/mathAnchor.excalidraw.test.tsx`.
- The unit slot and ⚙ open on `click` while a drag can still start on them (only the stopping form was probed;
  needed from M2). **Passed for the rule (#43):** with the overlay pointer-transparent, a press anywhere on an
  element, its result column included, reaches Excalidraw, which selects and drags as usual, and a `click`
  then reaches the canvas root. A click is that `click` with the anchor's `x` and `y` unchanged; after a drag
  they have changed. In Chromium with real input, a click on the result column of another line moved the edit
  there, and a drag from the same place moved the element and opened nothing. M2 builds the slot on this rule;
  the slot itself is untried. **Passed for the slot (#60):** in Chromium with real mouse input, a click on a
  result's unit opened its field and list, and choosing `bar` wrote `in bar` before the note as one undo step; a
  drag started on the same slot moved the element and opened nothing; Ctrl+Z took back the drag, then the unit.
  `unitSlot.excalidraw.test.tsx` holds both against the installed package, with the slots' boxes stubbed.
- The reduced panel's CSS on `.panelColumn` children, and the hint's replacement through `.HintViewer`.
  **Passed (#46):** in Chromium, the panel's children are Stroke, Background, Fill, Stroke width, Stroke style,
  Sloppiness, Edges, Opacity, Layers, (Align), Actions, and Opacity is the only one with a class of its own
  (`label.control-label`). One rule hides the children that have Opacity after them: one math element showed
  Opacity, Layers, Actions; two showed Align too; a drawing, and math with a drawing, showed the full panel.
  `.HintViewer` holds one `<span>`; hiding it and showing the app's text in `::after` put the hint in
  Excalidraw's own place. With several elements selected Excalidraw shows no hint, so nothing is replaced.
  On touch a second rule, under the canvas's `data-math-touch`, shows the touch wording in the same place;
  the touch run reads the computed `::after` at a phone and a tablet, as Android and as iOS.
- Restoring style with `NEVER` from `onChange`: paste styles on math alone may leave an empty undo entry.
  **Passed (#46), in jsdom on the real Excalidraw:** it leaves none. Without the restore, paste styles changed
  the anchor and added one undo step; with it, the anchor kept its style and the paste added no step, and undo
  and redo moved only through the selection steps. On math with a drawing, the paste reached only the drawing,
  and one undo took it back. Not tried in Chromium: paste styles couldn't be triggered headless, by shortcut
  or context menu.
- Restoring `x` and `y` on snap-back, resizing several selected elements or a group, and a handle on a rotated
  element. **Passed (#44):** in Chromium with real input, the top-right handle moved `y` from 200 to 159 while
  dragged, and letting go restored `x`, `y`, `width` and `height`; a corner handle on an anchor rotated about 81°,
  and the corner handle of a group of two anchors (one rotated), each snapped back the same way, angle kept. The
  first Ctrl+Z after a snapped-back resize only re-selects: the resize step is empty. Contract tests cover a corner,
  the top-right handle and an anchor resized with a drawing (the drawing keeps its resize). Found: the resize still
  marks the sheet dirty, because Excalidraw changes the scene while the handle moves; the content doesn't change.
- Measuring real KaTeX rows: `offsetWidth` and `offsetHeight`, again when a `ResizeObserver` fires as fonts load.
  **Passed (#44):** in Chromium, after `document.fonts.ready` every anchor equals its body (the seed's
  158 × 72 and 188 × 48); rows read 24 px at `offsetTop` 12 and 36, and a fraction row 43 px. The first frame
  shows plain source until KaTeX's chunk loads, then the grid re-renders and the box re-fits. The observer watches
  each body's border box; with Excalidraw's text editor open, a body made wider waited and was written when the
  editor closed.
- Line hit-testing on rows of different heights. **Passed (#44):** with rows of 24, 24, 43 and 24 px, a double-click
  2 px inside the top of row 1, the bottom of row 2, the top of the fraction row and 14 px above its bottom each
  opened that line, in Chromium with real input.
- Rotated elements keeping their rotated top-left, and the half-pixel threshold. **Passed (#44):** typing on an
  anchor rotated about 81° widened it from 188 to 291 px, and its rotated top-left stayed at (703.60, 127.46) to
  0.001 px, in Chromium. Body sizes are whole pixels, so a fit doesn't jitter; the 0.5 px threshold is a unit test.
- A size write not marking the sheet dirty. **Passed (#44):** the seed's anchors shrank to their content on
  startup and the sheet stayed "Untitled", in Chromium. Size writes go through the session's clean mark
  (`keepClean`); App tests cover startup, a re-measure and Open, each failing without it.
- A size write during Excalidraw's own text edit, or while drawing a new shape. **Passed (#44):** writes wait while
  Excalidraw is busy (a drag, a resize or rotation, a new shape, its text or line editor) and go in at its next
  idle change; in Chromium a measure during a text edit waited until Esc. With the wait turned off for the probe,
  a write during a text edit kept the editor, its focus and its text, and a rectangle drawn while writes ran came
  out whole; a write landing mid-draw wasn't confirmed. The wait stays, and contract tests pin its flags: set
  while a rectangle is drawn, an element dragged, a resize handle held or the text editor open, clear after.
- Starting a drag while a line is being edited. **Passed (#43):** the press leaves the line before Excalidraw
  sees it, so the line is one step and the move is Excalidraw's own; Ctrl+Z takes the move, then the line. In
  Chromium with real input and as a contract test.
- Grouped and locked anchors. **Changed (#43):** a click on a grouped anchor selects the group, and
  Excalidraw's double-click enters the group; a locked anchor can't be selected, and Excalidraw's double-click
  adds a text element on it, or labels what lies under it. Now a double-click edits either straight away (see
  Changes), a locked one over a filled drawing or over another math element too. Contract tests; not tried by
  hand.
- Arrows binding to a math element from inside. **Passed (#43):** an arrow drawn from inside binds to the anchor
  (`startBinding`, gap 14) and follows it when it moves, in Chromium and as a test. Kept (see Changes). #44's
  size writes (`NEVER`) won't move a bound end; noted on #44.
- A drawing on top of an anchor: as written, the listeners win, so a double-click there edits math. **Changed
  (#43):** Excalidraw's click selects the drawing on top, so the drawing keeps its double-click (its label), in
  Chromium and as a contract test.
- `#ffffff01` in dark mode and over a drawing. **Passed (#43):** in Chromium, the canvas pixels inside an anchor
  equal the background's (`255,255,255` over white, `255,201,201` over a pink rectangle) in light and dark mode
  (dark is a CSS filter over the same pixels). Found on the way: the math text keeps light-theme colours and is
  hard to read in dark mode (#50).
- Whether Excalidraw's hit-testing runs in jsdom, for the first contract test. **Passed (#43):** a press inside an
  unselected `#ffffff01` anchor selects it, inside a transparent one doesn't, and its stroke does. A drag runs
  when each `pointermove` targets the canvas (Excalidraw drops moves whose target isn't an element), with a
  short wait between moves. The section 14 contract tests run in CI.
- Found in #43: double-clicking another line while editing. The first click moves the edit there, and the second
  lands in the field, where the browser would select the word under the pointer. The field ignores that press, so
  the line opens with the caret at the end, as section 4 says (Matheus, in chat on 2026-11-07: "Caret at end").

**M3, M4**

- The nested solve on the pump sheet (`f_d`, `Q_op`, and the table). **Passed for `f_d` and `Q_op` (#71):** lines
  1-28 match the reference at 4 s.f. in both the 4" and the 5" columns (`Q_op` 18.81 and 25.21 L/s), and 30 calls
  `Hs(1 L/s)` … `Hs(30 L/s)` match the range table's 4" rows. `Q_op` converged in 5 Brent iterations (10 residual
  evaluations, each one Colebrook solve), `f_d` in 6. The table itself waits for M4.
- Run time: the sheet runs 30 Colebrook solves for the table on every keystroke, plus `Q_op`'s nested solves. A
  91-row sweep took 30 ms in the research, so it's probably fine, but measure it. **Measured (#71), in Node under
  Vitest:** lines 1-28 run in about 8 ms (median of 20), 9 ms at 5"; with the 30 `Hs` calls added, about 11 ms
  (38 ms at worst). The pump sheet's CI test pins the whole run under 200 ms. M4 measures the table in the browser.
  **Measured in Chromium (#74):** lines 1-29 plus `H_s = Hs(Q_s)` and `H_p = Hp(Q_s)`, so 30 Colebrook solves per
  run besides `Q_op`'s, take about 6 ms (median of 30 runs, dev build), 11 ms at worst. Re-running the whole sheet
  on every keystroke holds.
- The mark label's position, log scale and `points`, tried only as prototype switches. **Passed (#77), in Chromium:**
  the label sits at the top of its guide, above the frame, with a dot where the guide meets each curve; `x log` and
  `y log` draw log axes fitted to the data (not rounded out to whole decades); `points` puts a dot at every point,
  and `labels direct` names each series at its line end.
- The clause parser and lazy loading of Observable Plot, not built in the prototype. **Passed (#77):** the clauses
  are read in `src/math/plotLine.ts`, with tests for each; Observable Plot 0.6.17 is its own chunk (297 kB, 103 kB
  gzip) requested once the first plot shows, and the entry grew by 9 kB, the app's own plot code. A placeholder of
  the chart's size holds the box until it arrives.

**M4b**

- The deploy command, `wrangler pages deploy dist`, against Cloudflare's current documentation. **Passed
  (#83):** Wrangler 4's own `pages deploy --help` lists the directory, `--project-name`, `--branch` and
  `--commit-hash`, and the wrangler-action's README shows the same command. Cloudflare's documentation site
  couldn't be reached from the build session, so the first deploy settled the rest, on 2026-11-12: a token
  with the one permission Account, Cloudflare Pages, Edit uploaded the build, and with `--branch=main` it was
  served at `excalimathpad.pages.dev`, the production address, where Matheus read the stamp
  `c42e72e · 2026-11-12`. The project was made with `wrangler pages project create excalimathpad
  --production-branch=main`.
- A token that can only edit Pages fails `wrangler whoami`, which reads account details. **Found (#83):**
  `wrangler pages project list`, with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` set, is the check
  that matches the deploy.

**M4c**

- The range solve's run time on the pump sheet: `Q_op` over `1 L/s .. 30 L/s`, calling Colebrook with a
  guess at each of the 200 points. Projected at about 10 ms; the whole run must stay under the CI test's
  200 ms and feel instant on every keystroke. **Measured (#105), in Node under Vitest:** the whole pump sheet,
  lines 1 to 31 with its table and plot, averaged 33 ms a run over 10 runs, with line 26 rewritten as a range
  solve. `Q_op` is 18.81 L/s, one root, and the CI test's lines 1 to 28 stay under its 200 ms.
- A range search over a residual with inner failures (the pump sheet's `Hs(Q)` near Q = 0): skipped
  points, not an error. **Passed (#105):** a range from -5 L/s, where the inner Colebrook solve fails below
  zero, finds the root; with no root, the message carries the last inner error
  (`evaluate.test.ts`, nested solves).
- Re-wrapping live while a resize handle is dragged: Excalidraw's frame and the overlay's layout in step
  mid-drag, with the frame held at the floor. If they can't be, re-wrap on release, where the snap-back
  runs today. **Re-wraps on release (#110):** size writes wait while Excalidraw resizes
  (`sizeWritesWait`), so the overlay keeps the stored width until the handle is let go, then lays out at
  the new one. Checked in Chromium with real mouse input: an element with `x = 2` and a long comment,
  dragged to 762 px, ran the comment on two rows with the math at the left; dragged to 256 px, between
  the floor and 320 px, the comment wrapped to it; dragged below the floor, it went back to automatic.
- Excalidraw's resize and the stored `customData.width` landing in one undo step, and Ctrl+Z restoring
  the width before it, or automatic. **Passed (#110):** a `NEVER` write in `onPointerUp` lands in the
  resize's own step; one Ctrl+Z restored the width before it, and automatic for a first width
  (`anchorSize.excalidraw.test.tsx`, and in Chromium).
- A left handle, a rotated element and a group, each setting the width and discarding the height.
  **Passed for a left handle and a group (#110),** in `anchorSize.excalidraw.test.tsx` against the
  installed package: a left handle moves the left edge with the right edge in place, and a group resize
  sets the anchor's width and keeps the drawing's resize. A rotated element keeps Excalidraw's own
  geometry along its axis, and the height is then refit to the content; not checked by hand.
- A title at XL: the header's height, the floor it sets, and the anchor following both. **Passed (#111),**
  in Chromium with real keys and mouse: "Pump @ 50 Hz #2" at XL, centred, red on yellow, gave a 42 px
  header; the anchor grew to fit, and the title kept its characters. Every press on the title's bar
  left the title field focused.

**M4c, also checked in Chromium (#107, #109, #111)**

- A text colour reaching KaTeX's glyphs in the equation and the result, as bold had to (#63): the next item.
- A text colour reaches KaTeX's glyphs: a line with `@text-red` computed `rgb(224, 49, 49)` on the
  equation's glyphs and on its result; its note stayed grey. A rule's colour (`@text-red if v > 3 m/s`)
  showed the same, and a table's rows over a rule's limit took its band. Not checked: the six colours
  under the dark theme's filter.

**M4d**

- The app inside a real Obsidian `TextFileView`, with every listener and portal bound to the view: Excalidraw's
  own keys, its dialogs and its sidebar in a pop-out window. **Not run in Obsidian (#135):** the build session
  wasn't allowed to download and run Obsidian, so the real view is Matheus's hand check (the issue's copy into a
  test vault). Against the fake `obsidian` in jsdom, the view opens the pump sheet with the reference values,
  shows no file chrome, never writes the file, and adds no listener to the global `window` or `document`
  beyond what the unforked Excalidraw adds by itself, measured against Excalidraw alone as the control
  (`plugin/test/SheetView.test.ts`; the same measure finds the web app's own `keydown`, `drop` and
  `beforeunload`). **Found:** Excalidraw 0.18.1 listens on the global `document` for copy, cut, paste, `keyup`,
  `pointermove`, `pointerup`, `scroll`, `touchmove`, `fullscreenchange` and Safari's gesture events, and on
  `window` for resize, blur, focus, message and unload, whatever `handleKeyboardGlobally` is (React adds
  `selectionchange`). In a pop-out window those are the main window's, so a drag or a paste there is the risk
  #137 has to check by hand.
- Two sheet tabs side by side and a pop-out window, each keeping its own keys, panel and dialogs (#137).
  **Side by side, passed against the fake `obsidian` in jsdom** (`plugin/test/tab.test.ts`): M places math
  only in the focused tab, Add math and Toggle Math settings act on the active tab only, Dark mode in one tab
  leaves the other's mode, and Ctrl+P that Obsidian's keymap takes never reaches an open line.
  **Pop-out: failed, then passed with the bridge**, in headless Chromium against the built plugin, with the
  view's DOM in a second, same-origin window as Obsidian makes a pop-out (`scripts/popout-run.mjs`). Before
  the bridge the main window's tab (the control) dragged, placed math, opened Help and pasted; the pop-out's
  tab typeset, but a drag moved nothing, M and a click placed nothing, `?` opened Help in the main window and
  a paste did nothing. **Found on the way:** Excalidraw's drag handler reads on only when the event's target
  is an `HTMLElement` of the code's own window, its copy, cut and paste read the global
  `document.activeElement`, its paste tests `document.elementFromPoint` with `instanceof HTMLCanvasElement`,
  and its copy writes with the global `navigator.clipboard.writeText`. With the bridge
  ([section 14](spec-v1.md#14-engineering-constraints)) every check passes in the pop-out, and in a tab opened in the
  main window and then moved there; the run is in CI (`npm run test:popout`). **Not run in Obsidian:** the
  real Electron pop-out (focus between windows, a dialog opened from ☰ there, the eye dropper) and Obsidian's
  keymap phase (whether it marks a key it took `defaultPrevented`, which the pass-through relies on) are
  Matheus's hand check in a test vault: Ctrl+P from a focused line opens Obsidian's palette, and M adds math
  only in the focused sheet tab, side by side and in a pop-out.
- The bundle under 5,000,000 bytes after the trims, and the network-blocked run making no request with a plot,
  an image and CJK text. **Passed (#135):** `main.js` is 3,434,970 bytes and `styles.css` 642,640 bytes, with 21
  of Excalidraw's fonts inlined and Xiaolai's 209 paths `local:`. In headless Chromium with every non-local
  request blocked, the pump sheet (`plugin/test/pump-sizing.excalimathpad`: the pump lines with their table
  and plot, an image and CJK text) typeset with the reference values, drew the plot and the image, loaded
  Excalifont, Nunito, Assistant and KaTeX's faces from `data:` URLs, and attempted no request. **Found on
  the way**, each now handled by the build or the audit:
  - Excalidraw's own bundle names `localStorage` (its `EditorLocalStorage`, used only by the Publish library
    and Mermaid dialogs): the build rewrites it to no storage.
  - Its build environment holds excalidraw.com's service URLs (`json.excalidraw.com` and others) as well as
    the Firebase key: the build blanks every `VITE_APP_*` value.
  - A file holding an embed would load its iframe (YouTube, Vimeo, Twitter's widget script): the plugin passes
    Excalidraw `validateEmbeddable={false}`, so no embed loads; the web keeps Excalidraw's default.
  - React DOM's resource hoisting and `react-style-singleton` (Radix's scroll lock) contain
    `createElement("style")` and `createElement("link")`, so no bundle with React can pass a plain text check.
    The audit lets through only those library sites, each known by a word near it
    (`scripts/plugin-allowlist.json`), and the blocked run fails on any `<style>` or `<link>` added at run time.
  - Besides XML namespaces and licence comments, the bundle names Excalidraw's Help links and its embed
    patterns. Each host is in the allowlist with why it can't load: a link opens the browser only when
    clicked, and the patterns never match with embeds off.
- `eslint-plugin-obsidianmd` at zero warnings over `src/`, and what the sentence-case rename touches. **Passed
  (#135), after fixes:** the recommended config's first run over `src/` gave 113 problems (77 errors, 36
  warnings). Left out as the community scanner leaves them out (tests and Node build scripts), it gave 63 in
  `src/` and none in `plugin/`, the manifest, `package.json` or `LICENSE`. All are fixed: window timers,
  `ownerDocument` for `document`, a node-name test for `instanceof HTMLCanvasElement`, function properties for
  callbacks passed unbound, a class in place of inline styles while measuring the floor, and typed shapes for
  three Excalidraw members its published typings give as `any` (`setCursor`, `history`, an element's
  `angle`). The config's exceptions are named in `eslint.config.mjs`: the web-only modules (`src/main.tsx`,
  recovery, file access, `FileChrome`, which never reach the plugin, as the audit shows), the deprecated
  `execCommand('insertText')` that keeps the line field's own Ctrl+Z, and the leave prompt's `returnValue`.
  **Found:** `ui/sentence-case` reads Obsidian's API calls and DOM properties, not JSX text, so it can't see the
  app's labels. The rename was by hand: only "Math Settings" (the More tools item's label and tooltip) broke
  sentence case.
- `requestSave` after a line commit and at once on close; a theme change or scroll never writing. **Not run in
  Obsidian (#136):** as for #135, the build session couldn't download and run Obsidian, so the real view is
  Matheus's hand check (the issue's test-vault steps: type a line, wait, close Obsidian, reopen; open and scroll
  a sheet and see its modified time unchanged). Against the fake `obsidian` in jsdom, with the real Excalidraw
  (`plugin/test/vault.test.ts`): a line commit requests a save and the fake's 2 s debounce writes it; closing
  the tab, Obsidian's quit and Save current file write at once, an open line committed first (Save current file
  keeps it open); opening, a wheel scroll, a ctrl+wheel zoom, Excalidraw's own Dark mode key (Alt+Shift+D), a
  line opened and left unchanged, and closing request no save and write nothing. Each of three of these was
  shown to fail with the rule broken (a `save` that always writes, a reload that scrolls, no drop guard).
  **Found:** Obsidian documents neither how a `TextFileView` reacts to its file changing on disk nor whether
  its `modify` event can come before `vault.modify` resolves, so the view hears `vault.on('modify')` itself,
  also takes `setViewData(data, false)` as an outside change, and records the text it writes before the write.
  Both routes, and a real sync, are for the hand check. **Hand check (Matheus, 2026-11-14):** type, close
  and reopen; the unchanged modified time; the idle reload and the conflict copy across a split pane; and
  the round trip with the web app all passed. **Found:** in Obsidian's dark theme the Sheet panel's rows
  took Obsidian's global button style (dark, 30 px, centred), since its `button:not(.clickable-icon)`
  outweighs the app's one-class rules. Fixed by the view's CSS guard ([12a](spec-v1.md#one-source-two-builds)) and
  held by the network-blocked run. A white box near Obsidian's left sidebar after Split right, never
  reproduced outside Obsidian, was gone in Matheus's retest with the guard; the rows matched the web.
- The `equal` / `unequal` text signatures inside the hardened math.js instance, and `if()` with `rawArgs` under
  the custom `toTex`. **Passed (#140), in the app's engine with `import` disabled after them:** the
  signatures merge into math.js's own (`math.import` merges typed functions of one name), and
  `"Approved" == "Approved"` is true, `"Approved" == "approved"` false, `"10" == 10` the app's error;
  `2 == 2`, `1 m == 100 cm`, `true == true` and `[1, 2] == [1, 3]` (`[true, false]`) are unchanged
  (`evaluate.test.ts`, "leaves every other comparison as math.js's own"). `if()` with `rawArgs` runs only the
  branch taken, also per point on a list line and inside a function body, and typesets with the custom
  `toTex` as `\mathrm{if}(…)`, with no error, until #141 draws the brace. **Found:** `? :` keeps math.js's
  truthiness (`0`, `""` and `1 m` as conditions) unless its node changes; the engine replaces
  `ConditionalNode`'s `_compile` on its own instance, which math.js's custom-node guide documents, and a test
  of `0 ? 2 : 3` pins it.
- The brace in KaTeX at the sheet's size, and a three-branch nest flattening to three rows. **Passed (#141):**
  `band = if(sigma < 100 MPa, "low", sigma < 140 MPa ? "mid" : "high")` is one `cases` of three rows, which
  KaTeX renders at `strict: 'error'` (`typeset.test.ts`). In headless Chromium, the built plugin drew it as one
  brace of stacked glyphs (`⎧⎨⎩`) beside the line's name, the result cell reading `mid`, at the sheet's size;
  the quotes are KaTeX_Main's, upright. In the dark theme the brace, the quotes and `true` took the text colour
  as the rest of the math did, and with print media emulated the element drew as in the light theme.
  **Found:** math.js's own `? :` TeX nests a brace in the last branch, and sets a text as `\mathtt{"…"}` and
  `true` as four italic letters; the handler replaces all three.
- With presses from `.sheet-sidebar` skipped in `listenToCanvas` and the panel-wide prevention on `document` in
  bubble: every Format, Rules, Symbols and Constants press keeps the line open with its caret, and Radix's tabs
  still switch. Firefox and Safari, a classic scrollbar press and pen input were not probed (#117).
  **Passed (#143), in Chromium with real mouse and keys** (the dev server at 1400 × 900): with a line open at
  caret 5, a press on each of Problems, Variables, Symbols and Format switched the tab, and the line stayed
  open, focused, caret 5; a press on the panel's background kept it too, and the next key typed at the caret.
  A press in the Variables filter took focus and left the line, as section 8 says. In jsdom the contract tests
  (`src/canvas/panelPresses.excalidraw.test.tsx`) hold Radix's side against Excalidraw 0.18.1: the tab switches
  with the prevention heard above React's root, and doesn't (the control) with it in capture on the document
  or on the sidebar itself. **Found:** the plugin adds no listener to the global `document` (section 12a,
  `plugin/test/SheetView.test.ts` failed on it), so in a vault the prevention sits on the view's container,
  which holds React's root, and is heard after React there too. Firefox, Safari, a classic scrollbar and pen
  input were still not probed.
- `data-prevent-outside-click` keeping the floating panel open, since it is undocumented. **Passed (#143):** at
  1000 × 800, with the panel floating on Format and a line open, a press in the field kept the panel and the
  line; a press on a tab switched it with the line open; a press on the canvas left the line and closed the
  panel. A new element placed at x 760 opened its line on Format and was scrolled to 160–465 px, clear of the
  panel's left edge at 624. The contract test holds the mark, with an unmarked press as the control. Delete
  and R on a focused Settings `<select>`, one math element selected, left the element and the tool.
- Two taps becoming a `dblclick` on iOS and Android, Excalidraw's phone toolbar reaching Add math, and the
  bottom sheet staying above the on-screen keyboard (`visualViewport`). **Found (#147), in Chromium with
  touch, on the built plugin, as Android and as iOS (`navigator.platform`, which Excalidraw reads):** two
  taps don't become a `dblclick` first. Excalidraw's own double tap runs from a native `touchstart` on its
  canvas, so before the fix a double tap on a selected math line opened Excalidraw's text editor on the
  anchor: as iOS it added a label; as Android the browser's `dblclick` came after, the gesture found
  Excalidraw busy, and nothing opened. As iOS a tap sent no `click` at all, so a tap on another line
  didn't move the edit. With the `touchstart` taken first and a touch's click read from its release, the
  touch run passes on both (section 14). Excalidraw's phone toolbar (390 × 844) shows More tools with
  **Add math** and **Math settings**. **Still on a device:** iOS bringing up the keyboard for a line opened
  from a `touchstart`, and `visualViewport` with a real keyboard. The touch run checks the sheet and the
  suggestions against a view that shrinks, as a keyboard that resizes the page does, not against
  `visualViewport` itself.
- Whether Obsidian's review passes without a committed `main.js`, by the preview scan. **Not run from the
  build session (#149):** the preview scan runs on community.obsidian.md, behind Matheus's Obsidian account
  with GitHub connected, so it is his step, on #149's branch before submission ([Listing](spec-v1.md#listing)), and
  its result goes here. Nothing changes on a guess: `main.js` stays uncommitted, and the Release workflow
  commits it only if the scan fails for want of it alone. What the scan meets: `build` is the first of the
  scripts it looks for, and builds both homes (`tsc -b`, then `build:web` and `build:plugin`); Obsidian's
  lint passes at zero warnings over `plugin/` and `src/`, with one named exception that the scan may still
  flag, the deliberate lookbehind in `hasLookbehind` (#147); the README is users first, with Privacy and
  Support; the issue forms and `SECURITY.md` are in place. **Found:** GitHub's private vulnerability
  reporting, which `SECURITY.md` points to, was off, and the build session couldn't turn it on (the
  setting is the repository owner's): Matheus turns it on under Settings → Advanced Security before
  submitting.
- The beta through BRAT (#138, replacing M4b's #85). **`0.1.0` failed on 2026-11-14:** in Matheus's vault,
  every save while a line was open made a conflict copy, and editing the copy made a copy of it. The
  tab's own write was coming back as an outside change: the view compared the text Obsidian handed it,
  which can predate the last write or catch it half-done, and two saves could overlap. Fixed for `0.1.1`:
  saves run one at a time, and any word of a change makes the view read the file afresh once its own
  write has finished (`plugin/test/vault.test.ts`, "the tab's own writes coming back"). Not reproduced
  in real Obsidian from the build session; the `0.1.1` beta is the check. **`0.1.1` passed on 2026-11-14,**
  installed through BRAT on the work laptop and on Matheus's personal machine, each in his own vault,
  in Obsidian 1.15.0 (installer 1.12.7): a sheet opened, lines typed with autosave pauses kept their
  results, and after closing and reopening Obsidian the lines were kept, with no conflict copy. The
  plugin is the route to the work laptop that the hosted app couldn't be (#115).
- The Release workflow's permission to push the version commit and tag to `main` (#138). **Checked from the
  repository's settings as far as the build session could, on 2026-11-14:** `main` has no branch protection
  (GitHub's branch list reports it unprotected), and the workflow asks for `contents: write`, which a
  workflow in its own repository may take whatever the default token setting is. Rulesets couldn't be read
  from the build session, so the first press of the button is the full check. It fails safe: the commit and
  tag go up in one atomic push after `npm run check`, and the draft is made only once the push has landed.
  **Passed (2026-11-14):** the runs for `0.1.0` and `0.1.1` each pushed their "Release x.y.z" commit and
  tag to `main` and drafted the release with its three files. **Found:** a release made by hand with
  "Draft a new release" on the same tag carries no files, and BRAT then refuses it ("A manifest.json
  file does not exist in the latest release"); the workflow's own draft is the one to publish.
  **Found:** a push made with the workflow's own token starts no other workflow, so CI and the hosted
  deploy don't run for the release commit; the next push to `main` deploys as usual. The commit changes
  only version numbers, which the web app doesn't show.
- (M4e) The sweep test's bounds for slow scalar calls. **Found (2026-11-16, #194):** before the limit, 42 of
  the 247 functions a line can call failed the sweep on some argument list: froze, died or took over 1 s.
  The builders and the functions whose result grows are checked on the size they would build; the rest
  have the bounds listed in [spec section 14](spec-v1.md#14-engineering-constraints), each set where the
  call measured about 100 ms or less. With them the sweep's 6,669 calls take about 25 s.
- (M4e) The panel at 280 px: 28 px tabs, the Format tab's colour rows wrapping, a rule's condition
  field, and the Settings tab. **Passed, with two changes (2026-11-16, #198, in Chromium, the built
  plugin at 1280 px with the panel at 280 px and at 320 px; `scripts/panel-run.mjs` holds it in CI):** in
  every tab no control is cut by the panel's edge and nothing scrolls sideways but a text field's own
  text. The six tabs are 28.2 px at 280 px and 32 px from 320 px to 480 px, their 18 px icons whole, with
  "Keep sidebar open" and Close inside the panel. The Format tab's Text and Highlight rows wrap to two
  lines of swatches, and a rule's own rows too. The Settings tab fits, Custom's kind → unit table
  included; a unit's name longer than its `<select>` ends in the browser's ellipsis. **Changed:** a rule's
  condition field was 79 px wide at 280 px (119 px at 320 px) beside ↑ ↓ ✕, so those sit under it now,
  beside the rule’s state, and the field is 181 px at 280 px (221 px at 320 px); a long condition still scrolls inside
  it. **Changed:** a long constant's value (`3.99·10⁻¹⁰ (kg m²)/(s mol)`) scrolled inside its cell, at
  320 px too; it goes under its symbol now. Not run in Obsidian or on a device (the beta `0.3.0`).
- (M4e) A table of more than three columns in the sample, scaled with no floor. **Passed (2026-11-16,
  #199, in Chromium, the built plugin at 1280 px; `scripts/panel-run.mjs` holds it in CI):** a table of
  8 columns and 9 rows, 631 px wide at the sample's size, is drawn whole at 44% in a 320 px panel
  (279 × 82 px) and at 38% at 280 px (239 × 70 px), inside the box, with nothing cut. Its numbers are
  then about 5 px tall: the table shows which rows a rule coloured, and isn't read there. Its line,
  `table(…)` with eight arguments, is a call that can't break, so at 280 px the line scrolls sideways
  above the table. The table of 3 columns and 9 rows needs no scaling at either width (114 px). **Also
  measured:** the true-position sheet's `check` line is two rows at both widths, its result on the
  second; at 280 px its equation is 3.4 px narrower than the box's room, which is why the sample's side
  padding is 5 px and a problem's mark takes its column only when there is one. Not run in Obsidian or
  on a device (the beta `0.3.0`).
- (M4e) The savings of the plugin cuts (87 KB, about 148 KB and 109 KB), probed as separate bundles or
  read from the source. **Measured together (2026-11-16, #200 and #201, the built plugin):** `main.js`
  went from 3,594,195 to 3,380,158 bytes and `styles.css` from 663,706 to 554,953, so the plugin is
  322,790 bytes (7.6%) smaller, 4,258,307 to 3,935,517 with the manifest. Each cut, in its turn:
  Observable Plot by name 126,343 bytes of `main.js` (#200; the probe's 147,625 less what the point
  and the circle brought back), math.js's help texts 87,694 (#201, with `help` disabled; probed
  87,188) and the four KaTeX font families 108,753 of `styles.css` (#201; read as 108,753). The web
  app's entry chunk went from 2,295,927 to 2,211,210 bytes with the help texts (84,717 less); its
  Plot chunk from 297 to 170 KB (#200). `npm run check`, its five Playwright runs included, passes
  on the built plugin; the network-blocked run now also fails on a KaTeX class drawn in a family
  with no font. Not run in Obsidian or on a device (the beta `0.3.0`).
- (M4e) The typing test's time in CI with the new guide examples (59 s when measured). **Measured
  (2026-11-16, #202, with M4e's guide and both acceptance sheets):** 4,920 states, the guide's 13
  sections with examples, the pump sheet's 43 lines and the true-position sheet's 9; 70 s alone on
  one core of the build machine (4 cores), and 74 s inside `npm test` (the whole run 124 s), well
  under its 900 s limit. It stays in `npm run check`. Not timed on GitHub's runner itself.

**M5**

- Staggered side-by-side elements and the no-clean-gap fallback. **Passed (2026-11-16, #80), on boxes
  measured in Chromium** (the panel run, the built plugin, rows read from the overlay by `printRows`):
  two elements of 60 lines side by side, the second 12 units lower, rows 24.2 units tall, have no
  clean gap, and A4 portrait cuts them at the page's bottom (40 to 1,018.9). **Found:** each element's
  first row starts below its box's top, so the first build took the empty strip above the rows as a
  clean gap and broke after 12 units; a gap above the page's first box no longer counts
  ([section 11](spec-v1.md#11-print), As built). Also there: the pump sheet with its heading and
  30-row table in one element 2,262 units tall, at 0.7 scale on A4 portrait, breaks once (2 pages), in a gap
  inside the table, through no row, and the next page repeats the header; A4 landscape and Letter
  give 4, 2 and 4 pages, every break in a gap. A rectangle taller than a page is cut, and a heading
  beside the lines moves the break up to the gap between rows above it. Not run on paper: the print
  view is #81.
- The web's items, each in a real Chromium PDF. **Run (2026-11-16, #81, the print run: the built web app
  in headless Chromium 1243, Print… with the dialog stood in for by `page.pdf` at the page's own `@page`
  size, read back from the PDF):**
  - Excalidraw text in Nunito on the pump sheet's heading. **Passed:** the heading, Excalidraw text exported
    by `exportToSvg`, is in the PDF as text in Nunito (embedded as `NunitoExtraLight-Medium`, its variable
    font), not as a picture.
  - A drawing taller than a page, dark mode, and images in drawings. **Passed:** a rectangle 2,600 units
    tall beside 70 lines prints across 3 pages, the lines whole; a PNG in the drawing is the PDF's one
    image; with Excalidraw in dark mode no page or copy takes a filter and the drawings export light, so
    the pages are white with light-theme colours.
  - Taking over Ctrl+P with real keys. **Found:** Excalidraw 0.18.1 takes Ctrl+P itself inside its
    container (it stops the browser's print and shows a toast naming its command palette), so before #81
    Ctrl+P on the canvas printed nothing. The app's listener on the window, in the capture phase, runs
    first: Ctrl+P from Playwright's keyboard (Chromium's input events, not the browser's own menu) opens
    Print…, with a line open too, and Excalidraw shows no toast (`fileRoutes.excalidraw.test.tsx` holds
    both). Whether the browser's own shortcut handling sees a prevented Ctrl+P is the hand check of step 4.
  - KaTeX 0.16.47, which the repo resolves, against the 0.19.1 the PDF probe used. **Passed:** the pump
    sheet's PDF holds KaTeX's Main, Math and Size fonts, and every letter each page paints, KaTeX's
    included, is in its PDF text exactly as often: no math missing, nothing twice.
  - A hand-set Scale. **Found, with Chromium's own scale (`page.pdf`'s `scale`, the setting the dialog
    sets):** at 50 % each app page is still one sheet of paper with everything on it, the content half
    size at the top left and the footer still at the paper's foot, since a page is `100vh` tall. The
    app's breaks assume 100 %, the dialog's default. The real dialog's Scale, other systems and real
    printers stay in section 17.
  - Also found: a point's label with its halo came up twice in the PDF's text (spec, Changes since
    agreed, 2026-11-16), and the system font's figures in a chart can be private-use glyphs in the PDF's
    text, so a chart's tick numbers may not be searchable in the PDF (seen with Inter on Linux).
- In Obsidian on a computer, with a throwaway two-page frame: the system dialog honours `@page`; Obsidian's
  print styles don't reach the frame; the saved PDF's name. **Run (2026-11-16, by Matheus):** a two-page
  frame (A4 portrait, `@page { size: A4; margin: 0 }`, built in an off-screen iframe appended to the main
  document, styles through `adoptedStyleSheets`, printed with `frame.contentWindow.print()`) in Obsidian
  1.15.1 on a Windows laptop of his own (not the work laptop), through the system dialog to "Microsoft Print
  to PDF"; the PDF read back.
  - **Passed:** the dialog opened and only the frame's document was printed: nothing of Obsidian's is on the
    paper.
  - **Passed:** exactly 2 pages; one app page is one sheet of paper, and no margin was added (the pages
    reach the paper's edges on the long side).
  - **Found:** the paper is the dialog's, not `@page size`. Letter, landscape had been chosen in the dialog
    by hand, and the PDF is 792 × 612 pt: Chromium turned each A4 portrait page sideways and shrank it to
    about 94% to fit, leaving a white band on the other two sides. So the app's pages are the paper's pages
    when the paper and orientation chosen in the dialog match the sheet's Page setting; when they don't, each
    page is still whole on one sheet, rotated or scaled. Whether the dialog's untouched default follows
    `@page size` was not seen.
  - **Found:** the PDF's title, which Save As offers as the name, was the main window's title
    ("Pump-Sizing - Obsidian-Vault - Obsidian 1.15.1"), not the frame document's title (`print-probe`). So
    the name comes from the window's `document.title` while the dialog is open.
  - **Decided (Matheus, the same day):** the route stays the hidden frame and the system dialog, and before
    the dialog opens the plugin shows a notice naming the paper to choose, from the sheet's Page setting
    ([section 11](spec-v1.md#11-print), Changed on 2026-11-16). An area export as an image is a separate
    issue after 1.0.0 (#221).
  - Not checked by that probe, so still in section 17: KaTeX's fonts inside the frame, printing from a
    pop-out window, the work laptop.

**0.5.0**

- A rename's one write over several anchors when one of them has a nudge or a Link edit pending: whether
  that change is recorded first as its own step and the rename stays one step. **Passed (#261):** against
  Excalidraw 0.18.1 in `mathAnchor.excalidraw.test.tsx`, a write of two of three anchors (`writeAnchorSources`)
  after one of them was nudged took two Ctrl+Z: the first put both anchors' lines back and left the nudge, the
  second took the nudge back, and redo mirrored both. The same with an uncaptured Link on one of them.
  - With both written anchors nudged together, each nudge is its own step before the rename's: three Ctrl+Z,
    the lines first, then one anchor back, then the other.
  - An anchor nudged with them that the rename doesn't write stays moved and no undo reaches it, as for a line
    commit ([section 6](spec-v1.md#6-undo), A nudge of several elements can split).
  - In Chromium with real keys (the panel run, the built plugin): the pump sheet's first element selected with
    a click, moved 1 px with →, then `rho` renamed to `rho_w` from its row. One Ctrl+Z put the eight lines
    back in their five elements with the element still 1 px right; the next moved it back.
- The cost of "changes a result" on the pump sheet: the engine run twice at each key in the form's field.
  **Measured (#261)** in headless Chromium on the pump sheet in six elements (the panel run, the built plugin,
  keys 120 ms apart): one check, `planRename` with its two engine runs, was one task of 64 to 105 ms over two
  runs. That is
  felt if it stands between a key and its letter, so the check waits: the form's check is a deferred render
  ([section 14](spec-v1.md#14-engineering-constraints), 0.5.0), and each key reached its paint in 32 ms or
  less, with the check in a task of its own after it. No timer was needed: a run of keys faster than the check
  is checked once, for the text as it stands. The run reports both numbers each time and fails on neither,
  since a shared CI machine's times aren't the user's. The first run's results weren't passed in to halve it,
  as [#279](https://github.com/matheus-sancha/excalimathpad/pull/279) suggested: it isn't needed while the key
  doesn't wait for the check.
- The offer's card on a narrow editor and beside an element at the window's right edge. **Passed (#262)**
  in headless Chromium (the panel run, the built plugin, the pump sheet in six elements, `rho` changed to
  `rho_w` in its line):
  - At 1280 px with the panel docked, the view puts the first element's right side under the panel, so the
    card has no room to its right: it is drawn under its line, inside the visible area and short of the panel.
    Left with ↓, it first covered the next line, the one being typed; so a card that would cover the open line
    goes under it ([section 4](spec-v1.md#renaming-a-name), As built), and the run checks it is clear of it.
  - On a 640 px editor (the panel closed) the card is under its line, its buttons whole, inside the editor.
  - On a 2560 px window there is room: the card is beside the line, 8 px right of its element, at its row.
  - The element on the pump sheet is about 610 px wide (its comment line), so on 1920 px there is no room either.
- Under Português: every place a test or a run finds Excalidraw's DOM by its English text; whether Excalidraw
  redraws in the new language at once with a line open, or only after the menu closes; the plugin's `main.js`
  with `pt-BR` in it, against its budget. **Measured (#263)** on Excalidraw 0.18.1:
  - The app's own code and CSS find Excalidraw's DOM only by class, order and `data-testid`: nothing by its
    English text. The tests that do (`findByTitle('More tools')`, a `Close` button, the labels of the plugin's
    hidden items) run in English and check Excalidraw, not the app. Under Português the network-blocked run
    (the built plugin) still finds More tools' Math heading and two items, the image tool (the vault's picker,
    no system chooser), Web Embed, the Generate heading and Copy to clipboard as SVG hidden, the reduced
    properties panel (only Opacidade, Camadas and Ações) and the app's canvas hint, in English.
  - A line can't be open while a language is chosen: ☰ is a press, which leaves the line first. Excalidraw
    redraws at once, with ☰ still open (the panel run on the web, and in jsdom). A `langCode` change doesn't
    remount the editor: Excalidraw shows its loading screen only on its first mount, so the scene, the
    selection and the panel stay as they are.
  - Excalidraw keeps one language for every editor in the window and switches it only once the texts have
    loaded. A second sheet tab given the new `langCode` in the same render kept its toolbar in the old language,
    since Excalidraw draws its UI again only on a change of its own props or state. So each canvas follows the
    language Excalidraw shows (`useI18n`), and every open tab changes with a choice (`plugin/test/tab.test.ts`,
    with the control).
  - The plugin's `main.js` with `pt-BR` kept: 3,447,773 bytes, 23,822 more than without it, under its budget
    of 3,574,000, so the budget isn't raised. On the web `pt-BR` is its own 22 kB chunk, fetched from the app's
    address when first chosen.
  - Excalidraw also writes the language into the window's `<html lang>` (and `dir`), as it already wrote `en`
    at every mount; in Obsidian that is Obsidian's own page.

**0.6.0**

- How many Portuguese messages reach the on-sheet error's cap (about 320 px) that the English
  didn't. **Measured (#291)** in headless Chromium, in the overlay's own CSS for an error cell
  (`MathOverlay.css`: 16 px monospace, `max-width: 320px`): one example of each engine code,
  section 13's own where it gives one (three for `no root found`, two each for the units of the
  two sides and `no root near`), and the 21 math.js patterns from the engine, 100 messages, each
  worded by both tables. The English reaches the cap on 66 of them and the Português on 79: **13
  more**, each by one to 18 characters: `h precisa de 2 argumentos, recebeu 1`, `em k(1 s): As
  unidades não correspondem`, `regras precisam de uma linha de cálculo`, `não é possível comparar
  texto com um número`, `Configuração de gráfico desconhecida xyz`, `x log precisa de valores
  acima de 0`, `mark 2 s: um valor da grandeza de x`, and six of math.js's (`Parêntese ) esperado
  (caractere 11)`, `Fim do texto " esperado (caractere 9)`, `Operador inesperado ] (caractere 7)`,
  `Parte inesperada "3" (caractere 7)`, `Não é possível converter "x" em número`, `A matriz deve
  ser quadrada (tamanho: [2])`). The whole text still shows on hover and in Problems. The cap
  stays; the number is for Matheus to judge.
- That each math.js message of section 13's known list is math.js 15.2's exact text, and the
  final list. **Passed (#291):** read from the engine running a line for each (the inventory's
  probe and more), not from the package's source alone: 21 patterns, the inventory's ten and the
  Math guide's Shows cells (`Units do not match`) among them. The probe changed two of section
  13's first rows: `Matrix must be square` ends in `(size: [2])`, and `Too few arguments` holds
  `expected:` and `index:`, both worded. Each has a test in `src/text/mathjs.ptBR.test.ts`
  against the text math.js throws, and another checks a text outside the list passes through.
  The list is [section 13](spec-v1.md#13-messages)'s table.
- The time the Português passes of the panel and touch runs add to `npm run check`. **Measured (#293)** in
  headless Chromium on the built plugin, each pass timed by its run: the panel run's 280 px panel in Português
  took 6.9 s, and the touch run's three phone passes (Português at 360 and 320 px, English at 320 px) 6.1 to
  6.3 s each, about 19 s. Together about 26 s added to a check of about 25 minutes. Each run prints its passes'
  times at its end.
- `main.js`'s size with the Portuguese table and guide, against its budget. **Measured (#296)**
  on the built plugin: the Portuguese text table was already in it (#290 to #295); the
  Portuguese Math guide adds 94,423 bytes, from 3,595,390 to 3,689,813, over the 3,600,000 budget.
  `BUDGET` is raised to 3,695,000, the next 5,000 above, said so beside the number in
  `scripts/audit-plugin.mjs`. The 5,000,000 cap holds.
- In Obsidian, by hand: the language is still chosen after a restart, on the work laptop and
  one phone (a 0.5.0 item). **Passed (Matheus, 2026-11-29)**, on `0.6.0`'s draft checklist:
  Português chosen, Obsidian restarted, still chosen, on the work laptop and on a phone.
- The hand check in Português (#296), in both homes. **Passed (Matheus, 2026-11-29)** on
  `0.6.0`, nothing found: each screen with Português chosen, in the web app and in Obsidian
  (☰ and Guia de cálculo, which opens in Português and changes with a choice made while it is
  open; More tools; every Sheet panel tab; a card; print), and in Obsidian the command palette,
  the ribbon's tooltip and the folder item after a language change and a restart. The draft's
  checklist passed with it, and the device checklist passed on an iPhone (iOS 27) and an iPad
  (iPadOS 27.2), with the work laptop on Windows 11; no Android phone or tablet was checked for
  `0.6.0`. Whether reloading the plugin alone is enough wasn't tried, so it stays in section 17.
- The plugin's start-up time in Obsidian, on the work laptop and one phone (an M4e item).
  **Read (Matheus, 2026-11-29)** on `0.6.0`, in Obsidian's startup-time view: under 150 ms on
  both, so loading the app only when the first sheet opens isn't needed yet. The exact figures
  weren't kept; from `0.7.0` each beta's release notes carry its own.

**0.7.0**

- Whether Playwright's own answer to a route can arrive in pieces in the pinned version.
  **No (#312):** Playwright 1.63's `route.fulfill` takes its body whole, so Chromium gets an
  answer in one piece. The assistant run proves Stop twice: with the typed address against the
  local server, which writes the answer a piece every 400 ms, Stop pressed once the first piece
  shows, and the server sees the connection closed before its end; and with the built-in, the
  answer held by the stand-in, where Chromium reports the request aborted
  (`net::ERR_ABORTED`). Stop ending a request inside Obsidian stays a line of the release
  checklist.
- The time the seventh run adds to `npm run check`. **Measured (#312)** in headless Chromium
  on the built plugin and the built web app: 37.6 s for its four passes (each 8 to 11 s), the
  plugin's network-blocked run's new step a fraction of a second more.

**0.9.0**

- The second slice's column: several elements written in one step ending one under another
  with no overlap, no second undo step and no visible jump, when heights are known only after
  layout. **Passed (2026-11-30, #319), in Chromium:** five elements inserted below a sheet in
  one captured write, each at an estimated height, then stacked by the overlay's size write
  (`NEVER`) measured before the paint. Sampled after every paint: no frame with an overlap, and
  the gaps 24 units; one Ctrl+Z removed all five and one redo brought them back stacked. One
  thing moved: a KaTeX face first used by the new lines (`KaTeX_Main` italic) arrived a frame
  after the first layout, each element shrank about 0.8 px a line, and the ones below moved up
  by up to 11 px a frame later. With KaTeX's twelve faces loaded before the write (`mathReady`,
  at most a second) nothing moved in about 140 frames. The assistant run holds it in both homes
  with a five-element proposal, where the build reads new elements.
- The second slice's 40,000 bytes: an estimate. **Measured (2026-12-01, #322):** with both
  parts on and the Math guide's part on proposals, `main.js` is 4,259,653 bytes, 34,865 more
  than `0.8.1`'s 4,224,788: 23,106 for the code and its words (#317 to #321) and 11,759 for the
  guide's 17 lines in two languages, carried three times.
- The third slice's 30,000 bytes: an estimate, raised from 15,000 once #328 had used 15,133.
  **Measured (2026-12-02, #330):** with the switch on and the Math guide's part on attachments,
  `main.js` is 4,284,868 bytes, 25,215 more than `0.9.0`'s 4,259,653: 15,440 for the code and
  its words (#326 to #329) and 9,775 for the guide's 19 lines in two languages, carried three
  times.
- Google's PDF as an `image_url` part: seen to work on 2026-11-22 on two models, and in no
  reference of Google's. **Seen again (2026-12-02, `0.10.0`'s hand check, Matheus, on a
  Windows 11 PC, in the test vault, in the web app and in an Obsidian pop-out window):** a PDF
  attached under Google Gemini went and was read. Still in no reference of Google's, so the
  release checklist keeps trying it at each release that changes attachments (section 12a).
- Anthropic's `image` and `document` blocks: from documentation until then (#327 read the
  vision and PDF pages again on 2026-12-01). **Seen (2026-12-02, the same hand check):** a
  picture by the paperclip, a paste and a drop, and a PDF, each sent with a real key and read.
  OpenAI's and OpenRouter's `file` part stays in section 17.
- Whether a model writes where a value came from (#328). **Seen (2026-12-02, the same hand
  check, with Anthropic and with Google Gemini):** asked to Turn this into a sheet, it drafted a
  proposal whose inputs carried notes saying where each was read, under the card's sentence. One
  request per provider and home, the models not noted: a first look, not a rate. Whether it marks
  an unclear value as assumed and keeps the file's result in a note stays in section 17.
- Whether a model keeps to `Change [E1:4]:` with a label from the listing. The prototype's 28
  runs tried `Title:` blocks only. **Seen (2026-12-01, `0.9.0`'s hand check, Matheus, with
  Anthropic, in the test vault and in the web app):** asked to fix a line, it wrote a change the
  card fitted and offered Apply on, so its label was one from that Send's listing; Apply, Ctrl+Z
  and a hand edit behaved as section 8 says. One request in each home: a first look, not a rate.
  Whether it writes the whole line again stays in section 17.

**0.10.0**

- The third slice in Obsidian, with the sheet's tab in a pop-out window: the paperclip's dialog,
  a drop on the tab and a paste in the field; and a dialog closed with nothing chosen and a paste
  of a file copied in Explorer. Only the main window had been run there, and in Chromium with a
  mock. **Passed (2026-12-01, #326, Matheus, on the Windows PC, in Obsidian, on a plugin build of
  the branch with the switch on):** in a pop-out, the paperclip, a drop and Ctrl+V each attached
  a chip (a pasted picture as "Pasted picture", with its thumbnail drawn); the dialog closed with
  nothing chosen did nothing and showed no error; a picture file copied in Explorer and pasted in
  the field attached as a chip. Its Sends carried no file, as #326 builds none (#327 does). A
  file dragged from Obsidian's own file list stays in section 17.

**Symbols release**

- `symbols L in in`: an inch unit after `in`, read as `splitDisplayUnit` reads `in in^2`.
  **Passed (2026-12-05, #401, in `evaluateSheet`):** each name's part of the line goes through
  `splitDisplayUnit`, so `symbols L in in, S in in^2` declares L a length in inches and S an area
  in square inches; `y = 4 L / 2` shows its formula in `m`, and `L = 3 ft` below is silent.
- The bridge on the app's own reading of a line: formats, app units, `in` clauses, value lines,
  and a formula mixed with a value. **Passed (2026-12-03, #399, in `evaluateSheet` and in the
  real plugin build with the switch on, in headless Chromium against the fake `obsidian`):** the
  bridge gets the line after the app has read it, so a format (`@bold`) and a note (`# a note`)
  never reach it, and `r = 4 F / 2` gives `2 F`. A value line (`k = 2 kN`) stays its name:
  `T = k F / A` gives `4 F k / (π d_o²)`, with `F` before `k` because `F` is declared first. An app
  unit stays as typed (`q = 3 rpm A` gives `3 π rpm d_o² / 4`, the unit after `π`). `sigma = F / A
  in MPa` combines as without its clause, which waits for units (#401). Once `F` and `d_o` have
  values, `sigma_num = sigma in MPa` is 31.83 MPa and `T_num = T` is 6.366·10¹⁰ kg²/s⁴.
- The stubbed `nerdamer/core` inside the real plugin build. **Passed (2026-12-03, #399):** with
  `buildFunction` stubbed (`esbuild.plugin.mjs`), `main.js` holds no `new Function` and the audit
  passes, with the switch on and off. nerdamer is in the bundle either way, since the engine makes
  its bridge at load: `main.js` went from 4,281,930 to 4,702,266 bytes (420,336, against 401,535
  measured on its own), and `BUDGET` took an interim step to 4,705,000. In Chromium the real build
  combined every formula above with no page error.
- A symbols line's grey math in a comment line's slot, on screen. **Passed (2026-12-03, #399, in
  the real plugin build in headless Chromium):** `symbols F, d_o` drew in `--math-quiet`
  (`#868e96`) across `grid-column: 2 / -1`, as KaTeX, its names italic and the keyword upright,
  with no result cell. In print it stays in section 17.
- A symbols line's grey math in a comment line's slot, in print. **Passed (2026-12-06, #404, the
  print run in headless Chromium, both builds made with `EXCALIMATHPAD_SYMBOLS=on`):** `symbols N
  in kN, a in mm, …` printed across its row as KaTeX, in grey, its text in the PDF once. On the
  same page a formula 449 px wide in its result cell printed on its own row, its twelve-term
  numerator on four lines 279 px wide under one bar, with `mm` after it, the page at 100%.
- Suggestions that close after a comma on a symbols line don't misfire inside its trailing
  `# note`. **Passed (2026-12-05, #403, in `suggest.test.ts`):** the list stays closed on a
  symbols line's names, after the keyword and after each comma, and opens for units after `in`.
  Past the `#` the note's own rule holds, as on any line: no list, whatever commas the note
  holds (`symbols F, d # force, then si` offers nothing, as `x = 1 # axial, si` doesn't). Matheus
  chose that reading of "not inside a trailing `# note`" over a list in the note, which would
  have been the one comment with a list (section 4, While editing a line).
- nerdamer's maintenance, checked again when the release is built. **Checked (2026-12-10, #409):**
  2.1.0 (2026-11-20) is still npm's `latest`, with no release since; the repository has 25 open
  issues, one more than on 2026-11-25. The one opened since 2.1.0 (#700, 2026-12-04) says a
  comparison with a free variable becomes `0` at parse time, so `evaluate()` and `buildFunction`
  go wrong. The bridge refuses a comparison before nerdamer sees it and calls neither, so it
  doesn't reach a formula result. None of the open issues names a hang or a security fault. The
  commit list couldn't be read from this session (GitHub refuses it to automated readers), so the
  one-committer count is as on 2026-11-25. The pin stays at 2.1.0.
- A build before `0.11.0` opening and saving a sheet with a symbols line keeps every line's text.
  **Passed (2026-12-12, #409, the `0.10.0` tag's web build in headless Chromium):** a sheet of
  `symbols F in kN, d in mm # axial load`, `A = pi * d^2 / 4`, `sigma = F / A in MPa`,
  `F_1 = 10 kN` and `x = 2 * F_1` opened, and Ctrl+S wrote all five lines back byte for byte, at
  format 3. The symbols line and `A` showed as errors and the plain lines kept their values. A
  declared name that is also a unit is read as that unit there: `sigma` showed `F / A` (farads)
  rather than an error, as section 9a, Files and older builds, now says.
- nerdamer's plain parse on a phone. **Passed (2026-12-12, #409, by Matheus on `0.11.0`):**
  "symbols are working". The device and the inputs tried weren't recorded.

**The Excalidraw upgrade**

- Whether CodeMirror and Mermaid to Excalidraw 3.6.0 can be trimmed from the plugin, and the two
  sizes afterwards. **Passed (2026-11-21, #269, read from esbuild's own account of the bundle
  and run in headless Chromium against the fake `obsidian`):** Mermaid to Excalidraw 3.6.0 was
  already stubbed whole, as 2.2.2 was, and adds no byte. CodeMirror (295,879 bytes with its
  Lezer and style modules) is imported by one file of Excalidraw's, the code editor of the
  Mermaid dialog's tab, which the plugin can't open; stubbed, it takes with it the one
  `<style>` made at run time. `main.js` is 3,904,270 bytes (4,207,228 before, 3,404,028 on
  0.18.1) and `styles.css` 605,789 (555,370 on 0.18.1). The rest of the growth is Excalidraw's
  own code: 964,776 bytes in one package on 0.18.1, 1,457,888 in four on the canary
  (`excalidraw`, `element`, `common`, `math`). The
  fonts are the same 21 inlined and 209 `local:` paths. **Found:** the canary's storage code
  sits in `@excalidraw/common`, outside the path the build rewrote, which is why three uses of
  `localStorage` came through; and a pasted Mermaid text still lands as text, with
  Excalidraw's own warning in the console.
- Why the 15 undo tests fail, beyond their messages, and whether a nudge and the next line can
  still be two steps. **Found (#267):** 0.18.1's `updateScene` swapped an anchor whose `version`
  was ahead of its last captured copy for that copy, and the write parked `version` at 0 to use
  that; the canary's store compares `versionNonce` instead, so that route left an extra undo entry
  on every plain line commit. The write now captures the anchor first with only `version` raised,
  a step only when something was pending, and a chosen width is written with no capture of its
  own. A nudge and the next line are still two steps. With real keys in Chromium the same sequence
  gave the same states step by step on 0.4.1 and on the canary; Ctrl+Y redoes on every system
  there ([section 14](spec-v1.md#14-engineering-constraints), Scene writes).
- Every way the app writes the scene or the sheet's settings, each tried in View mode.
  **Built (2026-11-29, #272):** the list is in section 14 (The Excalidraw upgrade, View
  mode). Beyond the spec's Add math, rename and Settings it found a double-click on a locked
  element, the Format tab's Edit, an insert with no line open, a unit slot, a plot's ⚙ and
  the vault's image key 9; each is stopped and in section 8 now. In Chromium, M and a click
  placed nothing in View mode and placed after Alt+R; in jsdom the Settings tab's controls
  are disabled and the panel shows its notice.
- Where Tool lock and Canvas & Shape properties keep their state, and whether each of the
  nine preferences can be given to Excalidraw at start. **Read (2026-11-29, #272, from the
  pinned package and run in jsdom):** Tool lock is `activeTool.locked` and Canvas & Shape
  properties `stats.open`; all nine given as initial app state are what the canvas starts
  with. In Chromium, Minimap and Snap to objects set from the menu were in `data.json` and
  the minimap was back after a restart.
- Whether the canary converts a shape by a route other than Tab (a menu item, a command, a
  paste of a converted element). **Read (2026-11-29, #271, from the pinned package's code):**
  the shape switch is one action, `toggleShapeSwitch`, reached by Tab or Shift+Tab with the
  canvas focused and from the command palette's Switch shape; its buttons convert only once
  it is open. Excalidraw renders the command palette only when the host does, and the app
  doesn't, so in the app Tab and Shift+Tab are the only routes, and the app takes both with
  math in the selection. A rectangle converts only to a diamond or an ellipse. A file or a
  paste can still bring one in: the restore puts it back, tested for both shapes in jsdom
  and Tab twice in Chromium, in the follow run.

**Formula library** (`0.12.0`, spec section 8a; on the map [#370](https://github.com/matheus-sancha/excalimathpad/issues/370))

- Inferred inputs on an own entry whose input is computed from a constant (`A_s = pi * 0.01 m^2`).
  **Built (2026-12-13, [#387](https://github.com/matheus-sancha/excalimathpad/issues/387)):** an input, as
  the spec says: `pi` is a built-in, not a name the block assigns, so the line is an input and its value
  opens for editing. A line that calls a function the block defines (`y = f(3)`) is a result.
  `formulaInsert.test.ts` holds both.
- The figures' size: about 2 kB each, 80 to 100 kB for the set, estimated. **Measured (2026-12-14,
  [#394](https://github.com/matheus-sancha/excalimathpad/issues/394)):** 64,390 bytes for the 42 SVGs,
  838 to 2,845 bytes each, in `src/figures/`. The whole library added 182,159 bytes to `main.js`.
- Eight tab icons at 280 px (21.1 px each), measured on the prototype. **Held in the built panel
  (2026-12-14, [#394](https://github.com/matheus-sancha/excalimathpad/issues/394)):** the panel run
  (`scripts/panel-run.mjs`) with the library built in checks eight tabs at 26.2 px at 320 px and
  21.1 px at 280 px in the plugin, and passed.
- Every cited chapter, section and equation number. The sources research opened no book; the book
  check covers each one. **Passed (2026-12-15, [#392](https://github.com/matheus-sancha/excalimathpad/issues/392)):**
  Matheus checked all 42 entries and their figures against the cited editions, by hand, before `0.12.0`.

**M6** (`0.13.0`, spec section 12)

- The service worker precaching the lazy plot and KaTeX chunks. **Passed (2026-12-20,
  [#431](https://github.com/matheus-sancha/excalimathpad/issues/431)):** in headless Chromium the
  offline run (`scripts/offline-run.mjs`, part of `npm run check`) finds every precacheable file of
  `dist/` in the cache after the first launch (191, the 3.66 MB entry chunk included, Xiaolai left
  out), then, with the network off, reloads the app and draws the pump sheet's KaTeX and its plot,
  with nothing reaching the server.
- Installing, the Windows "Open with" association, and saving back to an opened file. **Passed
  (2026-12-20, [#434](https://github.com/matheus-sancha/excalimathpad/issues/434)):** by hand on Windows,
  Matheus installed the web app, opened a `.excalimathpad` with Open with, saved it back to the same
  file, and used the app offline, before publishing `0.13.0`.

**Export** (`0.14.0`, spec section 11a; on the map [#477](https://github.com/matheus-sancha/excalimathpad/issues/477))

- Which route draws a sheet's math and drawings into one PNG offline, within the bundle audit and about
  0.2 MB. **Measured (2026-12-04, [#478](https://github.com/matheus-sancha/excalimathpad/issues/478),
  [the research](research/export-png-route.md)):** no library. `exportScene({ type: 'canvas' })` draws
  the drawings, and the print view's math copies are drawn over them from a `data:`-URL SVG
  `foreignObject` with KaTeX's faces inlined, at 2×. In the built plugin with the network blocked, in
  Chromium 158 and Playwright's WebKit 26.6, 0 of about 5,200 inked 8×8 blocks differed from the
  engine's own paint (about 1,000 with KaTeX's faces removed); the core is 1,619 bytes minified; no
  request and no `<style>` or `<link>` added. A `blob:` URL taints the canvas in Chromium.
  html-to-image (13,175 bytes) took 8.9 s, made a `<style>` and failed in WebKit.
- Whether that route holds in the built plugin, offline, on a computer and a phone (the go or no-go for
  `0.14.0`). **Passed (2026-12-05, [#479](https://github.com/matheus-sancha/excalimathpad/issues/479),
  [the probe](research/export-png-probe.md)):** on an iPhone (iOS 27) and an iPad in airplane mode, the
  `plain` variant (SVG at 1×, `drawImage` at the scale) placed every fraction, root, brace, table row,
  plot, point and circle, the 50% element and the rotated one, in KaTeX's fonts; `zoom` was the same and
  drawing twice was byte-identical, so WebKit's `foreignObject` bug and late fonts didn't show. The
  whole test sheet (3,221 × 2,772 units) drew at 1.371 under 4096² in 0.24 to 0.36 s on the iPhone,
  0.43 s in desktop Chromium. Copy (`ClipboardItem` with the PNG as a promise, inside the tap) pasted
  into Notes; Photos has no paste. `vault.adapter.writeBinary` wrote the PNG beside the sheet. The
  probe build was 6,606 bytes over its commit's `main.js`.
- In Obsidian itself on the work laptop, the picture, Copy, and Copy from a real pop-out window; on
  the iPhone, a selection, and `vault.createBinary` with `getAvailablePathForAttachment` writing to
  the attachment folder. **Passed (2026-12-23,
  [#491](https://github.com/matheus-sancha/excalimathpad/issues/491)):** by hand, Matheus ran
  `0.14.0`'s Export checks in the web app and in Obsidian on the laptop and the iPhone, the picture
  in airplane mode included, and all worked.

**The chat on a phone and a tablet** (`0.15.0`, spec section 8; on the map [#532](https://github.com/matheus-sancha/excalimathpad/issues/532))

- Whether the plugin's requests, the key's store, the keyboard rule and a camera photo hold in
  Obsidian's mobile app (the go or no-go for `0.15.0`). **Passed (2026-12-25,
  [#537](https://github.com/matheus-sancha/excalimathpad/issues/537),
  [what it found](research/phone-chat-device-check.md)):** measured on an iPad with a throwaway
  plugin; the iPhone's run, and the iPad's restart and backgrounding, by Matheus's word.
- The built chat on the iPhone and the iPad with a real key: `0.15.0`'s phone chat check, word for
  word in spec section 12a (Releases). **Passed (2026-12-26,
  [#555](https://github.com/matheus-sancha/excalimathpad/issues/555)):** by Matheus's word ("Checks
  went fine!"), with no notes per device or per step. What it doesn't show stays in section 17.
- With it, the three questions the device check left: a Send with a real key to each other provider
  in use (OpenAI, Google Gemini, OpenRouter); a photo stored sideways, read upright by the model from
  its EXIF tag; and a loopback `http://localhost` address on iOS. **Passed (2026-12-26,
  [#555](https://github.com/matheus-sancha/excalimathpad/issues/555)):** by Matheus's word, all three
  together, with no note of which providers or which model on the device. So a photo is still never
  turned. OpenAI's refusal of a wrong key can't be read there, as on a computer.

**The newer Excalidraw, the style panel buttons and the opening page** (`0.16.0`, spec section 8)

- In Obsidian itself: `0.16.0`'s hand check, the release checklist's Excalidraw line
  ([section 12a](spec-v1.md#releases)) and the palette, Duplicate and Delete buttons. **Passed
  (2026-12-26):** by Matheus's word, all of it, on the work laptop, the iPhone (iOS 27.4) and the iPad
  (iPadOS 27.2), with no notes per step. Android wasn't tried, and the Math assistant's chat was
  last checked by hand on `0.15.0`.

## 18. Decision index

| Ticket | Fed sections |
|---|---|
| [What is the pipe-flow acceptance sheet, line by line?](https://github.com/matheus-sancha/excalimathpad/issues/9) | 15, acceptance file |
| [Does Excalidraw's undo history record customData edits made through updateScene?](https://github.com/matheus-sancha/excalimathpad/issues/10) | 6, 7, 14, 17 |
| [What is one undo step for a math edit?](https://github.com/matheus-sancha/excalimathpad/issues/11) | 2, 6, 14 |
| [What is the v1 sheet file, and when does it save?](https://github.com/matheus-sancha/excalimathpad/issues/12) | 2, 7, 12, 13, 14 |
| [Can math.js and KaTeX typeset sheet lines with units and engineering names?](https://github.com/matheus-sancha/excalimathpad/issues/13) | 4, 14 |
| [How does a math element look typeset, and how does it switch to editing?](https://github.com/matheus-sancha/excalimathpad/issues/14) | 2, 4 |
| [How do Mathcad's unit placeholder and unit systems work, and what can math.js reproduce?](https://github.com/matheus-sancha/excalimathpad/issues/15) | 3, 5, 14 |
| [How do you set a result's display unit and the sheet's default?](https://github.com/matheus-sancha/excalimathpad/issues/16) | 2, 3, 5, 7 |
| [What is the v1 app chrome: Add math, top bar and side panel?](https://github.com/matheus-sancha/excalimathpad/issues/17) | 2, 4, 6, 8, 14 |
| [Which client-side libraries can solve an equation and plot with math.js units?](https://github.com/matheus-sancha/excalimathpad/issues/18) | 9, 10, 12, 14 |
| [How is a solve block written and shown on the sheet?](https://github.com/matheus-sancha/excalimathpad/issues/19) | 2, 3, 4, 9, 13 |
| [How are ranges written, and how do their tables show?](https://github.com/matheus-sancha/excalimathpad/issues/20) | 2, 3, 8, 10, 13, 14 |
| [How does print / PDF turn the canvas into pages?](https://github.com/matheus-sancha/excalimathpad/issues/21) | 2, 7, 11 |
| [What does it take to ship the build as an offline PWA?](https://github.com/matheus-sancha/excalimathpad/issues/22) | 12, 14, 17 |
| [Can a sheet define its own units, such as cP?](https://github.com/matheus-sancha/excalimathpad/issues/24) | 5, 14 |
| [How does a user function show on the sheet and in the variables list?](https://github.com/matheus-sancha/excalimathpad/issues/27) | 2, 3, 4, 5, 8, 13, 14 |
| [Can a math element take double-click and Enter while Excalidraw keeps click and drag?](https://github.com/matheus-sancha/excalimathpad/issues/28) | 4, 6, 8, 14, 17 |
| [Does a math element's anchor size itself to its content?](https://github.com/matheus-sancha/excalimathpad/issues/29) | 2, 4, 6, 14, 17 |
| [How does a result's number read: digits, scientific notation, separators?](https://github.com/matheus-sancha/excalimathpad/issues/30) | 2, 4, 5, 7, 14 |
| [How is a plot written and shown on the sheet?](https://github.com/matheus-sancha/excalimathpad/issues/31) | 2, 3, 10, 13, 17 |
| [What should a selected math element show: Excalidraw's properties panel and hint?](https://github.com/matheus-sancha/excalimathpad/issues/32) | 2, 4, 11, 14, 17 |
| [Does the print view come out right as a real Chromium PDF?](https://github.com/matheus-sancha/excalimathpad/issues/34) | 8, 11, 14, 17 |
| [Can a sheet have prose or comments next to math in v1?](https://github.com/matheus-sancha/excalimathpad/issues/36) | 2, 3, 4, 11, 14, acceptance file |
| [What are v1's build milestones, and what does the finish line become?](https://github.com/matheus-sancha/excalimathpad/issues/37) | 16 |
| [What does docs/spec-v1.md contain, and how does it relate to CONTEXT.md and the ADRs?](https://github.com/matheus-sancha/excalimathpad/issues/38) | 1, 3, 11, 13, this structure, ADR amendments, acceptance file |
| [Warn when a variable name shadows a unit](https://github.com/matheus-sancha/excalimathpad/issues/7) (open, joins M2) | 5, 13 |
| [Spec for Excalimathpad v1](https://github.com/matheus-sancha/excalimathpad/pull/39) (the review, this PR) | 1, 3, 4, 7, 8, 11, 13, acceptance file |
| [How can every root of one equation in one unknown be found without a guess?](https://github.com/matheus-sancha/excalimathpad/issues/91) | 9, 14 |
| [How is an all-roots solve written, shown and indexed?](https://github.com/matheus-sancha/excalimathpad/issues/92) | 1, 2, 3, 4, 9, 10, 13, acceptance file |
| [What are the text colours: the sheet's result colour and a line's own?](https://github.com/matheus-sancha/excalimathpad/issues/93) | 2, 3, 4, 5, 7, 8, 11 |
| [How is a conditional format written on a line, with several rules?](https://github.com/matheus-sancha/excalimathpad/issues/94) | 2, 3, 4, 10, 13, 14 |
| [How is a title's format stored and set?](https://github.com/matheus-sancha/excalimathpad/issues/95) | 2, 4, 6, 7 |
| [Can the user set a math element's width, with comments wrapping to it?](https://github.com/matheus-sancha/excalimathpad/issues/100) | 2, 4, 6, 7, 14, 17 |
| [What does milestone M4c hold in the spec, and in what issue order?](https://github.com/matheus-sancha/excalimathpad/issues/97) | 16, 17, ADR amendments |
| [What does the work laptop block, and can it run an Obsidian community plugin?](https://github.com/matheus-sancha/excalimathpad/issues/115) | 1, 12, 12a |
| [What does an Obsidian community plugin need to open .excalimathpad files in its own view?](https://github.com/matheus-sancha/excalimathpad/issues/116) | 7, 12a, 14, 17 |
| [Can a control in the Sheet panel act on the open line without the line edit leaving?](https://github.com/matheus-sancha/excalimathpad/issues/117) | 8, 14, 17 |
| [When does a warning's ⚠ show, and what counts as editing a math element?](https://github.com/matheus-sancha/excalimathpad/issues/118) | 2, 4, 8 |
| [How does a comment line carry bold, underline, size and colour?](https://github.com/matheus-sancha/excalimathpad/issues/119) | 2, 3, 4, ADR 0005 |
| [What does the cheat sheet cover, and where does Help open it?](https://github.com/matheus-sancha/excalimathpad/issues/120) | 1, 2, 8 |
| [How does the Format tab replace the line's and the title's floating bars?](https://github.com/matheus-sancha/excalimathpad/issues/121) | 2, 4, 6, 8, 14 |
| [What does the Symbols tab hold, and what does each symbol insert?](https://github.com/matheus-sancha/excalimathpad/issues/122) | 1, 2, 4, 6, 8 |
| [How does the Format tab list and edit a line's conditional rules?](https://github.com/matheus-sancha/excalimathpad/issues/123) | 1, 2, 3, 4, 14, ADR 0005 |
| [How do save, open, the clean mark and recovery work for a sheet in a vault?](https://github.com/matheus-sancha/excalimathpad/issues/124) | 1, 2, 7, 13, ADR 0004 |
| [What must the plugin do so that all of a user's data stays protected?](https://github.com/matheus-sancha/excalimathpad/issues/126) | 1, 2, 12a |
| [How does a sheet work on a phone and a tablet in Obsidian?](https://github.com/matheus-sancha/excalimathpad/issues/127) | 1, 4, 8, 12a, 13, 17 |
| [How does one source build the web app and the plugin, and how is a version released?](https://github.com/matheus-sancha/excalimathpad/issues/128) | 12, 12a, 14, ADR 0006 |
| [Which of the app's chrome and keys remain inside an Obsidian tab?](https://github.com/matheus-sancha/excalimathpad/issues/129) | 2, 8, 11, 14 |
| [What does the community plugin listing need: id, name, description and review?](https://github.com/matheus-sancha/excalimathpad/issues/130) | 1, 8, 12a |
| [How do Mathcad and its peers write programs in a sheet, and which of it can math.js already run?](https://github.com/matheus-sancha/excalimathpad/issues/131) | 14, 17 |
| [What programming forms does a sheet gain, and how does a text result such as "Approved" show?](https://github.com/matheus-sancha/excalimathpad/issues/132) | 1, 2, 3, 4, 5, 10, 13, 14, acceptance file |
| [What does milestone M4d hold in the spec, and in what issue order?](https://github.com/matheus-sancha/excalimathpad/issues/125) | 16, 17, 18, ADR amendments |

## Changes since agreed

Each change to a rule agreed in the spec, with who agreed it and why. Moved here by #205, unchanged apart from
links, once every entry was checked against the spec's body. A new entry goes at the top, in the pull request that
edits the rule into its section. Down to 2026-11-20 the entries are newest first; the older ones below mostly run
oldest first.

- 2026-12-28, [sections 7](spec-v1.md#what-a-sheet-keeps), [8](spec-v1.md#links-on-the-sheet) and
  [12a](spec-v1.md#data-protection) (found while preparing 1.0.0, for Matheus to confirm on the PR): **a sheet keeps only the
  pictures it contains, a link opens only `http://` and `https://`, and the web app embeds no X, Reddit or gist.** The agreed rules left a
  picture's address, a paste from a web page, every kind of link and Excalidraw's whole list of embeds to
  Excalidraw. The plugin's promise is that nothing is loaded from the web until the assistant is set up, and a
  sheet's window should stay on the sheet. A paste from a web page follows the same rule in both homes, so
  that a sheet doesn't depend on where it was made. In `0.17.0`.
- 2026-12-28, [section 16](spec-v1.md#16-milestones-and-finish-line), the test period (Matheus; #571):
  **`0.17.0` is the last beta, its quiet week is 2027-01-04 to 2027-01-10, and 1.0.0 is planned for
  2027-01-11.** The agreed last beta was `0.16.0`, with no date for 1.0.0. A review of `0.16.0` found four
  bugs that give a wrong result or lose work, so its week isn't quiet and they are fixed first.
- 2026-12-28, [section 9](spec-v1.md#guess), Guess (Matheus; #571): **a solve function never answers a pole or a
  jump.** The agreed check was only the solved value's, over a range. In `0.17.0`.
- 2026-12-28, [section 9a](spec-v1.md#formula-results), Formula results (Matheus; #571): **a formula keeps the
  values its other names had at its own line.** Until now each reader took them as they were on the reader's
  line. In `0.17.0`.
- 2026-12-28, [section 7](spec-v1.md#saving), Saving and Recovery (Matheus; #571): **one recovery copy for
  each window, and a Save asks before it writes over a file that changed on disk.** The agreed rule was one copy
  for the whole browser, so a second window's save or discard removed the first one's. In `0.17.0`.
- 2026-12-28, [section 12a](spec-v1.md#12a-obsidian-plugin), Identity, Releases and Listing (Matheus):
  **the plugin is released and submitted by the organization MS-Engineering-Labs, from a clean public
  copy.** The agreed rule named his personal account as the author and rewrote this repository's
  history to its noreply address. He wants the organization to be the front of the plugin and nothing to
  lead back to him, so the copy starts its own history and the rewrite goes. This repository
  turns private after `1.0.0` is published. Pull requests from outside are no longer taken.
- 2026-12-26, [App chrome](spec-v1.md#8-app-chrome) (Matheus): **on a computer the style panel hides behind a palette
  button, with Duplicate and Delete beside it.** The agreed rule gave the app no buttons of its own on the
  canvas and accepted that Excalidraw's left panel can cover math. He wants it hidden as the Obsidian
  Excalidraw plugin hides it, to free the space. In `0.16.0`.
- 2026-12-26, [section 16](spec-v1.md#16-milestones-and-finish-line), the test period (Matheus): **`0.16.0`
  comes after `0.15.0` and before 1.0.0, and is the last beta.** The agreed last beta was `0.15.0`.
  `0.16.0` is the opening page's hints and a newer Excalidraw, so the quiet week and the full hand
  check are on it, and 1.0.0's forecast moves one Sunday, from 2027-03-07 to 2027-03-14. Later that
  day he asked to release `0.16.0` at once, so both forecasts go: its week is the first full one after it,
  2026-12-28 to 2027-01-03, and 1.0.0 has no date yet.
- 2026-12-26, [section 12a](spec-v1.md#12a-obsidian-plugin) and [the Excalidraw upgrade](spec-v1.md#the-excalidraw-upgrade)
  (Matheus): **the Excalidraw pin also moves for new features, when he asks for them.** The agreed rule
  moved it only for a bug that blocks the app or to Excalidraw's next release. No release has come since,
  and he wants the app to have Excalidraw's newer features. `0.16.0` moves it to `0.18.0-6917251`.
- 2026-12-24, [section 8](spec-v1.md#math-assistant), What a Send carries (Matheus, from an architecture
  review on 2026-12-23; #544): **the listing goes after the conversation, with the new message.**
  The agreed order was the instructions, the guide, the listing, the conversation, the message. The
  listing changes with the sheet, so after any edit the whole conversation behind it, its pictures
  and PDFs too, was billed in full on the user's key. Now only the listing and the new message are
  new. What the listing holds is unchanged, and the instructions' second paragraph names the new
  order. From `0.15.0`.
- 2026-12-24, [section 8](spec-v1.md#math-assistant), What a Send carries (Matheus, from an architecture
  review on 2026-12-23; #543): **a Send says which labels of the conversation no longer fit.** The
  agreed rule sent earlier messages as their text and the listing as it is now, with nothing to say
  that `[E2:3]` in an earlier answer may be another line today, so a follow-up could land on the
  wrong line. Now the rows after the listing say where each such label stands, and the
  instructions' listing paragraph says how to read them. Earlier messages still go unchanged, and
  older listings still never go again. From `0.15.0`.
- 2026-12-23, [section 11a](spec-v1.md#an-area), An area (Matheus, from `0.14.0`'s hand checks; #546): **a
  picture can be a dragged area, cut at its edge.** On 2026-12-04 he chose "Export the selection"
  over a dragged rectangle, so that nothing is cut by an edge. In use he also wanted to choose the
  area, and chose the crop over keeping every element whole. The selection stays what Export… opens
  on; Pick an area… is one more press, from `0.14.1`.
- 2026-12-22, [sections 1](spec-v1.md#1-what-v1-is-and-what-it-isnt), [8](spec-v1.md#math-assistant),
  [On a phone](spec-v1.md#on-a-phone), [12a](spec-v1.md#data-protection), [13](spec-v1.md#13-messages),
  [14](spec-v1.md#14-engineering-constraints), [16](spec-v1.md#the-test-period) and [17](spec-v1.md#17-verify-first), the chat on a
  phone and a tablet (the map
  [Spec for 0.15.0: the Math assistant's chat on a phone and a tablet](https://github.com/matheus-sancha/excalimathpad/issues/532),
  each chosen by Matheus on 2026-12-22, on #538, #539, #540 and #542; the route, the store, the
  keyboard and the camera are research rulings, #533 to #536, that the device check, #537, bore out on
  2026-12-25):
  - **The Math assistant is on a phone and a tablet from `0.15.0`, the same chat as on a computer.**
    Agreed was "Not on a phone or a tablet": no tab and no More tools item in Obsidian's mobile app,
    the chat on those devices not in v1 (section 1's Assistant row read "the chat on a phone or a
    tablet (until `0.15.0`)"). Now the plugin passes the ports on every device. A tablet has the tab in
    the computer's Sheet panel; a phone has it as the bottom sheet's eighth tab, and the sheet fills
    most of the view above the keyboard while it shows.
  - **On the on-screen keyboard, Return starts a new line and only Send sends.** Agreed was "Enter
    sends; Shift+Enter starts a new line" everywhere; a phone's keyboard has no Shift+Enter. A hardware
    keyboard keeps the agreed rule.
  - **The bottom sheet's place reads Obsidian's keyboard** (`--keyboard-height` and its keyboard
    events) beside the visual viewport, so it rises with the keyboard and not about 420 ms after it.
  - **Attachments are no longer "on a computer" only:** on an iPhone and an iPad the paperclip offers
    the camera, and a camera photo is named "Camera photo". Android gets no camera in `0.15.0`, now
    one of section 1's Not in v1 rows.
- 2026-12-22, [section 8a](spec-v1.md#the-formulas-tab), The Formulas tab, and [On a phone](spec-v1.md#on-a-phone)
  (Matheus, on [#538](https://github.com/matheus-sancha/excalimathpad/issues/538): "Eighth tab"):
  **the bottom sheet has eight tabs from `0.15.0`, and below 360 px its tab row scrolls sideways.**
  Agreed was "seven 40 px icons and ✕ fill 320 px", with no Math assistant on a phone, and the bar's
  frame dropped below 346 px. Eight icons and ✕ need 360 px: every tab keeps its 40 px, the frame is
  drawn from 386 px, and narrower than 360 px the row scrolls with ✕ in place, so a tab may sit past
  the edge until the row is swiped.
- 2026-12-06, [sections 1](spec-v1.md#1-what-v1-is-and-what-it-isnt), [2](spec-v1.md#2-terms-and-invariants),
  [8](spec-v1.md#8-app-chrome), [8a](spec-v1.md#my-formulas), [11](spec-v1.md#11-print), [11a](spec-v1.md#11a-export), [12a](spec-v1.md#data-protection),
  [13](spec-v1.md#13-messages), [15](spec-v1.md#15-acceptance) and [16](spec-v1.md#16-milestones-and-finish-line), Export in place of
  Print… (the map
  [Spec for 0.14.0: Export, a picture or pages, in place of Print…](https://github.com/matheus-sancha/excalimathpad/issues/477),
  each chosen by Matheus between 2026-12-04 and 2026-12-06):
  - **Export… replaces Print… from `0.14.0`.** Section 11 agreed "Print… (Ctrl+P)" as a ☰ item and,
    in the plugin, a command on a computer only, and section 16 put "Print… stays as specced for
    1.0.0" with an area export after it. Now one item and command, Export…, opens a chooser: a
    picture of the selection or the whole sheet (Copy, Save…) and the pages (Export pages…, section
    11's print exactly). Ctrl+P still prints on the web. The plugin's command is on every device, with
    no Pages row on a phone or a tablet. The pages, their breaks and what's on paper are unchanged.
  - **Excalidraw's Copy to clipboard as PNG is hidden in both homes** (it stayed in the plugin), since
    it draws a math element as an empty box. Ctrl+Shift+E, swallowed until now, opens Export….
  - **The plugin writes one more file:** a picture the user saves, where Obsidian's attachment setting
    says, never overwriting (Data protection, Reach).
  - **The formula library's footer button is Save as sheet…, not Export,** so ☰'s Export… is the only
    Export. It is built with the new name from the start, not behind Export's switch (chosen on
    [the spec ticket](https://github.com/matheus-sancha/excalimathpad/issues/483) over the flow
    ticket's switch, since the library ships first).
  - One build switch keeps the swap all or nothing: if Export misses 2027-02-21, it goes after 1.0.0
    whole and Print… ships unchanged.
- 2026-12-02, [section 14](spec-v1.md#14-engineering-constraints), 0.10.0, Size (Matheus, on #328): **the
  third slice may add 30,000 bytes to `main.js`, not 15,000.** The first three issues used
  15,133 (#326 +8,832, #327 +4,141, #328 +2,173), with #329's words and #330's part of the Math
  guide in both languages still to come; the second slice's guide part alone was 11,759. The
  15,000 was an estimate, never measured. `BUDGET` is still raised once, by #329, by the rule of
  the earlier slices.
- 2026-11-30, [section 8](spec-v1.md#math-assistant), Proposals, What the model writes (Matheus, on #318):
  **a mark counts past blank lines.** The rule agreed on 2026-11-22 read a mark only on the line
  just before a code block. Five of Haiku's seven drafted sheets in the prototype, and one of the
  floor model's, wrote a blank line between `Title:` and its block, so every block of those
  answers would have stayed suggested lines. A line of text between still breaks the mark.
- 2026-11-29, [section 16](spec-v1.md#the-test-period), `0.7.0`'s row (Matheus, on #314): **`0.7.0` is
  released on 2026-11-29, the day `0.6.0` was,** not by Sunday 2026-12-06. All nine of its issues
  were merged that day. It ships as `0.7.1`: the `0.7.0` draft had a field that didn't wrap, and was
  deleted unpublished. So week 3 tests two betas, `0.6.0`'s Portuguese and the Math assistant,
  against "one feature per beta, each with its own test week": a finding that week names which of
  the two it is about. Week 4 stays the assistant's own, and nothing after it moves.
- 2026-11-28, [sections 12a](spec-v1.md#releases) and [14](spec-v1.md#14-engineering-constraints), Off until it is
  proved ([#420](https://github.com/matheus-sancha/excalimathpad/issues/420), decided on
  [What does 0.6.0 ship, and on which date?](https://github.com/matheus-sancha/excalimathpad/issues/415)):
  **the Math assistant is off in a release build until `0.7.0`.** #312 had turned it on in every
  build, so `0.6.0` cut from `main` would have shipped the chat. It is now an unfinished feature's
  switch in `featureSwitches.ts`, on in dev and the tests; `manifest.json`'s description and the
  README's first line are the offline ones again until #314.
- 2026-11-28, [sections 1](spec-v1.md#1-what-v1-is-and-what-it-isnt), [8](spec-v1.md#math-assistant), [8a](spec-v1.md#the-release),
  [9a](spec-v1.md#9a-formulas-with-symbols), [12](spec-v1.md#12-offline-pwa), [12a](spec-v1.md#releases) and
  [16](spec-v1.md#16-milestones-and-finish-line), the release plan to 1.0.0 (the map
  [Release plan from 0.6.0 to 1.0.0 and the first releases after it](https://github.com/matheus-sancha/excalimathpad/issues/412),
  each chosen by Matheus on 2026-11-28):
  - **What was after 1.0.0 comes before it, one feature per beta.** Formulas with symbols (`0.11.0`)
    and the formula library (`0.12.0`) were minor releases after 1.0.0 with no number; M6 was built
    after 1.0.0 and is `0.13.0`; Export (`0.14.0`), the chat on a phone and a tablet (`0.15.0`) and
    the refactors #204 and #205 were after 1.0.0. "Ideas from week 2 on wait for after 1.0.0" holds,
    with these pulled in by name.
  - **The Excalidraw upgrade is `0.8.0`, proposals `0.9.0` and attachments `0.10.0`.** They were a
    `0.6.x` and two `0.7.x` patches, due 2026-12-13 and 2026-12-20. `0.7.0` is no longer the last
    beta: `0.15.0` is, or an earlier one by the cutoff.
  - **0.6.0 ships without the Math assistant,** which a release build turns off (#420); #292 and the
    Portuguese Math guide ship together as `0.6.1` if #292 is late.
  - **The quiet week is counted on the last beta only,** not from the release that completes the
    third slice, and it also needs no bug of the three kinds open from any beta.
  - **The finish line's conditions 2 and 4 are reworded:** the full hand check passes on the last
    beta, whose code 1.0.0 is, not on the build tagged `1.0.0`; and no bug of the three kinds is open
    from any beta. M6's offline check is a line of condition 2.
  - **"Before `1.0.0` is published" splits in two:** the full hand check, with every feature's lines,
    runs in the last beta's quiet week; 1.0.0 gets only the draft's short checklist.
  - **Start-up is read on every beta,** not once before 1.0.0, and a reading over 150 ms puts the
    lazy load into the next beta as its own issue.
  - **The book check is done per batch,** with all 42 passed a week before `0.12.0`.
- 2026-11-28, [section 8a](spec-v1.md#the-release), for the formula library release
  ([#373](https://github.com/matheus-sancha/excalimathpad/issues/373), chosen by Matheus while it was
  built): **a ticket before the release may raise `BUDGET` by an interim step.** "One measured raise
  of `BUDGET`, in the release's issue" left the tickets before it no room: the Formulas tab took
  `main.js` 1,714 bytes over the budget, so `npm run check` failed. Each such ticket raises it to the
  next 5,000 bytes above what it measures and says so; the release's raise is still the one measured
  from the whole bundle.
  **The phone's bottom sheet drops its frame below 346 px.** "Seven 40 px icons and ✕: 320 px" left
  out the bar's frame (26 px), so at 320 px the tabs ran out of their row; there the bar now draws
  no padding, gap or border, and every target keeps its 40 px.
- 2026-11-28, [section 8](spec-v1.md#sheet-panel), for the formula
  library release after 1.0.0 (the map
  [Spec for a searchable formula library in the Sheet panel](https://github.com/matheus-sancha/excalimathpad/issues/344),
  each chosen by Matheus from 2026-11-25 to 2026-11-28; the behaviour is in
  [section 8a](spec-v1.md#8a-formula-library)):
  - **The panel has eight tabs, not seven,** and the phone's bottom sheet seven, not six.
  - **The Math assistant's instructions gain a line,** and its hand checks run again.
  - **The Math guide gains a section,** The Formulas tab, and its 600-line limit is raised by what
    it adds.
- 2026-11-28, [sections 2](spec-v1.md#terms), [4](spec-v1.md#typeset-grid), [5](spec-v1.md#warnings), [8](spec-v1.md#math-guide) and
  [14](spec-v1.md#14-engineering-constraints), for the symbols release after 1.0.0 (the map
  [Decide whether Excalimathpad gets symbolic results, and which subset](https://github.com/matheus-sancha/excalimathpad/issues/343),
  each chosen by Matheus from 2026-11-25 to 2026-11-28; the behaviour is in
  [section 9a](spec-v1.md#9a-formulas-with-symbols)):
  - **A result can be a formula.** It was a value, a list, an error or empty.
  - **`symbols` and `symbol` are reserved,** with `table`, `plot`, `solve` and `if`.
  - **A symbols line shows its `in`.** "`in <unit>` doesn't show when typeset" now has one
    exception.
  - **A declared name doesn't warn** when it shadows a unit, an app constant or a built-in
    value.
  - **`in <unit>` of the wrong kind warns on a formula.** On a number it is still balanced
    silently.
  - **The Math guide has 19 sections, not 18,** and its 600-line limit is raised by what
    Formulas with symbols adds.
  - **"Results typeset from `math.format`'s text"** holds for numbers. A formula result is
    typeset from its node.
- 2026-11-23, [section 14](spec-v1.md#14-engineering-constraints), 0.7.0, Size ([#311](https://github.com/matheus-sancha/excalimathpad/issues/311),
  confirmed by Matheus on its pull request): **`BUDGET` is raised a third
  time in the first slice.** The answer's form (the reader, the chips, Sent with this and
  their words) adds 9,226 bytes, taking `main.js` to 3,589,407, over 3,585,000. It raises
  the budget by #310's rule to 3,595,000. The 120,000-byte allowance is unchanged (96,395
  used).
- 2026-11-22, [section 14](spec-v1.md#14-engineering-constraints), 0.7.0, Size ([#310](https://github.com/matheus-sancha/excalimathpad/issues/310),
  chosen by Matheus while building): **`BUDGET` is raised twice in the first slice, not
  once.** The Send, with the Math guide's second copy (42,903 bytes), took `main.js` to
  3,580,181 bytes, over the budget of 3,574,000 with the slice not yet on. It raises the
  budget to 3,585,000; the issue that turns the assistant on raises it again. The slice's
  120,000-byte allowance is unchanged (87,169 used).
- 2026-11-22, [sections 1](spec-v1.md#1-what-v1-is-and-what-it-isnt), [2](spec-v1.md#invariants),
  [8](spec-v1.md#math-assistant) and [12a](spec-v1.md#data-protection) (the map
  [Spec for 0.7.0: the Math assistant](https://github.com/matheus-sancha/excalimathpad/issues/238),
  its third slice, [attachments](https://github.com/matheus-sancha/excalimathpad/issues/254),
  each chosen by Matheus on 2026-11-22):
  - **A Send carries the files attached to the conversation.** The rule agreed the same
    day listed what a Send carries and said "never images": that now means the sheet's
    images. A picture or a PDF the user attaches goes with every Send until it is taken
    off, under a fixed name, never its own.
  - **The plugin's Reach gains a line.** It read "only the sheet open in the view and one
    image the user picks". It now also reads a file the user attaches to a message, from
    anywhere on the computer, into memory only.
  - **The chat on a phone and a tablet is not in v1.** It was "a later slice" of the
    assistant; Matheus chose "Out of scope, after 1.0.0". The assistant is complete with
    its third slice.
  - **A conversation is never saved, for good.** The first slice said so for itself and
    left it to a later slice; the saved conversation was withdrawn
    ([what is kept](https://github.com/matheus-sancha/excalimathpad/issues/248)), and
    section 7 no longer keeps a format number for it.
  - Not asked, for Matheus to confirm on the pull request: a paste attaches pictures only,
    never a PDF; the tab stops a drop with no setup saved; a file's number never changes
    and the model is told it in a text part before the file; a provider's refusal of
    Google's PDF shape gets no case of its own; the first-request confirm, the confidential
    line and a cost line name the files; "Couldn't read photo.jpg."; a size in MB with one
    decimal; 15,000 bytes for the slice; the release checklist's Attachments line, with
    Google in it; the instructions' two new sections and the whole Português column of the
    Attachments rows.
- 2026-11-22, [sections 2](spec-v1.md#invariants), [8](spec-v1.md#math-assistant) and [12a](spec-v1.md#data-protection)
  (the map
  [Spec for 0.7.0: the Math assistant](https://github.com/matheus-sancha/excalimathpad/issues/238),
  its second slice, [proposals](https://github.com/matheus-sancha/excalimathpad/issues/253),
  each chosen by Matheus on 2026-11-22):
  - **"Only on a press" gains the repair turn.** The rule agreed the same day said nothing
    makes a request but Send, Show models or Check key. A Send may now hold one more
    request, to the same host, when the engine refuses a line the answer proposed. It is the
    one request with no press of its own; it is said in the list, Stop cancels it, and
    there is never a second.
  - **The assistant writes to the sheet, on Insert and on Apply.** The first slice's
    instructions said "You write nothing to it; the user does" and "The app does not run
    them"; both change, and the invariant "the assistant writes nothing to the sheet" now
    holds for the first slice only. Every write is still a press on a card that showed
    every line first.
  - **"Ask for missing context first" holds for a review only.** Asked for a sheet or a
    template, the model drafts at once and marks what it assumed.
  - **"Placeholder inputs" are written "assumed inputs".** The tickets' word is a retired
    name in section 2 (the unit slot's).
  - Not asked, for Matheus to confirm on the pull request: a gap of 24 scene units in the
    column; "Show on sheet" selects the inserted elements, and for a change is the chip's
    jump; the card says nothing about several changes taken together; a fourth suggested
    question, "Draft a sheet for…", which fills the field and sends nothing; the cost line
    for a drafted sheet; no ADR, since Insert and Apply use ADR 0002's write path; the pump
    sheet doesn't join section 15's acceptance, and a drafted one is a hand check of the
    release; 40,000 bytes for the slice; the instructions' two new sections and the whole
    Português column of the Proposals rows.
- 2026-11-22, [sections 1](spec-v1.md#1-what-v1-is-and-what-it-isnt), [2](spec-v1.md#invariants),
  [4](spec-v1.md#while-editing-a-line), [8](spec-v1.md#math-assistant), [12a](spec-v1.md#data-protection),
  [13](spec-v1.md#13-messages), [14](spec-v1.md#14-engineering-constraints) and [16](spec-v1.md#the-test-period) (the map
  [Spec for 0.7.0: the Math assistant](https://github.com/matheus-sancha/excalimathpad/issues/238),
  its first slice; each chosen by Matheus, and why in
  [ADR 0008](adr/0008-math-assistant-calls-the-users-provider-directly.md)):
  - **"No network, ever" becomes "Network only for the Math assistant, only on a press",**
    for both homes (12a, Data protection). With no setup on the device nothing changes: no
    request, ever.
  - **"Storage only in the vault" gets one named exception:** the assistant's setup, in
    `App#secretStorage`, on the device only.
  - **Reach** gains two lines: the open sheet's listing is sent on Send, and the setup is
    written to the secret storage. Nothing new is read.
  - **The written promise** changes: the README's Privacy section for both homes, and the
    listing's last sentence. The description is 223 characters, and the listing is labelled
    "Optional payment".
  - **Section 1** says what the assistant is in place of the sentence that deferred it, and
    "Not in v1" gains an Assistant row. **Section 2** gains its invariants; the plugin's "no
    network request, ever" holds until 0.7.0.
  - **Excalidraw's own AI items are off in the web app too** (section 8, Inside an Obsidian
    tab): Text to diagram and Magic frame leave its More tools; Mermaid to Excalidraw stays.
  - **"An edit opens the panel on Format" no longer holds while the panel shows Math
    assistant** (section 8, Sheet panel): the panel keeps the chat.
  - **"A pasted newline becomes a space" no longer holds for a line's field** (section 4): a
    paste of several lines becomes whole lines, one commit and one undo step. The title, a
    rule's condition and the panel's fields keep it.
  - **The bundle audit and the network-blocked run** change with the rule: a `reached` list
    of the four built-in hosts, `localstorage` in any case, and a seventh run, the assistant
    run.
  - **`0.7.0` has a date,** Sunday 2026-12-06, with week 4 as its test week, and it is the
    assistant's first slice; the later slices are `0.7.x`. Until now its date was "set on
    its map".
  - **Readings written here and not asked,** for Matheus to confirm on the pull request: a
    conversation lasts while its sheet is open and is never saved; on a phone and a tablet
    the plugin passes no ports, as for Print…; no new Obsidian command; a Send from a button
    leaves the open line first; New chat asks nothing and stops an arriving answer; Save
    needs a model's name; the "Goes with your message" line is above the field, with the
    counts of texts, the guide, the conversation and the host; the listing's marks are
    English and its results, errors and warnings in the language shown; the third suggested
    question is "Explain this sheet" (the prototype's wrote to the sheet); `manifest.json`
    carries the new description from the release that turns the assistant on; a key page in
    a cost line is plain text; the retirement check is the Release button's alone; the
    wordings no ticket quoted; and the whole Português column.
- 2026-11-21, [sections 1](spec-v1.md#1-what-v1-is-and-what-it-isnt), [8](spec-v1.md#language), [13](spec-v1.md#13-messages),
  [14](spec-v1.md#14-engineering-constraints) and [16](spec-v1.md#the-test-period) (the map
  [Spec for 0.6.0: Excalimathpad's own text in Português (Brasil)](https://github.com/matheus-sancha/excalimathpad/issues/284),
  each chosen by Matheus):
  - **The app's own text follows ☰ → Language.** Section 1 left a translation of the app's own
    text out of v1, and section 8 said it stays English, with a mixed screen chosen. On 0.5.0
    Matheus reported "The language is only changing in the side panel, not changing the
    language in the whole application", and chose "Full translation before 1.0.0". Every
    screen, message and the Math guide read in Português when it is chosen; the README, the
    listing and the issue forms stay English.
  - **"A sheet reads and shows the same in either language" now holds for the math only:**
    the source, names, numbers, units and keywords. The words the app writes around them (a
    list's summary, a matrix's size, a plot's default title) follow the language, print
    included, and so do the app's own grouped numbers (`10 000`) and new file names
    (`Sem título`).
  - **The engine returns codes, not English** ([ADR 0007](adr/0007-engine-returns-message-codes.md)).
  - **The Math guide is two files**, `docs/math-guide.md` and `docs/math-guide.pt-BR.md`, with
    the same rows; ☰ opens the one for the language.
  - **Português is `0.6.0` and the AI features are `0.7.0`,** the last beta; until now `0.6.0`
    was the AI features, due 2026-11-22. `0.5.0` gets week 2 as its test week.
  - **Two fit fixes also change English:** the phone's active tab shows its name only if it
    fits, and Settings → Custom's default options show units only.
- 2026-11-21, [sections 4](spec-v1.md#renaming-a-name) and [14](spec-v1.md#14-engineering-constraints) (#260, found
  while building, for Matheus to confirm on the PR):
  - **The test that holds the rename sets three of the Math guide's examples aside.** Section 14
    said a rename to a new name changes no line's result for every name of the guide. Two
    examples read a name above the line that assigns it (`y_u(x) = x + z_u` over `z_u = 1`, and
    `a_1 = b_1 + 1` over `b_1 = 2`), and a use above the assignment is never touched, so each
    rename changes one result and says so. `table = 2` assigns a reserved word, and no rename
    starts there. The reach was kept as agreed; following a function's body above its
    assignment would be a change to it.
  - **"Its right side is still in the reach" is the right side the line reads as it runs.** On
    the next line that assigns the name, the body of a function it defines and a rule on it read
    that line's own assignment, so they are outside the reach: renaming the first `sq` leaves
    `sq(x) = sq(x) + 1` whole.
- 2026-11-21, [sections 8](spec-v1.md#the-excalidraw-upgrade), [7](spec-v1.md#the-file), [4](spec-v1.md#gestures) and
  [12a](spec-v1.md#12a-obsidian-plugin) (the Excalidraw upgrade, from the map
  [Spec for 0.5.0, from the first test week's feedback](https://github.com/matheus-sancha/excalimathpad/issues/230)).
  Built on its branch and merged to `main` by #273, for `0.8.0`. Agreed rules that change,
  each chosen by Matheus:
  - **Excalidraw is a pinned canary, not a release.** `^0.18.1` becomes the exact
    `0.18.0-9fbeaed`, so an upgrade is no longer `npm update` (ADR 0001).
  - **The file's format rises for every sheet,** to the next free number. Until now a format
    changed only when the app's own data did.
  - **"M works from any tool" has an exception:** not while View mode is on, where Add math,
    a rename and Settings do nothing.
  - **Enter and a double-click edit under a second tool,** the lasso, not only the selection
    tool.
  - **The app takes two more of Excalidraw's gestures on math:** Tab's shape switch and the
    bucket's click. "Only opacity varies" gains the anchor's type: it is always a rectangle.
  - **The plugin's memory gains nine preferences,** and both budgets are set again from the
    upgraded build.
  - **The image tool is in More tools,** not the toolbar: Excalidraw's own change.
  - **A phone has no canvas hint** for a selected math element (#268): Excalidraw's phone
    layout no longer draws a hint. Chosen by Matheus over the app drawing its own; the Format
    tab's hint says the same there.
  - **On a phone the app's toasts are Obsidian's notice** (#273, found merging `main`):
    Excalidraw's phone layout draws no toast either, so a rename's toast and the image tool's
    refusal show as a notice. Chosen by Matheus over showing none and over the app's own toast.

  Read by the session where the tickets were silent, **for Matheus to confirm on the pull
  request:**
  - The reduced panel (Opacity, Layers, Actions) and the hint are agreed rules that stand;
    the canary showing the whole panel is a contract to redo, not a choice.
  - "Inside a math element", for the bucket, is a point the element owns by the double-click's
    rule, so a drawing on top keeps Excalidraw's fill.
  - View mode's read-only covers Add math (M and the Obsidian command), both ways of renaming
    and the Settings tab; the Sheet panel says "View mode is on: the sheet can't be changed."
    at its top; reading, a jump and Print… stay.
  - A sheet at the format before opens unchanged and clean, and is written at the new format
    at its next save.
  - The new keys are the sheet's, and typed in an open line.
  - Sticky note, Draw to shape and Bucket fill show in English under Português.
  - Preferences sits below Language in ☰; the grid is not aligned with math; a change of
    preference is no undo step and, the grid apart, never makes a sheet dirty.
  - On a phone, and in an editor under 500 px tall, Preferences has eleven entries, not
    twelve: Excalidraw offers no Minimap where it draws none (found building #272).
  - The upgrade's branch is `excalidraw-upgrade`, it starts beside 0.5.0's issues and not
    after them, and "green" is `npm run check` on its pull request plus the hand checks of
    section 16.
- 2026-11-20, [sections 16](spec-v1.md#the-finish-line), [12a](spec-v1.md#12a-obsidian-plugin) and
  [8](spec-v1.md#8-app-chrome) (0.5.0, from the map
  [Spec for 0.5.0, from the first test week's feedback](https://github.com/matheus-sancha/excalimathpad/issues/230)).
  Agreed rules that change, each chosen by Matheus:
  - **The finish line has four conditions, not three.** The fourth is the end of
    [the test period](spec-v1.md#the-test-period): a quiet test week on the last beta. Until now v1 was done
    when Matheus's hand checks had passed on the build tagged `1.0.0`.
  - **Betas come before 1.0.0.** M4e and M5 were to be "released together as 1.0.0"; they went out
    as `0.4.0`, and `0.5.0` and `0.6.0` follow before it. `0.6.0`'s AI features were chosen
    against the recommendation (1.0.0 first, the AI features as 1.1.0), and so was the one date
    for both betas. 1.0.0 is still the version submitted to Obsidian.
  - **The plugin keeps one locale beside English.** Section 12a's Trims stubbed every non-English
    locale; `pt-BR` now stays, for [Language](spec-v1.md#language), chosen against the recommendation to
    wait for a translation of the app's own text.
  - **Betas are installed by the testers too,** not only by Matheus, and a third issue form,
    Test week, joins Bug and Idea.
  - **"One step is one line's edit" gains a step that isn't one line's:** a rename, one step
    across every line and element it changes ([section 6](spec-v1.md#6-undo)). The offer's Rename as a
    second step after the line's was accepted from the prototype.
  - Sections 1 and 12a keep "no server" and "No network, ever" as written. `0.6.0`'s map reopens
    them; this change only says so.

  Written as the tickets read, or read by the session where a ticket was silent, **for Matheus to
  confirm on the pull request:**
  - Enter at the end of a line makes the offer, since it leaves the line whole; an Enter inside
    the text and a join don't. The rename ticket listed "a split (Enter)" as making none, and the
    prototype Matheus chose from showed the card after Enter.
  - A solve function's guess, and a plot's range, point and circle clauses, are uses: the ticket
    named a solve's range bounds and a plot's marks.
  - The card refuses nothing, because its new name is already in the line; "changes a result" is
    what says a merge with an existing name.
  - The old name typed back into the form dims Rename with no message; one form is open at a time;
    a press on the ✎ or in the form doesn't jump.
  - The card sits to the right of its line, or under it where there is no room; it is never
    printed; a tablet whose panel docks shows the card, not the phone's row.
  - On touch the toast ends "Undo takes it back.", since there is no Ctrl+Z to press.
  - The four wordings the rename ticket proposed ("… is already a name on this sheet.", "… isn't a
    name.", "… is reserved.", "This changes 2 results:") and the singular forms.
  - Language sits just below Dark mode and above Canvas background; its own label and the app's ☰
    items stay English; a choice applies at once to the sheet it was made in and to every sheet
    opened after; on the web it is kept in browser storage beside the panel's memory.
  - A bug outside the three kinds doesn't hold 1.0.0; 1.0.0 is the last beta's code plus what #203
    lists, so it needs no further quiet week.
  - Week 1 is counted from `0.4.0`'s release, 2026-11-17, and `0.5.0` has no test week of its own.
  - The build order: rename in three issues (the engine's rule, the form, the offer), Language
    fourth and free to run in parallel, the guide and the release fifth; the offer is what slides.
  - The Excalidraw upgrade is in section 16's table and nowhere else in the spec: its rules and
    its issues are written by its own ticket.
- 2026-11-15, [section 4](spec-v1.md#symbols-tab) (#146, found while building, for Matheus to confirm on the PR):
  - **The dot marks every letter that is also a constant,** read from the constants list: τ (2π) and φ (the
    golden ratio) are math.js constants too, so they carry it beside π, σ and α.
  - **Spacing reaches the far side too.** A Greek letter or `true` / `false` before a name character gets a
    space after it (`|b` + ρ gives `rho b`), and a call right after a name character gets one before it
    (`a` + `sin` gives `a sin()`), so no click joins a name. A prefix (`not`, `solve`) always ends in one
    space. `? :` goes in spaced, the caret between: `c ? | : `.
  - **Plain text** in an open title or comment line, and in a line's note after its `#`, is the spelling as
    it is, over the selection, the caret after it: no spacing and no wrapping (`sqrt()` in a comment).
  - **The Constants tab shows "Open a line to insert"** over its dimmed rows too, by the same no-line rule.
  - **The typing suggestions** gain the catalogue's other words: `and`, `or`, `not`, `true`, `false` and `in`.
    `guess` stays in them: the catalogue holds it as a suggestion that isn't a button, since the Sheet forms
    group leaves it out.
- 2026-11-15, [section 4](spec-v1.md#format-tab) (#144, found while building, not asked): a Format tab press on a
  comment line keeps the caret where it was in the comment text, moving with the `#`. A comment line
  has no code, so `min(selectionStart, codeLength)` would have sent the caret to the start of the line
  on every press.
- 2026-11-13, [section 7](spec-v1.md#the-file) (#111, found while building, not asked): a title's format is stored
  as a string of words (`"centre L text-red"`), not an object. Excalidraw compares `customData` one
  level deep when it records a step, so an object there added an empty undo step to every later write
  of the anchor, line commits included. It still holds only what differs.
- 2026-11-13, [section 4](spec-v1.md#chosen-width) (#110, the fallback the spec allows): a chosen width re-wraps
  comments on release, not while the handle moves.
- 2026-11-04, [section 6](spec-v1.md#6-undo) (#41, agreed by Matheus): selecting and deselecting are
  Excalidraw's own undo steps, found while probing and accepted. So with the element selected, a
  click outside adds a Ctrl+Z that only re-selects, and "the first Ctrl+Z empties the element"
  holds after Esc.
- 2026-11-04, [sections 2](spec-v1.md#invariants) and [6](spec-v1.md#6-undo) (#41, accepted by Matheus for now): a nudge or
  Link edit becomes its own step only if a line commit follows, a line commit after one adds two
  entries, and a nudge of several elements can split. The line itself is still exactly one step.
  [Section 14](spec-v1.md#14-engineering-constraints) says what the next Excalidraw upgrade changes.
- 2026-11-04, [section 16](spec-v1.md#16-milestones-and-finish-line) (#41, agreed by Matheus): the bare line
  field and its keys (↑ ↓, Enter, Backspace, Esc, blur) moved from the third issue to the first,
  because section 6 can't hold without them. The third keeps the gestures, the field's final
  layout and Esc's second press.
- 2026-11-05, [sections 7](spec-v1.md#7-file-and-save), [13](spec-v1.md#13-messages) and [16](spec-v1.md#16-milestones-and-finish-line)
  (#42, agreed by Matheus): a scene file dropped on the canvas opens through Open; a plain `.excalidraw`
  saves through Save as on its first Ctrl+S; the recovery copy keeps the file handle and is also cleared
  when another file opens; a failed save has a message; saving during an edit keeps the line open; the seed
  stays on the untitled sheet until Add math.
- 2026-11-05, [sections 7](spec-v1.md#7-file-and-save) and [13](spec-v1.md#13-messages) (#42 review, Engineer's, for Matheus to
  confirm on the PR): opening picks the file before the unsaved-changes question, because Chromium allows one
  picker per gesture; a picker or read failure has its own message, `Couldn't open the file: <reason>`.
- 2026-11-07, [section 4](spec-v1.md#gestures) (#43, agreed by Matheus): a drawing on top of a math element keeps
  Excalidraw's double-click; a grouped element edits straight away; a locked element still edits, its lock
  holding position only; the second Esc deselects whenever the selection includes math, mixed selections too;
  arrows keep binding to math elements, even from inside.
- 2026-11-07, [section 16](spec-v1.md#16-milestones-and-finish-line) (#43, agreed by Matheus): the edit field's final
  layout moves from the third issue to the fourth (#44), which builds the grid its cells live in. Until then
  the field sits over the source column, with the live result beside it as plain text.
- 2026-11-07, [section 14](spec-v1.md#14-engineering-constraints) (#43, Engineer's, for Matheus to confirm on the PR): Enter,
  Esc and M act only on keys aimed at the canvas, whose target is inside the box Excalidraw fills or is the page's
  body, besides the rule against inputs, textareas, contenteditables and buttons. Keys in the app's own dialogs
  and panels stay theirs: the second Esc had taken Esc away from the open-file question.
- 2026-11-07, [section 4](spec-v1.md#4-math-element-look-and-editing) (#44, agreed by Matheus, answers 1-4 on the
  [design](https://github.com/matheus-sancha/excalimathpad/issues/44#issuecomment-6710347368)): a size write
  doesn't move a bound arrow's end, a known limit; in Excalidraw's dark theme the math takes the canvas's own
  filter (#50); the field's 240 px minimum applies to any element with no source, new or emptied; a line that
  doesn't parse shows its raw source over the name, `≔` and expression cells, where the field opens.
- 2026-11-07, [section 4](spec-v1.md#problems) (#44, Engineer's, confirmed by Matheus in chat on 2026-11-07): a line that doesn't
  parse also shows its message in the result cell, as any error does, so the reason is on the sheet.
- 2026-11-07, [section 4](spec-v1.md#typesetting-names) (#44 review, Matheus, in chat on 2026-11-07: "Greek letter
  (T_α)"): a Greek word that is the whole subscript typesets as its letter, not as an upright word.
- 2026-11-10, [sections 4](spec-v1.md#while-editing-a-line) and [8](spec-v1.md#8-app-chrome) (#45, agreed by Matheus, answers 1-4 on the
  [design](https://github.com/matheus-sancha/excalimathpad/issues/45#issuecomment-6764076286)): an element holding only
  spaces and blank lines is empty; removing an emptied element is the only undo step, so Ctrl+Z brings it back with
  its last text; M works from any tool, pressing M or the button again keeps placing, and each Add math places one
  element; the welcome screen shows the app's name, the hint and Open….
- 2026-11-10, [section 8](spec-v1.md#add-math) (#45, checked in Chromium with real keys and mouse): the crosshair holds while
  the pointer moves, the ghost follows it at any zoom and the click places the element at the ghost; M, the button
  and Esc work; an element placed on top of another leaves it unselected and unmoved; after Add math, a line and
  Esc, Ctrl+Z empties the element and a second removes it, and Ctrl+Shift+Z brings both back; an empty Add math
  left with Esc is removed, and Ctrl+Z brings back the empty box. A placed element makes the sheet dirty, and it
  stays dirty after an empty one is removed, because the undo stack still holds it.
- 2026-11-10, [section 4](spec-v1.md#selected-math-element) (#46, agreed by Matheus, answer 1 on the
  [design](https://github.com/matheus-sancha/excalimathpad/issues/46#issuecomment-6764976877)): the border is thin
  (width 1) as this spec says; until #46 anchors were drawn at Excalidraw's bold width (2), so every element's
  border is thinner now, in saved files too once opened. The fixed style also names sharp corners, because the
  reduced panel hides Edges.
- 2026-11-10, [section 4](spec-v1.md#selected-math-element) (#46, checked in Chromium with real keys and mouse): opacity set
  in the reduced panel fades the element's math with its border, and the line being edited stays at full
  opacity; new text opens in Nunito. Found: a changed opacity becomes Excalidraw's default for the next shape
  drawn, as for any element; a new math element still starts at 100.
- 2026-11-10, [section 16](spec-v1.md#16-milestones-and-finish-line) (agreed by Matheus, in chat): M2 is seven issues, in the
  order listed there. #7 keeps its number as the third.
- 2026-11-11, [section 4](spec-v1.md#typeset-grid) (#62, agreed by Matheus, in chat on 2026-11-11, with the
  [design](https://github.com/matheus-sancha/excalimathpad/issues/62#issuecomment-6784530105) approved): each line of a
  math element is its own display, flush left, instead of a grid aligned on `≔` with right-aligned names. This replaces the
  grid agreed in #14. Matheus first asked for left, center and right as a setting per element, then chose one layout and
  no setting. Every sheet looks different when opened, and boxes can get narrower; the size write keeps a clean sheet clean.
  The result and note columns, comment lines, the gutter and unparsed lines are unchanged.
- 2026-11-11, [section 4](spec-v1.md#typeset-grid) (#62, checked in Chromium with real keys and mouse): six lines (a comment, three
  assignments, a bare expression, a plain input with a note) all started at the same left edge, the `≔` fell at three
  different places, and the results stayed in one column; opening a line put the field where the equation was; a saved
  sheet reopened with a box 40 px too wide was refitted and stayed clean.
- 2026-11-11, [sections 3](spec-v1.md#3-sheet-lines-every-form), [4](spec-v1.md#4-math-element-look-and-editing), [6](spec-v1.md#6-undo) and
  [13](spec-v1.md#13-messages) (#63, agreed by Matheus, in chat on 2026-11-11, with the
  [design](https://github.com/matheus-sancha/excalimathpad/issues/63#issuecomment-6792436906) approved): a line with
  code can be bold, underlined and highlighted in one of five colours, for the whole row; the format is a clause of `@`
  words in the line's source, set from a bar beside the open line or with Ctrl+B and Ctrl+U; each change is one line
  commit. The clause is read second, after the comment, so the display unit and the forms move down one step.
- 2026-11-11, [section 4](spec-v1.md#typeset-grid) (#63, checked in Chromium with real keys and mouse): bold reached KaTeX's
  glyphs through a rule on `.katex` (weight 700 on the equation and the result); the bands showed behind the row in
  the light and dark themes; the bar sat right of the box, a click on it kept the field focused, and the box's size
  didn't count it. Found: `text-decoration` doesn't reach KaTeX's inline-block boxes, so the underline is a line
  drawn in each cell's background; a bold row is 1 px taller than a plain one.
- 2026-11-11, [sections 2](spec-v1.md#terms), [4](spec-v1.md#4-math-element-look-and-editing), [6](spec-v1.md#6-undo), [7](spec-v1.md#7-file-and-save) and
  [8](spec-v1.md#sheet-panel) (#64, agreed by Matheus, in chat on 2026-11-11, with the
  [design](https://github.com/matheus-sancha/excalimathpad/issues/64#issuecomment-6792439849) approved): a math element
  can have a title, shown in a header above its lines, and it is optional ("the user can opt to not add the title"). ↑ on
  the first line or the bar's Title button opens it, a double-click on the header edits it, and an empty title removes
  it. So ↑ on the first line no longer stays put, and the bar now shows on every open line, with Title alone where the
  line takes no format. A title change is one undo step; an element holding only a title isn't empty.
- 2026-11-11, [section 4](spec-v1.md#typeset-grid) (#64, checked in Chromium with real keys and mouse): the Title button opened the
  title field with the keyboard in it; Enter went to the first line; the header drew bold above the lines with its rule,
  and the box grew to hold it; a double-click on the header edited the title, and one on a line still edited that line;
  ↑ twice from line 2 reached the title; two Ctrl+Z took back the change and then the title, and redo brought both back;
  the title was in the saved file and showed again when it was reopened, clean; emptying it removed the header and kept
  the element.
- 2026-11-11, [section 5](spec-v1.md#unit-systems) (#56, Engineer's, for Matheus to confirm on the PR): the kinds list has
  no electrical kinds, so `I * R` would have shown as `20 (kg m^2) / (s^3 A)`. A dimension off the list now shows
  in its named SI unit when there is one (A, C, V, Ω, F, H, S, Wb, T), with a prefix in SI with prefixes (`20 mV`),
  in every system, before composed base units. SI with prefixes steps through these units per kind: length µm,
  mm, m, km; area mm², cm², m², km²; volume mm³, cm³, L, m³; volume flow mL/s, L/s, m³/s; mass flow g/s, kg/s;
  velocity mm/s, m/s, km/s; force mN to MN; pressure Pa to GPa; energy mJ to GJ; power mW to GW; dynamic viscosity
  µPa·s, mPa·s, Pa·s; kinematic viscosity mm²/s, m²/s; frequency Hz to GHz; mass mg, g, kg, t; time µs, ms, s;
  acceleration, density and temperature have one unit. A result shows in the largest one that keeps its number at
  1 or above, so a few read above 1000 (`9290 cm²`). USCS uses BTU for energy, lbf·s/ft² for dynamic viscosity
  and °R for temperature. A result's plain text writes units as math.js does (`1.002 mPa s`, `18.81 L / s`,
  `2 (kg m) / s`); typeset, they read `mPa·s`, `L/s`.
- 2026-11-11, [section 8](spec-v1.md#sheet-panel) (#58, checked in Chromium at 1440 and 1000 px wide): Excalidraw docks its
  sidebar only when the editor is wider than 1229 px (`MQ_RIGHT_SIDEBAR_MIN_WIDTH`); narrower, the panel floats over
  the canvas, and a click on the canvas or Esc closes it. At launch on a 1440 px window the panel opened docked on
  Variables; a jump from Problems scrolled to the element, selected it, flashed the line and left the sheet as it was.
- 2026-11-11, [section 8](spec-v1.md#sheet-panel) (#58, Engineer's, for Matheus to confirm on the PR): an element without a title
  is labelled by its place in reading order, `Element 2`. A jump's select adds no undo step (`NEVER`, like the second
  Esc's deselect) and gives the keyboard to the canvas, so Enter opens the line. Open or closed is remembered only from
  a wide window, since the floating panel closes by itself after a jump or a click. The Sheet button is the app's own,
  so it can carry the badge and reopen the last tab. Values in Variables read as the result's plain text, with the unit
  typeset.
- 2026-11-11, [section 4](spec-v1.md#problems) (#7 and #58, found while building; fixed in the follow-up, checked in Chromium with
  a real mouse): the overlay takes no pointer events, so a hover title on the gutter mark or an error cell never showed
  on screen (true of errors since M1). The gestures now find the mark under the pointer from its screen box, as the
  unit slot does (#60), and the overlay draws the message as a tip: a `⚠`'s warnings, a `●`'s error, and a capped
  error's whole text (only while the cell is cut short). It shows after the pointer rests 500 ms, moves straight to the
  next mark while one shows, and hides when the pointer leaves the mark or the canvas, on a press, and on a scroll,
  zoom or scene change. The press still reaches Excalidraw, which selects and drags as before. The tip stays clear of
  the Sheet panel, and is screen only: never in the scene, the file or print. No `title` is set on overlay content.
- 2026-11-11, [section 14](spec-v1.md#14-engineering-constraints) (#60, verify first, measured in Chromium): the slot's
  pointer cursor set two frames after a move, as the crosshair is, flickered while the pointer moved: about half the
  painted frames showed Excalidraw's `move`. Excalidraw sets its cursor in its own move handler and again from a frame
  callback it queues there. The slot now sets the pointer in a microtask after the event and from a frame callback
  queued after Excalidraw's: every painted frame showed the pointer, still or moving.
- 2026-11-11, [section 5](spec-v1.md#unit-slot) (#60, Engineer's, for Matheus to confirm on the PR): each kind's list in the slot
  and in Custom is in `src/math/unitSystems.ts` (`SLOT_UNITS`), the app units included; pressure is section 5's own.
  A typed text that matches a unit exactly is highlighted first (`bar` before `mbar`), and the highlight returns to the
  top as you type. `%` is a display unit the app reads itself (`in %` shows the value times 100), since math.js has
  none. A row's slot outline follows the pointer by geometry, selected or not.
- 2026-11-11, [section 13](spec-v1.md#13-messages) (#70, Engineer's, for Matheus to confirm on the PR): four solve messages the
  table didn't have, added to it: a guess that isn't a number or a quantity, a line with no equation or more than one
  top-level `=`, no root when no point tried had a value, and a side that is a matrix or a string. A missing guess
  names the first free name in the equation as the unknown (`", guess Q = <value>"`), or `x` if there is none. The
  span searched shows the unit once, after the high end (`searched 0.9 .. 240 L / s`), in the guess's unit. A units
  mismatch quotes the guess as typed (`guess Q = Q_d: …`); no root shows the guess's value (`no root near Q = 15 L/s`).
- 2026-11-11, [section 9](spec-v1.md#9-solve) (#70, Engineer's): the bracket search steps out from the guess by 0.1·s·1.6ⁿ
  (s is the guess's size, 1 for a zero guess), right then left, up to 60 steps (about 10¹² times the guess), and skips
  points where the equation has no value. A root at exactly zero that the residual never reaches exactly (`x^3 = 0`)
  can't meet a relative tolerance, so it fails after 100 iterations; a tolerance setting stays out of scope.
- 2026-11-11, [section 9](spec-v1.md#9-solve) (#71, Engineer's, for Matheus to confirm on the PR): an outer solve counts a trial
  point as outside the domain only when an inner solve there found no root or didn't converge. Any other error at a
  trial point, a units error included, fails the outer line at once with that error. A solve function's details on
  hover are those of the call the line makes; the details of solves inside its equation are not shown.
- 2026-11-11, [section 4](spec-v1.md#solve-details) (#72, Engineer's, for Matheus to confirm on the PR; checked in Chromium with
  a real mouse): the hover reads `Brent, 6 iterations`, then `Residual: -2.06·10⁻¹³` with its SI unit, then
  `Bracket: 0.01864160794462 .. 0.01864160794463`, both at 13 significant digits so the bracket's ends differ. It is
  the problem tip: the same 500 ms rest, the same hiding, and a press or drag from the value still selects and moves
  the element. The dotted underline sits under the value and its unit, and print drops it.
- 2026-11-11, [section 10](spec-v1.md#ranges-and-lists) (#74, Engineer's, for Matheus to confirm on the PR): a list's summary
  writes the unit as results do (`30 values, 1 … 30 L / s`); the first value is shown in the last one's unit. A
  failed point is named by the first list the line runs over, in that list's unit (`At Q_s = 0 L / s: …`); when the
  point failed already in that list, by its position (`At point 1: …`). Two messages the table didn't have are added
  to it: a range's start, end or step that isn't a single number or quantity. An aggregate name the sheet defines as
  a function (`max(x) = …`) is the sheet's function, not the aggregate. A bare range (`1 .. 10`, no name) shows its
  summary too.
- 2026-11-11, [section 10](spec-v1.md#ranges-and-lists) (#75, Engineer's, for Matheus to confirm on the PR): the hover on a
  list's summary shows every point of a list of up to 7, else the first three and the last three with `…` between,
  each as `index: value` in the line's unit; a failed point reads `5: failed: <message>`. It is the problem tip, with
  no dotted underline (that marks solve details). The count is grey and the two values are typeset.
- 2026-11-12, [section 10](spec-v1.md#tables) (#76, Engineer's, for Matheus to confirm on the PR; checked in Chromium with a real
  mouse): a column with no unit of its own, from its argument or from the line that defined its list, shows in the
  unit the sheet's system picks for its largest value, so the whole column shares one unit. Cells show the number
  only; the unit is in the header, in its slot. A header slot's list shows the column's first value in each unit, and
  choosing one wrote `in cm` onto that argument alone as one undo step. A column counts as whole when every number in
  it reads whole after rounding to Digits. Points that fail in a column the table works out itself (`r(Q_s)`) make
  the table line's error, `2 of 8 points failed. At Q_s = 1 L/s: …`, and the table still draws; a list named from
  above (`H_s`) shows its failures on its own line only. A double-click on a table row opened its line. Two messages
  are added to section 13: a table with no list, and `in <unit>` after a whole table line.
- 2026-11-12, [section 10](spec-v1.md#plots) (#77, Engineer's, for Matheus to confirm on the PR; checked in Chromium with a real
  mouse): series are named by their argument as typed (`Hs(Q_s)`), in the legend (typeset) and in the y title
  (`Hs(Q_s), Hp(Q_s) [m]`). The y axis takes the first series' unit, chosen as a table column's is. A mark's label is
  its expression and value in x's unit (`Q_op = 18.81 L / s`). The colours are a fixed list of eight, Excalidraw's
  blue first. A failed point's × shows its message on hover through the problem tip; points that fail make the plot
  line's error, as a table's do. A drag from the chart moved the element, and a double-click on it opened the plot
  line. Five messages are added to section 13.
- 2026-11-12, [section 10](spec-v1.md#plots) (#78, Engineer's, for Matheus to confirm on the PR; checked in Chromium with a real
  mouse): the ⚙ sits at the chart's top right while its row is hovered. A drag that starts on it moved the element and
  opened nothing; a click opened the popover. The popover's Mark field takes several marks separated by `;`; an axis
  range is written only once both ends are filled; size M, the default, is written as no clause. Text fields write on
  Enter or when they lose focus, the rest at once; each change was one undo step, written before the format clause and
  the note (`plot(Q_s, Hs(Q_s)), mark Q_d, points, size L, title "System" # curve`), in the popover's order. Esc, or
  focus leaving the popover, closes it.
- 2026-11-12, [sections 1](spec-v1.md#1-what-v1-is-and-what-it-isnt), [8](spec-v1.md#8-app-chrome), [12](spec-v1.md#hosted-build),
  [16](spec-v1.md#16-milestones-and-finish-line) and [17](spec-v1.md#17-verify-first) (agreed by Matheus in chat on 2026-11-12): hosting
  moves out of M6 into a new milestone, M4b Hosted build, built before M5, so the app can be opened on the work
  laptop. The site is public Cloudflare Pages with no Access gate, deployed from CI on each merge to `main`, with a
  build stamp in the ☰ menu and no versioning while Matheus is the only user. What the work laptop allows is
  unknown, so a by-hand check closes the milestone (#83 to #85). M6 keeps the service worker, manifest, icons,
  fonts and file association. An Obsidian plugin is planned after v1 and joins "Not in v1".
- 2026-11-12, [section 8](spec-v1.md#8-app-chrome) (asked for by Matheus in chat on 2026-11-12): Add math and the Sheet button
  leave the canvas's top right and become two items in Excalidraw's More tools dropdown, under a Math heading. Sheet
  is renamed Math Settings; the panel it opens keeps its name in this spec, Sheet panel. The Engineer's additions, for
  Matheus to confirm on the PR: the More tools button carries the problem badge and reads as selected while placing,
  since the items are out of sight while the dropdown is closed; the welcome hint reads "Press M, or choose Add math
  under More tools, then click the sheet to place math". Excalidraw has no slot for More tools, so the items are
  drawn into the dropdown's own box, pinned by contract tests. The panel's close button was cut by the window on a
  wide window: the tabs now give way so the header fits.
- 2026-11-12, [section 5](spec-v1.md#unit-systems) (asked for by Matheus in chat on 2026-11-12): the unit slot's list for an
  energy also offers the torque units N·m, kN·m, lbf·ft and lbf·in, and the kind reads "Energy, torque" in the
  Settings tab. A torque still shows in `J` by default, since it has energy's dimension.
- 2026-11-12, [sections 5](spec-v1.md#constants) and [8](spec-v1.md#sheet-panel) (asked for by Matheus in chat on 2026-11-12: a
  Constants list in the panel, in Mathcad's format; "Use g for grams and hr (hrs) for hour. Keep gravity";
  "Everything on the engine"): the Sheet panel gains a Constants tab listing every built-in constant. The common ones
  take Mathcad's short names, `c`, `G`, `h`, `hbar`, `R`, `k`, `N_A`, `sigma` and the rest of the table in section 5.
  `g` stays the gram and gravity stays `gravity`; `h` is the Planck constant, so the hour is written `hr`, and the
  unit slot's lists read `m^3/hr`, `km/hr`, `kg/hr`. The short names are the Engineer's, from memory of Mathcad's
  list, which couldn't be read from the build session: for Matheus to confirm on the PR. Also the Engineer's: a
  sheet's own `R` or `k` is an error above its line, where a unit's name would fall back with a warning, because a
  line that quietly read the gas constant would give a wrong number; taking a short name doesn't warn; the panel
  is 384 px wide so four tabs fit. `hbar` no longer reads as the hectobar.
- 2026-11-13, [section 4](spec-v1.md#while-editing-a-line) (asked for by Matheus in chat on 2026-11-12: "a suggestion text
  based on the user writing, kind like google search bar", shown "Automatically"): a list of suggestions under the
  open line. The Engineer's choices, for Matheus to confirm on the PR: nothing is highlighted until ↓, so Enter still
  splits the line and Tab takes the first name; the first Esc closes the list only; no list after a unit typed in
  full, where it would stand in the way of ↓ and Tab on nearly every line; shorter names come before longer ones
  after the sheet's own; the functions offered are a fixed list of everyday ones, not all of math.js's.
- 2026-11-13, [section 4](spec-v1.md#typeset-grid) and [Size](spec-v1.md#size) (#98, from Matheus's batch #88, "Text using '#' is
  overflowing the results columns"; he chose wrapping in chat): a comment line wraps at the element's width
  where it ran on through and past the results column. The Engineer's choice, for Matheus to confirm on the PR:
  a comment still asks for up to 320 px, the error cap's number. Checked in Chromium: beside wide math, beside
  `x = 2`, and alone. The open field stays one line. His other half, "the user can adjust the width of the block
  and the text adjust accordingly", reopens the box that always fits its content and is a ticket on the map (#90).
- 2026-11-13, [section 8](spec-v1.md#sheet-panel) (#99, defect): the Variables and Constants filters are text fields.
  As search fields, Excalidraw ran its shortcuts on what was typed: `s` opened its stroke colours and took the
  keyboard, and a space wasn't typed.
- 2026-11-13, [section 16](spec-v1.md#16-milestones-and-finish-line) (agreed by Matheus on the map
  [Spec for the improvements batch before M5](https://github.com/matheus-sancha/excalimathpad/issues/90), from his batch #88): a new milestone, M4c Improvements,
  built before M5, in eight issues (#104 to #111), the solve first ("Solve first"). Each entry below is one of its decisions; the ticket it names holds his
  chosen options, word for word. Items in an entry's last sentence, after "Not asked:", are choices
  the tickets made without asking him, for Matheus to confirm on the PR.
- 2026-11-13, [sections 1](spec-v1.md#1-what-v1-is-and-what-it-isnt), [3](spec-v1.md#3-sheet-lines-every-form), [9](spec-v1.md#9-solve),
  [10](spec-v1.md#ranges-and-lists) and [13](spec-v1.md#13-messages) (#92, agreed by Matheus; method from the research in #91): a
  solved value takes a search range, `for Q = 1 L/s .. 30 L/s`, and holds every root found in it, ascending;
  `guess` is removed from value lines ("Range only, guess removed") and kept for solve functions, which return
  one root. This replaces #19's required guess for solved values, and "bounds or intervals on the unknown"
  leaves "Not in v1". One root is a single value; up to five are written out; `x_r[1]` takes one value out of
  any list, counting from 1. No root, more than 100 roots and a list in a range solve are errors. A saved value
  line with a guess becomes an error that says what to write. The search is 200 points with Brent on each sign
  change, a check that rejects poles and jumps, and a pass that finds double roots; it reports "roots found in
  a .. b", never "all roots". Not asked: an index goes on a name and takes any whole-number expression; the
  range shows small and grey after the equation, as the guess does; the message wordings other than the three
  he was shown (`no root found for x in -10 .. 10`, `solve needs a range: …`, `a range solve can't use the list
  a_s; …`).
- 2026-11-13, [sections 3](spec-v1.md#3-sheet-lines-every-form), [4](spec-v1.md#colours-and-rules), [5](spec-v1.md#unit-slot),
  [7](spec-v1.md#the-file), [8](spec-v1.md#sheet-panel) and [11](spec-v1.md#11-print) (#93, agreed by Matheus): six fixed text colours. A
  line's is `@text-red`, on its equation and result, and the note stays grey; a bare `@red` stays a highlight,
  so no saved sheet changes. The sheet has one Result colour in Settings, blue by default. The format bar gains
  a second row of dots. A chosen unit loses its tint ("No mark at all"), which reverses section 2's "always
  marked". Not asked: the last of two text colours wins; what is never recoloured; an edited line shows its
  source uncoloured; the bar's fixed word order; the suggestions list offers the format words after `@`.
- 2026-11-13, [sections 3](spec-v1.md#3-sheet-lines-every-form), [4](spec-v1.md#colours-and-rules), [10](spec-v1.md#ranges-and-lists) and
  [13](spec-v1.md#13-messages) (#94, agreed by Matheus: "needs to be able to handle multiple conditional formatting"): a
  rule is `@word if <condition>`, each word with its own `if`, any number per line. The first true rule wins
  per property and a plain format is the fallback. A condition reads any name so far plus `result`. On lists
  and tables it is tested per point. A condition that can't be decided is a warning and the result still
  shows. Rules are typed only: the bar leaves them alone. The format clause now starts at the first `@`
  outside a string, where it was the trailing `@` words, so an `@` in the middle of the code is the line's
  format error and no longer math.js's. Not asked: a line in error runs no rules; an assignment in a
  condition is a warning; `result` always means the line's value there; a failed point counts as not true;
  one warning per rule; the five warning wordings. Asked on 2026-11-13 while writing M4c: roots written out
  in one row take a rule's format only if every root is true, as a list's summary does ("Row only if all
  true").
- 2026-11-13, [sections 2](spec-v1.md#invariants), [4](spec-v1.md#chosen-width), [6](spec-v1.md#6-undo), [7](spec-v1.md#the-file) and
  [14](spec-v1.md#14-engineering-constraints) (#100, agreed by Matheus: "What we can is set the minimum width and the
  user can reduce more, but the user can increase it"): a math element has an optional chosen width, set by
  the resize handles and never below what its math lines need. Dragged narrower, it returns to automatic.
  Comments re-wrap live, math stays at the left, height stays automatic. It is one undo step and is saved with
  the element. This amends #29's box that always fits its content: resize handles no longer snap the width
  back. Not asked: stored as `customData.width`; a comments-only floor of about 120 px; a rotated element
  resizes along its own axis; a left handle can change reading order; print uses the laid-out width.
- 2026-11-13, [sections 2](spec-v1.md#terms), [4](spec-v1.md#title-format), [6](spec-v1.md#6-undo) and [7](spec-v1.md#the-file) (#95, agreed by
  Matheus): a title has a format, stored beside it and set from its own three-row bar: bold, italic,
  underline, left, centre or right, four sizes (13, 16, 20 and 26 px), the six text colours, and a highlight
  over the whole header band. The text stays as typed. This reverses #64's "takes no format" and "the title
  has no bar". With no format a title looks as it did. Not asked: stored as `customData.titleFormat`, holding
  only what differs; each press is one undo step; Ctrl+B, Ctrl+I and Ctrl+U; the title's width at its size
  counts toward the floor; emptying the title removes its format.
- 2026-11-14, [section 16](spec-v1.md#16-milestones-and-finish-line) (agreed by Matheus on the map
  [Spec for the second improvements batch and the Obsidian plugin, before M5](https://github.com/matheus-sancha/excalimathpad/issues/114),
  from his second batch): a new milestone, M4d Plugin & panel, built before M5, in sixteen issues (#135 to #150), the plugin
  first ("Plugin first"). M4b's work-laptop check (#85) is closed as superseded ("Close as superseded"); the
  history rewrite is its own last by-hand issue ("Own [Matheus] issue, last"); the Settings `<select>` Delete
  defect is fixed in the panel footing issue ("In the panel footing issue"). Each entry below is one of the
  map's decisions; the ticket it names holds his chosen options, word for word. Items after "Not asked:" are
  choices made while writing this spec, for Matheus to confirm on the PR. Not asked: the listing's screenshot
  is taken for the version submitted, not for `0.1.0`, because the plugin ships before the Format tab.
- 2026-11-14, [sections 1](spec-v1.md#1-what-v1-is-and-what-it-isnt), [12](spec-v1.md#hosted-build) and
  [12a](spec-v1.md#12a-obsidian-plugin) (#115, #116, #126, #128, #130, agreed by Matheus): v1 is "for anyone, built
  around Matheus's own engineering work; free and best effort", and gains a second home, an Obsidian
  community plugin built from the same source, for desktop, phone and tablet. It makes no network request,
  stores only in the vault, reads only the open sheet and a picked image, and is audited for both on every
  pull request. One semver for both homes, first `0.1.0`, released from an Actions button as a draft. The
  hosted app's work-laptop fallbacks are dropped. This replaces section 12's "no versions, tags or release
  notes" and "an Obsidian plugin, planned after v1". Not asked: a failed vault write's notice wording.
- 2026-11-14, [sections 2](spec-v1.md#invariants), [7](spec-v1.md#a-sheet-in-a-vault) and [13](spec-v1.md#13-messages) (#124, agreed by
  Matheus): a vault sheet autosaves the Obsidian way; Save, Open, `●`, the leave question, the recovery copy
  and the untitled sheet are dropped there; New sheet by command, ribbon and folder menu; an outside change
  reloads an idle tab and writes a conflict copy for a busy one. The web app's saving is unchanged. ADR 0004
  gains a note. Not asked: the conflict notice's wording; a newer or unreadable file is refused in the view
  as on the web.
- 2026-11-14, [sections 8](spec-v1.md#inside-an-obsidian-tab) and [11](spec-v1.md#11-print) (#129, agreed by Matheus): inside an
  Obsidian tab, ☰ is the web's minus the file items; the theme follows Obsidian with a per-tab override;
  Obsidian's core keys pass through; the panel stays in the tab and docks by the tab's width; Web Embed,
  Mermaid, Browse libraries, Copy as SVG and the command palette are hidden; four commands, no settings tab;
  everything bound to the view; M5's Print is a command there. Not asked: Print… also stays a ☰ item in the
  plugin.
- 2026-11-14, [sections 1](spec-v1.md#1-what-v1-is-and-what-it-isnt), [4](spec-v1.md#touch), [8](spec-v1.md#on-a-phone) and
  [12a](spec-v1.md#releases) (#127, #130, agreed by Matheus): full editing on phone and tablet: a double tap opens a
  line; Done, ↑ ↓ and Edit on the Format tab, on every device; a tap shows a tip; a touch selection reveals
  unit slots and ⚙; quick keys; a bottom sheet on a phone. `isDesktopOnly: false` reaches strangers only after
  CI touch tests and the four-device checklist; betas carry it for Matheus. Below iOS 16.4 the view refuses
  the sheet. This replaces "v1 makes no promises on a touch device" for the plugin. Not asked: the bottom
  sheet about half the view with no line open; finger buttons at least 40 px; the quick keys' order.
- 2026-11-14, [sections 2](spec-v1.md#invariants), [4](spec-v1.md#problems) and [8](spec-v1.md#8-app-chrome) (#118, agreed by Matheus): a
  warning's `⚠` shows only while a line or the title of its element is open, or on its line while a jump
  flashes it; the badge counts errors only, and the panel opens on Problems at launch only for an error. The
  red `●` is unchanged. Fixed behaviour, no setting.
- 2026-11-14, [sections 2](spec-v1.md#terms), [3](spec-v1.md#3-sheet-lines-every-form) and [4](spec-v1.md#typeset-grid) (#119, agreed by
  Matheus): a comment line takes a format, as a clause before its `#`: bold, `@upright`, underline, `@S` /
  `@L` / `@XL` (13, 20, 26 px; M stays 15 px), the six text colours and the five highlights; no alignment, no
  rules; a note is unchanged; size or `@upright` on a math line is its error; the 320 px request scales with
  size. This replaces "Comment lines … take no format" and a comment line among the "never recoloured". ADR
  0005 is amended. Not asked: the order the Format tab writes a comment's words.
- 2026-11-14, [sections 2](spec-v1.md#terms), [4](spec-v1.md#format-tab), [6](spec-v1.md#6-undo), [8](spec-v1.md#sheet-panel) and
  [14](spec-v1.md#14-engineering-constraints) (#117, #121, agreed by Matheus): the Format tab, first of six icon tabs
  (Format, Symbols, Variables, Problems, Constants, Settings), replaces the format bar and the title's bar: a
  live sample, labelled rows of no-focus buttons, a hint when nothing is open, the title link; an edit opens
  the panel on Format and its end restores it; Ctrl+I on comments; undo unchanged. Panel presses skip
  `listenToCanvas`, with a panel-wide prevention on `document` in bubble. This replaces section 4's format
  bar and title's bar, and #95's "set only from the title's bar". Not asked: the hint wordings as written in
  section 13.
- 2026-11-14, [sections 3](spec-v1.md#3-sheet-lines-every-form) and [4](spec-v1.md#rules-list) (#123, agreed by Matheus): the
  Format tab's Rules list adds, removes, reorders and formats a line's rules while the condition is typed in
  the line; each row shows its live state or its warning; several words share one `if` as a joined word,
  `@text-red+red+bold if v > 3 m/s`, also valid on plain formats. This replaces "Rules are typed. The format
  bar never writes or changes one" and reverses the last map's out-of-scope "rule builder". #94's
  "two formats under one condition are written twice" stays valid input. Not asked: the joined-word error
  wording.
- 2026-11-14, [sections 1](spec-v1.md#1-what-v1-is-and-what-it-isnt), [4](spec-v1.md#symbols-tab) and [8](spec-v1.md#sheet-panel) (#122,
  agreed by Matheus): the Symbols tab, five groups (Greek, Operators, Functions, Logic, Sheet forms), inserts
  the text the engine already reads at the caret, by the joining, wrapping and spacing rules; one undo step
  each; with no line open, one selected element's last line opens. Constants rows insert their name. One
  catalogue feeds the tab and the typing suggestions. No engine change.
- 2026-11-14, [sections 1](spec-v1.md#1-what-v1-is-and-what-it-isnt), [2](spec-v1.md#invariants), [3](spec-v1.md#3-sheet-lines-every-form),
  [4](spec-v1.md#conditionals-and-text-typeset), [5](spec-v1.md#shown-result), [10](spec-v1.md#ranges-and-lists), [13](spec-v1.md#13-messages) and
  [14](spec-v1.md#14-engineering-constraints) (#131, #132, agreed by Matheus): readable one-liners only: `? :` and a lazy
  `if(cond, a, b)`, drawn as one flattened brace; `==` / `!=` compare text exactly, and text against a number
  is an error; a text result shows plain; `true` / `false` upright; a top-level `;` is the line's error; a list
  of texts counts each text. The pump sheet gains a pass/fail line. Mathcad's multi-line program and directive
  lines are out of scope. Not asked: the message wordings, apart from "split the line at the ;" and
  "can't compare text with a number"; `in <unit>` on a text is an error; a text has no unit slot.
- 2026-11-14, [sections 2](spec-v1.md#terms) and [8](spec-v1.md#math-guide) (#120, agreed by Matheus, who typed "Add Cheat Sheet
  but any other name?"): the **Math guide**, `docs/math-guide.md`, for a newcomer engineer, 17 sections, Write |
  Shows | Note tables, self-contained, opened from ☰ → Math guide above Excalidraw's Help in a dialog, offline,
  with every example run in CI. The README's Line forms and Keyboard Shortcuts move into it. Not asked: the
  dialog closes on Esc, ✕ or a click outside and is up to about 760 px wide; the skip marker and build tool
  are the Engineer's.
- 2026-11-14, [sections 1](spec-v1.md#1-what-v1-is-and-what-it-isnt), [8](spec-v1.md#8-app-chrome) and [12a](spec-v1.md#listing) (#130,
  agreed by Matheus): the listing's id, name and description; a users-first README that is also the listing
  page; Bug and Idea forms and `SECURITY.md`; the BRAT beta and the gate to submit; UI text in sentence case in
  both homes, so "Math Settings" becomes "Math settings". The rename lands with the lint, in M4d's first issue.
- 2026-11-14, [section 12a](spec-v1.md#data-protection) (#135, found while building, for Matheus to confirm on the PR):
  React DOM and Radix carry `createElement("style")` and `createElement("link")` in their own code, so the
  bundle audit lets through those library sites only, each known by a word near it, and the network-blocked
  run fails on any `<style>` or `<link>` added at run time. The allowlist also holds Excalidraw's Help links
  and its embed patterns, and the plugin turns embeds off (`validateEmbeddable={false}`) so none loads.
- 2026-11-14, [sections 7](spec-v1.md#a-sheet-in-a-vault), [12a](spec-v1.md#data-protection) and [13](spec-v1.md#13-messages) (#136, found
  while building, confirmed by Matheus: "all fine"):
  - **The vault image picker** takes over Excalidraw's image tool: Excalidraw 0.18 opens the operating
    system's file picker from inside `setActiveTool`, so the tool's button and its key 9 are stopped before
    Excalidraw hears them. The picker lists the vault's PNG, JPEG, GIF, WebP, BMP, AVIF and SVG files by
    path. The picked image goes at the centre of the view, sized as Excalidraw's own tool sizes a click-placed
    image, and is selected, as one undo step. An image over Excalidraw's own 4 MB cap is refused with
    Excalidraw's words; Excalidraw would first try to shrink it, and the plugin doesn't. Dropped and pasted
    images stay Excalidraw's.
  - **A busy tab with nothing to keep** (a line open but unchanged) reloads with no copy and no notice.
  - **A conflict copy whose name is taken** gets ` 1`, ` 2`… after the parenthesis, as New sheet numbers its
    names. If the copy can't be written, the tab keeps its work and shows the failed-write notice naming the
    copy; its next save then writes over the outside version, which Obsidian's File recovery and sync history
    still hold.
  - **New sheet** uses the ribbon icon `calculator`, and a create that fails shows
    `Couldn't create Untitled.excalimathpad: <reason>.` and opens no tab.
- 2026-11-14, [sections 8](spec-v1.md#inside-an-obsidian-tab) and [12a](spec-v1.md#data-protection) (after #136's hand check,
  agreed by Matheus; reopens #129's theme): a sheet's tab keeps "excalimathpad own light or dark setting",
  not Obsidian's mode, and the choice is "remembered" in `data.json`, so every sheet opens in the last mode
  chosen. Built in #137. Not asked: a tab already open keeps its mode when another tab switches.
- 2026-11-14, [sections 8](spec-v1.md#inside-an-obsidian-tab), [14](spec-v1.md#14-engineering-constraints) and
  [17](spec-v1.md#17-verify-first) (#137, for Matheus to confirm on the PR):
  - **The pop-out bridge**, Matheus's choice after the pop-out probe failed ("Build an event bridge"): a sheet
    tab in a pop-out window works as in the main window. The alternatives were to refuse pop-outs with a
    message, or to leave them broken and say so.
  - **A core key passes through by Obsidian's own mark:** it stops at the view only when Obsidian's keymap has
    acted on it (`defaultPrevented`), else it goes on to the sheet, so Obsidian's keys never break whichever
    phase its keymap listens in.
  - **Also hidden:** More tools' Generate heading, left empty once Web Embed and Mermaid go, and Excalidraw's
    AI items (`aiEnabled={false}`).
  - **Open Math guide** is registered with the guide (#148), and **Print…** with M5.
- 2026-11-14, [sections 12a](spec-v1.md#releases) and [17](spec-v1.md#17-verify-first) (#138, found while building, for Matheus
  to confirm on the PR):
  - **The Release button pushes last:** it bumps and tags locally, runs `npm run check` on the bumped build,
    then pushes the commit and tag to `main` together, and drafts the release only after the push, so a
    failed check changes nothing on `main`.
  - **The first release is the button's minor,** from `0.0.0`; `versions.json` holds `{}` until then and
    gains `"0.1.0": "1.7.2"` in that release's commit. The commit reads "Release x.y.z".
  - Not asked: the checklist's phone or tablet step says to skip it while `manifest.json` has
    `isDesktopOnly: true`, since Obsidian there doesn't load the plugin. `isDesktopOnly` stays `true` until
    Touch (#147).
- 2026-11-14, [section 8](spec-v1.md#sheet-panel) (#139, found while building, for Matheus to confirm on the PR):
  - **The launch tab waits for the opened sheet.** It was chosen from the sheet's first evaluation, which
    runs before the scene loads, so a sheet with errors opened on Variables (always, in a vault, where the
    file loads after the view mounts). The panel now opens once the sheet has started and all its math has
    been evaluated: in a vault, once the file is loaded; on the web, once a recovery offer is answered.
  - Not asked: the Problems badge reads "1 error" or "2 errors" to a screen reader.
- 2026-11-14, [sections 3](spec-v1.md#3-sheet-lines-every-form), [10](spec-v1.md#ranges-and-lists),
  [13](spec-v1.md#13-messages), [16](spec-v1.md#16-milestones-and-finish-line) and [17](spec-v1.md#17-verify-first) (#140, found
  while building, for Matheus to confirm on the PR):
  - **The pump sheet's pass/fail line** is an NPSH check at the operating point, lines 32a to 36 of
    [`pump-sizing.md`](acceptance/pump-sizing.md): an open lower tank, water's vapour pressure at
    20 °C, a 5 m suction lift, 10 m of the pipe and an entry and an elbow on the suction side, and a
    datasheet NPSH required of 3.5 m at the rated flow, growing as the flow squared. It reads `OK` at
    4" and `NOT OK` at 5", about 1 m from the limit either way, so CI runs both branches: the bigger
    pipe moves the pump out on its curve, where it needs more NPSH. The line carries the green and red
    rules of section 3's example. No other expected value changes.
  - **A text list's failed points** come last in its summary, `1 failed` (section 10 said nothing).
  - **A text typed as is is a plain input,** its result cell empty (section 3 said nothing).
  - **A `;` line fails every name it assigns,** so `x1 = 5; y1 = x1 * 2` gives "has an error above"
    for both below it; the check is read before the line forms, so a range or solve can't hide one.
  - **The unit against a bare number** writes the unit's value as a result does, `can't compare
    3 m / s with 0: give the 0 a unit`, in the sheet's system and Digits. A unit's ratio that cancels
    (`(2 m) / (1 m) > 1`) is a number to math.js and still compares.
  - **`<` with text and a number** is `can't compare text with a number`; `text can only be compared
    with == or !=` is for two texts.
- 2026-11-14, [sections 4](spec-v1.md#conditionals-and-text-typeset) and [17](spec-v1.md#17-verify-first) (#141, found while
  building, for Matheus to confirm on the PR):
  - **A conditional in an earlier branch keeps its own brace,** inside its row: only the last branch
    flattens (section 4 said nothing of the others).
  - **A brace that is an operand sits in brackets,** `(⎧ … ⎩) + 3`, as without them `+ 3` reads as part of
    the "otherwise" row. Not in a fraction or under a root, whose bar or sign already sets it apart.
- 2026-11-14, [sections 3](spec-v1.md#3-sheet-lines-every-form), [4](spec-v1.md#typeset-grid) and [13](spec-v1.md#13-messages) (#142,
  found while building, for Matheus to confirm on the PR):
  - **A comment line's clause error** shows as a math line's does in the gutter, a red `●` with the
    message on hover, and is listed in Problems and counted on its badge. The comment still shows, in the
    clause's other words: `@bold @text-red if x > 3 # Pumps` is bold. A comment has no result cell, so the
    message shows only there (section 4 said nothing).
  - **Any clause with no comment text is a blank line,** an unknown word or a rule in it too: `@blod` and
    `@bold if x > 1` are spacer rows with no error, as `@bold` is (section 3 named only a clause of
    format words).
  - **`@M` is not a word,** and the words are read as written: `@M` and `@l` are `Unknown format`. M is
    a comment's size without a word, as the table says.
  - **Suggestions read a clause at the start of a line as a comment's,** before its `#` is typed: a math
    line needs code before its `@`. There the list holds the comment words and never `if`.
- 2026-11-15, [sections 8](spec-v1.md#sheet-panel) and [14](spec-v1.md#14-engineering-constraints) (#143, found while building, for
  Matheus to confirm on the PR):
  - **An edit that ends from a press in the panel leaves the panel as it is.** A press in the Variables filter,
    or a row's jump, ends the edit; restoring then closed the panel under the pointer, in Chromium, when it had
    been closed before the edit. The user is working in the panel, so it stays. Esc, a press elsewhere or any key
    after the press puts the restore back.
  - **The panel-wide prevention in a vault** listens on the view's container, not the document (section 14).
  - **The Format and Symbols tabs** hold one line each until #144 and #146 fill them: "For now, format the open
    line or title with the bar beside it." and "Greek letters, operators and functions to insert at the caret
    come here."
  - **A line under a floating panel** is centred in the strip left of the panel, not in the window's middle as a
    jump centres, since the middle can still be under the panel.
- 2026-11-15, [sections 4](spec-v1.md#touch), [8](spec-v1.md#on-a-phone), [12a](spec-v1.md#releases), [14](spec-v1.md#14-engineering-constraints) and
  [17](spec-v1.md#17-verify-first) (#147, found while building, for Matheus to confirm on the PR):
  - **Two taps aren't a `dblclick`.** The contract test "Two taps become a `dblclick`" is now "Two taps reach
    the app first": the app takes Excalidraw's own double tap, a second one-finger touch within 300 ms. Excalidraw
    doesn't ask where the two touches land, so neither does the app: two quick taps in two places on a
    selected element open the second one's line, where Excalidraw would have opened its editor.
  - **On touch a slot shows only on a selected element,** so a tap on an unselected element's slot selects
    the element; the next tap opens the unit choice (section 4 said a tap opens it).
  - **Touch is the last press in the view:** any press there, the panel's included, decides whether the hint,
    the quick keys and a selection's slots are touch's. A mouse or a pen that hovers turns them back.
  - **The quick keys' `(` types only itself** when nothing is selected, since `)` is its own key, and wraps a
    selection; `,` is tight and the quotes are a pair, as the Symbols tab's `" "` is.
  - **The bottom sheet has a ✕,** and its heights are about half the visible view, and while a line is open
    the lesser of 15 rem and 45 % of it. A line already in the strip above it isn't moved.
  - **On a tablet narrower than 1229 px the floating panel covers More tools,** as on a small desktop window:
    its ✕ closes it.
  - **`isDesktopOnly` is `false` from here,** so the device checklist can run on a beta through BRAT
    (section 12a); the checklist is in `CONTRIBUTING.md` and the release's draft.
  - **Obsidian's lint flags the lookbehind test** once `isDesktopOnly` is `false`
    (`obsidianmd/regex-lookbehind`): `hasLookbehind` builds `(?<=a)b` on purpose, so it is a named exception in
    `eslint.config.mjs`. The community scanner may flag it too; that is for the preview scan (section 17).
- 2026-11-15, [sections 4](spec-v1.md#touch), [13](spec-v1.md#13-messages) and [17](spec-v1.md#17-verify-first) (found while building
  #147, proposed by the Engineer, for Matheus to confirm on the PR): **on touch the canvas hint names the taps.**
  With one math element selected, the hint under Excalidraw's toolbar read "Double-click a line or press Enter
  to edit" on every device. After a touch press it now reads "Double-tap a line, or tap Edit in Math settings":
  the double tap of [Touch](spec-v1.md#touch), and the Format tab's **Edit**, whose panel Math settings opens. It differs
  from the Format tab's touch hint ("Double-tap a line, or tap Edit") only in naming where Edit is, since the
  canvas hint shows while the panel may be closed. A mouse or pen press brings back the desktop wording, by the
  same last-press rule. Section 17's hint check gains the touch rule, read in the touch run.
- 2026-11-15, [section 12a](spec-v1.md#listing) (#149, agreed by Matheus on the screenshot he took): **the listing's
  screenshot shows the panel on Variables,** not Format, in Obsidian's dark theme with the sheet light.
  Matheus kept the screenshot as taken rather than retaking it. It is retaken only when the look changes a lot.
- 2026-11-15, [section 13](spec-v1.md#13-messages) (#179, a hotfix released in 0.2.1, for Matheus to confirm on the PR):
  **a complex value with a unit is a line error,** `a complex value with a unit can't be shown`, alone
  (`z = (3 + 4i) mm`, which showed math.js's own wording) or in a list (`r_t cos(theta) i`, the half-typed
  state of `… in mm`, which took the sheet down). Its value still reaches the lines below, and a complex
  value without a unit shows as before (`2i`). A throw from outside a line's own handling is now that line's
  error and the lines below still run; the full rule for unexpected failures is #180's.
- 2026-11-15, **M4e, M5 and 1.0.0** (agreed by Matheus on the map
  [Spec for the third improvements batch and M5 Print, to 1.0.0](https://github.com/matheus-sancha/excalimathpad/issues/172), written by its last ticket,
  [#187](https://github.com/matheus-sancha/excalimathpad/issues/187)). Six items from building a true-position sheet on his work laptop become milestone M4e, built
  before M5; the two are released as 1.0.0.
  - **[Section 4](spec-v1.md#unexpected-failures), 13, 14:** an unexpected failure stays as small as what failed
    ([#180](https://github.com/matheus-sancha/excalimathpad/issues/180), on the facts of [#173](https://github.com/matheus-sancha/excalimathpad/issues/173)).
  - **[Section 10](spec-v1.md#ranges-and-lists), 13, 14:** `a:b` and math.js's builders take the 10,000 limit; a large
    matrix is summarised ([#189](https://github.com/matheus-sancha/excalimathpad/issues/189)).
  - **[Sections 3](spec-v1.md#3-sheet-lines-every-form), [4](spec-v1.md#rules-list), [7](spec-v1.md#the-file), ADRs 0002, 0004, 0005:** a
    line's format is stored beside it, the file becomes format 2, a rule's condition is edited in the Rules
    list, and the line's field wraps ([#182](https://github.com/matheus-sancha/excalimathpad/issues/182), on [#175](https://github.com/matheus-sancha/excalimathpad/issues/175); the wrap width from [#190](https://github.com/matheus-sancha/excalimathpad/issues/190)). This reopens "the
    format travels with the line" (#119) and "the condition is typed in the line itself" (#123).
  - **[Section 8](spec-v1.md#sheet-panel):** the panel is 320 px, resizable from 280 to 480 px, docks above 640 px plus
    its width, and an edit opens Format only when it docks ([#181](https://github.com/matheus-sancha/excalimathpad/issues/181), on [#174](https://github.com/matheus-sancha/excalimathpad/issues/174)). This replaces the 384 px
    and 1229 px of #121 and #127.
  - **[Section 4](spec-v1.md#format-tab):** the sample is 13 px, wraps, and never draws a chart ([#185](https://github.com/matheus-sancha/excalimathpad/issues/185)). This
    replaces "as the sheet shows it" of #121.
  - **[Section 10](spec-v1.md#plots), 13:** a point, a circle, equal scales, square, all four margins set by the app
    ([#183](https://github.com/matheus-sancha/excalimathpad/issues/183), on [#176](https://github.com/matheus-sancha/excalimathpad/issues/176) and [#177](https://github.com/matheus-sancha/excalimathpad/issues/177)). Nothing in "Not in v1" is reopened.
  - **[Section 11](spec-v1.md#11-print), 1, 13, 16, 17:** Print is for a computer; Obsidian prints a hidden frame
    through the system dialog with no preview; the browser's own Print loses its cache; M5 is two issues
    ([#186](https://github.com/matheus-sancha/excalimathpad/issues/186)).
  - **Sections 12a, 14, 16:** the documents are split and the plugin trimmed before 1.0.0; budgets per
    plugin file and on `CONTEXT.md` from 1.0.0; this file stays the living spec ([#184](https://github.com/matheus-sancha/excalimathpad/issues/184), on [#178](https://github.com/matheus-sancha/excalimathpad/issues/178)).
  - **[Section 16](spec-v1.md#the-finish-line), 1, 12, [15](spec-v1.md#15-acceptance):** M6 is built after 1.0.0 and the finish
    line's PWA condition goes with it ("M6 after 1.0.0"); the true-position sheet is the second acceptance
    sheet and a Math guide example, and is the real calculation of condition 3 ("Acceptance sheet + guide;
    counts"); the order is "Safety and file format first".
  - **Written as the tickets read them, not asked one by one, for Matheus to confirm on the PR:**
    - *Failures:* "Report this bug" of the mock-up reads "Report this error".
    - *Limits:* a matrix is summarised past 20 values; the sweep's time limit is 1 s; a result that passes
      the limit from legal arguments is checked on its size.
    - *Stored format:* the key is `customData.formats`; a typed clause goes in front of the stored one, and a
      typed word that clashes with a stored one replaces it; the condition field has the line's suggestions;
      the open line shows no marker for a format; + Add rule fills the condition field, not the line; an
      empty condition is `a rule needs a condition`.
    - *Panel:* the handle's keys (← → by 16 px, Home); 28 px tabs at 280 px; the colour rows wrap at 280 px;
      the remembered open state counts only a docked panel's choice.
    - *Sample:* the title's sample is unchanged; the note reads "Its chart is drawn on the sheet." and the
      phone leaves it out; the table's scale has no floor; an error's message wraps.
    - *Plot:* the label's and the legend's wording; the six new messages; a circle always brings equal
      scales; `equal` needs x and y of one kind; the popover's three rows; the square sizes 220, 280, 360.
    - *Print:* "Print…" is the first ☰ item in the plugin; a failed build of the pages opens no dialog and
      shows `The pages couldn't be built, so nothing was printed.`; the plugin may set the window's title
      while the dialog is open; the frame's styles pass the audit; the web app may share the frame; the Page
      row fits at 280 px.
    - *Follow and wrap (with `0.2.1`):* the scroll isn't animated; a pan by hand is left alone until the
      caret next moves; a too-small visible area centres the row; the suggestion list doesn't move the view;
      a Format tab field doesn't move the view; the wrap width is measured once.
    - *Cuts:* math.js's help texts and Plot by name reach the web app too; 150 ms is the plugin's own figure
      on the work laptop, the phone recorded only; the module files follow `CONTEXT.md`'s entries.
    - *This ticket's own:* the milestone's name, "Room to work"; M4e ships as the beta `0.3.0`; Plot by name
      is done in the plot issue (#200), not the plugin-cuts issue; the budgets are set by a release issue
      after M5 (#203), not by M4e's last issue, since M5 adds code; the prototypes under `docs/research/` are
      deleted by the first issue; the true-position reference values (`TP` 0.1887 mm, `used` 75.47,
      `margin` 0.06132 mm) were worked by hand, not run.
- 2026-11-15, [sections 4](spec-v1.md#while-editing-a-line) and [8](spec-v1.md#8-app-chrome) ([#191](https://github.com/matheus-sancha/excalimathpad/issues/191), a fix released in 0.2.1; the rule
  agreed by Matheus in [#190](https://github.com/matheus-sancha/excalimathpad/issues/190)): **the math is always
  drawn on its box, and the view follows the caret.**
  - **The overlay can't be scrolled by the browser.** It was `overflow: hidden`, which the browser still scrolls
    to show the focused field: typing the 146-character plot line near the window's edge drew the math 671 px
    left of its box, and Enter 453 px above it, where it stayed after Esc.
  - **One follow rule** replaces the two scrolls of M4d (a line under a floating panel centred in the strip left
    of it; a line on a phone centred above the bottom sheet): the least distance that puts the caret's row inside
    the visible area less 48 px, in section 4. A jump from the panel still centres.
  - **Found while building, not asked; say on the PR if any is wrong:**
    - *A docked panel counts too.* Excalidraw draws its docked sidebar over the canvas's right (at 1366 px the
      panel covers x 990 to 1366 of the canvas), so the visible area ends at the panel's left edge whether it
      floats or is docked. #190 said "less a floating Sheet panel".
    - *The caret's row is the open field,* not the result beside it. A field wider than the visible area less
      both margins is followed at its caret; one that fits is kept whole in view.
    - *The caret is followed again when the visible area changes during an edit:* when the panel the edit opened
      is drawn, and on a phone when the keyboard or the sheet resizes (as M4d did). A window resize on a desktop
      doesn't.
    - *Only while the open field has the keyboard,* which is how a Format tab field doesn't move the view. A
      Format tab button rewrites the line with the field still focused, so it follows like a keystroke.
    - *← → Home End and a click in the field don't follow.* #190 lists opening, Enter, ↑ ↓ and typing; the next
      keystroke brings the caret back.
    - *Where a browser has no `overflow: clip`* the overlay stays `hidden` and each scroll is put back at once.
  - **Not verified:** Obsidian itself, a phone's real keyboard, Firefox and Safari. The follow run is headless
    Chromium at 1366 × 768 and 1000 × 800 against the built plugin; the phone's bottom sheet is the touch run's.
- 2026-11-16, [section 12a](spec-v1.md#releases) (found at the release, agreed by Matheus): **the two fixes are one
  release, `0.2.1`.** The crash fix (#179) was merged but never released by itself, so the Release button's
  patch after the overlay fix ([#191](https://github.com/matheus-sancha/excalimathpad/issues/191)) made `0.2.1`
  with both in it. Every "0.2.2" in this spec, `CONTEXT.md` and the code's comments now reads 0.2.1; there is no
  0.2.2. The issues and the pull request for #191 still say 0.2.2 in their titles and text.
- 2026-11-16, [section 4](spec-v1.md#while-editing-a-line) ([#196](https://github.com/matheus-sancha/excalimathpad/issues/196), found while building, for Matheus to confirm on the
  PR): **the wrap width is measured a second time, once, when the panel the edit opened is drawn.** "The wrap
  width is measured once" (#190) would measure it before the Format tab's panel covers the canvas's right, so
  the first line opened would wrap under the panel. A pan or a resize during the edit still doesn't re-wrap.
  Written into the section as the build read it, not changes to an agreed rule, and also for him to confirm:
  the field shares the wrap width with its row's result and note columns as they are when the line opens, so a
  result that grows while typing (an error's message) can widen the element until the line closes, and the
  field's rows don't jump at each keystroke; the field is never narrower than about 20 characters, as before;
  the wrap width is in the sheet's px (240 px at 100 % zoom); a caret at a row's end counts as on the next row
  for ↑ and ↓; the suggestion list opens under the caret's row.
- 2026-11-16, [section 10](spec-v1.md#plots) ([#200](https://github.com/matheus-sancha/excalimathpad/issues/200), found while building, for Matheus to confirm on
  the PR): **a single value's axis takes the unit it was typed in.** "Each axis uses its arguments' display
  units, else the unit system" would title the true-position chart `dx [µm]` and label its point
  `(80, −50) µm`, since the unit system shows 0.08 mm as 80 µm; the agreed example is `dx [mm]` and
  `(0.08, −0.05) mm`. So in the two-value form an argument with no `in` takes the one unit its value carries.
  Lists and curves keep the agreed rule. Written into the section as the build read it, not changes to an
  agreed rule, and also for him to confirm: the point's label uses a true minus sign (−), as the tick numbers
  do; with `labels direct` the legend keeps its point and circle rows; a curve and a circle are cut at the
  frame; each linear axis shows at least three tick numbers; equal scales leave a log axis alone; the
  popover's Point and Circle take several entries split at `;`.
- 2026-11-16, [sections 10](spec-v1.md#plots) and [11](spec-v1.md#11-print) ([#81](https://github.com/matheus-sancha/excalimathpad/issues/81), found while building, for Matheus to confirm on
  the PR): **a point's label prints without its halo.** Chromium writes haloed SVG text into a PDF twice (the
  halo's stroke and the text's fill), so the true-position label came up twice in the PDF's search, which #81's
  acceptance forbids. The page is white, so only a curve or circle under the label shows through. The screen
  keeps the halo.
- 2026-11-16, [sections 11](spec-v1.md#11-print) and [13](spec-v1.md#13-messages) ([#81](https://github.com/matheus-sancha/excalimathpad/issues/81), decided by Matheus after
  Verify first): **in Obsidian, before the system's print dialog opens, a notice names the paper to choose
  there** (`Choose A4, portrait in the print dialog.`, from the sheet's Page setting). His probe in Obsidian
  1.15.1 found that the dialog prints on the paper chosen in it, not on `@page size`, so "the app's pages are
  the paper's pages" holds only when the two match. The route stays the hidden frame and the system's dialog;
  an area export as an image is a separate issue after 1.0.0 (#221).
