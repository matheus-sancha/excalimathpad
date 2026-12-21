import type { App } from 'obsidian'
import type { SavePicture } from '../src/print/savePicture.ts'

/**
 * Export…'s Save… in a vault (docs/spec-v1.md section 11a, Copy and Save…; section 12a, Reach;
 * section 14, 0.14.0: Export): the view's picture port. It asks Obsidian for the path its "Default
 * location for new attachments" gives `name` for the open sheet (`getAvailablePathForAttachment`,
 * public since 1.5.7: it makes that folder if it is missing and numbers a taken name,
 * `pump-sizing 1.png`, checking only its own candidates), then writes the PNG there with
 * `vault.createBinary`, which refuses a path that exists, so a save never overwrites a file and
 * Obsidian's file index sees the new one at once. It opens nothing and lists nothing; the same on a
 * phone and a tablet. Resolves with the path, which the notice names; a failed write throws with
 * Obsidian's reason and leaves no file.
 */
export function vaultPictureSave(app: App, sheetPath: () => string | undefined): SavePicture {
  return async (png, name) => {
    // The bytes first, so nothing is asked of the vault for a picture that can't be read.
    const data = await png.arrayBuffer()
    const path = await app.fileManager.getAvailablePathForAttachment(name, sheetPath())
    await app.vault.createBinary(path, data)
    return path
  }
}
