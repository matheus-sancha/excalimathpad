/**
 * Export…'s chooser box (docs/spec-v1.md section 11a, The chooser; 0.14.0). It is drawn inside the
 * box the canvas's gestures listen on, as the Math guide is, so they ask whether an event came
 * from it: a press, click, pointer move or key inside it is never the canvas's (`listenToCanvas`).
 */
export const EXPORT_CHOOSER_CLASS = 'export-chooser'

/** What the picture holds, as the chooser's grey line says it, read as the chooser opens. */
export type PictureArea = 'selection' | 'sheet' | 'empty'

/** Whether an event's target is inside the chooser. */
export function isInExportChooser(target: EventTarget | null): boolean {
  // A DOM element from any window: a pop-out window has its own `Element` (section 12a).
  return (target as Node | null)?.nodeType === 1 && (target as Element).closest(`.${EXPORT_CHOOSER_CLASS}`) !== null
}
