import { words } from '../text/words.ts'
import { reasonOf } from './copyPicture.ts'

/**
 * A home's Save… for a picture (docs/spec-v1.md section 11a, Copy and Save…; section 14, 0.14.0:
 * Export), the one port each home hands App for it: writes `png` as a new file named `name`.
 * Resolves with the path to tell the user (a vault's, `Attachments/pump-sizing 1.png`), or null when
 * there is nothing to tell (the web's Save picker or download, and a cancelled picker). Throws with
 * a readable reason when the write fails, and leaves no file behind.
 */
export type SavePicture = (png: Blob, name: string) => Promise<string | null>

/**
 * A saved picture's name (section 11a, Copy and Save…): the sheet's file name with `.png` in place
 * of its extension, for a selection and the whole sheet alike (`pump-sizing.excalimathpad` →
 * `pump-sizing.png`, `plan.excalidraw` → `plan.png`); an untitled sheet's is `Untitled.png` in the
 * language shown when it is asked (`Sem título.png`).
 */
export function pictureName(fileName: string | null): string {
  const base = fileName?.replace(/\.[^.]*$/, '')
  return base ? `${base}.png` : words().export.untitled
}

/**
 * Export…'s Save… (section 11a, Copy and Save…; section 13, Export): once the picture is made,
 * hands it to the home's `save` under `name`, then tells at most one notice through `tell`: the
 * path a vault wrote (`Saved Attachments/pump-sizing 1.png`); that nothing was saved when the picture
 * couldn't be made (and `save` is never asked, so no picker opens and no file is made); or the
 * write's failure with the name and its reason. Nothing for a picker that was cancelled or that
 * saved (the web). It never throws, and touches no scene. Resolves once it is done.
 */
export async function savePictureWith(save: SavePicture, picture: Promise<Blob>, name: string, tell: (message: string) => void): Promise<void> {
  let png: Blob
  try {
    png = await picture
  } catch {
    tell(words().export.notMadeSave)
    return
  }
  // The port is called only once the picture is made, so a failed picture opens no picker (section
  // 11a). On the web the Save picker then needs the press's activation, about 5 s in Chrome; drawing
  // takes 0.2 to 0.4 s (section 14). A slower draw would end as saveFailed with the browser's reason.
  try {
    const path = await save(png, name)
    if (path !== null) tell(words().export.saved(path))
  } catch (error) {
    tell(words().export.saveFailed(name, reasonOf(error)))
  }
}
