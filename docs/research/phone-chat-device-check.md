# The phone chat's device check: what it found

Matheus ran the throwaway plugin in [`phone-chat-hand-check/`](phone-chat-hand-check/CHECKLIST.md) on
2026-12-25, for [#537](https://github.com/matheus-sancha/excalimathpad/issues/537). **The verdict: go
for `0.15.0`.**

**What it rests on.** The numbers below are the iPad's (Obsidian API 1.15.1, a 1373 × 954 landscape
window), from the note the plugin wrote. The iPhone's whole checklist, and on the iPad the key after a
force-quit and leaving Obsidian during an answer, rest on Matheus's word that they passed: no
measurements of them were handed over. The note's "By eye" lines were left blank.

## Requests

- `location.origin` is `capacitor://localhost`, and `fetch` is the web view's own: OpenAI's wrong-key
  `POST` threw on `fetch` and was a readable 401 on `requestUrl`.
- With an invalid key, `fetch` read the chat answers of Anthropic, Google Gemini and OpenRouter, and
  the model lists of all four built-ins.
- With a real Anthropic key an answer came in 35 pieces, the first at 709 ms and the last at 2,014 ms.
  Stop ended the read with `AbortError` in 5 ms. `requestUrl` gave the same answer whole, at 1,976 ms.
- A Send of 53.0 MB of JSON by `fetch` was answered in 3.7 s, and Obsidian stayed up.

## The key's store

- A test entry was read back as written, and was in none of the 62 files read under `.obsidian` (3 were
  skipped).
- Writing an empty value leaves the entry listed. `deleteSecret` exists there, outside the typings, and
  removes it.

## The keyboard

- `--keyboard-height` went from 0 to 484 px at 179 ms after the field took the keyboard, with
  `keyboardWillShow`. `.app-container` shrank at 642 ms. `innerHeight` and the visual viewport never
  changed.
- Placed by [#535](https://github.com/matheus-sancha/excalimathpad/issues/535)'s rule, the sheet's bottom
  was at the reported top at about 0.2 s. Placed at `bottom: 0`, it sat behind the keyboard until about
  0.6 s.

## Photos

| Input | Size | Pixels | EXIF orientation |
| --- | --- | --- | --- |
| The paperclip's five types | 1.23 MB | 3840 × 2160 | 6: stored sideways |
| The same, with `capture` | 3.38 MB | 4032 × 3024 | 1: upright |
| `image/*` | 1.23 MB | 3840 × 2160 | 6: stored sideways |
| `image/*`, with `capture` | 3.51 MB | 4032 × 3024 | 1: upright |

All four were JPEGs with no GPS block, were taken by the type and size check, and added no file to the
vault. The two 1.23 MB picks look like one photo from the library (the same size to the byte).

## Not answered

A Send with a real key to OpenAI, Google Gemini or OpenRouter; whether a model reads a sideways photo
upright; a hardware keyboard and the iPad's floating keyboard; a loopback `http://` address; Android; and
the bytes the chat adds to `main.js`, since the check was a plugin of its own.
