import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { appSheets, drawPicture, mathSvg, pictureLayout, pictureStyles, type SheetToPicture } from './picture.ts'
import type { PrintElementView } from './printView.ts'

/**
 * A picture's own parts (docs/spec-v1.md section 11a; section 14, 0.14.0: Export) in jsdom, which
 * draws nothing: the math's style sheet and its SVG, and the steps around the drawing. The print
 * run (`scripts/print-run.mjs`) draws the picture in Chromium, in both built homes, and measures it.
 */

const KATEX_FILE = `@font-face { font-family: KaTeX_Main; src: url("KaTeX_Main-Regular.woff2") format("woff2"), url("KaTeX_Main-Regular.woff") format("woff"); font-weight: normal; }`
const KATEX_DATA = `@font-face { font-family: "KaTeX_Math"; src: url("data:font/woff2;base64,AAAA") format("woff2"); }`
const OTHER_FACE = `@font-face { font-family: Assistant; src: url("data:font/woff2;base64,BBBB"); }`

describe('the math’s style sheet (section 14, KaTeX’s faces offline)', () => {
  it('keeps every rule and only KaTeX’s @font-face rules among the faces', async () => {
    const css = await pictureStyles([{ text: `${OTHER_FACE}\n.katex { font: 1.21em KaTeX_Main }\n${KATEX_DATA}`, base: 'app://obsidian.md/' }])
    expect(css).toContain('.katex { font: 1.21em KaTeX_Main }')
    expect(css).toContain(KATEX_DATA)
    expect(css).not.toContain('Assistant')
  })

  it('finds the faces inside a grouping rule, as the plugin’s cascade layer holds them', async () => {
    const css = await pictureStyles([{ text: `@layer excalimathpad { ${OTHER_FACE} ${KATEX_DATA} .x { color: red } }`, base: 'app://obsidian.md/' }])
    expect(css).toBe(`@layer excalimathpad {  ${KATEX_DATA} .x { color: red } }`)
  })

  it('inlines a face named by file from the app’s own address, resolved against its sheet, read once', async () => {
    const ownFile = vi.fn(async () => new Blob([new Uint8Array([1, 2, 3])]))
    const sheets = [{ text: KATEX_FILE.replace('KaTeX_Main-Regular', 'KaTeX_Size1-Regular'), base: 'https://excalimathpad.pages.dev/assets/katex-1a2b.css' }]
    const css = await pictureStyles(sheets, ownFile)
    expect(ownFile).toHaveBeenCalledWith('https://excalimathpad.pages.dev/assets/KaTeX_Size1-Regular.woff2')
    expect(css).toContain('src: url("data:font/woff2;base64,AQID") format("woff2");')
    expect(css).not.toContain('.woff"')
    await pictureStyles(sheets, ownFile)
    expect(ownFile).toHaveBeenCalledTimes(1)
  })

  it('leaves a face already a data: URL as it is, and reads nothing for it', async () => {
    const ownFile = vi.fn(async () => new Blob())
    expect(await pictureStyles([{ text: KATEX_DATA, base: 'https://example.test/' }], ownFile)).toBe(KATEX_DATA)
    expect(ownFile).not.toHaveBeenCalled()
  })

  it('fails when a face can’t be read, and reads it again at the next picture', async () => {
    const sheets = [{ text: KATEX_FILE.replace('KaTeX_Main-Regular', 'KaTeX_Size2-Regular'), base: 'https://example.test/assets/a.css' }]
    const failing = vi.fn(async (): Promise<Blob> => {
      throw new Error('offline')
    })
    await expect(pictureStyles(sheets, failing)).rejects.toThrow('offline')
    const working = vi.fn(async () => new Blob([new Uint8Array([9])]))
    expect(await pictureStyles(sheets, working)).toContain('base64,CQ==')
  })

  it('reads the page’s own sheets on the web, where none holds the plugin’s layer', () => {
    const style = document.createElement('style')
    style.textContent = '.math-element { color: blue }'
    document.head.append(style)
    try {
      expect(appSheets(document).map((sheet) => sheet.text).join('\n')).toContain('.math-element { color: blue; }')
    } finally {
      style.remove()
    }
  })
})

/** A stand-in for the overlay's view of one math element. */
function element(id: string, x: number, y: number): PrintElementView {
  const view = document.createElement('div')
  view.className = 'math-element'
  const body = document.createElement('div')
  body.className = 'math-element__body'
  body.innerHTML = '<ol class="math-element__grid"><li class="math-element__row is-hovered" data-line="0">a = 2 m</li></ol>'
  view.append(body)
  return { id, x, y, angle: 0, width: 120, height: 24, rows: [{ kind: 'line', line: 0, top: 0, height: 24 }], view }
}

const sheetOf = (elements: PrintElementView[], drawings: SheetToPicture['drawings'] = null): SheetToPicture => ({
  drawings,
  clip: null,
  elements,
  colors: { '--math-result': '#1971c2' },
  rowNodes: (body) => [...body.querySelectorAll('[data-line]')],
  drawingsOn: async () => null,
})

