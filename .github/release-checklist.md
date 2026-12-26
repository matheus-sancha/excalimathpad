## Before Publish

Tick each one on this draft (docs/spec-v1.md section 12a, Releases; the same list is in CONTRIBUTING.md, Releasing):

- [ ] Install the release's three files in a test vault, by hand or with BRAT
- [ ] Open a sheet
- [ ] Type a line and see its result
- [ ] Close and reopen it, and see the line kept
- [ ] Rename a name from the ✎ on its Variables row, see every line that used it change, and take it all back with one Ctrl+Z
- [ ] Choose ☰ → Language → Português (Brasil), restart Obsidian, see it still chosen, then choose English again
- [ ] Repeat on one phone or tablet
- [ ] Run the odd-values probe, `npm run test:probe` (about 8 minutes), and see it pass
- [ ] For a release that changes `src/assistant/`, `plugin/assistant.ts` or a default model (otherwise say in the notes that the conversation was skipped): Math assistant, in the test vault and in the web app, with Anthropic and with one built-in that isn't Anthropic: enter the key; Check key; Send and accept the confirm; see the answer arrive as it is written; Stop one, and see it end; a wrong key reads "refused this key"; Remove
- [ ] For a release that changes proposals: Proposals, in the test vault and in the web app, with Anthropic: ask for a pump sizing sheet; see the card; Insert; Ctrl+Z; Insert again. Ask it to fix a line; Apply; Ctrl+Z. Edit that line by hand and see the row say it changed
- [ ] For a release that changes attachments or a default model: Attachments, in the test vault and in the web app, with Anthropic and with Google Gemini: attach a picture by the paperclip, by a paste and by a drop on the tab; attach a PDF; press Turn this into a sheet and Send; see the card's sentence and the notes that say where each value came from; take a file off and Send again. In Obsidian, once with the sheet's tab in a pop-out window
- [ ] Write in the release notes which providers were tried, and which were not
- [ ] For the formula library release and any release that changes an entry or a figure, the book check: every changed entry and its figure checked against the cited edition, its formula, form and locator
- [ ] For the Export release (`0.14.0`) and any release that changes `src/print/`, Export's chooser or its save routes: Export, in the test vault on the work laptop and on a phone, and in the web app: select a table and a plot beside it, Copy, and paste it into a document (on an iPhone, into Notes); Pick an area… across a table, Copy, and see it cut at the box's edge; Save… with nothing selected, and find the PNG where Obsidian's attachment setting says (in the web app, in the Save picker's folder); save again and see it numbered; Export pages… on the computer gives the PDF as Print… did; in airplane mode on the phone, the picture still has its math
- [ ] For a release that changes Excalidraw's version (`0.8.0` and `0.16.0`: the pinned canary; otherwise say in the notes that this was skipped), in Obsidian on the work laptop: a sticky note, a draw-to-shape arrow, a bucket fill, a lasso and a pie slice (right-click an ellipse) beside the pump sheet; Tab on a selected math element, and see it stay a math element; View mode on and off, and no line opens while it is on; the new keys N, B, Shift+X, Alt+Z, Alt+R, Alt+S and Ctrl+' against Obsidian's own; copy and paste in a pop-out window
- [ ] For a release that raises the file's format (`0.8.0` raises it to 3): a sheet it saved is refused by the release before it, on a second device; and tell the testers to update every device before one of them saves
- [ ] The device checklist, on an iPhone, an iPad, an Android phone and an Android tablet, before the first release with `isDesktopOnly: false` and before any release that changes touch, panel or overlay code (otherwise say in the notes that it was skipped): open a sheet from the vault; Add math from More tools, then a tap; double-tap a line and the title, and see the keyboard come up; Done, ↑ ↓ and Edit; format, with a rule; Symbols and the quick keys; a tap's tip, and the unit slots and ⚙ a touch selection shows; save, close and reopen; a sync round trip; on a phone, the bottom sheet stays above the keyboard; on a phone with Obsidian's Floating navigation on, Excalidraw's toolbar and the bottom sheet whole above its bar, a tool taking a tap; from `0.8.0`, a sticky note, draw to shape, a bucket fill, a lasso and ☰ → Preferences by touch
- [ ] Write each device's result, with the device and OS versions, in the release notes. If any device failed, don't publish: set `isDesktopOnly: true` in `manifest.json` and release again

