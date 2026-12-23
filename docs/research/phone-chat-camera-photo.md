Research for ticket #536 (0.15.0, the chat on a phone and a tablet), 2026-12-22.

# A camera photo through the paperclip in Obsidian's mobile app: what is offered, and what arrives

**Question.** Can the chat's attach button take a photo from the camera inside Obsidian's mobile
app, and what arrives? The paperclip is the attachments' hidden file input (#326): `ACCEPT` is the
five types `image/png,image/jpeg,image/webp,image/gif,application/pdf`, with `multiple` and no
`capture` (`src/assistant/attachments.ts`, `src/assistant/Chat.tsx`). This note weighs it on iOS
and iPadOS (WebKit's `WKWebView`) and on Android (the system WebView under Capacitor): whether
`accept="image/*"`, with or without `capture`, offers the camera; the photo's format, size and
orientation against the rules in [section 8, Attachments](../spec-v1.md#math-assistant); and
whether anything is written to the vault or the photo library
([section 12a, Data protection](../spec-v1.md#data-protection)). It ends with what the device
check must measure. Nothing here ran on a device.

Three labels, as in [`attachment-hand-check.md`](attachment-hand-check.md):

- **Read:** from source code or a web page, not run. Every point below is read unless marked.
- **Inferred:** my reading of what was read. Always marked.
- **Observed:** a run said it. Nothing in this note is observed.

WebKit and Capacitor are cited at `main` as read on 2026-12-22 (the line numbers are that day's).
The WebKit in Matheus's iPhone and iPad is the one their iOS ships, which may be older than
`main` (inferred: the paths below have been stable in shape, but the device check is what
settles it).

## Answer

1. **On iPhone and iPad the paperclip already offers the camera, with no change.** WebKit's file
   upload panel shows "Photo Library", "Take Photo" and "Choose Files" whenever `accept` names any
   type that conforms to `public.image`, and the device has a camera
   ([`currentAvailableActionTitles`, line 611](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L611),
   the menu built at
   [line 749](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L749)).
   `image/png` is enough: each MIME type becomes its UTI
   ([`UTIsForMIMETypes`, line 635](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L635)),
   and PNG conforms to image. `image/*` adds nothing to the menu.
2. **Obsidian's iOS app can open the camera from a web view.** Its own "insert attachment" offers
   WebKit's "Take Photo or Video" and opens the camera
   ([forum, 2024-04-16](https://forum.obsidian.md/t/ios-cant-take-pictures-videos-in-app/80431));
   the crash it once had, which a user put down to a missing camera permission entry, was fixed
   in 0.0.17 by Obsidian's developer
   ([forum, 2021](https://forum.obsidian.md/t/ios-photo-crashes-app/15151)). **Inferred:** the app
   has the camera usage entry iOS requires, so a plugin's file input gets the same camera.
3. **`capture` takes the menu away.** With the attribute present (any value; `user` picks the
   front camera, anything else the back
   ([`mediaCaptureType`](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/html/HTMLInputElement.cpp#L2254))),
   WebKit opens the camera directly and offers neither the library nor Files
   ([`presentWithParameters`, line 496, and `_shouldMediaCaptureOpenMediaDevice`, line 927](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L927)).
   So `capture` belongs only on a second input behind a separate camera button, if one is wanted.
4. **A photo taken with the camera arrives as a JPEG named `image.jpg`,** `image/jpeg`, encoded by
   WebKit at quality 0.8 from the camera's image
   ([`_uploadItemFromMediaInfo`, line 1315: "Photos taken with the camera will not have an image URL. Fall back to a JPEG representation", and `_uploadItemForJPEGRepresentationOfImage`, line 1291](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L1291)).
   It is one of the five types: taken. **Never HEIC from the camera.** Every camera photo has the
   same name, so every chip reads "image.jpg" (the spec's chip shows the file's own name).
5. **A photo from the library arrives as JPEG too, even when it is HEIC in Photos.** WebKit asks
   the photo picker for its "compatible" representation unless a page preference asks for the
   original, and that preference is internal and off by default
   ([`_preferredAssetRepresentationMode`, line 690](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L690);
   [`PhotoPickerPrefersOriginalImageFormat`, `defaultValue: false`](https://github.com/WebKit/WebKit/blob/main/Source/WTF/Scripts/Preferences/UnifiedWebPreferences.yaml)).
   An Apple engineer: "Unless `.current` is specified, transcoding can happen if your app doesn't
   support the original file format", e.g. HEIF to JPEG
   ([Apple forums, Aug 2023](https://developer.apple.com/forums/thread/736545)). A comment in
   WebKit says transcoding *should* follow `accept` and doesn't yet (FIXME 270470, line 692).
   **Inferred:** with the five types, `image/*` or no `accept`, a library HEIC arrives as JPEG.
6. **`image/*` would let HEIC in only through "Choose Files", and the app would refuse it.** Files
   is filtered by the accepted UTIs
   ([`showFilePickerMenu`, line 870](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L870)),
   so today a `.heic` in Files can't be picked; with `image/*` it could, and `kindOf` would refuse
   it as a type not taken. **Inferred:** keep the five types; `image/*` costs a refusal and buys
   nothing on iOS.
7. **Size against the 5 MB picture cap: not known, and it decides the feature.** The spec says a
   file is "never shrunk, never converted", so a camera photo over 5 MB is refused, with no way
   round it but the library's own size choice, if there is one. WebKit sets private flags that
   look like a size choice (`_setShowsFileSizePicker:YES` on the camera,
   `_setAllowsDownscaling:YES` on the photo picker, lines 935 and 957); what they show is
   **unverified**. **Inferred:** a 12-megapixel photo at quality 0.8 is a few megabytes, under the
   cap; a library HEIC turned into JPEG can grow
   ([Apple forums](https://developer.apple.com/forums/thread/793946)), and an iPad screenshot is a
   large PNG. Only the device check gives the number.
8. **Orientation: unverified.** WebKit encodes the camera's `UIImage` with
   `UIImageJPEGRepresentation` and its own comment asks "Should EXIF data be maintained?" (line
   1298). Whether a portrait photo arrives with rotated pixels or with an EXIF Orientation tag
   over landscape pixels is not settled by anything I could read. The chip's thumbnail is an
   `<img>`, which follows the tag by default (`image-orientation`'s initial value is `from-image`,
   [CSS Images 3](https://www.w3.org/TR/css-images-3/)), so the thumbnail looks right either way;
   whether each provider honours the tag is **unverified**. **Inferred:** a sideways photo would
   look right in the chip and be read sideways by the model, the worst kind of failure, so the
   device check reads the tag.
9. **Nothing is written to the vault or to Photos on iOS.** The camera's JPEG is written to a
   temporary folder WebKit makes (`WKWebFileUpload`,
   [`_uploadItemForImageData`, line 1263](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L1263)),
   inside the app's own temporary space, not the vault; WebKit's panel has no call that saves to
   the photo library (none of `UIImageWriteToSavedPhotosAlbum`, `PHPhotoLibrary`, `PHAssetCreation`
   in the file), and a user reports that photos taken in Obsidian's own attach don't reach the
   camera roll ([forum, 2022](https://forum.obsidian.md/t/save-images-taken-with-obsidian-app-to-camera-roll-too/46028)).
   The library and Files paths are cleaned up when the view goes
   (`_removeTemporaryDirectoriesWhenDeallocated`); the camera path isn't in that list, so its
   `image.jpg` stays in the app's temporary folder until iOS clears it (**inferred**). Section 12a
   holds ("never written to the vault"), but its words say "from anywhere on the computer".
10. **On Android the paperclip as it is offers no camera.** Obsidian's mobile app is built on
    Capacitor ([forum, 2022, joethei](https://forum.obsidian.md/t/what-technology-obsidian-mobile-is-developed-with/40125)).
    Capacitor's `onShowFileChooser` opens the camera only when `capture` is set **and** the accept
    list contains the literal string `image/*`; otherwise it starts the system's file chooser
    ([`BridgeWebChromeClient.java`, line 281](https://github.com/ionic-team/capacitor/blob/main/android/capacitor/src/main/java/com/getcapacitor/BridgeWebChromeClient.java#L281)).
    The WebView splits `accept` on commas
    ([`getAcceptTypes`](https://github.com/chromium/chromium/blob/main/android_webview/java/src/org/chromium/android_webview/AwContentsClient.java#L534)),
    so the five types never match `image/*`, and the chooser is `ACTION_GET_CONTENT` with the five
    types ([`createIntent`](https://github.com/chromium/chromium/blob/main/android_webview/java/src/org/chromium/android_webview/AwContentsClient.java#L557)).
    Google routes that intent to its photo picker on some devices, a picker of the media library
    with no camera named ([Android Developers blog, 2023](https://android-developers.googleblog.com/2023/04/photo-picker-everywhere.html?hl=zh_CN)).
    **Unverified:** that Obsidian uses Capacitor's chooser unchanged (its app is closed source).
11. **A camera on Android needs `capture` and `image/*`, and it leaves a file behind.** Capacitor
    then asks the camera app (`ACTION_IMAGE_CAPTURE`) to write
    `JPEG_<yyyyMMdd_HHmmss>_<n>.jpg` into the app's own external `Pictures` folder and never deletes
    it ([`createImageFile`, line 465](https://github.com/ionic-team/capacitor/blob/main/android/capacitor/src/main/java/com/getcapacitor/BridgeWebChromeClient.java#L465)).
    No camera permission is needed: Obsidian 1.9.10 declares none, and Capacitor goes straight to
    the camera app when the permission isn't declared
    ([`isMediaCaptureSupported`](https://github.com/ionic-team/capacitor/blob/main/android/capacitor/src/main/java/com/getcapacitor/BridgeWebChromeClient.java#L312);
    the permission list as [APKMirror](https://www.apkmirror.com/?p=10407556) shows it for 1.9.10,
    Aug 2025, a mirror's reading of the manifest). **Inferred:** a photo kept on the device after
    its conversation ends, which the spec's "Not in v1" row refuses for the app's own storage; the
    type comes from the `.jpg` name, not the bytes, so a camera app that writes HEIF would be sent
    under `image/jpeg`; and the size is the camera app's full resolution, more likely over 5 MB.
12. **For 0.15.0's map (inferred):** keep the paperclip as it is on iPhone and iPad; the device check
    confirms the menu, the format, the size and the orientation. Leave Android's camera out unless
    Matheus wants Android in 0.15.0; it needs a second input (`accept="image/*" capture`) and a rule
    for the file Capacitor leaves. Two small spec edits follow whatever the check finds: section
    12a's "from anywhere on the computer" for a phone, and a chip name for a camera photo
    ("image.jpg" every time, or a fixed name like "Pasted picture").

## 1. iOS and iPadOS: the menu

WebKit builds the menu from the input's `accept` and `multiple` and the device:

| `accept` | `capture` | What a press of the paperclip shows |
|---|---|---|
| The five types (today) | none | Photo Library, Take Photo, Choose Files (images only in the photo picker; Files filtered to PNG, JPEG, WebP, GIF, PDF) |
| `image/*` | none | the same three; Files filtered to any image, HEIC included |
| either | present | the camera at once; no menu |
| none, or `*/*` | none | Photo Library, Take Photo or Video, Choose Files |

- **`accept` to UTIs** ([line 635](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L635)):
  `*/*` empties the set, `image/*` becomes `public.image`, any other type its own UTI. An empty set
  allows image and video ([line 530](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L530)),
  which is the "Take Photo or Video" the Obsidian forum quotes from Obsidian's own attach.
- **The camera item appears only where a camera is** (`isSourceTypeAvailable:...Camera`,
  [line 769](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L749)).
  Every iPhone and iPad has one.
- **The hidden input is fine.** A hidden input clicked from a button has no box, and WebKit
  anchors the menu at the last tap instead ("An input hidden offscreen behind a custom upload
  button has no usable box; use the tap",
  [line 507](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L507)).
  **Inferred:** the menu opens by the paperclip.
- **`multiple`:** the photo picker takes any number (`selectionLimit` 0, line 961); the app's
  four-a-message cap refuses the fifth, as on a computer. The camera is one photo a press: the
  multiple-selection delegate isn't called when the camera was used (`_willMultipleSelectionDelegateBeCalled`).

## 2. iOS: what arrives

| Route | Bytes | Name | Reported type | Written where |
|---|---|---|---|---|
| Take Photo | JPEG at quality 0.8 from the camera's `UIImage` | `image.jpg`, always | `image/jpeg` (inferred: from the extension) | a new `WKWebFileUpload` temporary folder |
| Photo Library, a HEIC | the picker's compatible representation: JPEG (inferred, item 5) | the picker's | `image/jpeg` (inferred) | a temporary folder, removed with the view |
| Photo Library, a PNG screenshot | PNG, as it is (inferred) | the picker's | `image/png` | the same |
| Choose Files | the file, as it is (`UIDocumentPickerModeImport`, a copy) | its own | from its extension | the same |

- **The camera's format is fixed in code:** `UIImageJPEGRepresentation(image, 0.8)` and
  `kUploadImageName = @"image.jpg"`. Two FIXMEs beside it ask about compression per device and
  whether EXIF should be kept
  ([lines 1291 to 1312](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L1291)).
  **Inferred:** location and the camera's other EXIF fields are not in the file, which suits
  section 12a; whether Orientation is, item 8.
- **The library's format:** WebKit picks the representation mode
  ([line 690](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L690))
  and loads the first registered type that conforms to image
  ([`_uploadItemFromResult`, line 1187](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L1187)).
  The mode is "current" only when the page's preference asks for the original (`WKPickerPresenter`
  reads `photoPickerPrefersOriginalImageFormat`,
  [line 143](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/WKPickerPresenter.mm#L143))
  and `accept` is empty or holds `image/*`. The preference is `status: internal`, default `false`:
  an app embedding a web view, as Obsidian does, doesn't set it (inferred).
- **What the providers would take, had HEIC arrived:** Google takes HEIC, Anthropic and OpenAI
  don't ([`provider-apis.md`](provider-apis.md), item 4). The app takes none, so nothing changes.

## 3. Android: what Capacitor does with the input

`onShowFileChooser` ([line 281](https://github.com/ionic-team/capacitor/blob/main/android/capacitor/src/main/java/com/getcapacitor/BridgeWebChromeClient.java#L281)):

```java
boolean capturePhoto = captureEnabled && acceptTypes.contains("image/*");
```

| `accept` | `capture` | What opens |
|---|---|---|
| The five types (today) | none or present | the system's chooser, `ACTION_GET_CONTENT` with the five types; on devices with Google's change, its photo picker (no camera named) |
| `image/*` | none | the same chooser |
| `image/*` (alone or in a list) | present | the camera app, straight away; the chooser if no camera app answers |

- **The photo's file:** `File.createTempFile("JPEG_" + timeStamp + "_", ".jpg", getExternalFilesDir(DIRECTORY_PICTURES))`,
  handed to the camera app through the app's `FileProvider`
  ([lines 459 to 472](https://github.com/ionic-team/capacitor/blob/main/android/capacitor/src/main/java/com/getcapacitor/BridgeWebChromeClient.java#L459)).
  Nothing in the file deletes it. **Inferred:** it is in Obsidian's own app folder, not in the
  vault (a vault is a folder the user chose) and not in the gallery, unless the camera app also
  keeps a copy, which some do.
- **What a camera app writes to `EXTRA_OUTPUT`** (format, resolution, EXIF orientation) is the
  camera app's choice. **Unverified**, and it varies by maker.
- **Unverified:** that Obsidian's Android app uses Capacitor's `BridgeWebChromeClient` and not its
  own. The app is closed source, and I didn't take its APK apart. Matheus's devices are an iPhone
  and an iPad; an Android device check needs a borrowed phone.

## 4. What the device check must measure

A throwaway plugin like [`attachment-hand-check/`](attachment-hand-check/)'s, with
`isDesktopOnly: false` (that one is `true`), since today's plugin passes the assistant's ports only
on a computer ([`pre-1.0-features.md`](pre-1.0-features.md)). It writes to a note, with no file name
or content, and runs on the iPhone and on the iPad, in Obsidian's current mobile app. Four inputs,
each behind its own button:

- A: the five types, `multiple`, no `capture` (the paperclip today);
- B: the five types with `capture="environment"`;
- C: `image/*`, no `capture`;
- D: `image/*` with `capture="environment"`.

For each button, by eye: **which items the menu shows** (Photo Library, Take Photo, Choose Files),
or whether the camera opens at once; whether iOS asks for camera access the first time; whether a
size choice (Actual, Large, Medium, Small) shows anywhere. Then, for a photo taken with the camera
and for a HEIC photo, a PNG screenshot and a Live Photo from the library (A and C), the plugin
records for each file:

1. **Name, reported type, size in bytes** and whether `arrayBuffer()` reads it whole: against the
   5 MB cap and the five types, as `takeFile` would judge it (taken, or which refusal).
2. **The real format from the first bytes:** JPEG `FF D8 FF`, PNG `89 50 4E 47`, HEIC `ftypheic` or
   `ftypmif1` at offset 4. Whether it agrees with the reported type.
3. **The EXIF Orientation tag's value** (1 to 8, or none) read from the JPEG's APP1, and the pixel
   size the bytes declare (the SOF marker), against the `<img>`'s `naturalWidth` × `naturalHeight`.
   A photo held upright: is it portrait in the bytes, or landscape with a tag of 6?
4. **The photo's pixel size** (e.g. 4032 × 3024 or 3024 × 4032), and the iPhone model, since a
   48-megapixel camera may give more.
5. **Whether other EXIF fields remain:** GPS above all. A location in a sent photo is more than
   section 12a promises.
6. **Writes:** vault file count before and after each pick and after a minute (no new file);
   Photos' Recents count before and after a camera photo, by eye (no new photo).
7. **Choose Files under C:** whether a `.heic` from Files can now be picked, and what type it
   reports.
8. **Cancel:** a menu dismissed, the camera cancelled, and the photo picker closed with nothing:
   whether `change` or `cancel` fires, and that nothing is attached.

If any Android device is to hand, the same four buttons there, adding: which app opens for A
(Files, Google's photo picker, another), and for D the file left in `Android/data/md.obsidian/files/Pictures`.

## Not checked

- Anything on a device: every point is read from code or a page.
- Which WebKit Matheus's iOS ships, and whether its upload panel matches `main`.
- What `_setShowsFileSizePicker` and `_setAllowsDownscaling` show on screen.
- Whether `UIImageJPEGRepresentation` writes the Orientation tag, and whether Anthropic, OpenAI,
  OpenRouter and Google turn a photo by its tag. No provider key was in this session, so no
  provider was asked.
- Obsidian's Android app: whether it uses Capacitor's chooser, and its manifest after 1.9.10.
- The web app in Safari on a phone: same WebKit panel, but Safari's own preferences weren't read.
