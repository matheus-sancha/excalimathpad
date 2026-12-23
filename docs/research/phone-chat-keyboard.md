Research for ticket [#535](https://github.com/matheus-sancha/excalimathpad/issues/535), 2026-12-22, for the
`0.15.0` map (the Math assistant's chat on a phone and a tablet).

# How the on-screen keyboard changes the view in Obsidian's mobile app, for a field in the bottom sheet

**Question.** On Obsidian's mobile app, how does the on-screen keyboard change the view, so that a
multi-line field in the phone's bottom sheet stays above it while typing? On iOS and Android: does the
web view resize or does the keyboard overlay it, what do `visualViewport` and Obsidian's own CSS
variables report, how does the bottom sheet already ride above the keyboard while a line is open
([section 8, On a phone](../spec-v1.md#on-a-phone); #147's touch run), and what differs for a chat
field that grows with its text? It ends with the rule the spec can state and what the device check
must measure.

**How it was found.** Nothing was run on a device or inside Obsidian's mobile app. Obsidian's mobile
JavaScript and CSS ship inside the desktop app too (its `app.emulateMobile` runs them), so the
**official desktop 1.15.1 package** was read: `obsidian-1.15.1.asar.gz` from
[Obsidian's release](https://github.com/obsidianmd/obsidian-releases/releases/download/v1.15.1/obsidian-1.15.1.asar.gz),
whose SHA-256 matched the `hash` in
[`desktop-releases.json`](https://github.com/obsidianmd/obsidian-releases/blob/master/desktop-releases.json)
(`P2gIwUIE…xTA8=`). It was unpacked by reading the asar header with a short Python script, and nothing
in it was run. 1.16.2 (the desktop beta) could not be fetched: `releases.obsidian.md` is outside this
session's network. The package does **not** hold the native shell (the iOS and Android projects, the
Keyboard plugin's native code, the web view's setup), and the phones now run **Obsidian Mobile 1.16**,
whose Native interface draws bars natively outside the web view
([1.16.0 changelog](https://obsidian.md/changelog/2026-12-02-mobile-v1.16.0/)). So what the native side
writes is known here only by how the web side reads it.

Labels:

- **[bundle]**: read in 1.15.1's `app.css` or `app.js`; `@N` is the character offset in the minified
  file, and the quoted text can be searched for.
- **[doc]**: official documentation, a changelog or a specification.
- **[plugin]**: another plugin's code or notes. Where they say something was **measured on a device**,
  that is marked **reported**: their claim, not checked here.
- **Inferred:** my reading of the above. Always marked.

No post by Obsidian staff on the keyboard was found. The forum replies found were from a moderator
asking for a recording ([2023](https://forum.obsidian.md/t/bug-bottom-button-bar-is-invisible-behind-the-keyboard/55016),
[2026](https://forum.obsidian.md/t/mobile-keyboard-opening-creates-large-blank-top-inset-above-note-title-on-android/112889)),
not explanations.

## Answer

1. **The keyboard overlays the web view; Obsidian shrinks its own app box instead** (iOS: strong
   inference; Android: inference). The page is always `100vh` tall and Obsidian subtracts the keyboard
   itself: `body.is-mobile{position:relative;height:100vh;…}` and
   `body.is-mobile .app-container{max-height:calc(100vh - var(--keyboard-height))}` [bundle `app.css`
   @513883]. Its mobile toolbar sits at `top:calc(100vh - var(--keyboard-height) - var(--mobile-toolbar-height))`
   [bundle @586430]. If the web view were resized, `100vh` would already exclude the keyboard and every
   one of these rules would count it twice. The toolbar animates by the change in `--keyboard-height`
   on **both** systems (iOS 300 ms, Android 350 ms) [bundle `app.js` @2701784], so the variable is
   non-zero on Android too. Android has been edge-to-edge since Mobile 1.9.0
   ([changelog](https://obsidian.md/changelog/2025-05-21-mobile-v1.9.0/)), where an app lays out the
   keyboard's inset itself
   ([Android](https://developer.android.com/develop/ui/compose/system/setup-e2e)), and Chrome's
   `interactive-widget` viewport rules "do not affect WebView"
   ([Chrome](https://developer.chrome.com/blog/viewport-resize-behavior)).
2. **The keyboard's height is `--keyboard-height`,** an inline style on `<html>` that the native shell
   writes and `app.js` only reads (default `0px` in `:root`, [bundle `app.css` @508539]; read at
   `app.js` @2667884, @2701418, @2701784; copied to pop-outs with `--zoom-factor` @2273498). It is in
   neither the API (`Platform` in [`obsidian.d.ts`](https://github.com/obsidianmd/obsidian-api/blob/3dd534d82a0bba0cc383657c95d83fa351646d72/obsidian.d.ts)
   has no keyboard field) nor the docs. The
   [Native interface page](https://github.com/obsidianmd/obsidian-developer-docs/blob/22f4ae4b133fef74969695a84827673d6ee1a6e3/en/Themes/App%20themes/Native%20interface.md)
   names only `--safe-area-inset-*`, `--native-header-inset` and `--mobile-toolbar-height`. Other
   plugins read it, Obsidian's own Importer among them ([plugin](#how-other-plugins-read-it)).
3. **`visualViewport` is not a reliable keyboard signal inside Obsidian.** Obsidian's own layout never
   reads it [bundle: its only uses are CodeMirror's and the image lightbox's]. One plugin reports that
   on the iPad app it **does not shrink** for the keyboard
   ([FineNotes](https://github.com/Joost-8/FineNotes/blob/1c6710aa461f964f9918ae8438176ed442acb90f/docs/TRAPS.md),
   reported). Whether it shrinks on an iPhone or on Android is unverified.
4. **`--keyboard-height` changes at once; the app box follows only after the keyboard's animation.**
   While the body has `keyboard-animating` the box is back to full height:
   `body.is-mobile.keyboard-animating .app-container{max-height:100vh}` [bundle @514064], and no
   `app.js` code sets that class, so the shell does. A chat plugin measured the gap at about
   420 ms, on a screen 874 pt tall (an iPhone, inferred): its composer "sat frozen at bottom 802,
   behind the keyboard" while Obsidian's toolbar glided up to 487
   ([smart-second-brain](https://github.com/s2b-dev/smart-second-brain/blob/e07f404dc8ed7c63d2aa4efbd04420fa7d1da476/src/views/chat/Chat.svelte),
   reported).
5. **The sheet today stays above the keyboard because its box shrinks, not because of
   `visualViewport`** (inferred). `useKeyboardInset` (`src/canvas/BottomSheet.tsx`) sets `bottom` to
   how far the view's box reaches below the visual viewport's bottom. With an overlay keyboard and a
   `visualViewport` that doesn't shrink, that is 0, and the sheet sits at the bottom of a box that
   Obsidian has shortened. So the result is right after the animation, but:
   - for about 420 ms the sheet, and the field in it, is behind the keyboard, then it jumps up;
   - `visible` (the sheet's `--sheet-visible`, so its height) is measured only on `visualViewport`'s
     resize and scroll and the window's resize. Shrinking the app box fires none of them, so the
     sheet keeps the height it had before the keyboard (inferred);
   - App's caret follow (`src/App.tsx`, on a phone) listens to the same two events, so the open line
     may not be followed again once the box has shrunk (inferred).
6. **Obsidian's floating navigation bar leaves while the keyboard is up.** It hides on
   `keyboardWillShow` and comes back on `keyboardWillHide` [bundle `app.js` @2688894], and a plugin saw
   the `.mobile-navbar` element taken out of the document on Android
   ([dynamic-views](https://github.com/churnish/dynamic-views/blob/c51f4c5992b264d4bc042c5beeb5073348b6ae94/docs/arch/full-screen.md),
   reported). Obsidian's own `--view-bottom-spacing` takes the keyboard off:
   `calc(var(--safe-area-inset-bottom) - var(--keyboard-height) + var(--navbar-height))` under
   `.is-phone.is-floating-nav` [bundle @594516]. With the keyboard up that is negative, so our view's
   `padding-bottom: var(--view-bottom-spacing, 0px)` (`plugin/styles.css`) is clamped to 0
   ([CSS Values 4, range checking](https://www.w3.org/TR/css-values-4/#calc-range)), as it should be
   (inferred). If iOS also adds the keyboard to `env(safe-area-inset-bottom)` while it is open, which
   one plugin suspects
   ([Perun](https://github.com/noiseweaver/Perun/blob/01998539beabeedb26e9514d2cc402aabf96703f/docs/progress/2026-10-29-obsidian-iphone-layout.md),
   unverified), the view would keep a strip of about the bar's height empty above the keyboard.
7. **A chat field differs from a line's field in five ways** (section [A chat field that grows](#a-chat-field-that-grows)):
   no line is open, so the sheet is the tall one and its height is the stale one; the sheet must hold
   still while the field grows inside it; nothing follows a caret but the field itself; a native
   control of 1.16 may float above the keyboard over Send; and Enter on a phone's keyboard can't be
   Shift+Enter.
8. **The rule** (below): place the sheet's bottom at the keyboard's top, read as the smaller of the
   visual viewport's bottom and `innerHeight − --keyboard-height`, again on Obsidian's keyboard events,
   on `--keyboard-height` changing and on the view's own resize. While the chat field has the keyboard
   the sheet takes a fixed height above it, and the field grows inside it to a cap, then scrolls.

## Resize or overlay

**iOS.** Obsidian uses Capacitor's Keyboard plugin: `Si=window.Capacitor&&Ao.getPlatform()!=="web"`
(@714859) and `Fs=Si?oo("Keyboard"):null` (@715185) [bundle `app.js`]. Stock Capacitor has four resize
modes on iOS: `native` (the default: "The whole native Web View will be resized"), `body`, `ionic` and
`none` ("Neither the app nor the Web View is resized")
([Capacitor Keyboard README](https://cdn.jsdelivr.net/npm/@capacitor/keyboard@8.0.3/README.md)).
`app.js` never calls `setResizeMode`, so the mode is in the native config, which isn't in the package.
**Inferred:** `none`. `native` would double-count against the `100vh − --keyboard-height` rules, and
`body` would fight `body.is-mobile{height:100vh}`. The plugin isn't the stock one: `app.js` calls
`Fs.hasPhysicalKeyboard()` (@3333179) and `Fs.isMultiWindowMode()` (@2700409), which stock Capacitor
doesn't have, and reads `hasPhysicalKeyboard` off the hide event (@2699890). Another plugin's research
reached the same reading from 1.14.5's package
([the-archive-search](https://github.com/wScottSh/the-archive-search-obsidian-plugin/blob/2fc12c8d1ac75f85a7bf8feb10e0e1a9c569b2ab/docs/research/obsidian-mobile-keyboard.md)),
and Copilot's chat writes that "Obsidian … already resizes mobile workspace tabs for the keyboard"
([obsidian-copilot](https://github.com/logancyang/obsidian-copilot/blob/f51137c0d0b1839153e7f8f24245a957db44153f/apps/obsidian/src/styles/tailwind.css)).

**Android.** The `resize` option is iOS-only in Capacitor (README above). The Android shell isn't in
the package. What the web side shows [bundle `app.js`]: the toolbar's `animateToKeyboardHeight` moves
by the `--keyboard-height` delta on `S.isAndroidApp` too (350 ms, `cubic-bezier(.22,.25,0,1)`), and on
Android the toolbar's `update()` also follows `multiWindowModeChanged` (@2700053–2700409).
**Inferred:** the same overlay and `--keyboard-height` model, since a resized web view plus that
animation would move the toolbar twice. A forum report on a Samsung with Android 16 shows a blank band
above the keyboard in Mobile 1.12.7 and 1.13.6
([forum](https://forum.obsidian.md/t/mobile-keyboard-opening-creates-large-blank-top-inset-above-note-title-on-android/112889));
a moderator doubted it was vanilla Obsidian. It shows Android's handling has had faults, not which
model it uses.

**The viewport.** `index.html` sets `width=device-width, initial-scale=1.0, maximum-scale=1.0,
user-scalable=no, viewport-fit=cover` [bundle], with no `interactive-widget`, which a web view ignores
anyway (Chrome, above).

## What each signal reports

| Signal | Keyboard down | Keyboard up | Source |
| --- | --- | --- | --- |
| `innerHeight`, `100vh` | Full height | **Full height** (inferred, from the overlay model) | [bundle] `app.css` rules above |
| `--keyboard-height` on `<html>` | `0px` | The keyboard's height, from the start of its animation | [bundle] @508539; timing reported by smart-second-brain |
| `.app-container` bottom | Full | Full while `keyboard-animating`, then `100vh − --keyboard-height` | [bundle] @513883, @514064 |
| `visualViewport.height` | Full | Unchanged on the iPad (reported, FineNotes); iPhone and Android unverified | [plugin] |
| `visualViewport.offsetTop`, `scrollY` | 0 | May become non-zero when WebKit pans to show a focused field behind the keyboard (inferred) | [plugin] True Recall resets `scrollY` to 0 ([`useKeyboardInset.ts`](https://github.com/pieralukasz/true-recall/blob/61fd290f8e4bdb56a7dacbc5eeee6747c00ec246/packages/obsidian/src/preact/useKeyboardInset.ts)) |
| `window` events | — | `keyboardWillShow` (Capacitor's payload carries `keyboardHeight`, README above) and `keyboardWillHide` with `hasPhysicalKeyboard` | [bundle] @2688894, @2699890; [doc] |
| `Platform.mobileSoftKeyboardVisible` | `false` | Set by the shell; not public | [bundle] default @692703 |
| `--view-bottom-spacing`, floating bar | `safe-area + bar height` | `safe-area − keyboard + bar height`, so ≤ 0, and the bar is gone | [bundle] @594516, @2688894 |
| `--view-bottom-spacing`, no floating bar | `0` (`.is-phone`) | `0` | [bundle] @514311 |

Obsidian reads `--keyboard-height` with `getComputedStyle(document.documentElement)`, so a plugin can
too. Two Obsidian rules don't fit the plain overlay reading, and are left open: the Importer, an
Obsidian repository, moves its settings button bar **down** by
`translateY(var(--keyboard-height, 0px))` "to follow Obsidian's bottom chrome"
([Importer `styles.css`](https://github.com/obsidianmd/obsidian-importer/blob/fa9444a188459f227b07ec121ad03d26bd6b301a/styles.css)),
and the floating bar's `margin-bottom` subtracts the keyboard [bundle @581061]. Both act on chrome that
the keyboard hides anyway. **Unexplained.**

## How the bottom sheet rides above the keyboard today

What the code does (read in this repository at `cf3b3aa`):

- `useKeyboardInset(sheet)` measures the sheet's `offsetParent` (the `.excalidraw` box) against the
  visual viewport: `bottom = max(0, box.bottom − (vv.offsetTop + vv.height))` and `visible` = the part
  of the box above that line. It measures again on `visualViewport` `resize` and `scroll` and on the
  window's `resize` (`src/canvas/BottomSheet.tsx`).
- The sheet is `position:absolute; bottom:0` in that box with the inline `bottom`, and its height is
  `--sheet-visible × 0.5`, or `min(15rem, × 0.45)` while a line is open (`src/canvas/SheetCanvas.css`).
- `visibleArea` (`src/canvas/selection.ts`) and the suggestions' `listGoesAbove`
  (`src/overlay/MathElementView.tsx`) cut the visible area at the visual viewport's bottom too.
- The touch run checks this against a page that **shrinks** (`setViewportSize`, as a keyboard that
  resizes the page), which is the resize model, not Obsidian's (`scripts/touch-run.mjs`, and
  [the history](../spec-history.md), #147: "not against `visualViewport` itself").

Under Obsidian's model (inferred, from the table):

- **After the keyboard has settled** the box has shrunk, `bottom` is 0 and the sheet is at the box's
  new bottom: above the keyboard. This holds whether or not `visualViewport` shrinks, and it is why
  the formula never counts the keyboard twice: both sides are positions on the screen.
- **During the animation** (about 420 ms, reported) the box is still full height, so with a
  `visualViewport` that doesn't shrink the sheet stays behind the keyboard and then jumps.
- **The sheet's height doesn't follow:** the box shrinking fires no event the hook listens to, so
  `--sheet-visible` keeps its pre-keyboard value. With a line open the compact cap (240 px) hides it;
  with no line open, the chat's case, the sheet stays half of the **full** view in a view that has lost
  the keyboard's height.
- **The caret follow may not run again** after the box shrinks, for the same reason.
- **If WebKit pans** the page to show the focused field during the animation, `scrollY` or
  `vv.offsetTop` stays non-zero after it, and the whole Obsidian layout sits shifted. True Recall saw
  cause to undo that (above).

None of this has been seen on a device: [section 17](../spec-v1.md#17-verify-first) still lists
"`visualViewport` with a real keyboard (#147)", and "whether the bottom sheet shows that field above a
real keyboard" (#197).

## Obsidian Mobile 1.16: Native interface

From 1.16.0, on iPhone and on Android 12+ phones, "navigation bars, buttons, menus, alerts, sheets,
notices, search fields, and the formatting keyboard" are native, on by default; `body` gets
`has-native-chrome` ([developer docs](https://github.com/obsidianmd/obsidian-developer-docs/blob/22f4ae4b133fef74969695a84827673d6ee1a6e3/en/Themes/App%20themes/Native%20interface.md)).
On Android it switches off in the tablet layout (same page). 1.16.1 added an editor toolbar "above
the keyboard" with its own settings
([1.16.1 changelog](https://obsidian.md/changelog/2026-12-09-mobile-v1.16.1)). A chat plugin reports
that under 1.16's native iOS chrome "its keyboard-dismiss button floats above the keyboard whatever the
toolbar payload says (verified on-device)", over its own send button (smart-second-brain, above;
reported). Whether that shows for a plain `<textarea>` that isn't Obsidian's editor is unknown. In
1.15.1 the web toolbar shows only when Obsidian's own editor has focus (`update()`, @2701418), so a
plugin's field gets none. Nothing in the 1.16 pages says how `--keyboard-height` changes.

## On a tablet

The Sheet panel there is Excalidraw's sidebar, docked or floating, inside the same `.excalidraw` box
([section 8, Sheet panel](../spec-v1.md#sheet-panel)). Its field ends at the box's bottom, so it rides
on Obsidian's shrinking of the app box, with the same delay (inferred). The floating bar isn't drawn
on a tablet (`body.is-tablet .mobile-navbar{display:none}`, [bundle] @581061). A hardware keyboard or
the iPad's floating keyboard should leave `--keyboard-height` at 0 (inferred from `hasPhysicalKeyboard`
on the hide event; unverified). Obsidian 1.9.0 fixed "toolbar placement on iPad when using Stage
Manager or the floating keyboard" (1.9.0 changelog, above), so those are cases to try.

## A chat field that grows

Today's field is a `<textarea rows={3}>` with `resize: vertical` (`src/assistant/Chat.tsx`,
`src/assistant/AssistantTab.css`); it doesn't grow. Against a line's field:

1. **The sheet is the tall one, and its height is the stale one.** A chat field opens no line, so the
   sheet isn't `compact` and is `--sheet-visible × 0.5`, measured before the keyboard (above). After
   the keyboard, half of what is left is small: one plugin's iPhone, 874 pt tall, had its
   keyboard-plus-toolbar top at 487 (smart-second-brain, reported), so less than about 420 pt for
   Obsidian's header, the view and the sheet. Half of the view is then under 200 px, about the tab
   row, "Goes with your message", three rows and Send, with no room for the conversation
   (**estimate**, not measured). The spec has to give the sheet a height while the chat field has the
   keyboard.
2. **The sheet must hold still while the field grows.** If its height followed the field, every new
   row would move the tab row and the list. The field grows upward inside a sheet of fixed height, the
   conversation above it shrinks and keeps its newest message in view, and past a cap the field
   scrolls inside. `field-sizing: content` grows a field by CSS from Safari 26.2 and Chrome 123
   ([MDN compat data](https://github.com/mdn/browser-compat-data/blob/main/css/properties/field-sizing.json));
   older iOS has neither, so growing by `scrollHeight` is the path that works on every device.
3. **Nothing follows a caret but the field itself.** The caret follow (0.2.1) scrolls the canvas for
   an open line. A textarea keeps its own caret in view while its bottom is above the keyboard. If it
   is behind the keyboard (the 420 ms window), WebKit may pan the page instead (inferred), which is
   one more reason to lift the sheet at `keyboardWillShow`, not when the box shrinks.
4. **A native control may sit over Send** on 1.16 with Native interface (above).
5. **Enter.** The spec says "Enter sends; Shift+Enter starts a new line"
   ([section 8, The conversation](../spec-v1.md#math-assistant)). A phone's keyboard has no Shift+Enter,
   so the chat on a phone can't start a new line unless Enter does, and an Android keyboard's Enter can
   reach a textarea as `beforeinput` `insertLineBreak` with no Enter key (the line field handles this
   in `src/overlay/MathElementView.tsx`;
   [FineNotes](https://github.com/Joost-8/FineNotes/blob/1c6710aa461f964f9918ae8438176ed442acb90f/docs/TRAPS.md)
   saw the same). That is a decision for the map: Enter as a new line on touch with Send the button,
   or Enter sends and no new lines. It changes the line under the field, which section 13 holds.

## How other plugins read it

| Plugin | What it does | Source |
| --- | --- | --- |
| Importer (Obsidian's) | `translateY(var(--keyboard-height, 0px))` on its button bar | [`styles.css`](https://github.com/obsidianmd/obsidian-importer/blob/fa9444a188459f227b07ec121ad03d26bd6b301a/styles.css) |
| Copilot (chat) | View padding from `--view-bottom-spacing`, else `safe-area − keyboard`; a drawer's chat capped at `100vh − top − --keyboard-height` | [`tailwind.css`](https://github.com/logancyang/obsidian-copilot/blob/f51137c0d0b1839153e7f8f24245a957db44153f/apps/obsidian/src/styles/tailwind.css) |
| Smart Second Brain (chat) | Moves its composer out of the leaf and places it by Obsidian's toolbar formula, `100vh − --keyboard-height − toolbar`, to escape the 420 ms gap; slides it in step with the keyboard | [`Chat.svelte`](https://github.com/s2b-dev/smart-second-brain/blob/e07f404dc8ed7c63d2aa4efbd04420fa7d1da476/src/views/chat/Chat.svelte) |
| True Recall | Takes the largest of `keyboardWillShow`'s height, `innerHeight − vv.height − vv.offsetTop` and `--keyboard-height`; undoes WebKit's pan; scrolls the focused field in view at 90, 300 and 650 ms | [`useKeyboardInset.ts`](https://github.com/pieralukasz/true-recall/blob/61fd290f8e4bdb56a7dacbc5eeee6747c00ec246/packages/obsidian/src/preact/useKeyboardInset.ts) |
| FineNotes | "Read `--keyboard-height`, never `visualViewport`" | [`keyboard.ts`](https://github.com/Joost-8/FineNotes/blob/1c6710aa461f964f9918ae8438176ed442acb90f/src/view/keyboard.ts) |
| Dynamic Views | Keyboard up when `--keyboard-height > 0` | [`system-chrome.ts`](https://github.com/churnish/dynamic-views/blob/c51f4c5992b264d4bc042c5beeb5073348b6ae94/src/bases/full-screen/system-chrome.ts) |
| The Archive search | `min(layoutHeight − --keyboard-height, vv.height)` | [research note](https://github.com/wScottSh/the-archive-search-obsidian-plugin/blob/2fc12c8d1ac75f85a7bf8feb10e0e1a9c569b2ab/docs/research/obsidian-mobile-keyboard.md) |

## The rule the spec can state

For section 8, On a phone (and the chat's own part of the `0.15.0` map):

- **The bottom sheet's bottom edge is the keyboard's top.** The keyboard's top is the smaller of the
  visual viewport's bottom and the window's height less Obsidian's `--keyboard-height`; where neither
  says there is a keyboard, the sheet is at the view's bottom, above the floating bar's inset as
  today. It is read again on Obsidian's `keyboardWillShow` and `keyboardWillHide`, on
  `--keyboard-height` changing, on the visual viewport's resize and scroll, and on the view's own
  resize, so the sheet rises with the keyboard and not after it. Both terms are positions on the
  screen, so the keyboard is never counted twice where Obsidian has already shortened the view.
- **Its height is measured from the same line**, again on the view's resize.
- **While the chat field has the keyboard** the sheet keeps one height (to be chosen in the map, for
  example most of what the keyboard leaves), and the field grows inside it from its first row to a
  cap, then scrolls; the conversation takes what is left and keeps its newest message in view.
- **A line open** keeps the compact sheet, now placed by the same rule.
- The touch run gets a stand-in for Obsidian's model next to today's shrinking page: a page that
  keeps its height, `--keyboard-height` set on `<html>` with `keyboardWillShow` sent, and the app box
  shortened about 400 ms later.

## What the device check must measure

On the iPhone and the iPad (and the Android phone and tablet where the checklist has them), with each
device's iOS or Android version, Obsidian Mobile version, and whether Native interface and Floating
navigation are on. A probe build that writes these to a note is the practical way; the values come
from the page, not from screenshots.

1. **Keyboard down, then up and settled, for the chat field and for a line:** `innerHeight`,
   `visualViewport.height`, `offsetTop` and `pageTop`, `scrollY`, `--keyboard-height` on `<html>`, the
   body's classes (`keyboard-animating`, `has-native-chrome`), `env(safe-area-inset-bottom)` from a
   probe element and `--safe-area-inset-bottom`, `--view-bottom-spacing` and the view's computed
   `padding-bottom`, the bottoms of `.app-container`, the view and `.excalidraw`, and the sheet's and
   the field's `top`, `bottom` and `height`.
2. **The timeline of one keyboard opening,** each with a time: `focusin`, `keyboardWillShow` (and its
   `keyboardHeight`), the change of `--keyboard-height`, `visualViewport` and window `resize`, the
   view's box resizing, `keyboard-animating` on and off, and the sheet's bottom on each frame for a
   second. This settles whether the sheet is behind the keyboard during the animation.
3. **The keyboard's real top** against the sheet's bottom, from a screenshot with both in view: the
   gap or the overlap in points.
4. **What sits over the sheet** while the field has the keyboard: Obsidian's toolbar, a native
   button (1.16), the floating bar, and whether any of them covers Send.
5. **Typing eight lines** into the chat field: whether the page pans (`scrollY`, `offsetTop`), whether
   the caret stays in view, and what the on-screen Enter sends (`keydown` with `key` "Enter", or only a
   `beforeinput` of `insertLineBreak`).
6. **Leaving and turning:** hiding the keyboard with the system's button, a tap on the canvas,
   rotating with the keyboard up, the iPad's floating keyboard and a hardware keyboard (is
   `--keyboard-height` 0?), and Split View or Stage Manager on the iPad.

## Not verified

- Every claim about values on a device: nothing was run on a phone, a tablet or in Obsidian's mobile
  app, and nothing was run in a browser here (this environment has no Playwright browser).
- Obsidian **1.16**'s package and its native shell: only 1.15.1's web side was read. Whether 1.16
  still sets `--keyboard-height`, still uses `keyboard-animating`, and still hides the bar on
  `keyboardWillShow`.
- The iOS resize mode (`none` is inferred) and Android's handling (inferred from the toolbar's
  animation).
- `visualViewport` on the iPhone and on Android with the keyboard up (only the iPad's is reported, by
  another plugin).
- The 420 ms gap and the 874/487 pt figures: another plugin's measurement, on an unnamed iPhone.
- Whether `env(safe-area-inset-bottom)` grows by the keyboard on iOS (one plugin's guess).
- Why the Importer moves its bar down by `--keyboard-height`.
- Whether WebKit pans the page for a field behind the keyboard inside Obsidian.
- The 1.16 native keyboard-dismiss button over a plugin's own `<textarea>`.
- The "under 200 px" chat sheet: an estimate from the numbers above, not a layout.
- Negative `--view-bottom-spacing` clamping to 0 is read from the CSS specification, not run.
