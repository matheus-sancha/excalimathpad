import { exportScene, getCommonBounds } from '@excalidraw/excalidraw'
import { getElementsOverlappingFrame, getSelectedElements, isFrameLikeElement } from '@excalidraw/element'
import type {
  ElementsMap,
  ExcalidrawElement,
  ExcalidrawFrameLikeElement,
  NonDeleted,
  NonDeletedExcalidrawElement,
} from '@excalidraw/excalidraw/element/types'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import type { PictureArea } from '../print/chooserBox.ts'
import type { Box } from '../print/pages.ts'
import { isMathAnchor } from './mathAnchor.ts'

/**
 * The scene's half of a picture (docs/spec-v1.md section 11a, What a picture holds; section 14,
 * 0.14.0: Export): which elements are pictured, their bounds, and the drawings drawn onto a
 * canvas by Excalidraw's own `exportScene`. Nothing here writes the scene.
 *
 * Which elements are pictured is Excalidraw's own rule for exporting a selection,
 * `prepareElementsForExport` in the pinned package (`@excalidraw/excalidraw`'s `data/index.ts`),
 * which its Copy as PNG and its image export use. That function isn't public, so its steps are
 * taken here from the public helpers it is made of, in `@excalidraw/element`, the pinned
 * package's own element module (the same module in the bundle, at the same version): a
 * container brings its bound text; a single selected frame brings every element overlapping it,
 * clipped to it; several selected elements bring a selected frame's children. An arrow or a
 * locked element comes only when it is selected itself. `pictureScene.test.ts` holds each rule, and
 * holds the pinned function's own text, so an Excalidraw upgrade that changes the rule fails there.
 */
export type PictureSceneApi = Pick<ExcalidrawImperativeAPI, 'getSceneElements' | 'getFiles' | 'getAppState'>

/** What a picture holds, by Excalidraw's rule. */
export interface PicturedElements {
  /** The pictured elements that aren't math anchors, for `exportScene`. */
  drawings: NonDeletedExcalidrawElement[]
  /** The pictured math anchors' ids. */
  math: Set<string>
  /** The one frame selected, which clips the picture; null otherwise. */
  frame: NonDeleted<ExcalidrawFrameLikeElement> | null
}

/**
 * The elements a picture holds: only what is selected, by Excalidraw's rule for exporting a
 * selection, and every element when nothing is (deleted ones excepted; locked ones and math at
 * opacity 0 included).
 */
export function picturedElements(
  scene: readonly ExcalidrawElement[],
  selectedElementIds: Readonly<Record<string, boolean>>,
): PicturedElements {
  const elements = scene.filter((element): element is NonDeletedExcalidrawElement => !element.isDeleted)
  const selection = { selectedElementIds: selectedElementIds as Record<string, true> }
  let frame: NonDeleted<ExcalidrawFrameLikeElement> | null = null
  let pictured: readonly NonDeletedExcalidrawElement[] = elements
  if (elements.some((element) => selectedElementIds[element.id])) {
    pictured = getSelectedElements(elements, selection, { includeBoundTextElement: true })
    const [first] = pictured
    if (pictured.length === 1 && isFrameLikeElement(first)) {
      frame = first
      const map = new Map(elements.map((element) => [element.id, element])) as unknown as ElementsMap
      pictured = getElementsOverlappingFrame(elements, first, map)
    } else if (pictured.length > 1) {
      pictured = getSelectedElements(elements, selection, { includeBoundTextElement: true, includeElementsInFrames: true })
    }
  }
  return {
    drawings: pictured.filter((element) => !isMathAnchor(element)),
    math: new Set(pictured.filter(isMathAnchor).map((element) => element.id)),
    frame,
  }
}

/** The pictured elements of the scene as it is now, with its selection. */
export function pictureSelection(api: PictureSceneApi): PicturedElements {
  return picturedElements(api.getSceneElements(), api.getAppState().selectedElementIds)
}

/**
 * What the chooser's grey line says the picture holds (section 11a, The chooser), by the same rule
 * as `picturedElements`: the selection when any element that isn't deleted is selected, the whole
 * sheet otherwise, and nothing on a sheet with no element.
 */
export function pictureArea(scene: readonly ExcalidrawElement[], selectedElementIds: Readonly<Record<string, boolean>>): PictureArea {
  const elements = scene.filter((element) => !element.isDeleted)
  if (elements.length === 0) return 'empty'
  return elements.some((element) => selectedElementIds[element.id]) ? 'selection' : 'sheet'
}

/** Elements' bounds, rotation included, as Excalidraw bounds them; null for none. */
export function boundsOf(elements: readonly NonDeletedExcalidrawElement[]): Box | null {
  if (elements.length === 0) return null
  const [minX, minY, maxX, maxY] = getCommonBounds(elements)
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

/**
 * The pictured drawings on a canvas exactly the region at the scale, by Excalidraw's renderer
 * (its shapes, images and fonts), on white in light colours whatever the dark mode, clipped to
 * the frame if one frame is pictured. Null when there is no drawing.
 */
export async function drawingsCanvas(
  api: Pick<PictureSceneApi, 'getFiles'>,
  { drawings, frame }: PicturedElements,
  region: Box,
  scale: number,
): Promise<HTMLCanvasElement | null> {
  if (drawings.length === 0) return null
  return exportScene({
    type: 'canvas',
    data: { elements: drawings, files: api.getFiles() },
    config: {
      x: region.x,
      y: region.y,
      width: region.width,
      height: region.height,
      padding: 0,
      fit: 'none',
      scale,
      canvasBackgroundColor: '#ffffff',
      theme: 'light',
      exportingFrame: frame,
    },
  })
}
