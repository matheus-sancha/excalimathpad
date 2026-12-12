import { useEffect, useState } from 'react'
import { isCanvasElement } from '../canvas/canvasEvents.ts'
import type { PlacingSize } from '../canvas/placing.ts'

export interface PlacingGhostProps {
  /** The box Excalidraw fills: the pointer is followed there. */
  canvasRoot: HTMLElement
  /** The payload's box in scene units (`PlacingPayload.size`): Add math's is `NEW_ANCHOR_SIZE`. */
  size: PlacingSize
  zoom: number
}

/**
 * The ghost box shown while placing (docs/spec-v1.md section 8, Add math): the
 * box of what is being placed, its payload's size, with its top-left at the
 * pointer, where the click will put it. It is UI only, never in the scene.
 * Hidden until the pointer is over the canvas, so it doesn't sit under the Add
 * math button, and for a touch, which has no hover: the next tap places.
 */
export function PlacingGhost({ canvasRoot, size, zoom }: PlacingGhostProps) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      // A touch has no hover, so it shows no ghost (section 8a, Placing an entry, by touch).
      if (!isCanvasElement(event.target) || event.pointerType === 'touch') return setAt(null)
      const { left, top } = canvasRoot.getBoundingClientRect()
      setAt({ x: event.clientX - left, y: event.clientY - top })
    }
    const onPointerLeave = () => setAt(null)
    canvasRoot.addEventListener('pointermove', onPointerMove, true)
    canvasRoot.addEventListener('pointerleave', onPointerLeave)
    return () => {
      canvasRoot.removeEventListener('pointermove', onPointerMove, true)
      canvasRoot.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [canvasRoot])

  if (!at) return null
  return (
    <div
      className="math-ghost"
      data-testid="placing-ghost"
      style={{
        width: size.width,
        height: size.height,
        transform: `translate(${at.x}px, ${at.y}px) scale(${zoom})`,
      }}
    />
  )
}
