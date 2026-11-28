Research for wayfinder ticket #414, 2026-11-28.

# Each pre-1.0.0 feature's state, size and dependencies

**Question** ([#414](https://github.com/matheus-sancha/excalimathpad/issues/414), on the map
[#412](https://github.com/matheus-sancha/excalimathpad/issues/412)): for each feature the map
puts before 1.0.0, what is its state today, what does it add to the plugin's size, and what
does it depend on? The features: the assistant's proposals and attachments, the formula
library, formulas with symbols, the Excalidraw upgrade, M6 (the offline PWA), Export (#221),
the chat on a phone and a tablet, and the refactors #204 and #205.

**How each fact is marked.**

- **[M]** measured. Today's sizes come from `npm run build:plugin` then `npm run audit:plugin`,
  run on 2026-11-28 at `321687f`, whose tree is `main`'s (`e79e271` merges it with no other
  change). Other [M] figures were measured by the commit or spec line cited.
- **[E]** estimated. Who estimated it is named: the spec, or this note.
- **[R]** read from the spec, an issue, the code or git, not run.
- **[I]** inferred from the facts beside it.

## Answer

- **Size room [M].** Today `main.js` is **3,597,089 bytes** against `BUDGET` 3,600,000 (2,911
  left) and the 5,000,000-byte cap (1,402,911 left). `styles.css` is **567,520** against 584,000
  (16,480 left). Every feature below that adds code goes over `BUDGET` in its first ticket. The
  interim-step rule in [8a, The release](../spec-v1.md#the-release) and
  [9a, How it is built](../spec-v1.md#how-it-is-built) covers that.
- **Everything specced fits under the cap, with about 0.2 MB left [E].** The upgrade
  (+500,242 [M]), nerdamer (+414,578 [M]) and the assistant's two slices (≤55,000 [E, spec])
  bring `main.js` to about 4.57 MB. The library (about 0.18 to 0.22 MB [E]) brings it to about
  4.75 to 4.80 MB. That leaves 0.20 to 0.25 MB for Export and the chat on a phone, neither of
  which is sized.
- **The "plus 5%" budget rule stops working near the cap [I].** A `BUDGET` is the measured size
  plus 5% ([`scripts/audit-plugin.mjs`](../../scripts/audit-plugin.mjs)). Above 4,761,905 bytes
  that lands over 5,000,000. So at least the last raise before 1.0.0 needs a rule of its own
  (the cap itself, or a smaller margin).
- **Ready to build from tickets:** proposals (6 open), attachments (5 open), the library (21
  open, 3 closed), symbols (11 open, 1 closed) and the upgrade (4 open, 4 closed on its branch).
  **Specced, no tickets:** M6. **Neither specced nor ticketed:** Export and the chat on a phone.
  Each needs a map of its own first. **One ticket each:** #204 and #205.
- **The strongest dependencies:**
  - Proposals' new elements (#319) come before the second half of attachments' #328.
  - The symbols release comes before the library's joining ticket, #393.
  - The upgrade's merge (#273) has to carry everything merged to `main` since 2026-11-20:
    114 commits, including the assistant, the Formulas tab and the bridge.
  - #204 and the symbols engine tickets both edit `evaluate.ts`.
  - #205 comes after every ticket that edits the spec.
- **Visible in a release cut from `main` today [R]:**
  - the Formulas tab, with one entry ([#413](https://github.com/matheus-sancha/excalimathpad/issues/413)
    hides it);
  - **the Math assistant's first slice**, which is 0.7.0's. Its switch has been on in every
    build since #312, and its last two tickets, #313 and #314, are still open.

| Feature | Spec section and readiness | Tickets open/closed or estimated | On `main` / visible today | Size added to `main.js` | Depends on / clashes | Hand gates |
|---|---|---|---|---|---|---|
| **Proposals** (assistant, 2nd slice) | [8, Math assistant: Proposals](../spec-v1.md#math-assistant), [14](../spec-v1.md#14-engineering-constraints), issue order in [16](../spec-v1.md#the-test-period). Complete; 6 Verify first items in [17](../spec-v1.md#17-verify-first) (the column first, #319) | 6 open, 0 closed ([#317](https://github.com/matheus-sancha/excalimathpad/issues/317)–[#322](https://github.com/matheus-sancha/excalimathpad/issues/322)) | Nothing: no proposal code in `src/` [R]. Its own build switch per part (spec 14) | ≤40,000 [E, spec] | Needs #310, #311 (closed): unblocked. Its #319 comes before #328's second half. Two parts ship separately | Release checklist's Proposals line in the vault and the web app with Anthropic (#322); model-behaviour items in 17 |
| **Attachments** (assistant, 3rd slice) | Math assistant: Attachments, 14, 16. Complete; 10 Verify first items (pop-out in Obsidian first, #326) | 5 open, 0 closed ([#326](https://github.com/matheus-sancha/excalimathpad/issues/326)–[#330](https://github.com/matheus-sancha/excalimathpad/issues/330)) | Nothing [R] | ≤15,000 [E, spec]; no library | Needs #310 (closed). #328's "Turn this into a sheet" needs #319. The spec counts the quiet week before 1.0.0 from the release that completes this slice | #326: pop-out paperclip, drop, paste on the Windows PC before merging; #328: one real-key run; #330: checklist with Anthropic and Google, once in a pop-out |
| **Formula library** | [8a](../spec-v1.md#8a-formula-library). Complete, but written as a `1.x.0` after 1.0.0; 8 Verify first items | 21 open, 3 closed (#371–#394, parent [#370](https://github.com/matheus-sancha/excalimathpad/issues/370)) | #371 (placing payload), #372 (Rectangle, with its book check in CI), #373 (the tab). **The Formulas tab shows in both homes** with one entry; Place on sheet dimmed | Tab +5,094 [M, #373]; SVGs 80–100 kB [E, spec]; the other 41 entries' data and words about 75 kB [E, this note]; storage, placing, export about 20–40 kB [E, this note, unverified] | #413 before any beta. #393 needs the symbols release merged. Placing (#374, #376) and figures (`insertImage`) are built on 0.18.1 and must hold on the canary. Bottom-sheet fit: 7 icons and ✕ = 320 px | **#392: Matheus checks all 42 entries and figures against the books**; the assistant's instruction hand checks (#391); figures in the dark theme; phone toolbar tap (17) |
| **Formulas with symbols** | [9a](../spec-v1.md#9a-formulas-with-symbols). Complete, but written as a `1.x.0` after 1.0.0; 8 Verify first items | 11 open, 1 closed (#398–#409, parent [#397](https://github.com/matheus-sancha/excalimathpad/issues/397)) | #398's bridge (`src/math/bridge.ts`), imported by no app code: nothing visible, and `main.js` holds no nerdamer [M: 0 matches] | nerdamer 414,578 [M, spec] (401,535 stubbed); bridge and words not measured, perhaps 10–30 kB [E, this note] | Chain from #399. Engine tickets #399–#402 edit `evaluate.ts`, as #204 does. Joins the library through #393 | #409: **a 1.0.x build opens and saves a symbols sheet** (no 1.0.x build exists before 1.0.0); nerdamer on a phone in the plugin; nerdamer's maintenance |
| **Excalidraw upgrade** | [8, The Excalidraw upgrade](../spec-v1.md#the-excalidraw-upgrade), issue order in 16. Complete; 9 Verify first items | 4 open, 4 closed ([#266](https://github.com/matheus-sancha/excalimathpad/issues/266)–[#273](https://github.com/matheus-sancha/excalimathpad/issues/273)) | Not on `main` (0.18.1). #266–#269 are on branch `excalidraw-upgrade` (`95e218b`, 2026-11-21), 114 commits behind `main` | +500,242 [M, #269: 3,404,028 on 0.18.1 → 3,904,270 on the canary], measured on the branch's older base; `styles.css` +50,419 [M] | Its merge (#273) carries the assistant, the tab and the bridge onto the canary. The file format rises for every sheet (#270), to 3, since format 3 for a conversation was withdrawn (#248). Should land before Export and M6 [I] | #273: the five items and new keys in Obsidian on the work laptop; a sheet refused on a second device; the device checklist |
| **M6 Offline PWA** | [12](../spec-v1.md#12-offline-pwa). Short but concrete, with a ready config in [`offline-pwa.md`](offline-pwa.md); 2 Verify first items | None. About 4–5 to cut [E, this note]: fonts self-hosted, service worker and precache with the update prompt, icons, `file_handlers` and `launchQueue`, the hand check and the release | Nothing: no `vite-plugin-pwa` in `package.json` [R] | 0 to the plugin: web build only [I]. The web precache is about 2 MB of WASM chunk plus fonts [R, `offline-pwa.md`] | The font copy path was read on 0.18.1 (`dist/prod/fonts`), so building after the upgrade avoids doing it twice [I]. Needs the hosted build deploying (`CLOUDFLARE_PAGES_PROJECT` set: unverified) | Install, Windows "Open with", saving back to an opened file, working offline; 192 and 512 px icons to make |
| **Export** (#221) | **Not in the spec.** [#221](https://github.com/matheus-sancha/excalimathpad/issues/221) lists 6 open questions | 1 open (#221). Needs a map: about 6 questions, then about 4–6 build tickets [E, this note] | Nothing | Not estimated: depends on the route. A PDF needs a library; a picture may not [R, #221] | Excalidraw's export API is the one the upgrade renames (#266) [I]; the print view, if "print selection" joins | A Verify first item: typeset math drawn into a picture in the built plugin with the network blocked; on a phone and a tablet |
| **Chat on a phone and a tablet** | **Not in the spec:** "after 1.0.0, as a fresh effort" ([Math assistant, Not in v1](../spec-v1.md#math-assistant)) | None. Needs a map with device spikes first [I] | Nothing: the plugin passes the assistant's ports only on a computer [R] | Not estimated; the chat's code exists already [I] | Attachments (a camera photo); **clashes with 8a's bottom-sheet fit**: an eighth 40 px icon makes 360 px, over the 320 px the library's rule fills | On a device: requests reaching a provider from Obsidian's mobile app, `secretStorage` there, the keyboard under the bottom sheet's field, a camera photo |
| **#204 Split `evaluate.ts`** | None needed: a refactor | 1 open ([#204](https://github.com/matheus-sancha/excalimathpad/issues/204)) | — | About 0 [I] | `evaluate.ts` has grown from 1,895 lines (when measured) to **2,252** [M, `wc -l`]. Clashes with the symbols engine tickets and any other engine work [I] | None |
| **#205 Fold the change log** | None needed: documents only | 1 open ([#205](https://github.com/matheus-sancha/excalimathpad/issues/205)) | — | 0 | "Once the spec has stopped moving": after #418 and every feature ticket that edits the spec. About 100 top-level log lines today [M, `grep`] | Behaviour differences found go to Matheus |

## What a release built today would show

- **The Formulas tab** [R, [`src/App.tsx`](../../src/App.tsx), the `formulas:` slot]: an
  eighth icon tab in both homes, a seventh in the phone's bottom sheet. It has the filter box,
  the seven groups and one entry, Rectangle. Opened, the row shows its formulas, inputs and
  source, and **Place on sheet** is drawn dimmed: `FormulasTab` gets no `onPlace` from App.
  [#413](https://github.com/matheus-sancha/excalimathpad/issues/413) is the fix, due before
  0.6.0.
- **The Math assistant's first slice** [R]. [Section 14, Off until it is
  proved](../spec-v1.md#14-engineering-constraints), and `assistantSwitch.ts` (folded into `featureSwitches.ts` by #420),
  put the switch on in every build since #312, on a computer. The spec's table puts the
  assistant in 0.7.0, and 0.7.0's #313 (paste) and #314 (guide, real conversations, release)
  are open. So a 0.6.0 cut from `main` ships the chat a release early, with the Math guide not
  yet describing it [I]. #413 rules this out of its own scope ("Switching anything of 0.6.0's
  or 0.7.0's off"), so it falls to [#415](https://github.com/matheus-sancha/excalimathpad/issues/415).
- **Nothing else.** The bridge is not imported, proposals and attachments have no code, and
  the upgrade is on its branch.
- **Prior art for #413.** `assistantSwitch.ts`, read by `vite.config.ts` and
  `esbuild.plugin.mjs` into `__ASSISTANT__`, is a working build-time switch with an
  environment override.

## The size, step by step

| Step | `main.js` | How known |
|---|---|---|
| Today, `main` | 3,597,089 | [M] this run |
| + the upgrade | 4,097,331 | +500,242 [M on the branch's base]; adding it to today's size assumes the canary's growth doesn't depend on the app's code [I] |
| + proposals and attachments | ≤4,152,331 | ≤40,000 and ≤15,000 [E, spec] |
| + nerdamer and the symbols code | about 4.57–4.59 MB | 414,578 [M, spec]; the rest [E, this note] |
| + the formula library | about 4.75–4.80 MB | SVGs 80–100 kB [E, spec]; entries and code [E, this note] |
| Left for Export, the phone chat and slack | about 0.20–0.25 MB | [I] |

This agrees with the spec's own figure: "with the Excalidraw upgrade and nerdamer, `main.js` is
about 4.6 MB, about 0.4 MB under the 5,000,000-byte cap"
([After 1.0.0](../spec-v1.md#after-100)). The library then takes about half of that 0.4 MB.
`styles.css` is far from its cap: 567,520 today [M], about 618,000 with the upgrade [I].

## Notes per feature

**Proposals.** Spec, tickets and the issue order are complete ([16, the second slice's issue
order](../spec-v1.md#the-test-period)). Every ticket is unblocked, since #310 and #311 are
closed. #319 starts with its Verify first item, the column. The two parts, new elements and
line changes, each have a switch and can ship apart. The 40,000-byte ceiling is the spec's
estimate, and going over it stops the ticket that turns a part on (#321).

**Attachments.** Spec and tickets are complete. #326 ends with a hand check in an Obsidian
pop-out before it merges. #328 is split by the spec: its Files instructions can ship alone,
and "Turn this into a sheet" waits for proposals' #319. The spec counts the quiet week before
1.0.0 from the release that completes this slice ([16](../spec-v1.md#the-test-period)), so
moving the library or symbols before 1.0.0 means that sentence has to change [I].

**Formula library.** 8a is detailed down to the tests, but its text places the release after
1.0.0: "minor release (`1.x.0`) after 1.0.0", "Until that release nothing here is built"
([8a](../spec-v1.md#8a-formula-library), [The release](../spec-v1.md#the-release)). The same
wording is in the parent issue #370 and the release ticket #394. Bringing it before 1.0.0 is a
spec edit of those lines, not new behaviour.

- **Size.** Its three closed tickets cost 5,094 bytes for the tab [M]. The rest is estimated:
  the spec's 80–100 kB of SVGs (about 2 kB each, not measured, a Verify first item); this
  note's about 75 kB for the other 41 entries' data and words (Rectangle's source is about
  0.5 kB of data and 1.5 kB of words in two tables); and an unverified 20–40 kB of code.
- **The release gate is the book check** ([#392](https://github.com/matheus-sancha/excalimathpad/issues/392)):
  Matheus, with each cited edition open, checks all 42 entries and figures, and the release
  waits for all 42. The ticket is blocked by the seven entry and figure tickets (#378–#384).
- **#393 is built by whichever release ships second.** It needs the symbols release merged.

**Formulas with symbols.** 9a is complete but also written for after 1.0.0. One of its hand
checks, "a 1.0.x build opening and saving a sheet with a symbols line keeps every line's text"
([17](../spec-v1.md#17-verify-first), #409), names a build that doesn't exist before 1.0.0. So
do the release notes' line and [Files and older builds](../spec-v1.md#files-and-older-builds)
[I]. Shipped before 1.0.0, those name the previous beta instead.

- **The engine.** #398's bridge is merged and tested, but no app code imports it, so `main.js`
  holds no nerdamer. The bundle has 0 matches, and commit `6a8a92a` says the same.
- **Size.** The ticket that first imports it (#399, by its chain) takes about 0.41 MB at once,
  over `BUDGET` by far, so the interim-step rule applies there.
- **#204.** #399 to #402 change how a line is read before math.js, inside `evaluate.ts`, which
  #204 splits into four files [R, 9a].

**Excalidraw upgrade.** Tickets #266 to #269 are closed, on the
branch `excalidraw-upgrade`, whose last commit is from 2026-11-21 [R, `git log`]. Open: the
format rise (#270), Tab, bucket and lasso (#271), Preferences (#272), and the merge with its
hand checks (#273).

- **The merge has grown.** `main` has moved 114 commits since the branch's base (`8ab1ef1`,
  2026-11-20). #273's first step was written for "rename, Language and, if it is there,
  0.6.0's work". It now also covers 0.6.0's tickets, the assistant's first slice, the library's
  three tickets and the bridge.
- **The format number.** #270 sets it by "the next free one": `main` is at `FORMAT = 2`
  ([`src/file/sheetFormat.ts`](../../src/file/sheetFormat.ts)), and the conversation's format
  3 was withdrawn ([#248](https://github.com/matheus-sancha/excalimathpad/issues/248)), so it
  is 3 [I].
- **Size.** The +500,242 bytes is Excalidraw's own code, with CodeMirror trimmed [M, #269's
  commit `aeab833`]. The branch's `BUDGET` is 4,100,000. Today's `main` plus that growth would
  be about 4,097,331 [I], so #273's measurement sets it again.
- **Who depends on it.**
  - Export uses Excalidraw's export API, which the canary renames [I].
  - M6 copies Excalidraw's fonts from a package path read on 0.18.1 [R, `offline-pwa.md`].
  - The library's placing and toolbar-tap rules (#374, #376) are built on 0.18.1's toolbar,
    and the canary moves the image tool into More tools [R, [the upgrade](../spec-v1.md#the-excalidraw-upgrade)].

**M6.** Section 12 is short, but with research #22's config
([`offline-pwa.md`](offline-pwa.md)) it splits straight into tickets [I]: no map needed. It
has no tickets today.

- **Size.** It touches only the web build, so the plugin's size is unchanged [I].
- **Before it can ship:**
  - 192 and 512 px PNG icons, which the repo doesn't have ([12](../spec-v1.md#12-offline-pwa));
  - the hosted build actually deploying (CI's `deploy` job is skipped while
    `CLOUDFLARE_PAGES_PROJECT` is unset; this proxy refused the Actions API, so whether it is
    set is unverified);
  - the hand checks in [17, M6](../spec-v1.md#17-verify-first): installing, the Windows "Open
    with" association, saving back to an opened file, and precaching the lazy chunks.
- **Other edits.** [12a, Data protection](../spec-v1.md#data-protection) has a line M6 deletes:
  Excalidraw's fonts from esm.sh.

**Export (#221).** Not in the spec. #221 lists open questions:

- the gesture;
- where the picture goes;
- PNG or SVG, the scale and the theme;
- what an element cut by the edge shows;
- the route that draws typeset math into a picture, verified in the built plugin with the
  network blocked;
- whether "print selection" belongs here.

That is a map of its own before tickets [I]. Its size can't be estimated until the route is
chosen. #221 notes a PDF would need a PDF library in the plugin, and that one of the reasons
for Export is phones and tablets, where Print… doesn't exist.

**The chat on a phone and a tablet.** Not in the spec. It is "a fresh effort", and nothing of
it was checked on a device: requests from Obsidian's mobile app, the secret storage there, the
keyboard under a field in the bottom sheet, a photo from the camera ([Math assistant, Not in
v1](../spec-v1.md#math-assistant)). That makes it a map with device spikes before any ticket
[I].

- **The clash, which this note found [I].** 8a sizes the phone's bottom sheet at "seven 40 px
  icons and ✕: 320 px" with the Formulas tab, and drops the bar's frame below 346 px to make it
  fit ([The Formulas tab](../spec-v1.md#the-formulas-tab)). A Math assistant tab there is an
  eighth icon, which needs 360 px at 40 px each. Whichever of the two is specced second has to
  decide that fit.

**#204.** One ticket, behaviour unchanged, with `npm run check` as its gate. Its measured
figure has drifted: 1,895 lines then, 2,252 now. Placed before the symbols engine tickets, they
build into the new files. Placed after, it splits their code too [I].

**#205.** One ticket, documents only. Its own text says "once the spec has stopped moving", so
it goes after the plan's write-up (#418) and after every feature ticket that edits the spec.
Otherwise every such ticket rebases onto a rewritten spec [I].

## Limits of this research

- **The upgrade's +500,242 bytes** was measured on the branch's base of 2026-11-20, not on
  today's `main`. That the growth adds unchanged is an inference. The branch was not built
  here.
- **Estimated, not measured:**
  - the library's size beyond its tab (the entries, code and SVGs);
  - the symbols code beyond nerdamer;
  - the assistant slices' ceilings (the spec's estimates).
- **Not sized at all:** Export and the chat on a phone. Their routes aren't chosen.
- **Not checked:** whether `CLOUDFLARE_PAGES_PROJECT` is set (the Actions API was refused here),
  and whether the canary keeps Excalidraw's fonts at the path M6's research used.
- **Not checked:** whether each open ticket's acceptance criteria still match the spec. This
  note read their blocking lines and first paragraphs only.
- **Verify first counts** are the bullets under each heading in
  [section 17](../spec-v1.md#17-verify-first) on 2026-11-28. Proposals' and attachments' are
  split by where the spec puts "The second slice" and "The third slice".
- **Ticket counts** are from the REST issues list on 2026-11-28, with the sub-issue lists of
  #370 and #397. The parents themselves are not counted.
