import { readFileSync } from 'node:fs'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { convertToExcalidrawElements, Fonts, getCommonBounds } from '@excalidraw/excalidraw'
// Through the declared package's own types: `@excalidraw/common` is only its dependency.
import type { CJK_HAND_DRAWN_FALLBACK_FONT } from '@excalidraw/excalidraw/common/constants'
import type { NonDeletedExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { pictureRegion } from '../print/pictureRegion.ts'
import { createMathAnchorElements } from './mathAnchor.ts'
import { boundsOf, CJK_FALLBACK, loadPictureFonts, pickedArea, pictureArea, picturedElements, sceneBox } from './pictureScene.ts'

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

/**
 * Excalidraw's rule for exporting a selection, `prepareElementsForExport`, as the pinned package
 * holds it (`dist/dev/index.js`, the readable build of the same code): its steps with their
 * helpers' bundle suffixes (`getSelectedElements2`) and the spacing taken out. `pictureScene.ts`
 * takes these steps from the public helpers, since the function isn't exported, so an Excalidraw
 * upgrade that changes the rule must change this copy too, and `picturedElements` with it.
 */
const PINNED_RULE =
  'var prepareElementsForExport = (allElements, { selectedElementIds }, exportSelectionOnly, { alreadyCloned = false } = {}) => { ' +
  'const elements = getNonDeletedElements(allElements); ' +
  'const isExportingSelection = exportSelectionOnly && isSomeElementSelected(elements, { selectedElementIds }); ' +
  'let exportingFrame = null; ' +
  'let exportedElements = isExportingSelection ? getSelectedElements( elements, { selectedElementIds }, { includeBoundTextElement: true } ) : elements; ' +
  'if (isExportingSelection) { const firstElement = exportedElements[0]; ' +
  'if (exportedElements.length === 1 && isFrameLikeElement(firstElement)) { exportingFrame = firstElement; ' +
  'exportedElements = getElementsOverlappingFrame( elements, firstElement, arrayToMap(elements) ); ' +
  '} else if (exportedElements.length > 1) { ' +
  'exportedElements = getSelectedElements( elements, { selectedElementIds }, { includeBoundTextElement: true, includeElementsInFrames: true } ); ' +
  '} } return { exportingFrame, // The export dialog already took a snapshot of the whole drawing. exportedElements: alreadyCloned ? exportedElements : cloneJSON(exportedElements) }; };'

describe('the rule itself: the pinned Excalidraw’s `prepareElementsForExport`', () => {
  it('is the rule `picturedElements` takes step by step, so an upgrade that changes it fails here', () => {
    // Named apart from `new URL`: Vite would take a literal `.js` there for a module of its own.
    const pinned = '../../node_modules/@excalidraw/excalidraw/dist/dev/index.js'
    const bundle = readFileSync(new URL(pinned, import.meta.url), 'utf8')
    const start = bundle.indexOf('var prepareElementsForExport = ')
    expect(start).toBeGreaterThan(-1)
    const end = bundle.indexOf('\n};\n', start) + 3
    const rule = bundle
      .slice(start, end)
      .replace(/\b([A-Za-z]+)\d+\b/g, '$1')
      .replace(/\s+/g, ' ')
      .trim()
    expect(rule).toBe(PINNED_RULE)
  })
})

describe('a picked area (section 11a, An area)', () => {
  const at = (x: number, y: number, width: number, height: number) => ({ x, y, width, height })

  it('is the scene’s box under the box drawn, at the canvas’s pan and zoom', () => {
    const view = { scrollX: 30, scrollY: -20, zoom: { value: 0.5 as never } }
    // x: 100 / 0.5 - 30; y: 40 / 0.5 + 20.
    expect(sceneBox(at(100, 40, 60, 25), view)).toEqual(at(170, 100, 120, 50))
  })

  it('holds what its box reaches, a part of an element enough, and is blank with nothing in it', () => {
    const child = byId('framed')
    expect(pickedArea(scene, at(child.x + child.width - 5, child.y + child.height - 5, 400, 400))).toBe('picked')
    expect(pickedArea(scene, at(5000, 5000, 100, 100))).toBe('blank')
    expect(pickedArea([{ ...child, isDeleted: true }], at(child.x, child.y, 10, 10))).toBe('blank')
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

  it('adds nothing for a group: Excalidraw’s click selects the whole group, and a member selected alone comes alone', () => {
    // The rule has no group step (`prepareElementsForExport` has none): the selection is what it takes.
    expect(ids(picturedElements(scene, selected('g1', 'g2')).drawings)).toEqual(['g1', 'g2'])
    expect(ids(picturedElements(scene, selected('g1')).drawings)).toEqual(['g1'])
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
    // Its four corners turned by 0.35 rad: 200·cos + 40·sin wide and 200·sin + 40·cos tall, worked
    // by hand, where unturned it would be 200 × 40.
    expect(box.width).toBeCloseTo(201.59, 1)
    expect(box.height).toBeCloseTo(106.15, 1)
    expect(pictureRegion({ drawings: box, math: [] })).toEqual({ x: box.x - 16, y: box.y - 16, width: box.width + 32, height: box.height + 32 })
  })
})

describe('the chooser’s area line (section 11a, The chooser)', () => {
  it('is the selection when an element that isn’t deleted is selected, the whole sheet otherwise', () => {
    expect(pictureArea(scene, selected('calc'))).toBe('selection')
    expect(pictureArea(scene, selected('locked', 'box'))).toBe('selection')
    expect(pictureArea(scene, {})).toBe('sheet')
    // A selected id whose element was deleted selects nothing, as for the picture itself.
    const deleted = scene.map((element) => (element.id === 'calc' ? { ...element, isDeleted: true } : element))
    expect(pictureArea(deleted, selected('calc'))).toBe('sheet')
    expect(picturedElements(deleted, selected('calc')).math.has('framed')).toBe(true)
  })

  it('is empty on a sheet with no element, or only deleted ones', () => {
    expect(pictureArea([], {})).toBe('empty')
    expect(pictureArea([{ ...byId('box'), isDeleted: true }], selected('box'))).toBe('empty')
  })
})

/**
 * The picture's fonts (section 14, 0.14.0: Export; #491): Excalidraw's own loading for an export,
 * less the faces it holds with no source, the plugin's `local:` Xiaolai, which would fail and log.
 */
describe('the fonts a picture’s text draws in', () => {
  const texts = convertToExcalidrawElements(
    [
      { type: 'text', x: 0, y: 0, text: 'Pump 泵', fontFamily: 5 },
      { type: 'text', x: 0, y: 40, text: 'Note', fontFamily: 6 },
    ],
    { regenerateIds: false },
  )
  const face = (family: string, urls: string[]) => ({ urls, fontFace: { family } as FontFace })
  /** A registry of Excalidraw's shape: Excalifont (5) and Nunito (6) sourced, Xiaolai as given. */
  const registry = (xiaolai: string[]) => {
    const registered = new Map([
      [5, { fontFaces: [face('Excalifont', ['data:font/woff2;base64,AA'])] }],
      [6, { fontFaces: [face('Nunito', ['data:font/woff2;base64,AA'])] }],
      [8, { fontFaces: [face('Cascadia', ['data:font/woff2;base64,AA'])] }],
      [1000, { fontFaces: [face('Xiaolai', xiaolai), face('Xiaolai', xiaolai)] }],
    ])
    const spy = vi.spyOn(Fonts, 'registered', 'get').mockReturnValue(registered as never)
    onTestFinished(() => spy.mockRestore())
  }
  const fontSet = (fail = false) => {
    const added: string[] = []
    const loads: [string, string][] = []
    const set = {
      has: () => false,
      add: (fontFace: FontFace) => void added.push(fontFace.family),
      load: (font: string, text: string) => {
        loads.push([font, text])
        return fail ? Promise.reject(new SyntaxError('no source')) : Promise.resolve([])
      },
    }
    return { set: set as unknown as FontFaceSet, added, loads }
  }

  it('names the pinned package’s CJK fallback', () => {
    // Held by the type check (`tsc -b`, in `npm run build`): the pinned constant's type is its value.
    const pinned: typeof CJK_HAND_DRAWN_FALLBACK_FONT = CJK_FALLBACK
    expect(pinned).toBe('Xiaolai')
  })

  it('loads each text’s own family and Xiaolai for the text’s characters, where they have a source (the web)', async () => {
    registry(['https://example.invalid/xiaolai.woff2'])
    const { set, added, loads } = fontSet()
    await loadPictureFonts(texts, set)
    expect(loads).toEqual([
      ['16px "Excalifont"', 'Pump 泵Note'],
      ['16px "Nunito"', 'Pump 泵Note'],
      ['16px "Xiaolai"', 'Pump 泵Note'],
    ])
    expect(added).toEqual(['Excalifont', 'Nunito', 'Xiaolai', 'Xiaolai'])
  })

  it('asks nothing of a family with no source, the plugin’s local: Xiaolai, so nothing fails or logs', async () => {
    registry([])
    const { set, added, loads } = fontSet()
    const error = vi.spyOn(console, 'error')
    onTestFinished(() => error.mockRestore())
    await loadPictureFonts(texts, set)
    expect(loads.map(([font]) => font)).toEqual(['16px "Excalifont"', '16px "Nunito"'])
    expect(added).not.toContain('Xiaolai')
    expect(error).not.toHaveBeenCalled()
  })

  it('leaves a face that fails in a fallback font, as Excalidraw does, and loads nothing with no text or no font set', async () => {
    registry(['https://example.invalid/xiaolai.woff2'])
    await expect(loadPictureFonts(texts, fontSet(true).set)).resolves.toBeUndefined()
    const { set, loads } = fontSet()
    await loadPictureFonts(scene.filter((element) => element.type !== 'text'), set)
    await loadPictureFonts(texts, null)
    expect(loads).toEqual([])
  })
})
