import { getCommonBounds } from '@excalidraw/excalidraw'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { isMathAnchor } from './mathAnchor.ts'

/**
 * An own entry's grouped drawings (docs/spec-v1.md section 8a, My formulas, #388): the
 * Excalidraw elements in the block's group, saved with it relative to its top-left, and put back
 * beside a placed block in one new group. Pure: Excalidraw's elements in, elements out.
 *
 * - **The group** is the block's outermost Excalidraw group. Every live element in it but math
 *   elements is a drawing. A block in no group has none.
 * - **A binding** to the block is saved as `BLOCK`, so placing binds it to the new block; a
 *   binding to an element not saved is dropped there, as is a frame.
 */

/** A saved drawing: an Excalidraw element as JSON, placed relative to its block. */
export interface OwnDrawing {
  readonly id: string
  readonly type: string
  readonly x: number
  readonly y: number
  readonly [key: string]: unknown
}

/** A saved binding's target that is the block itself. */
export const BLOCK = '@block'

/** A drawing's place relative to the block's top-left: the box all the drawings cover. */
export interface DrawingsBox {
  left: number
  top: number
  right: number
  bottom: number
}

/**
 * The drawings grouped with `anchor` in `scene`, relative to its top-left; `'image'` when the
 * group holds an image (Save refuses it); none when the anchor is in no group.
 */
export function groupedDrawings(anchor: ExcalidrawElement, scene: readonly ExcalidrawElement[]): OwnDrawing[] | 'image' {
  const outer = anchor.groupIds.at(-1)
  if (outer === undefined) return []
  const members = scene.filter((element) => !element.isDeleted && element.id !== anchor.id && element.groupIds.includes(outer))
  const drawings = members.filter((element) => !isMathAnchor(element))
  if (drawings.some((element) => element.type === 'image')) return 'image'
  const saved = new Set(drawings.map(({ id }) => id))
  const target = (id: string) => (id === anchor.id ? BLOCK : id)
  return drawings.map((element) => {
    const json = JSON.parse(JSON.stringify(element)) as Record<string, unknown> & { groupIds: string[] }
    const binding = (value: unknown) => {
      if (!value || typeof value !== 'object') return null
      const { elementId } = value as { elementId: string }
      return elementId === anchor.id || saved.has(elementId) ? { ...value, elementId: target(elementId) } : null
    }
    return {
      ...json,
      id: element.id,
      type: element.type,
      x: element.x - anchor.x,
      y: element.y - anchor.y,
      // The block's own groups are its; the new group is given at placing.
      groupIds: element.groupIds.filter((group) => !anchor.groupIds.includes(group)),
      frameId: null,
      ...('startBinding' in json ? { startBinding: binding(json.startBinding) } : {}),
      ...('endBinding' in json ? { endBinding: binding(json.endBinding) } : {}),
      ...(typeof json.containerId === 'string' && !saved.has(json.containerId) && json.containerId !== anchor.id
        ? { containerId: null }
        : typeof json.containerId === 'string'
          ? { containerId: target(json.containerId) }
          : {}),
      boundElements: (element.boundElements ?? []).filter(({ id }) => saved.has(id)),
    } as OwnDrawing
  })
}

/** The box the drawings cover, relative to the block's top-left; null for none. */
export function drawingsBox(drawings: readonly OwnDrawing[]): DrawingsBox | null {
  if (drawings.length === 0) return null
  const [left, top, right, bottom] = getCommonBounds(drawings as unknown as ExcalidrawElement[])
  return { left, top, right, bottom }
}

/**
 * The drawings placed beside a block whose top-left is `at` and whose new id is `anchorId`: new
 * ids, the saved offsets, `group` last in each one's groups, bindings to the block or between
 * them kept. Also the block's `boundElements`, for the arrows and texts bound to it.
 */
export function placedDrawings(
  drawings: readonly OwnDrawing[],
  anchorId: string,
  at: { x: number; y: number },
  group: string,
): { elements: ExcalidrawElement[]; anchorBound: { id: string; type: 'arrow' | 'text' }[] } {
  const ids = new Map(drawings.map(({ id }) => [id, `drawing-${crypto.randomUUID()}`]))
  const target = (id: unknown) => (id === BLOCK ? anchorId : typeof id === 'string' ? (ids.get(id) ?? null) : null)
  const binding = (value: unknown) => {
    if (!value || typeof value !== 'object') return null
    const elementId = target((value as { elementId: unknown }).elementId)
    return elementId ? { ...value, elementId } : null
  }
  const now = Date.now()
  const elements = drawings.map((drawing) => {
    const groups = Array.isArray(drawing.groupIds) ? (drawing.groupIds as string[]) : []
    const bound = Array.isArray(drawing.boundElements) ? (drawing.boundElements as { id: string; type: string }[]) : []
    return {
      ...drawing,
      id: ids.get(drawing.id)!,
      x: at.x + drawing.x,
      y: at.y + drawing.y,
      groupIds: [...groups, group],
      frameId: null,
      isDeleted: false,
      updated: now,
      seed: Math.floor(Math.random() * 2 ** 31),
      ...('startBinding' in drawing ? { startBinding: binding(drawing.startBinding) } : {}),
      ...('endBinding' in drawing ? { endBinding: binding(drawing.endBinding) } : {}),
      ...('containerId' in drawing ? { containerId: target(drawing.containerId) } : {}),
      boundElements: bound.flatMap(({ id, type }) => (ids.has(id) ? [{ id: ids.get(id)!, type }] : [])),
    } as unknown as ExcalidrawElement
  })
  const anchorBound = drawings.flatMap((drawing): { id: string; type: 'arrow' | 'text' }[] => {
    const start = (drawing.startBinding as { elementId?: unknown } | null | undefined)?.elementId
    const end = (drawing.endBinding as { elementId?: unknown } | null | undefined)?.elementId
    if (drawing.type === 'arrow' && (start === BLOCK || end === BLOCK)) return [{ id: ids.get(drawing.id)!, type: 'arrow' as const }]
    if (drawing.type === 'text' && drawing.containerId === BLOCK) return [{ id: ids.get(drawing.id)!, type: 'text' as const }]
    return []
  })
  return { elements, anchorBound }
}
