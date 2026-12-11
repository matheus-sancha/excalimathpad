import { useLayoutEffect, useMemo, useRef } from 'react'
import { NO_TITLE_FORMAT, type MathAnchor } from '../canvas/mathAnchor.ts'
import type { NewElement } from '../canvas/insertElements.ts'
import type { PlacingSize } from '../canvas/placing.ts'
import type { ForwardWheel } from '../canvas/SheetCanvas.tsx'
import type { DisplaySettings } from '../math/display.ts'
import { evaluateSheet } from '../math/evaluate.ts'
import { MathElementView } from './MathElementView.tsx'

/** The id the laid-out preview carries: no anchor has it. */
const PREVIEW_ID = 'placing-preview'

export interface PlacingMeasureProps {
  /** What the click will put down (`PlacingPayload.preview`). */
  element: NewElement
  settings: DisplaySettings
  forwardWheel: ForwardWheel
  /** The element's laid-out size, in scene units, each time it changes; never 0 × 0. */
  onSize: (size: PlacingSize) => void
}

const noop = () => {}

/**
 * The block being placed, laid out unseen (docs/spec-v1.md section 8a, Placing an entry: a
 * ghost box the size of the block). The element is drawn as the overlay will draw it once
 * placed, evaluated on its own, hidden and taking no pointer events, and its body measured as
 * an anchor's is (`useAnchorSizes`): `offsetWidth` and `offsetHeight`, scene units. Measured
 * again as KaTeX and fonts arrive. Where nothing is laid out (jsdom) it reports nothing, and the
 * ghost keeps the payload's estimated size.
 */
export function PlacingMeasure({ element, settings, forwardWheel, onSize }: PlacingMeasureProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const anchor = useMemo(
    (): MathAnchor => ({
      id: PREVIEW_ID,
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      angle: 0,
      source: element.source,
      formats: element.formats,
      locked: false,
      title: element.title ?? '',
      opacity: 100,
      chosenWidth: null,
      titleFormat: NO_TITLE_FORMAT,
    }),
    [element],
  )
  const lines = useMemo(
    () => evaluateSheet([{ id: PREVIEW_ID, source: element.source, formats: element.formats }], settings).get(PREVIEW_ID) ?? [],
    [element, settings],
  )
  const report = useRef(onSize)
  useLayoutEffect(() => {
    report.current = onSize
  })

  useLayoutEffect(() => {
    const body = rootRef.current?.querySelector<HTMLElement>('.math-element__body')
    if (!body) return
    const measure = () => {
      const size = { width: body.offsetWidth, height: body.offsetHeight }
      if (size.width > 0 || size.height > 0) report.current(size)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(body, { box: 'border-box' })
    return () => observer.disconnect()
  }, [anchor, lines])

  return (
    <div ref={rootRef} className="math-placing-preview" aria-hidden="true" data-testid="placing-preview">
      <MathElementView
        anchor={anchor}
        viewport={{ scrollX: 0, scrollY: 0, zoom: 1 }}
        source={element.source}
        lines={lines}
        edit={null}
        onType={noop}
        onMove={noop}
        onEscape={noop}
        onBlurLine={noop}
        forwardWheel={forwardWheel}
      />
    </div>
  )
}
