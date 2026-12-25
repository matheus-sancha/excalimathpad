Research for AFK ticket [#534](https://github.com/matheus-sancha/excalimathpad/issues/534), 2026-12-22,
on the map for 0.15.0 (the Math assistant's chat on a phone and a tablet).

# Does `App#secretStorage` keep the setup's key on Obsidian's mobile app, and where?

**Question.** Does `App#secretStorage` keep the setup's key on Obsidian's mobile app from 1.11.4, where,
and is it encrypted there? Does it stay on the device (no sync through Obsidian Sync or iCloud), what
happens on an Obsidian below 1.11.4 on a phone, and does the plugin's store (`plugin/assistant.ts`) need
any change to run there? This builds on [`obsidian-network-key.md`](obsidian-network-key.md) (ticket
#240), sections [Per-device storage](obsidian-network-key.md#per-device-storage) and
[Could not verify](obsidian-network-key.md#could-not-verify), whose open line "where mobile keeps the
value, and whether it is encrypted there" this note closes. It doesn't repeat that note.

**How to read the sources.** Everything was read on 2026-12-22.

- **Obsidian's own code.** Obsidian publishes each desktop release's app code as an archive in its release
  repository. Five were downloaded and unpacked with a small reader of the archive format (no tool
  installed): 1.11.4, 1.11.5, 1.12.4, 1.14.4 and 1.15.1, the current public release on both platforms
  ([`desktop-releases.json`](https://raw.githubusercontent.com/obsidianmd/obsidian-releases/master/desktop-releases.json)
  names 1.15.1; its hash matches the file read). Each archive's `app.js` is the shared app: it holds the
  phone and tablet code too (`mobileNavbar`, `mobileTabSwitcher`, `Platform.isMobileApp` branches), so
  the mobile store is read there. Citations give the file, its SHA-256 and the character offset in
  `app.js`:

  | Release | File | SHA-256 |
  |---|---|---|
  | 1.15.1 | [`obsidian-1.15.1.asar.gz`](https://github.com/obsidianmd/obsidian-releases/releases/download/v1.15.1/obsidian-1.15.1.asar.gz) | `3f6808c1…6d314c0f` |
  | 1.14.4 | [`obsidian-1.14.4.asar.gz`](https://github.com/obsidianmd/obsidian-releases/releases/download/v1.14.4/obsidian-1.14.4.asar.gz) | `d1ed428c…2ada21` |
  | 1.12.4 | [`obsidian-1.12.4.asar.gz`](https://github.com/obsidianmd/obsidian-releases/releases/download/v1.12.4/obsidian-1.12.4.asar.gz) | `3ee336a4…2b5f019` |
  | 1.11.5 | [`obsidian-1.11.5.asar.gz`](https://github.com/obsidianmd/obsidian-releases/releases/download/v1.11.5/obsidian-1.11.5.asar.gz) | `1abfd30d…2e2cb4` |
  | 1.11.4 | [`obsidian-1.11.4.asar.gz`](https://github.com/obsidianmd/obsidian-releases/releases/download/v1.11.4/obsidian-1.11.4.asar.gz) | `123704f9…b4f536c` |

- **The native store under it**, `@aparajita/capacitor-secure-storage`, read from npm at 8.0.1
  ([unpkg](https://unpkg.com/browse/@aparajita/capacitor-secure-storage@8.0.1/), tarball SHA-256
  `719ac5fa…6bb`). Obsidian bundles its JavaScript: the same class names, key prefix and defaults, line
  for line. Which version Obsidian ships isn't pinned anywhere readable; its `setKeyPrefix` lacks 8.0.1's
  blank-prefix check, so it is 8.0.0 or older.
- **The typings**, `obsidian` 1.16.0 from npm (newer than the 1.14.4 this repository pins, published
  2026-12-03; SHA-256 `90f303e0…bfe4033`).
- **Obsidian's changelog** (obsidian.md/changelog), its index pages 1 to 5, read through a fetch service
  that can't be pinned; the date read stands in. Obsidian's forum likewise.
- **Apple's documentation** for the two keychain attributes that matter.

Marks, as in the earlier note:

- unmarked: **verified** from the linked source;
- "**Code**": read in the shipped `app.js` named above. The archive is the desktop download; that the
  phone runs the same lines is **inferred**, and is corroborated below by a mobile-only bug report and a
  mobile-only fix that the code predicts exactly;
- "**Inferred**": my reading, which no source states.

**Nothing was run in Obsidian, on a phone or on a tablet.** What the device check must confirm is at the
end, under [The device check](#the-device-check).

## Answer

1. **Yes, from 1.11.4, under the same API.** `app.secretStorage` is built on every platform at start
   (**Code**, 1.15.1 offset 3,332,850: `this.secretStorage=new kw(this)`), and the typings mark nothing
   desktop-only. `assistant.ts`'s three calls (`getSecret`, `setSecret`, and `setSecret(id, '')` for
   forget) behave on a phone as on a computer.
2. **Where, on a phone or a tablet, from 1.11.5: the operating system's secure store.** Obsidian's mobile
   adapter writes every secret of the app as one JSON text under one fixed key,
   `capacitor-storage_secrets-encrypted`, through the Capacitor plugin `SecureStorage` (**Code**). On
   **iOS and iPadOS** that is the system keychain; on **Android** an AES-GCM text, its key in the Android
   KeyStore, kept in the app's SharedPreferences
   ([README](https://unpkg.com/@aparajita/capacitor-secure-storage@8.0.1/README.md), sections iOS and
   Android).
3. **Encrypted there: yes, by the system, from 1.11.5.** The changelog says so for desktop only; for
   mobile it is the code. Mobile never shows Obsidian's "not encrypted" warning: `isEncryptionAvailable()`
   is `true` for any adapter but the desktop one (**Code**).
4. **At exactly 1.11.4 it was plain**, on every platform: one JSON object in the web view's
   `localStorage`, under the vault's id (**Code**, 1.11.4). **1.11.5 migrates it:** the first load reads
   the old entry, removes it, and writes it to the new store (**Code**). So a phone that updates keeps the
   key and loses the plain copy.
5. **It stays on the device.**
   - **Not in the vault:** no secret code writes a vault file (**Code**: every write goes to the system
     store, Electron's `safeStorage` or the web view's `localStorage`). So neither Obsidian Sync nor an
     iCloud Drive vault carries it (**Inferred** from that: both sync files).
   - **Not in iCloud Keychain:** the store's sync switch defaults to off and Obsidian never calls it
     (**Code**: no call of `setSynchronize` outside the plugin's own class). An item added without
     `kSecAttrSynchronizable` is not synchronised
     ([Apple](https://developer.apple.com/documentation/security/ksecattrsynchronizable.md)).
   - **One way it can leave: an encrypted backup.** The item is written `whenUnlocked`, not
     `…ThisDeviceOnly` (**Code**), and "Items with this attribute migrate to a new device when using
     encrypted backups" ([Apple](https://developer.apple.com/documentation/security/ksecattraccessiblewhenunlocked.md)).
     A new iPhone restored from the old one's backup may therefore have the setup (**Inferred**; iCloud
     Backup counting as such a backup is not verified). On iOS the item also outlives deleting the app
     ([README](https://unpkg.com/@aparajita/capacitor-secure-storage@8.0.1/README.md), "iOS will **not**
     delete an app's keychain data when the app is deleted").
6. **On a phone the store is per device, not per vault, in every public release so far.** The fixed key
   carries no vault id, where desktop's `loadLocalStorage` prefixes the vault's id (**Code**). A plugin
   developer reported exactly this on 2026-08-29; Obsidian's WhiteNoise answered "we'll double check
   this" ([forum](https://forum.obsidian.md/t/secretstorage-appears-to-be-shared-across-vaults-on-mobile-but-vault-scoped-on-desktop/117793)).
   The fix is in **1.16.1 mobile, early access only** (2026-12-09): "Settings: Changing or deleting a
   secret in Keychain no longer changes it in other vaults."
   ([changelog](https://obsidian.md/changelog/2026-12-09-mobile-v1.16.1/)). Until it is public, the setup
   saved in one vault on a phone shows in every vault on that phone, and any plugin in any of them can
   read it.
7. **Below 1.11.4 on a phone:** `requireApiVersion('1.11.4')` is false, so `secretStore` gives `null`, the
   storage is never touched, and the tab shows "The Math assistant needs Obsidian 1.11.4 or later."
   `requireApiVersion` compares against `apiVersion`, a constant of the app's own build on mobile
   (**Code**, 1.15.1 offset 3,329,840; desktop replaces it with the installer's answer). Mobile 1.11.4 was
   public on 2026-01-12 ([changelog](https://obsidian.md/changelog/2026-01-12-mobile-v1.11.4/)); the
   current public mobile release is 1.15.1, so few phones are below it (**Inferred**).
8. **The store in `plugin/assistant.ts` needs no change.** What 0.15.0 changes is the gate above it:
   `assistantPorts` returns nothing when `mobile` is true. Four facts the map should still carry:
   - **A failed write is silent on every platform.** `setSecret` stores the value in memory, starts the
     write and returns without waiting for it (**Code**: `this.adapter.save(this.secrets)` unawaited on
     mobile; desktop's `saveLocalStorage` swallows its own errors). It throws only for an invalid id or
     "Secure storage is not available." So in Obsidian the card's "This device couldn't keep the key…"
     line is practically unreachable: a write the keychain refuses still reads back for the session, and
     is gone after a restart.
   - **Reading at startup is safe from 1.12.** From 1.12.4 the app awaits the store's load before any
     plugin loads (**Code**, offset 3,673,874). In 1.11.5 to 1.11.7 the load ran unawaited in the
     constructor (**Code**), so a sheet tab restored at startup could read no setup for that session
     (**Inferred**). The keeper reads once, so this would show the card until Obsidian restarts.
   - **The iOS Keychain settings could delete other secrets** in every public release: 1.16.0 mobile
     (early access) fixed "Keychain in Settings no longer hides existing secrets or deletes them when
     adding a new one." ([changelog](https://obsidian.md/changelog/2026-12-02-mobile-v1.16.0/), under iOS).
     A user who adds a secret there by hand may lose the setup. Not something the plugin can prevent.
   - **Forget leaves an empty entry,** as on desktop: the mobile store removes its item only when no
     secret at all is left (**Code**).

## Where the value is kept, by version

| Obsidian | Desktop | Phone and tablet |
|---|---|---|
| below 1.11.4 | no `secretStorage`; `assistant.ts` never calls it | the same |
| 1.11.4 | the web view's `localStorage`, key `<vault id>-secrets`, plain JSON | the same, plain |
| 1.11.5 to 1.15.1 (public) | `localStorage` `<vault id>-secrets-encrypted`, encrypted by Electron's `safeStorage` (the OS keyring) | the system store, key `capacitor-storage_secrets-encrypted`, **one for all vaults** |
| 1.16.1 (early access) | unchanged | "no longer changes it in other vaults"; how, not readable (see [Could not verify](#could-not-verify)) |

Beside the secrets, both platforms keep each secret's last-read time (`secrets-meta`) in the web view's
`localStorage`, per vault, as plain data with no value in it (**Code**, `recordAccess`).

## The mobile store in Obsidian's code

**Code**, 1.15.1, `app.js`:

- **The choice of adapter** (offset 2,440,028, class `kw`, exported as `SecretStorage`):
  `setupStorage(){return S.isDesktopApp?new RI(this.app):S.isMobileApp?new EV(this.app):null}`. `isMobileApp` is
  "We're running the `Capacitor` mobile app", and `isPhone` and `isTablet` are each "We're in a mobile
  app that has …" limited or large screen space (`obsidian` 1.16.0, `Platform`), so an iPad takes the
  same branch as an iPhone (**Inferred** from those words).
- **The mobile adapter** (offset 2,439,697, class `EV`): `load` reads `mw.get("secrets-encrypted")` and
  parses it; `save` calls `mw.remove(…)` when no secret is left and `mw.set("secrets-encrypted",
  JSON.stringify(secrets))` otherwise. There is no vault id anywhere in it.
- **`mw`** (offset 2,417,139): `oo("SecureStorage",{web:…SecureStorageWeb, ios:…SecureStorageNative,
  android:…SecureStorageNative})`, Capacitor's plugin registration.
- **The plugin's defaults** (offset 16,591): `this.prefix="capacitor-storage_",this.sync=!1,
  this.access=TI.whenUnlocked`. The enum `TI` has `whenUnlocked`, `whenUnlockedThisDeviceOnly`,
  `afterFirstUnlock`, `afterFirstUnlockThisDeviceOnly` and `whenPasscodeSetThisDeviceOnly`. Obsidian's
  code never calls `setDefaultKeychainAccess` or `setSynchronize` (searched: the only matches are the
  plugin's own definitions).
- **The desktop adapter** for comparison (offset 2,438,802, class `RI`): `window.electron.remote.safeStorage`,
  writing through `this.app.saveLocalStorage("secrets-encrypted", …)`, whose key is
  `this.appId+"-"+key` (offset 3,361,630).
- **The migration** (class `OI`, offset 2,438,554, both adapters extend it): `migrate()` reads
  `loadLocalStorage("secrets")`, the 1.11.4 entry, clears it and hands it to `load`, which saves it into
  the new store.
- **`setSecret`**: `if(!this.adapter)throw new Error("Secure storage is not available.");
  if(!this.validateId(e))throw …;this.secrets[e]=i,this.adapter.save(this.secrets),this.trigger("changed")`.
  `getSecret` reads `this.secrets` in memory. There is a `deleteSecret` at run time, outside the typings
  (still absent from `obsidian` 1.16.0's `SecretStorage`: `setSecret`, `getSecret`, `listSecrets` only).

**Code**, 1.11.4: one class, no adapter: `loadSecrets` reads `this.app.loadLocalStorage("secrets")`,
`saveSecrets` writes `this.app.saveLocalStorage("secrets", this.secrets)`, inside a `try` that only logs
(offset 2,300,429). Nothing in it depends on the platform.

**Code**, 1.11.5: the two adapters appear (mobile adapter at offset 2,310,415), the store's constructor
calls `this.loadSecrets()` without awaiting it (offset 2,311,276), and nothing in the app's start-up
waits for it. 1.12.4 adds `await this.secretStorage.load()` to the start-up, before the plugins.

**What the native side does**, from the plugin's own README at 8.0.1
([iOS and Android](https://unpkg.com/@aparajita/capacitor-secure-storage@8.0.1/README.md)): "On iOS,
data is stored in the encrypted system keychain and is specific to your app"; "On Android, data is
encrypted using AES in GCM mode with a secret key generated by the Android KeyStore, then stored in
SharedPreferences … If the app is deleted, its data is deleted as well." Its Swift side maps
`whenUnlocked` to `KeychainSwiftAccessOptions.accessibleWhenUnlocked`
([Plugin.swift](https://unpkg.com/@aparajita/capacitor-secure-storage@8.0.1/ios/Sources/SecureStoragePlugin/Plugin.swift)),
and KeychainSwift adds the synchronizable attribute only when its `synchronizable` is true, which it is
not by default ([KeychainSwift.swift](https://raw.githubusercontent.com/evgenyneu/keychain-swift/master/Sources/KeychainSwift.swift),
`addSynchronizableIfRequired`; read at `master`, unpinned).

## What the changelog and the forum say

- Every Keychain line in the mobile changelog, 1.11.0 to 1.16.1 (index pages 1 to 5, each mobile entry
  for 1.11.x checked on its own page):
  - 1.11.5 (and again 1.11.7): "Improved layout of Keychain settings." and "Keychain: Disabled
    auto-capitalization on the "secret ID" input field."
    ([1.11.5 mobile](https://obsidian.md/changelog/2026-01-20-mobile-v1.11.5/));
  - 1.16.0, iOS: the Keychain settings no longer hide or delete secrets
    ([1.16.0 mobile](https://obsidian.md/changelog/2026-12-02-mobile-v1.16.0/));
  - 1.16.1: secrets no longer change in other vaults
    ([1.16.1 mobile](https://obsidian.md/changelog/2026-12-09-mobile-v1.16.1/)).
  - **None mentions encryption, iCloud or where the value is kept.** The mobile 1.11 page names no
    `SecretStorage` at all ([1.11 mobile](https://obsidian.md/changelog/2026-01-12-mobile-v1.11.4/)); the
    API's announcement is on the desktop page only.
- Both 1.16 lines are mobile only. The desktop 1.16.1 page has no Keychain line
  ([1.16.1 desktop](https://obsidian.md/changelog/2026-12-09-desktop-v1.16.1/)), which matches the code:
  desktop was always per vault.
- Encryption's history, from Obsidian's own side: Licat answered a report that 1.11.4 kept credentials in
  plain text, "I will migrate the data to electron safeStorage in the next update"
  ([forum, 2026-01-13](https://forum.obsidian.md/t/cross-platform-secure-storage-for-secrets-and-tokens-that-can-be-syncd/100716)).
  The same thread has a user's observation that a test secret "did not appear on their phone" (not
  Obsidian's word).
- Obsidian's guide still says only "The actual secret is stored in local storage, keyed to the specific
  vault" ([Store secrets](https://raw.githubusercontent.com/obsidianmd/obsidian-developer-docs/main/en/Plugins/Guides/Store%20secrets.md),
  read at `main`, unpinned). On a phone neither half is true of 1.11.5 to 1.15.1: the docs lag the code.

## What this means for `plugin/assistant.ts`

- **The store itself: no change.** Same calls, same id rules (`excalimathpad-assistant` passes
  `^[a-z0-9-]+$` and the 64-character limit, **Code** `validateId`), the same `|| null` for the empty entry.
  The fake `obsidian` already holds the behaviour the tests need.
- **The gate: the 0.15.0 change, not this ticket's.** `assistantPorts(on, mobile, app)` returns
  `undefined` when `mobile` is true, and its doc comment, `docs/context/plugin.md` and
  `docs/context/assistant.md` say so. Dropping that condition is all the store side needs.
- **Optional, for the map to weigh:**
  - Guard at `1.11.5` instead of `1.11.4`, so no device ever keeps the key in plain text. Cost: a phone
    or computer on exactly 1.11.4 loses the assistant. Gain: small, since 1.11.5 migrates the plain entry
    and removes it.
  - The words. On a phone, until 1.16.1 is public, "other plugins in it" (section 13's plugin line, the
    README) understates it: plugins of every vault on that phone can read the key. The same line ends
    "when you leave a shared computer". And "a new device asks for it again" has the backup exception
    of answer 5.
  - The unreachable failure line (answer 8). The spec's "A device that can't keep the setup" stays true
    for the web; in Obsidian nothing the plugin can see tells it a write failed.

## The device check

On Matheus's iPhone and iPad, Obsidian **1.15.1** (the public release), the built plugin with the phone
gate removed, a vault that both devices sync (Obsidian Sync or iCloud Drive), and a canary key (a made-up
string, never a real key: no Send is needed for any step but the last).

| # | Step | Must see |
|---|---|---|
| 1 | Open the tab | The setup card, not the "needs 1.11.4" line (`requireApiVersion` and `app.secretStorage` work on the phone) |
| 2 | Save a setup with the canary key; force-quit Obsidian; open it again | "Saved key ending …" (the write reached the keychain and the start-up load reads it before the tab) |
| 3 | Settings → Keychain | `excalimathpad-assistant` listed |
| 4 | On the other device, after the vault has synced | No setup there; the canary in no file of the vault, `data.json` included (search the vault on the computer) |
| 5 | Open a second vault on the same iPhone (with the plugin) | The same setup shows there: per device on 1.15.1. If it doesn't, the store is per vault and answer 6 is wrong |
| 6 | Add a secret by hand in Settings → Keychain, then reopen the tab | Whether the setup survives (the iOS bug fixed in 1.16.0). Note the result, don't fix it |
| 7 | Remove, then Forget this setup; force-quit; open again | Remove: the card offers a new key, the provider stays. Forget: no setup; Keychain lists an empty `excalimathpad-assistant` |
| 8 | Once on 1.16.1 (early access or public), with a setup saved in one vault | Which vaults still show it after the update (how the fix migrates the shared entry) |
| 9 | A real Send on the phone | Out of this ticket; it belongs to the 0.15.0 chat's own check |

The check confirms where the value is not (the vault, the other device) and that it persists. It can't
show that the keychain item is encrypted: that rests on the code and on the operating system. Below 1.11.4
can't be checked on a device either, since the App Store installs only the current release; the unit
test that lowers `obsidian.apiVersion` stands for it.

## Could not verify

- **The mobile bundle itself.** The code was read in the desktop archive, whose `app.js` holds the mobile
  branches. The iOS and Android apps' own bundles can't be downloaded from here. The forum report and the
  mobile-only 1.16.1 fix agree with what the code predicts, which is the corroboration, not proof.
- **The version of the native plugin and its Swift and Java at that version.** Read at 8.0.1; Obsidian's
  copy is 8.0.0 or older. Whether its native side differs in anything above (the access option, the
  sync default) is not checked.
- **1.16.0 and 1.16.1's code.** Early-access archives aren't public, so how 1.16.1 scopes mobile secrets
  per vault, and what it does with the one shared entry a phone already holds, is unknown. Step 8 of the
  device check finds out.
- **What the 1.16.0 iOS bug was.** The changelog line only; whether it could remove an entry a plugin
  wrote (and not just one added in the settings) is not known. Step 6 looks.
- **iCloud Backup.** Apple's line covers "encrypted backups"; that an iCloud Backup restore brings the
  item to a new iPhone is inferred, not read or run. Android's Auto Backup of the SharedPreferences
  (whose KeyStore key wouldn't travel, leaving text nobody can decrypt) is not checked either; Obsidian's
  Android manifest wasn't read.
- **WhiteNoise's role.** Named here as answering for Obsidian; the forum's staff badge wasn't visible to
  the fetch.
- **The forum and changelog as pinned sources.** Both were read through a fetch service, with no commit
  or version to pin; github.com's API was not reachable from this environment, so the two GitHub files
  read at `main`/`master` carry no commit.
