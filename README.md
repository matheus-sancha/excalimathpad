# Excalimathpad

Open and edit .excalimathpad calc sheets: an Excalidraw whiteboard with live, unit-aware math that recalculates as you edit. Works offline. An optional Math assistant uses your own AI key and sends only when you press Send.

<p align="center">
  <img src=".github/assets/obsidian.png" alt="A calc sheet in an Obsidian tab: math elements with typeset lines, results and units beside a pump curve plot, and the Sheet panel listing every variable with its value" width="900">
</p>

You place math elements wherever you want them on the sheet, type one statement per line, and see each line typeset with its result and unit. Edit an input and every line below it recalculates. Drawings, notes and arrows live on the same sheet as the math.

## Get it

- **In Obsidian:** open **Settings → Community plugins → Browse**, search for **Excalimathpad**, then **Install** and **Enable**. It needs Obsidian 1.7.2 or later. Your sheets are `.excalimathpad` files in your vault.
- **In the browser:** open **<https://excalimathpad.pages.dev>** in Chrome or Edge on desktop. Your sheets save as `.excalimathpad` files on your disk. Install it from the address bar to get an app that works offline and opens `.excalimathpad` files from Windows.

<p align="center">
  <img src=".github/assets/screenshot.png" alt="Excalimathpad in the browser: two math elements on an Excalidraw canvas, one computing pump power in kW with a highlighted result, the other plotting a pump curve over a range with the duty point marked, and the Sheet panel listing every variable" width="900">
</p>

Both read and write the same file, so a sheet moves between them as it is.

## Your first sheet

1. **Start a sheet.** In Obsidian, choose **New sheet** from the command palette, the ribbon icon or a folder's menu. In the browser, the app opens on an empty sheet.
2. **Place math.** Press **M**, or open Excalidraw's **More tools** and choose **∑ Add math**, then click the sheet where the math should go. On a phone or tablet, tap More tools, then Add math, then tap the sheet.
3. **Type.** Type `R = 10 kohm` and press **Enter**, then `I = 2 mA`, **Enter**, and `U = I * R`. It shows `20 V`.
4. **Change an input.** Press **Esc**, double-click the `I` line, change it to `I = 3 mA`, and watch `U` become `30 V`.
5. **Keep it.** In Obsidian the sheet saves itself, as notes do. In the browser, press **Ctrl+S**.

## Math guide

Every line form, unit, setting, key and message is in the **[Math guide](docs/math-guide.md)**, with examples you can type as they are. It is also in the app, under **☰ → Math guide**, offline and in Obsidian too, and in Português (Brasil) under **☰ → Guia de cálculo** when Português is chosen.

Two complete worked examples are the [pump-sizing sheet](docs/acceptance/pump-sizing.md), with a table, a plot and a solve, and the [true-position sheet](docs/acceptance/true-position.md), a hole's position tolerance with a pass or fail and its point drawn in the tolerance circle.

## Privacy

**In Obsidian:**

- **No network requests until you set up the Math assistant.** Until then, the plugin loads nothing from the internet and sends nothing to it. Every font is inside the plugin, embeds are off, a sheet keeps only the pictures it contains, and a link on the sheet opens your browser only when you click it.
- **The Math assistant, if you set it up,** sends to one place: the AI provider you choose in its tab, at the address shown there, with your own key.
  - **When:** only when you press Send, Show models or Check key. The first time it sends to an address on this device, it asks you. When the assistant proposes lines for your sheet and Excalimathpad's own check finds an error in them, that Send asks the provider once more to fix them. Never twice.
  - **What Send gives the provider:** your message, the conversation so far, your whole sheet as text (lines, results and the sheet's texts; never images, drawings, the file's name or any other note) and the Math guide. And the pictures and PDFs you attached in this conversation, each with every message until you take it off. They are sent as they are, without their file names, and are never saved in your vault. Show models and Check key send only your key. The provider also sees your IP address, as any website does.
  - **What the provider keeps** is under its own terms. Some providers use what you send to train their models on a free tier or with free credits; read your provider's terms before you send a sheet.
  - **Confidential sheets:** each Send gives the provider your whole sheet and the files you attach. Send only what you're allowed to share with an outside AI service.
  - **Cost:** each message costs money, billed by your provider.
