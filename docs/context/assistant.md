# assistant

One module of Excalimathpad, as the code is today. [`CONTEXT.md`](../../CONTEXT.md) holds the
model, the terms and the load-bearing rules, and names every module; the behaviour is in
[the spec](../spec-v1.md), by the section numbers cited here. Read this file when an issue
touches this module, and keep it true in the pull request that changes the module.

**assistant** (`src/assistant/`, spec section 8, Math assistant; section 14, 0.7.0;
[ADR 0008](../adr/0008-math-assistant-calls-the-users-provider-directly.md)) — everything of
the Math assistant. It never calls the network or a store itself: both reach it through the
ports a home hands App. Depends on: text, math (the evaluation's types and the line as the
engine reads it), overlay (the reading order) and canvas's `sceneTexts` (a type). Built so
far: the first four issues of the first slice, which are the module, its ports, the switch
and its tab (#306), the setup: its record, both stores and the card (#307), the
listing (#308), the two adapters, their readers, the fixtures and the default models
(#309), the Send: the conversation, the chat, the first request's confirm, Show models
and Check key (#310), and the answer's form: the small Markdown, the chips, suggested lines
and Sent with this (#311). **It is on since #312,** which added the assistant run and turned
the switch on. Only a press makes a request: Send, Show models, Check key, and Try again or
Check key under a failed answer; a Send may hold one repair turn (#318). The third slice,
attachments (#326 to #330), is on in every build since #329, which added the assistant run's
steps 11 to 14 and removed its switch: files up to Send (#326), the files in the request (#327),
and the instructions, "Turn this into a sheet" and the card's sentence (#328) are built before it.

**The ports** (`ports.ts`). `AssistantPorts` is `{ request, store }`, App's `assistant` prop:

- `request: AssistantRequest` is shaped like the browser's own request function:
  `(address, { method, headers, body?, signal })` gives a promise of
  `{ status, headers: { get }, body }`, the body a `ReadableStream<Uint8Array>` read in
  pieces (or `null`). It rejects when nothing readable came back. The browser's own function
  fits it as it is, so each home passes a one-line wrapper.
- `store: SetupStore | null` keeps the setup, one record per device, as text: `read()` gives
  the text or `null`, `write(text)` replaces it, `remove()` forgets it. All three answer at
  once, and **may throw**: the error is the store's own and reaches the card. A store only
  keeps the text. `null` is a home with nowhere to keep one (an Obsidian older than 1.11.4):
  the tab then says so and draws nothing else.
- **The web's store** is `storageSetupStore(storage)`, one entry `excalimathpad.assistant`
  (`SETUP_ENTRY`) beside the panel memory's. `src/main.tsx` hands it
  `() => window.localStorage`, asked on each call and not caught, so this module names no
  browser storage and a blocked or full one throws into the keeper. **The plugin's store**
  is in `plugin/assistant.ts` ([plugin](plugin.md)). `sessionSetupStore()` is for tests.

**The setup** (`setup.ts`, section 8, The setup card). `Setup` is the record:
`{ provider, address, model, key, hosts }`, `provider` a built-in's id or `other`, `hosts`
the confirmed hosts (`confirmHost` adds one, after the first request's confirm).
`setupText` and `readSetup` are the only code that knows the record's text; `readSetup`
gives `null` for nothing, an empty entry or text that isn't a record, takes a built-in's
address from the constant whatever the entry says, and refuses a typed address that fails
the check. `setupKeeper(store)` is **the one keeper of a store** (a `WeakMap`), read once and
then held: `state()` is `{ setup, session, removed }`, with `subscribe` for
`useSyncExternalStore`; `save`, `removeKey` (writes the record again without the key) and
`forget` (the store's `remove`). When `write` throws, the keeper holds the setup itself and
`session` is the store's error, any copy of the key in it replaced by "…" and its last four
characters; the next Save tries the same store again. It is held above the tab because
Excalidraw removes a tab's content while another shows, and because every sheet tab of a
vault shares the plugin's one store. `keyEnding` is all of a key that is ever drawn.

**The address check** (`address.ts`, section 14, 0.7.0): `checkAddress(typed)`, pure, gives
the trimmed address and its host (with its port), or why Save refuses (`notUrl`,
`notHttps`, `credentials`); `hostOf` is the `<host>` the card's lines name.

**The card** (`SetupCard.tsx`, `AssistantTab.css`; its words are the text tables'
`assistant` group, [text](text.md)). It takes the keeper and whether the home is a vault
(where the key is kept reads differently). The key is in it only as the field's value
between a paste and Save. **Show models and Check key** (#310) read the card's fields as
they are (Save's refusals first) and ask `listModels` through the gate: Show models fills a
pick list, or says it couldn't and leaves the field; Check key says accepted, refused, the
provider's words, or that nothing came back with the origin the address must allow. A host
confirmed here before Save is kept by Save; one for the saved setup, at once. A label wraps its field only, never a button, or the button's words become
part of the field's name. `SetupCard.test.tsx` holds the card against fake ports,
`canary.test.tsx` the canary key in the real app, and `plugin/test/assistant.test.ts` both
in a vault. The panel run holds the card at 280 and 320 px, in English and Português, with a
typed address's field shown (#312).

**Where the ports come from.** `src/main.tsx` (the web) and `plugin/assistant.ts`
(`assistantPorts`, called by `SheetView`) are the only two files that name a
request API. `plugin/test/requestApis.test.ts` holds that, by whole words over every file's
text, comments included, and `plugin/test/webEntry.test.tsx` and `assistant.test.ts` what each sends: so **a comment in `src/` can't spell the browser's request
function's name** either, outside `src/main.tsx`. `plugin/test/` is left out of the check.

**On in every build** since 0.7.0 (#314, which removed the switch #420 had added). The web
home always passes the ports, and so does the plugin, on a phone and a tablet since 0.15.0 (#555). **App never reads a
switch:** it shows the assistant where it is handed ports (a fake `assistant` prop in the tests;
`SheetView`'s `assistant` option, `false` to see a tab without it, in
`plugin/test/assistant.test.ts`).

**On a phone's bottom sheet** (section 8, On a phone, 0.15.0, #553) the chat fills the sheet, by the
`.sheet-bottom` rules at the end of `AssistantTab.css`: the list takes what the rest leaves and
scrolls by itself, the field stays at the bottom, buttons are 40 px, and what still doesn't fit (the
setup card, a confirm) scrolls inside the sheet. `useNewestInView` (`Chat.tsx`) keeps the list at its
newest message as an answer arrives and the sheet changes height, unless the reader has scrolled
back. In the computer's panel the tab scrolls as one, so it does nothing there.

**On a phone and a tablet** (0.15.0, #554) App passes `device` (`vault.device`) to the tab, the card
and the chat. While Obsidian reports an on-screen keyboard (canvas's `onScreenKeyboard`), Return adds
a line and only Send sends (`useOnScreenKeyboard`), Android's `insertLineBreak` with no Enter key
included (`useLineBreakAlone`), and the line under the field is `fieldHintMobile`. On a phone
`useGrowingField` sizes the field by its `scrollHeight`, from one row to the six its CSS stops at. A
file named `image.jpg` is attached as `files.camera`. The card's words are `keptMobile` and
`notHttpsMobile`.

**The tab** (`AssistantTab.tsx`). App fills the Sheet panel's `assistant` slot with it,
inside a tab boundary, when it has ports; the canvas draws the tab's trigger (a speech
bubble), its heading and the More tools item ([canvas](canvas.md)), and App keeps the chat
when an edit opens ([app](app.md)). It takes the ports and `vault`, and draws the setup card
in `.assistant-tab`, or the line that it needs Obsidian 1.11.4 where the store is `null`.
App also hands it the open sheet's `conversation` and `sheet` (`AssistantSheet`, `sheet.ts`);
with both and a saved setup it draws the chat, whose field gives way to the card when the
key button opens it or when the setup can't send (a built-in with its key removed).
`place.test.tsx` holds its place against the real Excalidraw.

**The listing** (`listing.ts`, section 8, The listing and What a Send carries; section 14,
0.7.0). `listSheet(input)` is the one pure function: from the last evaluation (`elements`,
each `{ anchorId, title, source, formats, lines }`, which the overlay's `EvaluatedElement`
fits), the anchors' boxes, the scene's texts (`sceneTexts`, [canvas](canvas.md)), the
sheet's unit system and Digits, and the words of the language shown, to one of three:
`listing` (its `text`, its `counts` of math elements, lines and texts, and **the map**),
`empty` (no math element and no text) or `tooLong` (over `LISTING_LIMIT`, 200,000 by
`length`: both numbers and the refusal worded, the text never cut). Math elements and texts
go together in `readingOrder`. A line goes as `sentLines` gives it, `withFormat` with its
stored clause; a result, an error and a warning are worded through `wordMessage` in the
language given, and every mark is English. An empty result is `(function)` when the line
defines a function and `(input)` otherwise (a table and a plot have their own rows, a
comment line none): the engine marks neither, so a bare expression whose value is a function
reads as `(input)`. **From the symbols release** (section 9a, Everywhere else, #407) a
formula's row is `= <source> <unit> (formula)`: `formulaSource` ([math](math.md)) of its
`text`, and its `unit`, from the `formula` result, or from the line's `formula` variable where
the cell is empty (a formula that reads as its own equation; one that assigns no name has no
variable, so it reads as `(input)`). A symbols line's row is `= (symbols: F in kN, d in mm)`,
from the line's `symbol` variables, so it goes beside an error that still declares the names and
not where the line declares none. `resultRows` and `listedLine` give the same rows. A table's headers are its arguments as typed (`readTable`) with the
column's unit, and its first `TABLE_ROWS` (20) rows; a plot, its points and its failed
points; a solve line, its `solveDetails` on one `solve:` row. A line break in a text or a
message is written `\n` in a text, and folded to a space in a row. Nothing else of the scene
reaches it: the input holds no file name, no image, no shape, no title format, no rule state,
no Result colour and no Page, and the map's ids are never written into the text.
`listing.test.ts` holds the form mark for mark, what it never holds, the cap, the map, the
formula's and the symbols line's rows, and
every acceptance sheet and Math guide example in both languages. **The map**
(`ListingMap`): each label (`E2`, `E2:3`, `T1`) to its anchor or text element, the line's
index from 0 and the line's text as sent, and an element's title as sent. `chipTarget(map,
label, now)` is what a chip does after the sheet changed: `jumps`, `changed`, `gone` or
`unknown`. The Send (#310) keeps each message's listing, counts and map (`SentWith`).
`sheetNow` (`sheet.ts`) is the listing with each math element's name and line count, for
"Goes with your message", and the scene as the chips read it: each element's lines and each
text (`scene`) and each element's name now (`names`, as `elementLabel` names it). App's
`AssistantSheet.now()` gives it, cached until the sheet may have changed; its `jump` is the
Problems row's (App's `jumpTo`: scroll, select, the flash only for a line, a floating panel
closed, the keyboard to the canvas).

**The labels that drifted** (`drift.ts`, section 8, What a Send carries; #543, with `0.15.0`).
`withDrift(listing, entries, words)` is what the chat's `sentNow` sends in place of the sheet's
listing: the same object when no label the conversation cites has drifted, else the listing with
the rows after its last line, or `tooLong` when both together pass `LISTING_LIMIT`. So
`SentWith.listing`, the request, the repair turn and "Sent with this" hold the rows with no code of
their own. `entries` is the conversation before the message: Try again leaves out the message it
asks again and what failed. `driftedLabels(entries, map)` reads the labels with `readAnswer` and
each against its own message's map; `linesNow(sent, now)` pairs an element's lines then and now
(the longest common run, then a line that moved, then edited lines in order). The chips don't
use it: `chipTarget` still reads a line at its own number. `drift.test.ts` holds it.

**The provider constants** (`providers.ts`, section 14, 0.7.0): `PROVIDERS`, the four
built-ins in the setup card's order, each `{ id, name, address, adapter, defaultModel,
retires, checked, deprecations, pdf }`: `adapter` is `messages` (Anthropic) or `chat`; `pdf`
the PDF fact of section 8's Per provider (`document`, `file` or `image_url`; a typed address has
none, so `pdfOf(setup)` in `sheet.ts` is null for it); `retires`
is the default's retirement date or `null`, `checked` the day its provider's deprecations
page was last read, `deprecations` where, as plain text. OpenRouter's default is its own
name for Sonnet 5.5, `anthropic/claude-sonnet-5.5`, from its keyless `GET /models`. The
file imports nothing, so Node runs it as it is, for the Release button. **The card imports
the constants, so every build's `main.js` holds the four addresses,** switch on or off, each
once: `scripts/plugin-allowlist.json` names their hosts in its `reached` list, which the
bundle audit lets through (#307), and `providers.test.ts` fails when that list and the
constants' hosts differ, in either direction, and so does the bundle audit, which reads the
constants itself (`PROVIDER_HOSTS`, #312) and also fails when `main.js` names `https://` and
a reached host more than once (section 12a, Data protection). A key page in a cost line, and a
`deprecations` page, are plain text with no `https://` for that reason.

**The Release button's check** (section 12a, A default model's retirement):
`scripts/release-models.mjs`, a step of `.github/workflows/release.yml` before the version
is bumped, never of `npm run check`. `refusals(providers, today)` is the rule, a line per
default within 90 days of its `retires` or checked more than 180 days ago, each naming the
model and what to do; `scripts/release-models.test.mjs` holds it with fixed dates.

**The adapters** (`adapters.ts`, section 14, 0.7.0; ADR 0008), hand-written, no SDK, both
through the `request` port only. A `Target` is `{ address, adapter, provider, key }`
(`provider` null for a typed address); `Carried` is what a Send carries, in its order:
`{ model, instructions, guide, conversation, listing, message }`, the listing `null` on an
empty sheet. `sendRequest` and `modelsRequest` build a request; the key goes only into
`authorization: Bearer`, and nowhere for a typed address with none. **Files** (#327; section 14,
0.10.0, The request): a `Turn` and the `Carried` message may hold `files`, each a `FileOut`
(`{ number, kind, blob }`; the name shown never reaches an adapter). A message's
content is, per file, a text part `file <n>:` then the file, then the text; the last message's
starts with the listing (#544). `encodeFiles` makes each file's base64 when `ask` builds the request, in pieces of
786,432 bytes with a `window.setTimeout` pause between them, and nothing keeps it after; with no
file `ask` sends at once, as before. `sendRequest(target, carried, data)` writes the JSON with a
mark (a NUL and a random word) where each file goes, then joins the base64 in (`withFiles`):
through `JSON.stringify` 40 MB held the page for about 120 ms, joined about 55.

- **Chat Completions:** `POST <base>/chat/completions`, `{ model, stream, messages }`: one
  system message, the instructions and the guide joined by a blank line, then the conversation
  and the message. A turn that is only text goes as that text, not as parts. The model list is `GET <base>/models`.
- **Messages:** `POST <base>/v1/messages` with `anthropic-version` (`ANTHROPIC_VERSION`,
  `2026-10-21`) and `anthropic-dangerous-direct-browser-access: true`; `{ model, max_tokens,
  stream, system, messages }`, `system` the instructions and the guide with its cache mark as
  two text blocks. Every turn is blocks, and the last earlier turn's last block has the second
  cache mark (`turns`). `MAX_TOKENS` is 32,000, which `adapters.test.ts` holds
at least three times the 9,001 output tokens of the longest drafted sheet a Claude model wrote
(`messages/proposal-long.http`, #318; its blocks have a blank line after their `Title:`, as that
run wrote them, which the reader allows). The model list is
  `GET <base>/v1/models`, with the same two headers.
- **A file:** Messages, a picture an `image` block and a PDF a `document` block, each with a
  `base64` source and its media type; Chat Completions, a picture an `image_url` part with a
  `data:` address, a PDF by the provider's `pdf` fact: a `file` part (`filename` `file-<n>.pdf`,
  `file_data` a `data:` address), or at Google an `image_url` part with a `data:application/pdf`
  address. A typed address takes no PDF, so one it holds anyway (the setup changed mid-conversation)
  goes as a `file` part and its refusal is quoted. `sentName` (`attachments.ts`) is the fixed name.
- Either way the body's start, up to the end of the guide, is the same bytes on every Send, and
  while the conversation only grows, so is the rest up to the end of the last Send's last earlier
  turn, files included (#544; `adapters.test.ts` compares two bodies).

`ask(request, target, carried, signal, onText)` sends, reads the answer as it arrives
(`onText` gets the whole text so far) and gives an `Outcome`, never throwing: `answer`, `cut`
(no end mark, a dropped connection, or `cap` at the token cap, with or without text),
`stopped` (the signal), or `failed` with a `Failure` and what had arrived. `listModels` is
Show models' and Check key's request: the names, or a `Failure`.

**The stream reader** (`stream.ts`): `readEvents(body, signal)` gives each whole
server-sent event, `{ event, data }`, carrying an event or a character cut between two
pieces, skipping `:` comments, and cancelling the body when it stops early or the signal
aborts. The end marks are Chat Completions' `data: [DONE]` and Messages' `message_stop`; an
error inside a 200's stream (Anthropic's `error` event, OpenRouter's top-level `error`) is
read by the error reader.

**The error reader** (`errors.ts`, section 13, Math assistant, the notes under its table):
`readFailure(status, text, provider, key)` gives `refusedKey`, `unknownModel`, `noCredit`
(each built-in's own recogniser, never a typed address's) or `other`, each with `said`, the
provider's message from any of the six body shapes (`errorOf`), with the key hidden by
`hideKey` (`setup.ts`, the keeper's too). `nothing`, no answer the page could read, is the
port's rejection.

**The fixtures** (`fixtures/`, its `README.md`): `messages/` and `chat/`, one `.http` file
per answer, a header saying where it is from, then the status, the content type and the body
byte for byte. `fixtures/load.ts` reads them and is the fake `request` port, answering a few
bytes at a time. `adapters.test.ts` runs each adapter on every fixture at several piece
sizes, an abort, a cut-short stream, a failure with nothing readable, and the canary key,
which shows nowhere but a request's header; it fails on a fixture shaped like a key.
`npm run assistant:record` (`scripts/assistant-record.mjs`) re-records them by hand with
`ASSISTANT_PROVIDER` and `ASSISTANT_KEY`, takes the key and account ids out, writes nothing
unless the answer and the model list are both a 200, and refuses to run in CI. Anthropic's four
were recorded from the live API on 2026-11-22; `messages/answer-pieces.http` keeps the
documentation's answer in two pieces, which the live one wasn't, for the tests between pieces.
A new fixture may not show up in `npm test` until `node_modules/.vitest-cache` is deleted:
Vitest's module cache keeps the old list.

**The conversation** (`conversation.ts`, section 8, The conversation and What a Send
carries; section 14, The conversation is held outside the tab's content).
`createConversation()` is an external store, one per open sheet, held by App: `entries`
(each `Message` with its `SentWith`, each `Answer` with its `state`, `waiting`, `arriving`,
`answer`, `stopped`, `cut` or `failed`, its `failure` and a Check key's `check`), `busy` and
the field's `draft`. `send` runs `ask` with the instructions, the guide, that Send's listing,
`turnsOf` the entries before (each message and each answer's text, as the list shows it) and
the message; `retry` asks the last message again with the sheet as it is now, in place of
what failed; `checkKey` is `listModels` under a failed answer; `stop` aborts the request's
signal; `clear` (New chat) and `end` (the sheet closed) abort it and empty the list, and a
late piece of the old request changes nothing. **The repair turn** is in `run`, the Send's own
path: when the first answer ends whole, `repairOf` reads it against that Send's map, the sheet
`SendWith.check()` gives now and `SendWith.words`; with a repair it asks again with the same
`Carried`, the message and the first answer added as turns and the repair's message as the new
one, which the listing goes with, through the same port and the same `AbortController`, and never checks the second answer.
The answer's `repair` (`RepairState`) is `fixing` while it runs, then `replaced` (its text is now
the second answer's), `stopped`, `cut` or `failed`, each of the last three keeping the first
answer's text and its `state`. `createConversation(now, parts)` takes the build's
`PROPOSAL_PARTS`. `conversation.test.ts` holds it against the fake port, which answers a list of
fixtures in turn (`fakeRequest([...])`). It has no timer: `quietSince` is when
something last arrived, for the tab's 30-second hint (`QUIET_MS`, `answerWords.ts`).

**The chat** (`Chat.tsx`). The header (New chat, the key button), the list (the empty state
with the three suggested questions, each message as plain text with "Sent with this" under
it, each answer in the small Markdown, the status line, the failure's lines from `failureLines` with Check key and Try again), the
confirm, a too-long sheet's refusal, "Goes with your message" (pressed: each element and
its line count), the `<textarea>` and Send or Stop, and the hint. Enter sends, Shift+Enter
is a new line, Esc stops; a suggested question and Try again leave the open line first
(`leaveLine`). Every chat button has `tabIndex={-1}` and prevents its `mousedown`. A key in
the field never reaches Excalidraw: it is inside `.sheet-sidebar__keys`, and Excalidraw's own
document listener ignores a textarea; `conversation.app.test.tsx` holds it with a math
element selected (`m r 1 d`, Delete, Backspace), against the real Excalidraw, with the
control. **The first request's confirm** (`hostGate.tsx`, `HostConfirm.tsx`, section 12a, To
the one host): `useHostGate(confirmed).ask(reason, target, go)` runs `go` at once for a
confirmed host, else shows the confirm; Cancel sends nothing, Send or Continue calls
`confirmed` (the keeper's `confirmHost`) and then `go`.

**The answer's form** (section 8, An answer; section 14, 0.7.0). **The reader**
(`markdown.ts`, no dependency): `readAnswer(text, arriving)` gives blocks (`paragraph`, its
lines kept; `list`, ordered from its first number, a nested item a line of its item with its
mark; `code`, its lines unread) of parts (`text`, `bold`, `code`, `ref`). Everything else is
text: a heading, a table, a quote, raw HTML, a formula; a link is its text, an image its
words. It reads the whole text on every piece. While `arriving`, a last line that is only a
list's number or a fence's first backticks waits, and so does a tail that may yet be a label,
a link, a `*` run, a `\` or a `!`; an unclosed bold or inline code runs to the end.
`markdown.test.ts` cuts an answer at every character and holds that each block drawn is the
whole answer's, character by character as drawn. **`AnswerText.tsx`** draws the parts as text
in the chat's own elements, a code block with its mark and one Copy for its lines (#313: a
paste of several lines becomes lines; none for a block of blank lines; the button's own
window's clipboard; "Copied" for 1.5 s); `AnswerText.test.tsx` is the
hostile answers. **The chips** (`chips.ts`): `chipOf(map, label, now, words)` gives `{ state,
name, to }` or `null` for plain text (no map, or a label in none); a line in the panel's words
(`panel.line`), an element by its name now or, gone, as sent; a text by `firstWords` (four
words, 32 characters). `Chat.tsx`'s `ChipView` draws it: a button that calls `sheet.jump`, or
`<s>` when gone. An answer reads its labels against the `SentWith` of the message before it.
**Sent with this** (`SentWithView`) opens the sent listing in a `<pre>`, with its heading and
last line; an empty sheet's is a plain line.

**Proposals** (section 8, Proposals; section 14, 0.9.0; the second slice, #317 to #321).
**Both parts are on in every build since #321,** which removed their two build-time switches
(`__PROPOSAL_ELEMENTS__` and `__PROPOSAL_CHANGES__`, from #317). `PROPOSAL_PARTS` (`parts.ts`, which
imports nothing so Node runs it, re-exported by `proposal.ts`) is the build's pair, both `true`;
the reader, the repair turn, the conversation and the instructions still take a `ProposalParts`, so a
part off is tested (its mark isn't read; with both off it is the first slice exactly). **The reader**
(`proposal.ts`): `readProposal(answer, map, parts)`, pure, gives the proposed `elements` (title
and lines), the `changes` (label, anchor, line, the line as sent, the new lines), every marked
block that is neither with why (`refused`: `emptyElement`, `unknownLabel`, `textLabel`,
`elementLabel`, `emptyChange`, `sameLine`), and the text `before` the first proposed block and
`after` it with every proposed block taken out. A mark counts only on the line before a
fence, past blank lines (`fencedBlocks`, `markOf`; #318); it is read as the prototype's runs wrote it, in either case and
in bold. **The check** (`check.ts`): `checkProposal(sheet, proposal)`, pure, runs `evaluateSheet` on
copies of the sheet's blocks: the elements after the sheet, as its last blocks; each change alone,
where `fitLine(lines, at, sent)` finds its line (the sent number with the sent text, else the one
line with that text, else none; `lines` are the element's lines as `sentLines` gives them, each with
its stored clause), placed as Apply places it (`applyChanges`, below). It gives each proposed line's
result, the lines that fail (`lineFails`: an error, a list's or a plot's failed point), the names
assigned again with both values, the assumed inputs (proposed lines whose format's highlight is
yellow) and, per change, the line before and **the results below** (`below`, each a `BelowLine`:
every other line whose result the change alone changes, before and after, in reading order, the
change's own element's lines below it followed down) with the lines among them that turn into a
failure (`broken`). The comparison is the rename form's, `sameResult` (`src/math/sameResult.ts`,
[math](math.md)), called with no names. `SheetNow.check` (`sheet.ts`) is the sheet it runs on: each element's source and
stored formats in reading order, and the settings. **The card** (`ProposalCard.tsx`, its styles in
`AssistantTab.css`, its words the text tables' `assistant.proposal`): the heading, the line
changes, the new elements, the names and the assumed inputs; a line as source with its result
rows from the listing's own writer (`resultRows`, `listing.ts`: a table as its headers and row
count). It reads the sheet through `useDeferredValue`, so a key or a drag draws first; the sheet
runs from the open line's typed text, so a change to the line being typed stops fitting as it is
typed. A change's row (`ChangeRow`) is in one of three states, `data-state`: `applied` (below),
`fits` (Apply, before and after, and `Below`: "Changes N results below", or "Breaks N lines below"
in amber when any of them breaks, a press opening every one with its result rows marked `-` and
`+`), or `notFit` ("This line changed since the answer.", the new lines as source, no Apply). **In the chat** (`Chat.tsx`'s
`AnswerBody`): as an answer arrives its marked blocks are plain source (`AnswerText`'s `marked`);
once it ends with a proposal, the card stands where the first block stood; a stopped or cut-short
answer keeps its blocks as suggested lines. `proposal.test.ts` and `check.test.ts` hold the
reader and the check, `ProposalCard.test.tsx` the card in the chat, and `adapters.test.ts` the
ten fixtures (`fixtures/*/proposal-*.http`, written from the prototype's runs, both adapters).
**The repair turn** (#318; section 8, The check; section 12a). `repairOf(answer, map, sheet,
words, parts)` (`repair.ts`), pure: `null` when the answer holds no proposal (a part off reads no
mark) or every proposed line is clean (`needsRepair`: `lineFails` or a warning, on the proposed
lines only, never a line below a change), else `{ lines, message }`, the message `REPAIR_MESSAGE`
(the spec's, which `repair.test.ts` reads from it) and each proposed block under its mark with the
listing's rows (`listedLine`, `listing.ts`). The conversation makes the request (below); the chat
draws `repair` under the answer: "Fixing 3 lines…" (`assistant.proposal.fixing`) with the quiet
hint while it runs, a failure's lines from `failureLines` with no button, or "The answer was cut
short.". `ProposalCard.test.tsx` holds it in the chat.
**Insert** (#319; section 8, Insert and The card later). The card's Insert all (or "Insert with N
errors") calls `newElementsOf(proposal.elements)` (`proposal.ts`: each line's typed clause moved
into its stored format by `commitFormat`, as a line commit does) and `AssistantSheet.insert`,
App's: it leaves the open line, waits for `mathReady` (`overlay/katex.ts`: KaTeX and its twelve
faces, at most `FACES_WAIT_MS`), asks View mode, and calls the canvas's `insertMathElements`
([canvas](canvas.md)), closing a floating panel. The ids go to the conversation
(`setInserted`, `Answer.inserted`), held above the tab; the card reads whether any is still in
the scene (`SheetNow.scene`), so it shows "Inserted" with Show on sheet (`AssistantSheet.show`,
`showAnchors`), or Insert again once an undo or a delete took them all. Insert is dimmed while
the answer is being repaired. `ProposalCard.test.tsx` holds it against a fake sheet; the
assistant run's Insert step, where the build reads new elements, inserts a five-element proposal
in both homes and reads every painted frame: no overlap, nothing moving, one Ctrl+Z.

**Apply** (#320; section 8, Apply and The card later; section 6). `applyChanges(blocks, changes)`
(`check.ts`), pure, is where every change goes: per element, each change placed by its own `fitLine`
from one reading of it (a line two changes fit is the first's), its lines in the line's place and
the lines below moved down with their stored formats, each new line's typed clause moved into its
stored format by `commitFormat` and the old line's stored format dropped; it gives the `writes` for
one `writeAnchorSources` and, per change, an `AppliedChange` (`{ anchorId, at, lines }`, the lines as
the listing gives them) or `null`. The card's Apply passes one change, Apply all every row that
`fits`, to `AssistantSheet.apply`, App's: it leaves the open line, asks View mode, runs
`applyChanges` on the scene's anchors and writes, one undo step with any pending nudge recorded
first, then gives the keyboard to the canvas. The records go to the conversation (`setApplied`,
`Answer.applied`, by the change's index; a change not written keeps its earlier record). **"Applied"
is read from the sheet:** `appliedAt(blocks, record)` finds the written lines at `at`, else where
they stand exactly once in their element; found, the row reads "Applied" with Show on sheet (the
chip's jump, `sheet.jump`, to the first of them), which comes before the fit, so a change that adds
a line above the one it names doesn't offer Apply again. Once an undo takes them back the row is
judged by its fit again. Apply is dimmed while the answer is being repaired, as Insert is.
`check.test.ts` holds `applyChanges`, `appliedAt` and the results below; `ProposalCard.test.tsx` the
rows against a fake sheet that applies; `apply.excalidraw.test.tsx` the one undo step, two changes in
one element and a pending nudge against the installed Excalidraw; `conversation.app.test.tsx` the
open line left as its own step first, and the card following it, in the real app.

**Attachments** (section 8, Attachments; section 14, 0.10.0; the third slice, #326 to #330).
**On in every build since #329,** which removed its build-time switch (`__ATTACHMENTS__`, from
#326). `AssistantTab`'s `attachments` prop is `true` unless a test passes `false`: then the tab
hands the chat no drop target (`dropTo` null): no paperclip, no input, no paste taken, no chips,
no drop listener, and the Files section isn't sent; the second slice exactly. **What is taken** (`attachments.ts`): `takeFile(file, { message, conversation, pdf
})`, pure, from the reported type (`kindOf`: the type, else the extension when there is none), the
size, the message's file count, the size of the conversation's files that still go and the PDF
fact, to `taken` or a `Refusal` with its numbers (`type`, `noPdf`, `tooMany`, `tooBig`,
`conversationFull`, in that order; `unreadable` comes from the read). `attachFiles(files, to,
pdf)` judges each file in order against what is attached by then, reads only the taken ones
(`arrayBuffer()`), judges again once read, and hands each to the conversation as a `Blob` of the
code's own window made from the bytes; it gives the refusals in the files' order. A file is a
`FileLike` (`name`, `type`, `size`, `arrayBuffer()`): nothing tests `instanceof File`.
`attachments.test.ts` holds every cap and refusal, the words in both languages, and a file made
by a jsdom iframe's `File`. **Held with the conversation** (`conversation.ts`): `attached`, the
next message's files, and each `Message`'s `files`, moved there by its Send (Try again keeps
them); each `Attachment` is `{ number, name, kind, size, blob, url, goes }`, numbered by
`nextFile` in order of attaching and never reused; `goingFiles(state)` is what will go;
`takeContext()` what `takeFile` reads. `url` is a picture's object URL, made by the
`ObjectUrls` the conversation is given (the page's own by default; none in jsdom) and revoked by
`detach`, `clear` and `end`. **A Send** (#327) moves the field's files onto its message; every
later Send carries each message's files that still go with that message (`turnsOf`), the repair
turn and Try again included. Each `Message` keeps `went`, every file its Send carried as it was
then, for "Sent with this", and each `Answer` `pictures`, whether that Send carried a picture: a
provider's error read as `other` then adds `files.noPictures` (`failureLines`). `setGoes` is a sent
chip's control, "Don't send again" or "Send again"; putting one back past `CONVERSATION_MOST` is
refused with the `conversationFull` refusal. The first request's confirm names the files a Send
carries (`useHostGate`'s `ask` takes their count). **The three ways in:** the
paperclip in `Chat.tsx` clicks a hidden `<input type="file">` in the tab (`ACCEPT`, `multiple`,
emptied after each pick); `onPaste` on the field takes `clipboardData.files`' pictures, named
`files.pasted`, only when the clipboard has no `text/plain`, and never a PDF; the drop is
`keepDrops` (`tabDrop.ts`), plain listeners on the tab's body that prevent and stop `dragover`
and `drop` and stop `dragenter` and `dragleave` (section 14, 0.10.0), with or without a setup,
and hand the files to the chat's attach while the chat is drawn (`DropTo`), which also shows
`files.dropHere` over the tab while a file is dragged there. **The chips** (`FileChip`): the
words `files.chip`, a picture's thumbnail button (a press shows it larger inside the tab,
`assistant-chat__view`, and a press puts it away) and, before Send, ✕ (`detach`); under a sent
message, the same without ✕. "Goes with your message" adds `goingFiles`' count and size. The
refusals stand above the field until the next attach, Send or New chat. From #329 the setup
card's confidential line names the files you attach, and a cost line (`costFiles`) follows each
provider's. **"Turn this into a sheet"**
(#328, `files.ready`) stands above the field while the switch is on, a file is attached, the field
is empty and `PROPOSAL_PARTS.elements` is on; a press puts its words in the field and gives it the
keyboard, as "Draft a sheet for…" does (`fill`), and sends nothing. **The card's sentence** (#328,
`proposal.readFrom`): the chat hands `ProposalCard` the names of the files the answer's Send
carried (`Message.went`, each name once), and the card draws one sentence under its heading when
there are any; the app reads none of the model's notes. `attachments.chat.test.tsx`
holds the tab against a fake sheet, `attachDrop.excalidraw.test.tsx` the drop against the
installed Excalidraw with its controls (a picture lands on the canvas, a PDF opens Excalidraw's
error, a PDF dragged over shows its overlay), `attachments.app.test.tsx` the paperclip under an
open line and the web home's stores, and `plugin/test/assistant.test.ts` the vault's.

**What goes with every Send.** `instructions.ts` holds the instructions, the spec's text word
for word: `FIRST_SLICE`, and `instructionsFor(parts, files, library)`, which with either part on changes the "Do
not" line and the last "How to write" line and adds each part's section at the end (section 8,
Proposals, The instructions, from the second slice); with `files` (#328; section 8, Attachments, The
instructions, from the third slice) the second paragraph names files, its line break kept where the
first slice has it, and the Files section follows, then "Turning a file into a sheet" when new
elements are on. With `library` (section 8, The model's job; section 8a, #391) "How to write"
ends with one more item, pointing at the guide's Formulas tab section; every build sends it since
0.12.0 (#394). A Send still lists no formula entry, built-in or own (`listing.test.ts`).
The switches reach the instructions through the chat: `SendWith.instructions` is
`instructionsFor(PROPOSAL_PARTS, attachments, true)`, `attachments` being whether the tab handed a drop target, and the conversation sends
what it is given; the assistant run builds the same from the switches it reads.
`instructions.test.ts` reads every block from the spec and holds each of the eight states to
it, with the library's line and without. **From the second slice** (#321) the empty chat has a fourth suggested question, "Draft a sheet
for…" (`suggestedDraft`), which puts its words in the field without the "…", gives the field the
keyboard and sends nothing, and the card has a cost line under each built-in's (`costDrafted`). The Math guide goes as a **second
copy of the English file** (`docs/math-guide.md?text`, [guide](guide.md)), not rebuilt from
the elements, so the model reads the file #247 tested; the test holds it to the file.

**Size** (section 14, Size). `main.js` before the slice: **3,493,012 bytes** at `a90b6a9`
(the same as at `c3b55a7`), against a budget of 3,574,000. The first slice may add at most
120,000 bytes; #312 measures after and raises `BUDGET` once. After #307: 3,508,154. The
adapters and the two readers (#309), alone with the plugin's esbuild settings, are 4,698
bytes minified (2,087 gzipped), against the research's 3,825; the constants grew by 499.
After #310: **3,580,181** bytes (`main` before it: 3,509,028, so +71,153: about 42,900 for the
guide's copy, the rest the conversation, the chat and their words); the slice so far,
+87,169 of its 120,000. After #311: **3,589,407** (+9,226: the reader, the chips, Sent with
this, their words and styles), over 3,585,000, so `BUDGET` is 3,595,000 by #310's rule; the
slice so far, +96,395. After #312 (the switch on, `aiEnabled` off): **3,589,415**, the
slice's whole growth +96,403 of its 120,000; by the same rule the budget stays 3,595,000.
The second slice may add at most 40,000 (section 14, 0.9.0). After #317, both switches off:
**4,235,173** bytes, +10,385 on `0.8.1`'s 4,224,788 (the reader, the check, the card and their
words, all bundled though no mark is read). After #318: **4,237,200** (+2,027: the repair turn
and its words); the slice so far, +12,412 of its 40,000. After #319: **4,240,967** (+3,767: the
creator, the column, Insert and its words, new elements off); the slice so far, +16,179. After
#320: **4,245,106** (+4,139: Apply, the results below and their words, line changes off); the slice
so far, +20,318. After #321, both parts on: **4,247,894** (+2,788: the instructions' sections, the
fourth question and the cost line), the slice's whole growth **+23,106** of its 40,000. By the first
slice's rule (the build plus 5% of the growth, rounded up) the budget is 4,250,000, under the
upgrade's 4,436,000 (#273), so it isn't raised. After #322 (the Math guide's part on proposals, in both
languages): **4,259,653** (+11,759), the slice's whole growth **+34,865** of its 40,000; by the
same rule 4,262,000, still under 4,436,000. The third slice may add at most 30,000 (section 14,
0.10.0). After #326, its switch off: **4,268,485** (+8,832 on `0.9.0`'s 4,259,653: the rule, the
three ways in, the chips and their words in both tables, all bundled though the switch is off).
After #327: **4,272,626** (+4,141: the request's files, the chip's control, "Sent with this" with
files and their words); the slice so far **+12,973** of what was then 15,000. After #328: **4,274,786** (+2,173
on 4,272,613, `main` measured just before it: the instructions' two sections, the ready request, the
card's sentence and their words); the slice so far **+15,133**, over the 15,000 it had, so Matheus
raised it to 30,000 (section 14, 0.10.0; [the change log](../spec-history.md#changes-since-agreed), 2026-12-02). After #329, the
switch on: **4,275,093** (+307: the confidential line and the cost line in both tables, less the
switch); the slice so far **+15,440** of its 30,000. By the first slice's rule (the build plus 5%
of the growth, rounded up) the budget would be 4,276,000, under the upgrade's 4,436,000 (#273), so
`BUDGET` isn't raised, as at #321. After #330 (the Math guide's part on attachments, in both
languages): **4,284,868** (+9,775), the slice's whole growth **+25,215** of its 30,000; by the same
rule 4,287,000, still under 4,436,000.

**The assistant run** (`scripts/assistant-run.mjs`, `npm run test:assistant`, section 12a,
Checked on every pull request; #312). Four passes, each home with the built-in (Anthropic)
and with a typed address (`http://127.0.0.1:<port>/v1`), the setup entered in the card. A
`context.route` over every request is the stand-in: it answers `api.anthropic.com` from
`fixtures/` (and step 6's hostile answer, and a 401 that echoes the key, built in the
script), passes the typed address on to the script's own server, and logs every request by
the step it belongs to; anything else is aborted and fails the pass. It reads the store's
record for the confirmed hosts (`secretStorage` in the fake `obsidian`, `localStorage` on the
web) and looks for the canary in `data.json`, the vault's text and writes, the recovery copy,
a saved file (the save dialog stood in by a handle that keeps what is written), the
page, the console, and Copy details and Report this error. The page's init script makes
those reachable: a clipboard that keeps what is copied, a `navigator.onLine` that throws on
demand (the chat reads it as it draws, so its tab fails into its notice) and a `Map` lookup
of the `\rho` row's TeX that throws on demand (so an element fails, with Copy details and
Report this error). **Steps 8 to 10** (#321), for each part `PROPOSAL_PARTS` reads: step 8 a
proposal with a refused line, an element and then a change, answered from `plan.queue` (the
answer, then a repair answer that still has one): two requests, the second holding the first
answer as a turn and the repair message with the refused line and its `!` row; step 9 Insert of a
five-element draft (every painted frame read: no overlap, nothing moving) and Apply of
`Change [E1:10]:`, each with 0 requests and one Ctrl+Z; step 10 a text on the sheet written as an
instruction (`STEERING`, added to the pump sheet as `note-steer`) and an answer that does what it
asks: the math elements as drawn are the same before and after, and the card offers its buttons.
**Steps 11 to 14** (#329), in every pass: `pick` (the paperclip's own file chooser, Playwright's),
`paste` (a `ClipboardEvent` on the field) and `drop` (`dragenter`, `dragover`, `drop` on the tab's
list, or its card) hand over the canary files (`FILES`: real PNGs and small PDFs whose names carry
`NAME_MARK` and whose bytes carry `BYTES_MARK`). Step 14's drop with no setup is in step 1, before
the setup is saved; with the typed address the chooser's PDF is refused (step 14) and the drop is a
picture. Step 12 reads each file in the last message (`filesIn`: `file n:`, then its base64, and a
`file` part's filename) against the order of attaching; step 13 takes file 2 off with its sent
chip's control. At the end, neither mark nor any file's base64 is in what the home kept, the
setup, the console, Copy details or Report this error, no mark of the bytes is in the page, no
file's name is in any request, and the sheet as kept holds only its own images.
`--probe-background`, `--probe-host`, `--probe-repair` (a request after the repair's answer) and
`--probe-file-name` (a file's own name sent to the host) fail it on purpose; each pass prints its
time.
