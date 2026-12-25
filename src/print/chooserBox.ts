/**
 * Export…'s chooser box (docs/spec-v1.md section 11a, The chooser; 0.14.0). It is drawn inside the
 * box the canvas's gestures listen on, as the Math guide is, so they ask whether an event came
 * from it: a press, click, pointer move or key inside it is never the canvas's (`listenToCanvas`).
 */
export const EXPORT_CHOOSER_CLASS = 'export-chooser'

/** The box an area is picked on (`AreaPicker.tsx`, 0.14.1), drawn in the chooser's place. */
export const AREA_PICKER_CLASS = 'export-area-picker'

/**
 * What the picture holds, as the chooser's grey line says it: read as the chooser opens, or, once an
 * area is picked, `picked`, or `blank` with nothing in it.
 */
export type PictureArea = 'selection' | 'sheet' | 'empty' | 'picked' | 'blank'

/** Whether an event's target is inside the chooser, or the box an area is picked on. */
export function isInExportChooser(target: EventTarget | null): boolean {
  // A DOM element from any window: a pop-out window has its own `Element` (section 12a).
  return (target as Node | null)?.nodeType === 1 && (target as Element).closest(`.${EXPORT_CHOOSER_CLASS}, .${AREA_PICKER_CLASS}`) !== null
}
