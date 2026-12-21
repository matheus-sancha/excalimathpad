import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { convertToExcalidrawElements, getCommonBounds } from '@excalidraw/excalidraw'
import type { NonDeletedExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { pictureRegion } from '../print/pictureRegion.ts'
import { createMathAnchorElements } from './mathAnchor.ts'
import { boundsOf, picturedElements } from './pictureScene.ts'

/**
 * What a picture holds (docs/spec-v1.md section 11a, What a picture holds; section 14, 0.14.0:
 * Export): Excalidraw's own rule for exporting a selection, from the pinned package's element
 * module, on elements the package itself builds; and the region those elements give.
 */
const scene = [
  ...convertToExcalidrawElements(
    [
      // A container with its bound text.
      { id: 'box', type: 'rectangle', x: 0, y: 0, width: 120, height: 60, label: { text: 'Pump' } },
      // Two members of one group.
      { id: 'g1', type: 'ellipse', x: 200, y: 0, width: 40, height: 40, groupIds: ['group'] },
      { id: 'g2', type: 'ellipse', x: 260, y: 0, width: 40, height: 40, groupIds: ['group'] },
      // An arrow bound from the box to the group's first member.
      { id: 'arrow', type: 'arrow', x: 120, y: 30, width: 80, height: 0, start: { id: 'box' }, end: { id: 'g1' } },
      // A locked element, and an unselected one lying inside a selection's bounds.
      { id: 'locked', type: 'diamond', x: 0, y: 200, width: 50, height: 50, locked: true },
      { id: 'inside', type: 'rectangle', x: 140, y: 100, width: 20, height: 20 },
      // A frame with a child, and a drawing that crosses its edge.
      { id: 'child', type: 'rectangle', x: 520, y: 20, width: 40, height: 40 },
      { id: 'crossing', type: 'rectangle', x: 680, y: 100, width: 100, height: 30 },
      { id: 'frame', type: 'frame', x: 500, y: 0, width: 200, height: 200, children: ['child'], name: 'Frame' },
      // A rotated drawing.
      { id: 'tilt', type: 'rectangle', x: 0, y: 400, width: 200, height: 40, angle: 0.35 as never },
    ],
    { regenerateIds: false },
  ),
  ...createMathAnchorElements([
    { id: 'calc', x: 0, y: 300, width: 300, height: 80 },
    { id: 'framed', x: 540, y: 120, width: 100, height: 40 },
  ]),
] as NonDeletedExcalidrawElement[]

const byId = (id: string) => scene.find((element) => element.id === id)!
const label = scene.find((element) => element.type === 'text' && 'containerId' in element && element.containerId === 'box')!
const ids = (elements: readonly { id: string }[]) => elements.map((element) => element.id).sort()
const selected = (...chosen: string[]) => Object.fromEntries(chosen.map((id) => [id, true as const]))

describe('the rule’s package: the pinned Excalidraw’s own element module', () => {
  it('is pinned to the same version as Excalidraw, so the bundle holds one copy of it', () => {
    type Manifest = { version: string; dependencies: Record<string, string> }
    const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as Manifest
    const ours = read('../../package.json').dependencies
    expect(ours['@excalidraw/element']).toBe(ours['@excalidraw/excalidraw'])
    expect(read('../../node_modules/@excalidraw/element/package.json').version).toBe(ours['@excalidraw/excalidraw'])
    expect(read('../../node_modules/@excalidraw/excalidraw/package.json').dependencies['@excalidraw/element']).toBe(ours['@excalidraw/element'])
  })
})

describe('what a picture holds: Excalidraw’s rule for exporting a selection (section 11a)', () => {
  it('builds the scene it is tested on: the box’s bound text, the frame’s child, the locked element', () => {
    expect(label).toBeDefined()
    expect(byId('child').frameId).toBe('frame')
    expect(byId('locked').locked).toBe(true)
  })

  it('is the whole sheet with nothing selected: every element, locked ones and math included', () => {
    const whole = picturedElements(scene, {})
    expect(ids(whole.drawings)).toEqual(ids(scene.filter((element) => element.customData?.kind !== 'math')))
    expect(whole.drawings.map((element) => element.id)).toContain('locked')
    expect([...whole.math].sort()).toEqual(['calc', 'framed'])
    expect(whole.frame).toBeNull()
  })

  it('leaves out deleted elements, from the whole sheet and from a selection', () => {
    const gone = { ...byId('inside'), isDeleted: true }
    const withGone = scene.map((element) => (element.id === 'inside' ? gone : element))
    expect(ids(picturedElements(withGone, {}).drawings)).not.toContain('inside')
    expect(ids(picturedElements(withGone, selected('inside', 'box')).drawings)).toEqual(ids([byId('box'), label]))
  })

  it('brings a selected container’s bound text', () => {
    expect(ids(picturedElements(scene, selected('box')).drawings)).toEqual(ids([byId('box'), label]))
  })

  it('takes a group whole, as a click on one member selects them all', () => {
    expect(ids(picturedElements(scene, selected('g1', 'g2')).drawings)).toEqual(['g1', 'g2'])
  })

  it('brings an arrow only when it is selected itself, not because both its ends are', () => {
    expect(ids(picturedElements(scene, selected('box', 'g1')).drawings)).not.toContain('arrow')
    expect(ids(picturedElements(scene, selected('box', 'g1', 'arrow')).drawings)).toContain('arrow')
  })

  it('brings a locked element only when it is selected itself', () => {
    expect(ids(picturedElements(scene, selected('box', 'calc')).drawings)).not.toContain('locked')
    expect(ids(picturedElements(scene, selected('locked')).drawings)).toEqual(['locked'])
  })

  it('leaves out an unselected element even inside the selection’s bounds', () => {
    // `inside` lies between the box and the group, inside their common bounds.
    const [minX, minY, maxX, maxY] = getCommonBounds([byId('box'), byId('g2'), byId('calc')])
    const inner = byId('inside')
    expect(inner.x > minX && inner.y > minY && inner.x + inner.width < maxX && inner.y + inner.height < maxY).toBe(true)
    const pictured = picturedElements(scene, selected('box', 'g2', 'calc'))
    expect(ids(pictured.drawings)).toEqual(ids([byId('box'), label, byId('g2')]))
    expect([...pictured.math]).toEqual(['calc'])
  })

  it('pictures one selected frame with everything overlapping it, math included, clipped to it', () => {
    const pictured = picturedElements(scene, selected('frame'))
    expect(ids(pictured.drawings)).toEqual(['child', 'crossing', 'frame'])
    expect([...pictured.math]).toEqual(['framed'])
    expect(pictured.frame?.id).toBe('frame')
    // The frame clips: the drawing that crosses its edge adds nothing outside it.
    const frame = boundsOf([byId('frame')])!
    const crossing = boundsOf([byId('crossing')])!
    expect(crossing.x + crossing.width).toBeGreaterThan(frame.x + frame.width)
    const region = pictureRegion({ drawings: boundsOf(pictured.drawings), math: [], clip: boundsOf([pictured.frame!]) })
    expect(region).toEqual({ x: frame.x - 16, y: frame.y - 16, width: frame.width + 32, height: frame.height + 32 })
  })

  it('brings a frame’s children when it is selected with other elements, and no clip', () => {
    const pictured = picturedElements(scene, selected('frame', 'box'))
    expect(ids(pictured.drawings)).toEqual(ids([byId('box'), label, byId('frame'), byId('child')]))
    expect(pictured.frame).toBeNull()
  })

  it('gives none for an empty sheet', () => {
    const empty = picturedElements([], {})
    expect(empty.drawings).toEqual([])
    expect(empty.math.size).toBe(0)
    expect(pictureRegion({ drawings: boundsOf(empty.drawings), math: [] })).toBeNull()
  })

  it('bounds a rotated drawing as Excalidraw does, rotation included', () => {
    const tilt = byId('tilt')
    const box = boundsOf([tilt])!
    // Wider and taller than its own 200 × 40.
    expect(box.width).toBeGreaterThan(200 * Math.cos(0.35))
    expect(box.height).toBeGreaterThan(200 * Math.sin(0.35))
    expect(pictureRegion({ drawings: box, math: [] })).toEqual({ x: box.x - 16, y: box.y - 16, width: box.width + 32, height: box.height + 32 })
  })
})