describe('the math as one SVG (section 14, The math)', () => {
  const region = { x: 24, y: 24, width: 300, height: 200 }

  it('is one page exactly the region, at scale 1, with no margin or footer', () => {
    const layout = pictureLayout(region)
    expect(layout.paper).toEqual({ width: 300, height: 200, margin: 0, footer: 0 })
    expect(layout.scale).toBe(1)
    expect(layout.pages).toEqual([{ top: 24, bottom: 224, headers: [], headerRoom: 0, end: 'last' }])
  })

  it('holds the copies in a foreignObject the region’s size, the app’s CSS as text, no footer', () => {
    const svg = mathSvg(document, sheetOf([element('calc', 40, 40)]), region, '.katex { color: red }')
    const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml')
    expect(parsed.querySelector('parsererror')).toBeNull()
    const root = parsed.documentElement
    expect([root.getAttribute('width'), root.getAttribute('height'), root.getAttribute('viewBox')]).toEqual(['300px', '200px', '0 0 300 200'])
    expect(parsed.querySelector('foreignObject')?.getAttribute('width')).toBe('300px')
    const style = parsed.querySelector('style')?.textContent ?? ''
    expect(style).toContain('.katex { color: red }')
    expect(style).toContain('.print-view__page{height:200px!important;background:transparent!important}')
    expect(parsed.querySelectorAll('.print-view__page')).toHaveLength(1)
    expect(parsed.querySelector('.print-view__footer')).toBeNull()
    // The copy at its scene place, its hover mark gone (section 11, What's on paper).
    const copy = parsed.querySelector('.math-element') as HTMLElement
    expect(copy.getAttribute('style')).toContain('translate(40px, 40px)')
    expect(copy.querySelector('.is-hovered')).toBeNull()
    expect(parsed.querySelector('.print-view')?.getAttribute('style')).toContain('--math-result: #1971c2')
  })

  it('keeps CSS that holds the end of a CDATA section', () => {
    const svg = mathSvg(document, sheetOf([element('calc', 40, 40)]), region, '.a::after { content: "]]>" }')
    const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml')
    expect(parsed.querySelector('style')?.textContent).toContain('content: "]]>"')
  })

  it('clips to a frame', () => {
    const svg = mathSvg(document, sheetOf([element('calc', 40, 40)]), region, '', { x: 34, y: 44, width: 100, height: 50 })
    expect(svg).toContain('.print-view__page{clip-path:inset(20px 190px 130px 10px)}')
  })
})

describe('drawing the picture (section 14, Compose)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('refuses an empty sheet', async () => {
    await expect(drawPicture({ doc: document, sheet: () => sheetOf([]) })).rejects.toThrow('empty')
  })

  it('draws the drawings, then the math over them, at the scale, from a data: URL, adding nothing to the document', async () => {
    const drawn: { image: unknown; size: number[] }[] = []
    vi.spyOn(CanvasRenderingContext2D.prototype, 'drawImage').mockImplementation(function (image: unknown, ...size: number[]) {
      drawn.push({ image, size })
    } as never)
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, done: BlobCallback) {
      done(new Blob([`${this.width}×${this.height}`], { type: 'image/png' }))
    })
    // jsdom decodes nothing: the image's address is what is checked.
    const sources: string[] = []
    Object.defineProperty(HTMLImageElement.prototype, 'decode', {
      configurable: true,
      value(this: HTMLImageElement) {
        sources.push(this.src)
        return Promise.resolve()
      },
    })
    onTestFinished(() => {
      delete (HTMLImageElement.prototype as { decode?: unknown }).decode
    })
    const under = document.createElement('canvas')
    const regions: unknown[] = []
    const added: string[] = []
    const watch = new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach((node) => added.push(node.nodeName))))
    watch.observe(document, { childList: true, subtree: true })
    const blob = await drawPicture({
      doc: document,
      sheet: () => ({
        ...sheetOf([element('calc', 40, 40)], { x: 0, y: 0, width: 400, height: 100 }),
        drawingsOn: async (region, scale) => {
          regions.push({ region, scale })
          return under
        },
      }),
    })
    await Promise.resolve()
    watch.disconnect()
    // The region: the drawing's 400 × 100 and the element, 16 units round; at 2×.
    expect(regions).toEqual([{ region: { x: -16, y: -16, width: 432, height: 132 }, scale: 2 }])
    expect(blob.type).toBe('image/png')
    expect(await blob.text()).toBe('864×264')
    expect(sources).toHaveLength(1)
    expect(sources[0]).toMatch(/^data:image\/svg\+xml;charset=utf-8,/)
    expect(drawn.map((step) => step.size)).toEqual([
      [0, 0, 864, 264],
      [0, 0, 864, 264],
    ])
    expect(drawn[0].image).toBe(under)
    expect(drawn[1].image).toBeInstanceOf(HTMLImageElement)
    expect(added).toEqual([])
  })

  it('draws a picked area exactly, with no margin, cutting what crosses its edge (section 11a, An area)', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, done: BlobCallback) {
      done(new Blob([`${this.width}×${this.height}`], { type: 'image/png' }))
    })
    const area = { x: 100, y: 50, width: 120, height: 30 }
    const regions: unknown[] = []
    const blob = await drawPicture({
      doc: document,
      sheet: () => ({
        ...sheetOf([], { x: 0, y: 0, width: 400, height: 100 }),
        area,
        drawingsOn: async (region, scale) => {
          regions.push({ region, scale })
          return null
        },
      }),
    })
    expect(regions).toEqual([{ region: area, scale: 2 }])
    expect(await blob.text()).toBe('240×60')
  })
})
