import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { useWords } from '../text/words.ts'
import { AREA_PICKER_CLASS } from './chooserBox.ts'
import type { Box } from './pages.ts'
import './ExportChooser.css'

export interface AreaPickerProps {
  /** The box drawn, in px from the canvas's top-left. */
  onPick: (box: Box) => void
  /** Esc or Cancel: back to the chooser as it was. */
  onCancel: () => void
  /** A wheel between drags pans or zooms the sheet underneath, as over the math overlay. */
  forwardWheel: (event: WheelEvent) => void
}

/** A box smaller than this on either side is a click or a slip, not an area, in px. */
const MIN_SIDE = 8

interface Drag {
  pointer: number
  from: { x: number; y: number }
  to: { x: number; y: number }
}

const boxOf = ({ from, to }: Drag): Box => ({
  x: Math.min(from.x, to.x),
  y: Math.min(from.y, to.y),
  width: Math.abs(to.x - from.x),
  height: Math.abs(to.y - from.y),
})

/**
 * Pick an area… (docs/spec-v1.md section 11a, An area; 0.14.1): the chooser gives way to this, over
 * the whole canvas, until one drag draws a box, by mouse, pen or finger. A press that draws no box
 * is ignored; Esc or Cancel goes back to the chooser. It writes nothing to the scene and isn't an
 * Excalidraw tool, so it works in View mode and adds no undo step.
 */
export function AreaPicker({ onPick, onCancel, forwardWheel }: AreaPickerProps) {
  const w = useWords().export
  const picker = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragging = useRef(false)

  useLayoutEffect(() => {
    picker.current?.focus({ preventScroll: true })
  }, [])

  // Not React's: its wheel and touch listeners are passive, so they can't stop the browser.
  useEffect(() => {
    const node = picker.current
    if (!node) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      event.stopPropagation()
      if (!dragging.current) forwardWheel(event)
    }
    // A finger's drag is the box's, never Obsidian's swipe to a side pane or a scroll.
    const onTouch = (event: TouchEvent) => {
      event.stopPropagation()
      if (event.target === node) event.preventDefault()
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    node.addEventListener('touchstart', onTouch, { passive: false })
    node.addEventListener('touchmove', onTouch, { passive: false })
    return () => {
      node.removeEventListener('wheel', onWheel)
      node.removeEventListener('touchstart', onTouch)
      node.removeEventListener('touchmove', onTouch)
    }
  }, [forwardWheel])

  /** The pointer from the canvas's top-left, kept inside the canvas. */
  const at = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    return {
      x: Math.min(Math.max(event.clientX - box.left, 0), box.width),
      y: Math.min(Math.max(event.clientY - box.top, 0), box.height),
    }
  }
  const show = (next: Drag | null) => {
    dragging.current = next !== null
    setDrag(next)
  }

  return (
    <div
      ref={picker}
      className={AREA_PICKER_CLASS}
      data-testid="export-area-picker"
      data-prevent-outside-click
      role="group"
      aria-label={w.pickHint}
      tabIndex={-1}
      onPointerDown={(event) => {
        if (event.target !== event.currentTarget || event.button !== 0 || drag) return
        event.currentTarget.setPointerCapture?.(event.pointerId)
        const from = at(event)
        show({ pointer: event.pointerId, from, to: from })
      }}
      onPointerMove={(event) => {
        if (drag?.pointer === event.pointerId) show({ ...drag, to: at(event) })
      }}
      onPointerUp={(event) => {
        if (drag?.pointer !== event.pointerId) return
        const box = boxOf({ ...drag, to: at(event) })
        show(null)
        if (box.width >= MIN_SIDE && box.height >= MIN_SIDE) onPick(box)
      }}
      onPointerCancel={(event) => {
        if (drag?.pointer === event.pointerId) show(null)
      }}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key === 'Escape') {
          event.preventDefault()
          onCancel()
        }
      }}
    >
      {drag && <AreaBox box={boxOf(drag)} />}
      <div className="export-area-picker__hint">
        <span>{w.pickHint}</span>
        <button type="button" className="export-area-picker__cancel" title={w.cancelTitle} onClick={onCancel}>
          {w.cancel}
        </button>
      </div>
    </div>
  )
}

/** The picked area's outline, on the picker as it is drawn and behind the chooser after. */
export function AreaBox({ box }: { box: Box }) {
  return <div className="export-area-box" style={{ left: box.x, top: box.y, width: box.width, height: box.height }} />
}
