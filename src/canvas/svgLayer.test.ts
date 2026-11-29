import { describe, expect, it } from 'vitest'
import { placeSvgLayer } from './svgLayer.ts'

/** Excalidraw's app state as far as the trail layer reads it, with its change listener. */
function fakeApi(offsetLeft: number, offsetTop: number) {
  const state = { offsetLeft, offsetTop }
  let listener = () => {}
  const api = {
    getAppState: () => state,
    onChange: (callback: () => void) => {
      listener = callback
      return () => (listener = () => {})
    },
  } as unknown as Parameters<typeof placeSvgLayer>[0]
  return {
    api,
    moveTo(left: number, top: number) {
      Object.assign(state, { offsetLeft: left, offsetTop: top })
      listener()
    },
  }
}

describe('placeSvgLayer (the trails at the pointer, whatever box the view is in)', () => {
  it('marks the box and keeps the canvas’s offsets in step with Excalidraw’s state', () => {
    const root = document.createElement('div')
    const { api, moveTo } = fakeApi(300, 80)

    const stop = placeSvgLayer(api, root)
    expect(root.dataset.mathView).toBe('')
    expect(root.style.getPropertyValue('--math-view-left')).toBe('300px')
    expect(root.style.getPropertyValue('--math-view-top')).toBe('80px')

    moveTo(0, 40)
    expect(root.style.getPropertyValue('--math-view-left')).toBe('0px')
    expect(root.style.getPropertyValue('--math-view-top')).toBe('40px')

    stop()
    expect(root.dataset.mathView).toBeUndefined()
    expect(root.style.getPropertyValue('--math-view-left')).toBe('')
  })
})