- **Your key stays on this device,** in Obsidian's keychain. It is never in your vault, `data.json`, a sheet or a synced file, and a new device asks for it again. Anyone using this Obsidian, and other plugins in it, can read it; remove it when you leave a shared computer. The Math assistant needs Obsidian 1.11.4 or later. On a phone or a tablet it is in the system's keychain, and until Obsidian 1.16.1 every vault on that device shares it, so plugins in your other vaults can read it too. A phone restored from an encrypted backup may bring it along, and on an iPhone or an iPad it stays after Obsidian is deleted: press Forget this setup first.
- **No telemetry and no account.** Excalimathpad has no server; nothing goes to us.
- **Nothing outside your vault.** Your sheets are files in the vault. The plugin's own memory (My formulas, whether the panel is open, its width, and light or dark) is in its `data.json`, through Obsidian.
- **It reads only what you open.** The plugin reads only the sheet open in its tab, an image you pick to place on it and a file you attach to a message, which it reads only to send it. It writes only that sheet, its `data.json`, the new sheets you create, a conflict copy when sync changes a sheet you are editing and a picture you save with Export. It never lists, renames or deletes another note.

**In the browser:**

- The web app is static files, served from `excalimathpad.pages.dev`. It has no telemetry and no account. Until you set up the Math assistant, it sends your sheets nowhere. With it, the rules are the same as in Obsidian, from this browser.
- The web app also loads its own files from its address, Excalidraw's drawing fonts included. Nothing of a sheet goes with those requests. To work offline, the browser keeps a copy of those files, and nothing of your sheets.
- A picture or a PDF you attach to a message is held in this tab's memory until the conversation ends, and sent only with a Send. It is never saved in the browser or in a sheet.
- Your Math assistant setup, key included, is kept in this browser's local storage, in this profile only. Anyone using this browser profile can send with it; remove it when you leave a shared computer.
- Your sheets save as files on your own disk. While a sheet has unsaved changes, the browser keeps a recovery copy of it, one for each window, in its own IndexedDB, on your computer. My formulas is in the same IndexedDB, in this browser profile only. Whether the Sheet panel is open, and its width, are kept in the browser's local storage.
- An embed on a sheet, such as a YouTube video, loads from its own site, as in Excalidraw. A post from X or Reddit, or a gist, isn't embedded: its address is shown. A sheet keeps only the pictures it contains, so nothing else on it is loaded from another site.

## Support

Excalimathpad is free and best effort. There is no response time, and the roadmap follows the needs of its author's own engineering work.

- **Something wrong?** [Report a bug](https://github.com/MS-Engineering-Labs/excalimathpad/issues/new?template=bug.yml) with the version, where you use it, your device and the steps. Attach a sheet only if it holds nothing confidential: issues are public.
- **The app says it "hit an unexpected error"?** That is a fault in Excalimathpad, not in your sheet, and the rest of the sheet keeps working. Press **Copy details**, then **Report this error**, and paste the details into the report: they hold the version and the error, never your sheet's lines, names or values. The Math guide's Common messages section says what each message means.
- **Missing something?** [Suggest an idea](https://github.com/MS-Engineering-Labs/excalimathpad/issues/new?template=idea.yml).
- **A security problem?** Please don't open an issue. Report it privately, as [SECURITY.md](SECURITY.md) explains.

## Contributing

This repository holds the source of each release, one commit per release. The work between releases happens elsewhere, so a pull request can't be merged here: a bug report or an idea is the way to change something. Please read the [Code of Conduct](CODE_OF_CONDUCT.md) before taking part.

To build it, with the Node version `package.json` names: `npm ci`, then `npm run build`. The plugin's three files are in `dist-plugin/` and the web app is in `dist/`. Comments in the code cite `docs/spec-v1.md`, the project's own specification, which isn't part of this repository.

## Licence and credits

[MIT](LICENSE) © Excalimathpad Contributors.

Excalimathpad builds on [Excalidraw](https://github.com/excalidraw/excalidraw) (MIT), [math.js](https://github.com/josdejong/mathjs) (Apache-2.0), [KaTeX](https://github.com/KaTeX/KaTeX) (MIT), [Observable Plot](https://github.com/observablehq/plot) (ISC) and [React](https://github.com/facebook/react) (MIT). The plugin's `main.js` carries the licence notice of every library bundled in it, at its end. Thank you to their authors and contributors.
