import { useId, useLayoutEffect, useRef, type MouseEvent } from 'react'
import { useWords } from '../text/words.ts'
import { AreaBox } from './AreaPicker.tsx'
import { EXPORT_CHOOSER_CLASS, type PictureArea } from './chooserBox.ts'
import type { Box } from './pages.ts'
import './ExportChooser.css'

export interface ExportChooserProps {
  /** What the picture holds. `empty` and `blank` dim Copy and Save…. */
  area: PictureArea
  /** The picked area, in px from the canvas's top-left, outlined behind the dialog; null with none. */
  picked?: Box | null
  /** Pick an area… (0.14.1): the chooser gives way to `AreaPicker` until a box is drawn. */
  onPickArea: () => void
  /**
   * Copy, run inside the press's own handler (section 14, 0.14.0: Export): WebKit wants the press's
   * activation for the clipboard. `view` is the window the press was in, a pop-out's own.
   */
  onCopy: (view: Window) => void
  /**
   * Save…, the home's save route (section 11a, Copy and Save…; #490). Unset (a home with no port),
   * Save… is drawn and enabled by the area line's rule, saves nothing and still closes the chooser.
   */
  onSave?: () => void
  /** Export pages…, section 11's Print…. Unset, there is no Pages row (Obsidian's mobile app). */
  onPages?: () => void
  /** Esc, ✕, a click outside, or the end of an action. */
  onClose: () => void
}

/**
 * Export…'s chooser (docs/spec-v1.md section 11a, The chooser; 0.14.0): **Picture** with its grey
 * area line, Pick an area… (0.14.1), Copy and Save…, and **Pages (PDF)** with Export pages…. It closes on Esc, ✕ or a click
 * outside, and at once after an action. Drawn inside Excalidraw's box, as the Math guide is, so it
 * takes Excalidraw's theme and stays inside the view's own container in a vault; its keys stop here.
 */
export function ExportChooser({ area, picked, onPickArea, onCopy, onSave, onPages, onClose }: ExportChooserProps) {
  const w = useWords().export
  const heading = useId()
  const dialog = useRef<HTMLDivElement>(null)
  // A click outside closes it only when its press started outside too, as the Math guide's does.
  const pressedOutside = useRef(false)
  const empty = area === 'empty' || area === 'blank'

  useLayoutEffect(() => {
    dialog.current?.focus({ preventScroll: true })
  }, [])

  // Each action closes the chooser at once (section 11a, After an action).
  const act = (run?: () => void) => () => {
    run?.()
    onClose()
  }
  const copy = (event: MouseEvent<HTMLButtonElement>) => {
    const view = event.currentTarget.ownerDocument.defaultView
    if (view) onCopy(view)
    onClose()
  }

  return (
    <div
      className={EXPORT_CHOOSER_CLASS}
      data-prevent-outside-click
      onPointerDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (pressedOutside.current && event.target === event.currentTarget) onClose()
        pressedOutside.current = false
      }}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
        }
      }}
    >
      {picked && <AreaBox box={picked} />}
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={heading} className="export-chooser__dialog" tabIndex={-1}>
        <div className="export-chooser__bar">
          <h2 id={heading} className="export-chooser__heading">
            {w.heading}
          </h2>
          <button type="button" className="export-chooser__close" aria-label={w.close} title={w.closeTitle} onClick={onClose}>
            ✕
          </button>
        </div>
        <section className="export-chooser__row" data-testid="export-picture">
          <h3 className="export-chooser__name">{w.picture}</h3>
          <div className="export-chooser__what">
            <p className="export-chooser__area" data-testid="export-area">
              {w.area[area]}
            </p>
            <button type="button" className="export-chooser__pick" data-testid="export-pick-area" disabled={area === 'empty'} onClick={onPickArea}>
              {w.pickArea}
            </button>
          </div>
          <div className="export-chooser__actions">
            <button type="button" className="export-chooser__action" data-testid="export-copy" disabled={empty} onClick={copy}>
              {w.copy}
            </button>
            <button type="button" className="export-chooser__action" data-testid="export-save" disabled={empty} onClick={act(onSave)}>
              {w.save}
            </button>
          </div>
        </section>
        {onPages && (
          <section className="export-chooser__row" data-testid="export-pages-row">
            <h3 className="export-chooser__name">{w.pages}</h3>
            <div className="export-chooser__actions">
              <button type="button" className="export-chooser__action" data-testid="export-pages" onClick={act(onPages)}>
                {w.exportPages}
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
