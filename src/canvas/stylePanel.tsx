import { useCallback, useEffect, useRef, useState } from 'react'
import { Region, getFormFactor, useI18n } from '@excalidraw/excalidraw'
import type { ExcalidrawImperativeAPI, UIOptions } from '@excalidraw/excalidraw/types'
import { useWords } from '../text/words.ts'

/**
 * The style panel's three buttons on a computer (docs/spec-v1.md section 8, Style panel buttons,
 * 0.16.0), as the Obsidian Excalidraw plugin's tray has them: a palette that shows and hides
 * Excalidraw's left panel, Duplicate and Delete.
 *
 * Excalidraw has no way to hide that panel or to run an action from outside. So the panel stays
 * drawn and `SheetCanvas.css` hides it under `data-style-panel="closed"`, and Duplicate and Delete
 * press the panel's own buttons. Both rest on Excalidraw's DOM, held by
 * `stylePanel.excalidraw.test.tsx` and the panel run, per ADR 0001.
 */
const PANEL = '.App-menu__left'

/**
 * Excalidraw's own layouts, except that a computer's window or tab never takes the tablet's: a
 * narrow Obsidian tab keeps the panel and its buttons. A tablet, which has no mouse, keeps its row.
 */
export const computerFormFactor: UIOptions['getFormFactor'] = (width, height) => {
  const factor = getFormFactor(width, height)
  return factor === 'tablet' && !window.matchMedia?.('(hover: none) and (pointer: coarse)').matches ? 'desktop' : factor
}

interface StylePanelButtonsProps {
  api: ExcalidrawImperativeAPI
  /** The element Excalidraw fills, which carries `data-style-panel`. */
  root: HTMLElement
  /** Whether the panel shows, as last remembered. */
  open: boolean
  onOpen: (open: boolean) => void
  focusCanvas: () => void
}

export function StylePanelButtons({ api, root, open, onOpen, focusCanvas }: StylePanelButtonsProps) {
  const { tools } = useWords()
  const { t } = useI18n()
  const [selected, setSelected] = useState(false)

  const openRef = useRef(open)
  const mark = useCallback(() => {
    const { openPopup, selectedElementIds } = api.getAppState()
    // S and G open the colours beside the panel, so it shows while they are open.
    root.dataset.stylePanel = openRef.current || openPopup ? 'open' : 'closed'
    setSelected(Object.keys(selectedElementIds).length > 0)
  }, [api, root])
  useEffect(() => {
    openRef.current = open
    mark()
  }, [open, mark])
  useEffect(() => {
    const stop = api.onChange(mark)
    return () => {
      stop()
      delete root.dataset.stylePanel
    }
  }, [api, root, mark])

  /** Presses the panel's own button, so the selection, the undo step and the rules are Excalidraw's. */
  const press = (label: string) => {
    const buttons = root.querySelectorAll<HTMLButtonElement>(`${PANEL} button`)
    Array.from(buttons)
      .find((button) => button.getAttribute('aria-label') === label)
      ?.click()
    focusCanvas()
  }

  const duplicate = t('labels.duplicateSelection')
  const remove = t('labels.delete')
  return (
    <Region area="center-left">
      <Region.Item order={-1} mobile="hide" className="style-panel-item">
        <div className="style-panel-buttons">
          <button
            type="button"
            // Excalidraw's own class for a button that opens styles: a text being edited stays open.
            className="style-panel-button properties-trigger"
            aria-label={tools.stylePanel}
            aria-pressed={open}
            title={open ? tools.stylePanelHide : tools.stylePanelShow}
            onClick={() => {
              onOpen(!open)
              const text = root.querySelector<HTMLElement>('textarea.excalidraw-wysiwyg')
              if (text) text.focus()
              else focusCanvas()
            }}
          >
            <Icon path="M12 21a9 9 0 0 1 0-18c4.97 0 9 3.58 9 8 0 1.06-.47 2.08-1.32 2.83A4.5 4.5 0 0 1 16.5 15H14a2 2 0 0 0-1 3.75A1.3 1.3 0 0 1 12 21M8.5 10.5v.01M12.5 7.5v.01M16.5 10.5v.01" />
          </button>
          {selected && (
            <>
              <button type="button" className="style-panel-button" aria-label={duplicate} title={`${duplicate} — Ctrl+D`} onClick={() => press(duplicate)}>
                <Icon path="M10 8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
              </button>
              <button type="button" className="style-panel-button" aria-label={remove} title={`${remove} — Delete`} onClick={() => press(remove)}>
                <Icon path="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" />
              </button>
            </>
          )}
        </div>
      </Region.Item>
    </Region>
  )
}

/** An icon in the line style of Excalidraw's own. */
function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  )
}
