import { getCommonBounds } from '@excalidraw/excalidraw'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { describe, expect, it } from 'vitest'
import { isMathAnchor } from '../canvas/mathAnchor.ts'
import { en } from '../text/en.ts'
import { ptBR } from '../text/ptBR.ts'
import type { OwnFormula } from './formulaStore.ts'
import { formulasSheet, sheetFormulas } from './formulasSheet.ts'
import { DEFAULT_SETTINGS, readSheet } from './sheetFormat.ts'

/** Save as sheet… (docs/spec-v1.md section 8a, My formulas, #389): My formulas as an ordinary sheet. */

const shape = (id: string, type: string, x: number, y: number) => ({
  id, type, x, y, width: 100, height: 60, angle: 0, strokeColor: '#1e1e1e', backgroundColor: 'transparent', fillStyle: 'solid',
  strokeWidth: 2, strokeStyle: 'solid', roughness: 1, opacity: 100, groupIds: [], frameId: null, roundness: null, seed: 1,
  version: 1, versionNonce: 1, isDeleted: false, boundElements: [], updated: 1, link: null, locked: false, index: null,
})
const entries: OwnFormula[] = [
  { title: 'Bolt preload', titleFormat: 'italic', source: 'F_b = 20 kN\nk_b = 0.2\nT_b = k_b * F_b * 12 mm', formats: '@yellow' },
  // Its drawings reach above the block and far to its right.
  { title: 'Pump head', titleFormat: '', source: 'H_p = 12 m', formats: '', drawings: [shape('box', 'rectangle', 350, -80), shape('ring', 'ellipse', -60, 40)] },
  { title: 'Pipe flow', titleFormat: '', source: 'K = 5.4', formats: '' },
]

describe('formulasSheet', () => {
  it('writes one titled math element per entry, each with its drawings grouped, nothing overlapping, read back as a sheet', () => {
    const { name, text } = formulasSheet(entries, en)
    expect(name).toBe('My formulas')
    const read = readSheet(text)
    expect(read.kind).toBe('sheet')
    if (read.kind !== 'sheet') return
    expect(read.settings).toEqual(DEFAULT_SETTINGS)
    const elements = read.scene.elements as readonly ExcalidrawElement[]
    const blocks = elements.filter(isMathAnchor)
    expect(blocks.map((block) => block.customData)).toEqual([
      expect.objectContaining({ title: 'Bolt preload', titleFormat: 'italic', source: entries[0].source, formats: '@yellow' }),
      expect.objectContaining({ title: 'Pump head', source: 'H_p = 12 m' }),
      expect.objectContaining({ title: 'Pipe flow', source: 'K = 5.4' }),
    ])

    // Pump head's two drawings at their offsets, in one group with it and no other.
    const pump = blocks[1]
    const drawn = elements.filter((element) => !isMathAnchor(element))
    expect(drawn.map(({ type, x, y }) => ({ type, x: x - pump.x, y: y - pump.y }))).toEqual([
      { type: 'rectangle', x: 350, y: -80 },
      { type: 'ellipse', x: -60, y: 40 },
    ])
    expect(pump.groupIds).toHaveLength(1)
    expect(drawn.every((element) => element.groupIds.join() === pump.groupIds.join())).toBe(true)
    expect(blocks[0].groupIds).toEqual([])

    // Each entry's box, its block and its drawings, clear of every other's.
    const boxes = [[blocks[0]], [pump, ...drawn], [blocks[2]]].map((group) => getCommonBounds(group))
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const [ax1, ay1, ax2, ay2] = boxes[i]
        const [bx1, by1, bx2, by2] = boxes[j]
        expect(ax2 <= bx1 || bx2 <= ax1 || ay2 <= by1 || by2 <= ay1).toBe(true)
      }
    }
    // A column, top to bottom, in the library's order.
    expect(boxes.map(([, top]) => top)).toEqual([...boxes.map(([, top]) => top)].sort((a, b) => a - b))
  })

  it('is named in the language shown', () => {
    expect(formulasSheet(entries, ptBR).name).toBe('Minhas fórmulas')
  })
})

describe('the round trip: Save as sheet…, then Add this sheet’s formulas (#390)', () => {
  /** A drawing as the user sees it: what it is and where, not its ids or Excalidraw's counters. */
  const seen = (entry: OwnFormula) => ({
    ...entry,
    drawings: entry.drawings?.map(({ type, x, y, width, height, groupIds }) => ({ type, x, y, width, height, groupIds })),
  })

  it('gives back the same entries: lines, title formats, stored formats and drawings', () => {
    const read = readSheet(formulasSheet(entries, en).text)
    if (read.kind !== 'sheet') throw new Error('not a sheet')
    const { incoming, skipped } = sheetFormulas(read.scene.elements as readonly ExcalidrawElement[])
    expect(skipped).toEqual([])
    expect(incoming.map(seen)).toEqual(entries.map(seen))
  })

  it('skips a block whose group holds an image, by its title', () => {
    const read = readSheet(formulasSheet(entries, en).text)
    if (read.kind !== 'sheet') throw new Error('not a sheet')
    const elements = read.scene.elements as readonly ExcalidrawElement[]
    const pump = elements.filter(isMathAnchor)[1]
    const picture = { ...elements.find((element) => element.type === 'ellipse')!, id: 'picture', type: 'image' } as unknown as ExcalidrawElement
    const { incoming, skipped } = sheetFormulas([...elements, { ...picture, groupIds: pump.groupIds }])
    expect(skipped).toEqual(['Pump head'])
    expect(incoming.map(({ title }) => title)).toEqual(['Bolt preload', 'Pipe flow'])
  })
})
