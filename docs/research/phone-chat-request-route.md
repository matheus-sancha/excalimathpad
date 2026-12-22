Research for ticket [#533](https://github.com/matheus-sancha/excalimathpad/issues/533), 2026-12-22, on the
map of `0.15.0` (the Math assistant's chat on a phone and a tablet).

# Which request route reaches a provider from Obsidian's mobile app, and can it stream?

**Question** (the ticket's own words). "From Obsidian's mobile app on iOS and Android, which request route
reaches each built-in provider and a typed address, and can it stream? Weigh `fetch` from the app's web
view (its origin, and each provider's cross-origin answer: which allow a browser call and with which
header) against Obsidian's `requestUrl` (no cross-origin check, but the whole reply buffered and no
`signal`), and what each costs the chat: Stop, the streamed answer, the repair turn, Show models and Check
key. Say whether the ports' `AssistantRequest` shape holds for the chosen route or needs a second adapter,
whether the review's lint and the bundle audit allow it, and what the device check must measure."

This builds on [`obsidian-network-key.md`](obsidian-network-key.md) (#240: "The request route", "How listed
plugins do it", "Could not verify"), [`provider-apis.md`](provider-apis.md) (#239),
[`provider-shapes.md`](provider-shapes.md) (#303) and the desktop hand check
[`obsidian-hand-check.md`](obsidian-hand-check.md) (#258), and doesn't repeat them. The desktop decision is
[ADR 0008](../adr/0008-math-assistant-calls-the-users-provider-directly.md): "`fetch` in both homes and
nothing else".

**How to read it.** Everything was read or run on 2026-12-22. Four marks:

- unmarked: **read** from the linked source, which owns the fact;
- **Observed:** run from this session at 12:36 UTC with `curl`, an **invalid key**
  (`sk-invalid-excalimathpad-phone-route`) and an `Origin` header set as a web view would send it, against
  the endpoints the adapters call (`src/assistant/adapters.ts`). It shows the CORS headers a web view would
  see, not a successful answer;
- **Inferred:** my reading, which no source states;
- **Unverified:** a claim that rests only on a community post, or that couldn't be reached.

**Nothing was run in Obsidian, on a phone or on a tablet.** The agent proxy of this session refused
`api.openai.com` and `openrouter.ai` (HTTP 403 at the tunnel), so those two hosts were not observed with
the mobile origins; their rows rest on the earlier notes. The Obsidian typings are the published package
`obsidian@1.16.0` (npm, 2026-12-03; [`obsidian.d.ts`](https://unpkg.com/obsidian@1.16.0/obsidian.d.ts),
byte-identical to the `obsidianmd/obsidian-api` head read the same day, sha256 `e6e2edfb…`). This
repository pins 1.14.4; the request types are the same in both (diffed).

## Answer

1. **The route on a phone and a tablet is the same as on a computer: the web view's own `fetch`, through
   the unchanged `request` port.** `plugin/assistant.ts` stops withholding the ports on mobile; nothing else
   in the route changes. `requestUrl` stays unused, as ADR 0008 has it.
2. **The web view's origin is a different one per platform (read, not run in Obsidian):**
   - **iOS and iPadOS: `capacitor://localhost`.** Obsidian's mobile app is "the `Capacitor` mobile app"
     ([typings](https://unpkg.com/obsidian@1.16.0/obsidian.d.ts), `Platform.isMobileApp`, line 7098), and
     Capacitor's iOS scheme defaults to `capacitor` and can't be `http` or `https`
     ([Capacitor config](https://capacitorjs.com/docs/config), `server.iosScheme`).
   - **Android: `http://localhost` or `https://localhost`.** Capacitor's Android default was `http` up to
     Capacitor 5 ([v5 config](https://capacitorjs.com/docs/v5/config)) and is `https` from 6, where keeping
     `http` is advised because "changing the scheme is the equivalent to shipping your application on a
     different domain" and local storage would be lost
     ([Updating to 6.0](https://capacitorjs.com/docs/updating/6-0)). A plugin developer reported
     `http://localhost` from Obsidian's mobile app in 2023
     ([forum](https://forum.obsidian.md/t/is-it-possible-to-change-origin-header-sent-within-http-request-from-mobile-app/68970);
     **unverified**, no platform named). **Inferred:** Android is `http://localhost`, kept so that the
     vault-keyed local storage survives; the device check doesn't settle it (no Android device).
3. **The built-in providers answer both mobile origins.** Anthropic answers `Access-Control-Allow-Origin: *`
   with the opt-in header and Google echoes the origin, on chat and on the model list, for
   `capacitor://localhost`, `http://localhost` and `https://localhost` alike (**observed**). OpenAI and
   OpenRouter were not reachable from here; they answered `*` or echoed every origin tried in November
   (`https://example.github.io`, `app://obsidian.md`), so **inferred:** they answer these too. The one
   header is still Anthropic's `anthropic-dangerous-direct-browser-access: true`, which the Messages adapter
   already sends.
4. **`fetch` streams in both web views and can be cancelled (read):** `Response.body` is a stream from
   Safari 10.1 and `AbortController` ends a `fetch` from Safari 12.1
   ([MDN compat data](https://github.com/mdn/browser-compat-data/blob/main/api/AbortController.json)); the
   Android WebView is Chromium. **That Obsidian's mobile `fetch` is the web view's own and not a patched
   native one is inferred:** Capacitor patches `fetch` only when `CapacitorHttp.enabled` is set, default
   `false` ([Capacitor config](https://capacitorjs.com/docs/config)), and developers report cross-origin
   refusals from `fetch` in Obsidian mobile (forum post above), which a native `fetch` wouldn't give.
5. **`requestUrl` on mobile costs more than on desktop.** Its types have no stream and no signal in 1.16.0
   (lines 7887 to 7997), and on mobile "data goes to the backend as base64" and fails from about 20 to 50 MB
   (a developer's bug report; Obsidian's reply, "Unfortunately this won't be fixed anytime soon",
   [forum](https://forum.obsidian.md/t/bug-mobile-requesturl-has-performance-issue/84177); **unverified**
   beyond the forum). A Send may carry 40 MB of files ([spec section 8](../spec-v1.md#math-assistant),
   Attachments), about 53 MB as base64.
6. **What each route costs the chat** (table under [The cost to the chat](#the-cost-to-the-chat)):
   `fetch` costs nothing the computer doesn't already pay. `requestUrl` would break Stop (the request and
   the bill run on), lose the streamed answer (it appears whole, after up to minutes), keep the repair turn
   uncancellable, and only help one case: reading OpenAI's wrong-key 401 on chat, which Check key already
   covers.
7. **The port shape holds.** `window.fetch` fits `AssistantRequest` as it is: no second adapter, no change
   to `src/assistant/`. Only `requestUrl` would need one (a wrapper that buffers into a one-piece stream and
   can't honour `signal`).
8. **Lint and audit allow it unchanged.** `window.fetch` is already in `plugin/assistant.ts` and passes the
   pinned lint (0.5.1; the request rules are the same in 0.6.0, per
   [`obsidian-network-key.md`](obsidian-network-key.md#which-lint-rules-touch-a-network-call)). No host
   changes, so the audit's `reached` list stays the four built-ins
   ([`audit-plugin.mjs`](../../scripts/audit-plugin.mjs)), and the bytes are a few for the removed gate.
   The checklist's "Don't use `fetch` … use `requestUrl`" on mobile stays advice, not an error, as on
   desktop. `requestUrl` would instead fail `plugin/test/requestApis.test.ts` ("plugin/ names requestUrl
   nowhere") and need ADR 0008 amended.
9. **A typed address works on a phone only if it allows the phone's origin.** A host that answers `*` or
   echoes the origin works as on desktop; a host with a list of origins (a self-hosted proxy, Ollama's
   defaults) may allow `app://obsidian.md` and not `capacitor://localhost`. Check key's "No answer"
   line already names `window.location.origin` (`SetupCard.tsx` line 379), so it names the right origin on
   each device with no change. An `http://` address is blocked on iOS by App Transport Security (below).
10. **The device check decides it.** Matheus's iPhone (iOS 27) and iPad run the #258 hand-check plugin
    again, extended; the list is under [What the device check must measure](#what-the-device-check-must-measure).
    If `fetch` fails there, the fallback is the Copilot one (below), as an ADR change, not a silent second
    path.

**Ruling:** the phone and the tablet use the same `window.fetch` through the same `request` port as the
computer, and `requestUrl` stays unnamed. **Why:** it is the only route that streams and that Stop can end;
every built-in answers the mobile origins (Anthropic and Google observed, OpenAI and OpenRouter inferred);
it needs no second adapter, no new host, no lint exception and no ADR change; and `requestUrl` on mobile
also buffers the request body through base64, which a 40 MB Send can break. **If wrong** (the device check
finds `fetch` patched, not streaming, or refused at `capacitor://localhost`): a `requestUrl` adapter behind
the same port on mobile, with Stop that only stops listening and an answer that appears whole, plus a
file-size cap on the phone; that is one extra port adapter of a few hundred bytes, an ADR 0008 amendment and
new words for Stop, not a rewrite of the assistant.

## The web view's origin

| | iOS and iPadOS | Android | Desktop (for comparison) |
| --- | --- | --- | --- |
| Engine | WKWebView (Capacitor) | Android System WebView, Chromium (Capacitor) | Electron, Chromium 142 ([hand check](obsidian-hand-check.md)) |
| Page origin | `capacitor://localhost` (Capacitor default) | `http://localhost` (Capacitor ≤ 5 default; reported 2023) or `https://localhost` (Capacitor ≥ 6 default) | `app://obsidian.md` (**measured** in #258) |
| `Origin` on a `fetch` | the page's origin (**inferred**: the web view sets it; a `fetch` can't change it, as the 2023 post found) | the same | `app://obsidian.md` (measured) |
| `requestUrl` | native, no CORS (typings) | native, no CORS | no `Origin` at all (measured) |

- **Obsidian names the runtime.** `Platform.isMobileApp`: "We're running the `Capacitor` mobile app";
  `isIosApp`, `isAndroidApp`, `isPhone` and `isTablet` beside it
  ([typings](https://unpkg.com/obsidian@1.16.0/obsidian.d.ts), lines 7078 to 7118). The vault adapter on
  mobile is `CapacitorAdapter` (line 2547).
- **Capacitor's defaults** are `hostname` `localhost`, `iosScheme` `capacitor`, `androidScheme` `https`
  ([config](https://capacitorjs.com/docs/config)); `androidScheme` was `http` in Capacitor 5
  ([v5 config](https://capacitorjs.com/docs/v5/config)). Ionic's own CORS page gives the same pair,
  `capacitor://localhost` and `https://localhost`
  ([Ionic, CORS errors](https://ionicframework.com/docs/faq/cors)).
- **Obsidian's Capacitor version:** Obsidian's developer wrote in March 2024 that iOS `http://` requests
  stopped with "the Capacitor 3-to-5 upgrade", which turned on App Transport Security, and that "there is
  no way we can disable ATS"
  ([forum](https://forum.obsidian.md/t/bug-ios-17-and-obsidian-1-5-7-cannot-send-http-request-now/77508);
  the page doesn't label roles). Which Capacitor Obsidian ships now, and what it set `androidScheme` to, is
  **unverified**.
- **A listed plugin's docs name all three origins.** Remotely Save asks a server without `requestUrl` to
  allow "`app://obsidian.md` and `capacitor://localhost` and `http://localhost`"
  ([browser_env_cors.md](https://raw.githubusercontent.com/remotely-save/remotely-save/master/docs/browser_env_cors.md));
  precedent, not authority.
- **The request carries that origin in a CORS-mode fetch on a real iOS device:** a Capacitor app's failed
  call shows `Origin: capacitor://localhost`, `Sec-Fetch-Mode: cors`, `Sec-Fetch-Site: cross-site`, and
  the poster saw it only in the iOS 18.4 Simulator, not on a device
  ([Apple forums](https://developer.apple.com/forums/thread/781454); a single unanswered post).

## Each provider's cross-origin answer

**Observed**, 2026-12-22 12:36 UTC, invalid key; the preflight asked for exactly the headers each adapter
sends (`adapters.ts`, `headers`). The script is not kept; each row is one `OPTIONS` and one request.

| Endpoint | `capacitor://localhost` | `http://localhost` | `https://localhost` |
| --- | --- | --- | --- |
| Anthropic `POST /v1/messages` (opt-in header sent) | preflight 200 `*`, the four headers allowed; 401 `*`, `Expose-Headers: *`, readable | same | same |
| Anthropic `GET /v1/models` | preflight 200 `*`; 401 `*`, readable | same | same |
| Google `POST /v1beta/openai/chat/completions` | preflight 200, origin echoed; 400 "Please pass a valid API key", origin echoed, readable | same | same |
| Google `GET /v1beta/openai/models` | preflight 200, origin echoed; 400, readable | same | same |
| OpenAI `POST /v1/chat/completions`, `GET /v1/models` | not reached (proxy 403) | not reached | not reached |
| OpenRouter `POST /api/v1/chat/completions`, `GET /api/v1/models` | not reached (proxy 403) | not reached | not reached |

- **Anthropic's opt-in still decides.** "The API accepts these requests only when they include the
  `anthropic-dangerous-direct-browser-access: true` header", and organizations with zero data retention or
  the Compliance API are refused whatever the header
  ([Browser-based applications](https://platform.claude.com/docs/en/manage-claude/authentication#browser-based-applications)).
  A phone's `fetch` carries an `Origin`, so both hold on a phone exactly as on desktop (**inferred**).
- **OpenAI and OpenRouter, from the earlier notes:** OpenAI's preflight echoed the origin, its model list
  answered `*`, and its wrong-key 401 on chat carried no `Access-Control-Allow-Origin` for both origins
  tried; OpenRouter answered `*` everywhere and its model list needs no key
  ([`provider-shapes.md`](provider-shapes.md#2-a-direct-call-from-a-browser-page-and-from-obsidian)).
  **Inferred:** neither checks the origin's value, so the same holds for the mobile origins; the device
  check runs both.
- **Still not seen at any origin:** whether OpenAI's *successful* streamed answer carries
  `Access-Control-Allow-Origin` (provider-shapes, Not verified, item 2). Only Anthropic's success was seen
  from a page ([hand check](obsidian-hand-check.md#a-streamed-answer-with-a-real-key)).
- **A typed address** answers whatever its server is set to. Ollama's default origins include `http://`
  and `https://` `localhost` with any port and `app://*`, not `capacitor://*`
  ([`envconfig/config.go`](https://raw.githubusercontent.com/ollama/ollama/2bd4d6aabdf4caa39e7095e201dcda4cc1a3a406/envconfig/config.go),
  via provider-shapes), so **inferred:** an Ollama behind an `https://` address the phone can reach allows
  Android's origin by default and iOS's only with `OLLAMA_ORIGINS`.
- **`http://` on iOS:** blocked for `requestUrl` by App Transport Security since the Capacitor 5 upgrade
  (forum above). Whether ATS also blocks a web view `fetch` to `http://` and whether a loopback address is
  exempt is **unverified**. Only `localhost`, `127.0.0.1` and `[::1]` pass the app's address check
  (`src/assistant/address.ts`, `THIS_COMPUTER`), and on a phone those are the phone itself.

## The two routes on a phone

| | `window.fetch` (web view) | `requestUrl` (Obsidian, native) |
| --- | --- | --- |
| Cross-origin check | yes, at the page's origin (inferred, above) | none ("without any CORS restrictions", typings line 7874) |
| `Origin` sent | `capacitor://localhost` / `http://localhost` (inferred) | none on desktop (measured); mobile **unverified** |
| Answer | `body` read in pieces as it arrives | "The body as an `ArrayBuffer`", `json`, `text`, once whole (lines 7944 to 7975) |
| Cancel | `signal` (Safari 12.1, Chromium 66; [MDN data](https://github.com/mdn/browser-compat-data/blob/main/api/AbortController.json)) | no field for it in `RequestUrlParam` (lines 7893 to 7939) |
| Request body | the web view's own | base64 over the native bridge; "can NOT upload or download 'large files' (>=20~50mb)" on iPhone and Android ([forum](https://forum.obsidian.md/t/bug-mobile-requesturl-has-performance-issue/84177), unverified); the same poster found `fetch` sends 100 MB |
| A refused connection | rejects (`TypeError`) | throws even with `throw: false` (measured on desktop) |
| Obsidian's own plans | — | streaming asked for since 2024-08, no staff answer, not built ([forum](https://forum.obsidian.md/t/support-streaming-the-request-and-requesturl-response-body/87381)); 1.16.0's types still have none |

**How the listed plugins split it on mobile:**

- **ChatGPT MD** (`minAppVersion` 1.11.4, `isDesktopOnly: false`): "Use Node HTTP on desktop to bypass CORS,
  with standards-based fetch on mobile", calling `window.fetch` with `signal` because "requestUrl cannot
  stream, and the mobile fallback path requires SSE streaming"
  ([requestStream.ts](https://raw.githubusercontent.com/bramses/chatgpt-md/master/src/Services/requestStream.ts),
  lines 69 to 74 and 217 to 225; unchanged from the commit `c4de557` that #240 read).
- **Copilot**: `fetch` by default, and a per-provider "Enable CORS" switch for "endpoints that reject
  browser-style requests. When enabled, responses arrive only after completion instead of streaming token by
  token" ([settings.md at `208e0db`](https://raw.githubusercontent.com/logancyang/obsidian-copilot/208e0db6f5d5faf37058861aecf10b9eef641ecd/docs/settings.md),
  line 180); the switch routes through `requestUrl` (`safeFetch`,
  [utils.ts](https://raw.githubusercontent.com/logancyang/obsidian-copilot/208e0db6f5d5faf37058861aecf10b9eef641ecd/src/utils.ts),
  lines 445 to 468). Its chat on mobile is "Quick Chat"
  ([FAQ](https://raw.githubusercontent.com/logancyang/obsidian-copilot/master/docs/troubleshooting-and-faq.md),
  line 232).
- **What they show (inferred):** two maintained AI plugins ship streaming `fetch` on mobile, and the one
  that offers `requestUrl` makes it an opt-in that names its cost. Neither proves the route on a device for
  this plugin.

## The cost to the chat

What the chat does today on a computer ([`assistant.md`](../context/assistant.md), The conversation;
[spec section 8](../spec-v1.md#math-assistant)), and what each route would make of it on a phone.

| | `fetch` on a phone | `requestUrl` on a phone |
| --- | --- | --- |
| **Stop**, Esc, New chat, a closed sheet | ends the request (`AbortController`); `readEvents` cancels the body; a dropped stream may still be charged, as on desktop ([Anthropic](https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage)) | can only stop listening: the request runs to its end and is billed whole; "Stop cancels the request in flight" (ADR 0008) is untrue |
| **The streamed answer** | as on desktop: text, the 30-second quiet hint, `cut` on a dropped stream | no `arriving` state; the whole answer appears at the end, after up to minutes for a drafted sheet (9,001 output tokens, `messages/proposal-long.http`; time **inferred**); `cut` can't happen, a dropped connection is `failed` |
| **The repair turn** | as on desktop: the second request through the same `AbortController`, Stop ends it | the first answer's wait is the same (the repair needs it whole anyway), but "Fixing 3 lines…" shows for the whole second wait and Stop can't end it |
| **Show models** | `GET <base>/models`: readable at all four built-ins (observed for two, inferred for two) | readable everywhere; no gain for the built-ins |
| **Check key** | as on desktop: tells a wrong key from no network, also for OpenAI, whose model list is readable; the "No answer" line names the phone's own origin | reads every refusal, OpenAI's chat 401 included, but the "No answer" line would name an origin no request carries |
| **A Send with files** | the body is the web view's own (40 MB of files, about 53 MB of JSON; memory **unmeasured**) | base64 over the bridge; reported to fail from 20 to 50 MB |
| **Anthropic's zero-retention organizations** | refused (an `Origin` is sent), as on desktop | would pass, if mobile `requestUrl` sends no `Origin` (**unverified**) |
| **A typed address that refuses the origin** | refused; the card's line names the origin to allow | reached |

**Inferred:** `requestUrl`'s two gains, reading OpenAI's chat 401 and reaching a host that refuses the
phone's origin, are the two ADR 0008 already gave up on desktop, for the same costs.

## The port shape

- `AssistantRequest` is "shaped like the browser's own": address, method, headers, body, signal in;
  status, headers and a `ReadableStream<Uint8Array>` body out, rejecting when nothing readable came back
  ([`ports.ts`](../../src/assistant/ports.ts)). `window.fetch` fits it as it is; `plugin/assistant.ts`
  already passes `(address, init) => window.fetch(address, init)`. **So the chosen route needs no second
  adapter,** and `src/assistant/` doesn't change for the route.
- **The one change is the gate:** `assistantPorts(on, mobile, app)` returns `undefined` when `mobile` is
  true, and `SheetView` passes `Platform.isMobile` ([`plugin.md`](../context/plugin.md)).
  `Platform.isMobile` is "The UI is in mobile mode" and can be true on a computer; `isMobileApp` is the
  Capacitor app (typings). **Inferred:** with one route everywhere, the gate no longer needs either for the
  request; whether it stays for the tab's layout is the bottom-sheet ticket's question.
- **A `requestUrl` adapter would fit the type but not its contract:** it could wrap `arrayBuffer` in a
  one-piece `ReadableStream` and map a throw to a rejection, but it couldn't honour `signal`, and
  `readEvents` would get the whole answer as one piece (**inferred**; not built).

## The lint and the bundle audit

- **Lint** (`eslint-plugin-obsidianmd` 0.5.1, `package.json`; 0.6.0 is the newest on npm, from 2026-11-14):
  `window.fetch` is not reported and a bare `fetch` warns, `requestUrl` is not reported, and
  `no-unsupported-api` has nothing to say about either at `minAppVersion` 1.7.2
  ([`obsidian-network-key.md`](obsidian-network-key.md#which-lint-rules-touch-a-network-call), observed
  2026-11-20). No rule in the pinned lint looks at `Platform` around a request. The scanner's own handling
  of network calls is still unknown (that note, Could not verify).
- **The checklist's mobile line**, "Don't use `fetch` or `axios.get`, use Obsidian's `requestUrl`
  instead", is advice in the self-critique checklist, not a lint error
  ([checklist](https://github.com/obsidianmd/obsidian-developer-docs/blob/1c26772ac13d6e9870c865936d389fdfe694e742/en/Obsidian%20October%20plugin%20self-critique%20checklist.md?plain=1#L24-L32),
  via #240). It applies to the desktop build already, and ChatGPT MD and Copilot are listed with `fetch` on
  mobile.
- **The bundle audit** ([`audit-plugin.mjs`](../../scripts/audit-plugin.mjs)) checks hosts, forbidden
  text and bytes. The `fetch` route adds no `https://` host (the four `reached` hosts stay tied to
  `providers.ts`), no forbidden string, and a few bytes for the gate, against 69,000 bytes the budget's
  comment leaves "for the phone chat". A `requestUrl` adapter would also pass the audit, but fails
  `plugin/test/requestApis.test.ts` by design.
- **The network-blocked run and the assistant run** run in Chromium against the built plugin with the fake
  `obsidian`; they can't stand in for WKWebView. The touch run, which sees six tabs on mobile today
  ([`plugin.md`](../context/plugin.md)), would see seven once the gate goes (**inferred**).

## What the device check must measure

On Matheus's iPhone (iOS 27) and iPad, in a scratch vault, with the #258 hand-check plugin
([`obsidian-hand-check/`](obsidian-hand-check/); `isDesktopOnly: false`, already records `location.origin`,
the `Platform` flags, every provider by `fetch` and by `requestUrl`, and a streamed answer with Stop), run
again with a longer streamed prompt so that Stop is reached before the answer ends:

1. **The origin:** `location.origin` and the `Origin` the echo host reads back, on `fetch` and on
   `requestUrl`.
2. **That `fetch` is the web view's own:** OpenAI's wrong-key `POST /chat/completions` throws on `fetch` and
   is a readable 401 on `requestUrl`, as on desktop. A readable 401 on both means `fetch` is patched native.
3. **Each built-in at that origin:** Anthropic, OpenAI, Google and OpenRouter, chat and model list, invalid
   key, by `fetch`: which are readable.
4. **A streamed answer, with a real key:** the time to the first piece, the number of pieces and their
   spread, against `requestUrl`'s single arrival. At least Anthropic; OpenAI too if a key is at hand
   (whether its successful answer is readable from a page is still open).
5. **Stop:** abort after N pieces of a long answer: the next read fails with `AbortError`, and how long
   after.
6. **Backgrounding:** switch apps or lock the screen for 10 s and for 60 s during a streamed answer: does
   it go on, end as cut short, or fail, and what the reader sees on return.
7. **A large Send:** a `POST` of about 53 MB of JSON by `fetch` to the echo host (or an invalid-key
   provider), as 40 MB of files would be: whether it goes, and whether Obsidian stays up.
8. **`requestUrl` on mobile** for the record: whether it sends an `Origin`, and its time for the same
   streamed answer.
9. **A typed address at `https://`** that answers `*` (OpenRouter's base URL typed as Other is enough), so a
   typed address is seen to behave as a built-in.

Not on these devices: Android. The 0.6.0 device checklist names no Android phone or tablet
([spec history](../spec-history.md)), so Android's origin and WebView stay inferred unless one is found.

## Could not verify

1. **Anything in Obsidian's mobile app.** No phone, tablet or Obsidian here: the origin, whether `fetch` is
   the web view's own, streaming, Stop and backgrounding are read or inferred.
2. **OpenAI and OpenRouter at the mobile origins:** the agent proxy refused both hosts; their rows are
   inferred from the November observations.
3. **A successful OpenAI answer's CORS header,** at any origin.
4. **Which Capacitor Obsidian ships today** and its `androidScheme`: only a 2024 forum reply names Capacitor
   5, and the Android origin rests on a 2023 forum post.
5. **Whether Obsidian sets `CapacitorHttp.enabled`.** No Obsidian source says; the reports of CORS refusals
   on mobile are the only sign that it doesn't.
6. **`requestUrl`'s mobile limits:** the 20 to 50 MB failure and the base64 bridge are a developer's report
   and a forum reply whose author's role the page doesn't show.
7. **ATS and a web view `fetch` to `http://`,** and whether a loopback address is exempt.
8. **The minimum iOS version** Obsidian's mobile app needs; Matheus's devices are on iOS 27 and iPadOS 27.2,
   far past Safari 12.1's `AbortController`.
9. **The review scanner on mobile code paths:** as in #240, nothing published says how it counts network
   calls.
