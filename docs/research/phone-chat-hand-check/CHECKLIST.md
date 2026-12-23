# Phone check (#537): the steps on the iPhone and the iPad

A throwaway plugin, `emp-phone-check`, that measures what the research notes #533 to #536 could only
read. It changes nothing in Excalimathpad: it never writes the Math assistant's entry
`excalimathpad-assistant`, it only notes whether that entry holds a value, and how long it is. Each
button adds a dated section to the note **Excalimathpad phone check.md** at the vault's root. The note
holds no key, no file name and no file content, so it is safe to commit with the resolution.

Do every step on the iPhone (iOS 27), then again on the iPad (iPadOS 27.2), in Obsidian's mobile
app. A scratch vault is best. If it syncs between the two devices (Obsidian Sync or iCloud Drive), the
plugin reaches the iPad by itself. You need one real API key (Anthropic is enough) and Wi-Fi for
step 9. Airplane mode is not needed.

## Install

1. On the computer, copy `main.js.txt` and `manifest.json.txt` from this folder into
   `<vault>/.obsidian/plugins/emp-phone-check/`, then remove the `.txt` endings: `main.js` and
   `manifest.json`. Let the vault sync to the phone. The Files app hides `.obsidian`, so copying on the
   phone itself is awkward. With Obsidian Sync, "Installed community plugins" must be on in Sync's
   settings.
2. In Obsidian on the device: Settings › Community plugins. Turn Restricted mode off if it is on, press
   the reload button, then turn on **Excalimathpad phone check**.
3. Open it from the ribbon's phone icon, or the command **Excalimathpad phone check: Open**. A
   **Phone check** tab opens. Every section below is in that tab.

## 1. Network

4. Press **1a**. It makes about 25 requests with an invalid key, so it costs nothing. Wait until the
   status line says done (a minute or two).
5. Pick **Anthropic**, type your key in **Key**, press **1b**. That makes three small paid requests. The
   key stays in memory: it is never saved and never written to the note.
6. If you have an OpenAI key, pick **OpenAI**, type it, press **1b** again. Whether OpenAI's successful
   answer is readable from a phone is still open.
7. Press **1c**, then within two seconds switch to another app or lock the screen. Stay away about
   **10 s**, come back, and wait for "done". Remember what the tab showed when you came back: you fill it
   in at step 30.
8. Press **1c** again and stay away about **60 s** this time.
9. On Wi-Fi, tick the box and press **1d. Large Send by fetch**. About 53 MB goes up (an invalid key,
   so no cost). It may take a few minutes.
10. Press **1d. Large Send by requestUrl**. If Obsidian freezes or closes, open it again. The note's
    "Started" line with no result after it records that.
11. Leave the typed address as OpenRouter's and press **1e**.

## 2. Key store

12. Press **2a**. Then open Settings › Keychain and remember whether `excalimathpad-phone-check` and
    `excalimathpad-phone-check-empty` are listed. On the iPad, do this step before anything else in
    section 2: its first "At this plugin's load" line shows whether the iPhone's canary reached the
    iPad.
13. Force-quit Obsidian (swipe it away in the app switcher), open it again, open the Phone check tab and
    press **2a** again. Its "At this plugin's load" line answers the restart.
14. Optional, if you have a second vault on this device: put the plugin there too, open it, press
    **2a**. Its first line shows whether the store is per device or per vault.
15. Optional: add any secret by hand in Settings › Keychain, then press **2a**. Its "Now, before
    writing" line shows whether the check's canary survived (an iOS Keychain bug fixed in 1.16.0).
    Remove that secret afterwards.
16. Once every 2a on this device is done, press **2b** to clean up the check's own two entries. Look
    at Settings › Keychain again.

## 3. Keyboard

The sheet sits over the bottom half of the tab, as the phone's bottom sheet does. The note records the
values. The steps by eye are only what the values can't show: where the keyboard's top really is.

17. Press **Show the test sheet**. Placement: **Rule: half of what the keyboard leaves**. Tap the
    field. Once the keyboard is up, look at the sheet's bottom edge against the keyboard's top: is there
    a gap, an overlap, or neither, and roughly how many points? Did the sheet sit behind the keyboard
    first, then jump? Does anything cover **Send**?
18. Tap the sheet's grey text to close the keyboard. Wait two seconds.
19. Switch the placement to **Plain bottom:0** and do steps 17 and 18 again. Then
    **Rule: 85%** and the same again.
20. With the keyboard up, type eight short lines, pressing the keyboard's Return between them, then press
    **Send**. Nothing is sent anywhere: it records how Return reached the field, and whether the page
    moved.
21. With the keyboard up, pick each label that applies in the second list and press **Record now**:
    rotate the device; hide the keyboard with its own button. On the iPad, also: the floating keyboard
    (pinch the keyboard), a hardware keyboard if you have one, Split View or Stage Manager. If Obsidian's
    settings have a Native interface switch, turn it off, repeat step 17 once, and record it under
    **Native interface off**. Then turn it back on.
22. Press **Close** on the sheet.

## 4. Camera

The note records each file's type, size, real format, orientation and whether a location remains in it,
never its name or its content. Nothing is attached anywhere.

23. Press **A**. Remember which items the menu shows, and whether iOS asks for camera access. Choose
    Take Photo and take a photo with the device held **upright** (portrait).
24. Press **A** again and choose Photo Library. In one pick, choose a normal camera photo (HEIC in
    Photos), a screenshot, and a Live Photo.
25. Press **B**. Does the camera open at once, with no menu? Take a photo.
26. Press **C**. Look at the menu, choose Choose Files, and try to pick a `.heic` file if one is in
    Files. Then press **C** again and take a photo.
27. Press **D**. Does the camera open at once? Take a photo.
28. Cancelling: press **A** and close the menu with nothing chosen; press **A**, Take Photo, then
    Cancel in the camera; press **A**, Photo Library, then Cancel.
29. After a minute, open Photos › Recents: did any of the camera shots land there?

## Finish

30. In the tab, press **Open the note** and fill in each "(fill in)" and "By eye" line from what you
    saw. Check that it holds no key: the only `sk-` text should be the check's own invalid one.
31. Do steps 2 to 30 on the iPad. If the vault syncs, the plugin and the note are already there, and the
    iPad's sections are added to the same note.
32. Paste the note back to the session, or commit it with the resolution.
33. Delete the plugin: Settings › Community plugins, turn it off, then delete the
    `emp-phone-check` folder. In Settings › Keychain, remove the two check ids if they are still listed.
    Delete the note from the vault once it is copied, and any test photos you don't want.
