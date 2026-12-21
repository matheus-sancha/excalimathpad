import type { Box, PrintLayout } from './pages.ts'
import { pictureRegion, pictureScale, pictureSize } from './pictureRegion.ts'
import { buildPrintView, printCss, type PrintElementView } from './printView.ts'

/**
 * A picture (docs/spec-v1.md section 11a, What a picture holds; section 14, 0.14.0: Export): the
 * selection, or the whole sheet, drawings and math together, as one PNG, offline in both homes.
 * The drawings are Excalidraw's canvas; the math is the print view's copies of the pictured math
 * elements as one page exactly the region, serialised into an SVG `foreignObject` with the app's
 * own style sheets as text, decoded from a `data:` URL (never `blob:`, which taints the canvas)
 * and drawn once over the drawings, scaled by `drawImage`. No `<style>` or `<link>` is made in any
 * document (the `<style>` is text inside an image), and no request but the web's one read of
 * KaTeX's faces from the app's own address. The route is the one measured in
 * `docs/research/export-png-route.md` and on an iPhone in `export-png-probe.md`.
 */

/** The sheet as it is drawn, read for one picture: only what the picture holds. */
export interface SheetToPicture {
  /** The pictured drawings' bounds (rotation included); null when no drawing is pictured. */
  drawings: Box | null
  /** A single pictured frame's bounds, which clip everything; null otherwise. */
  clip: Box | null
  /** The pictured math elements, as the print view takes them. */
  elements: readonly PrintElementView[]
  /** The overlay's colours, which its copied views read. */
  colors: Readonly<Record<string, string>>
  /** A body's row nodes, in the order of its measured rows. */
  rowNodes: (body: Element) => Element[]
  /** The pictured drawings on a canvas exactly the region at the scale, on white; null when there are none. */
  drawingsOn: (region: Box, scale: number) => Promise<HTMLCanvasElement | null>
}

/** Where a picture is drawn. */
export interface PictureRoute {
  /** The view's own document: its style sheets, and where the canvas and the image are made. */
  doc: Document
  /** Reads the sheet; a throw is a failure to draw. */
  sheet: () => SheetToPicture
  /**
   * Reads one of the app's own files from its address (the web's port, `src/main.tsx`): KaTeX's
   * faces, which the web's style sheets name by URL, and an SVG drawn as an image loads nothing
   * by URL. Unset in a vault, whose `styles.css` already holds them as `data:` URLs.
   */
  ownFile?: (address: string) => Promise<Blob>
}

/** One of the app's style sheets, as text, and the address its relative `url()`s resolve against. */
export interface AppSheet {
  text: string
  base: string
}

/**
 * The cascade layer the plugin's build puts the app's and Excalidraw's CSS in (`APP_LAYER` in
 * `esbuild.plugin.mjs`, as `plugin/print.ts` reads it): in a vault, a sheet that holds it is the
 * plugin's `styles.css`, and Obsidian's and a theme's sheets are left out.
 */
const APP_LAYER = 'excalimathpad'

/**
 * The app's own style sheets in `doc`, as text: in a vault, the ones that hold its cascade layer;
 * on the web, where nothing else styles the page, every sheet whose rules can be read.
 */
export function appSheets(doc: Document): AppSheet[] {
  const sheets: { rules: CSSRule[]; base: string }[] = []
  for (const sheet of Array.from(doc.styleSheets)) {
    try {
      sheets.push({ rules: Array.from(sheet.cssRules), base: sheet.href ?? doc.baseURI })
    } catch {
      // Another origin's: not the app's.
    }
  }
  // By its constructor's name: a pop-out's sheets are of that window's classes.
  const layered = (rules: CSSRule[]) =>
    rules.some((rule) => rule.constructor.name === 'CSSLayerBlockRule' && (rule as CSSLayerBlockRule).name === APP_LAYER)
  const ours = sheets.some(({ rules }) => layered(rules)) ? sheets.filter(({ rules }) => layered(rules)) : sheets
  return ours.map(({ rules, base }) => ({ text: rules.map((rule) => rule.cssText).join('\n'), base }))
}

const FONT_FACE = /@font-face\s*\{[^}]*\}/g
const FAMILY = /font-family\s*:\s*["']?([^;"'}]+)/
const SOURCE = /src\s*:[^;}]*/
const WOFF2 = /url\(\s*(["']?)([^"')]+\.woff2(?:[?#][^"')]*)?)\1\s*\)/

/** KaTeX's faces as `data:` URLs, read once per address and kept for the page's life. */
let inlined: Map<string, Promise<string>> | undefined

/** A blob as a `data:` URL of `type`. */
function dataUrl(blob: Blob, type: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error ?? new Error('The font could not be read'))
    reader.readAsDataURL(new Blob([blob], { type }))
  })
}

/** A KaTeX face whose `src` names a file: its woff2 read through `ownFile` and inlined, its other sources dropped. */
async function inlineFace(face: string, base: string, ownFile: PictureRoute['ownFile']): Promise<string> {
  const source = SOURCE.exec(face)?.[0] ?? ''
  if (/url\(\s*["']?data:/.test(source) || !ownFile) return face
  const file = WOFF2.exec(source)?.[2]
  if (!file) return face
  const address = new URL(file, base).href
  inlined ??= new Map()
  let data = inlined.get(address)
  if (!data) {
    data = ownFile(address).then((blob) => dataUrl(blob, 'font/woff2'))
    // A failed read is tried again at the next picture.
    data.catch(() => inlined?.delete(address))
    inlined.set(address, data)
  }
  return face.replace(SOURCE, `src: url("${await data}") format("woff2")`)
}

/**
 * The app's CSS for the math image: every sheet's text with only KaTeX's `@font-face` rules
 * among the faces, each a `data:` URL (the plugin's already are; the web's are read through
 * `ownFile`). The faces sit inside the plugin's cascade layer, so the whole text is read.
 */
export async function pictureStyles(sheets: readonly AppSheet[], ownFile?: PictureRoute['ownFile']): Promise<string> {
  const parts = await Promise.all(
    sheets.map(async ({ text, base }) => {
      const faces = [...text.matchAll(FONT_FACE)]
      const kept = await Promise.all(
        faces.map(async ([face]) => ((FAMILY.exec(face)?.[1]?.trim() ?? '').startsWith('KaTeX_') ? inlineFace(face, base, ownFile) : '')),
      )
      let at = 0
      return text.replace(FONT_FACE, () => kept[at++])
    }),
  )
  return parts.join('\n')
}

/** The one page a picture's math is laid out on: exactly the region, at scale 1, with no margin or footer. */
export function pictureLayout(region: Box): PrintLayout {
  const { x, y, width, height } = region
  return {
    paper: { width, height, margin: 0, footer: 0 },
    room: { width, height },
    scale: 1,
    content: { x, y, width, height },
    pages: [{ top: y, bottom: y + height, headers: [], headerRoom: 0, end: 'last' }],
  }
}

const XHTML = 'http://www.w3.org/1999/xhtml'
const SVG = 'http://www.w3.org/2000/svg'
const px = (n: number) => `${Math.round(n * 1000) / 1000}px`

/**
 * The math as one SVG, at 1 scene unit to 1 px: the print view's copies of `elements` on one page
 * the size of the region, on no background, in a `foreignObject` whose `<style>` is `css` and the
 * print view's own rules. On screen media the print view is moved off screen and its page is
 * `100vh` tall; here it is the image itself, so it stays in place at the region's height. A
 * frame's `clip` hides what lies outside it.
 */
export function mathSvg(
  doc: Document,
  sheet: Pick<SheetToPicture, 'elements' | 'colors' | 'rowNodes'>,
  region: Box,
  css: string,
  clip: Box | null = null,
): string {
  const layout = pictureLayout(region)
  const view = buildPrintView(doc, {
    layout,
    elements: sheet.elements,
    drawings: [null],
    footer: null,
    colors: sheet.colors,
    rowNodes: sheet.rowNodes,
  })
  const { width, height } = region
  const inset = clip
    ? `.print-view__page{clip-path:inset(${px(clip.y - region.y)} ${px(region.x + width - clip.x - clip.width)} ${px(region.y + height - clip.y - clip.height)} ${px(clip.x - region.x)})}`
    : ''
  const style =
    css +
    printCss(layout) +
    '.print-view{position:static!important;left:0!important;background:transparent!important}' +
    `.print-view__page{height:${px(height)}!important;background:transparent!important}` +
    inset
  const body = new XMLSerializer().serializeToString(view)
  return (
    `<svg xmlns="${SVG}" width="${px(width)}" height="${px(height)}" viewBox="0 0 ${width} ${height}">` +
    `<foreignObject x="0" y="0" width="${px(width)}" height="${px(height)}">` +
    `<div xmlns="${XHTML}" style="width:${px(width)};height:${px(height)}">` +
    `<style><![CDATA[${style.replaceAll(']]>', ']]]]><![CDATA[>')}]]></style>${body}</div>` +
    `</foreignObject></svg>`
  )
}

/** The SVG as an image of `doc`, decoded: from a `data:` URL, never `blob:` (section 14). */
async function decoded(doc: Document, svg: string): Promise<HTMLImageElement> {
  const image = doc.createElement('img')
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await image.decode()
  return image
}

/** The canvas as a PNG. */
function png(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The picture could not be made into a PNG'))), 'image/png'),
  )
}

/**
 * Draws the picture: the region and the scale, the drawings by Excalidraw, the math over them,
 * then one PNG. Rejects when the sheet is empty, or when any step fails; the sheet is never
 * touched and nothing is left in the document.
 */
export async function drawPicture(route: PictureRoute): Promise<Blob> {
  const { doc } = route
  const sheet = route.sheet()
  const region = pictureRegion({ drawings: sheet.drawings, math: sheet.elements, clip: sheet.clip })
  if (!region) throw new Error('The sheet is empty: there is nothing to picture')
  const scale = pictureScale(region.width, region.height)
  const size = pictureSize(region, scale)
  const [under, over] = await Promise.all([
    sheet.drawingsOn(region, scale),
    sheet.elements.length
      ? pictureStyles(appSheets(doc), route.ownFile).then((css) => decoded(doc, mathSvg(doc, sheet, region, css, sheet.clip)))
      : null,
  ])
  const canvas = doc.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  try {
    const context = canvas.getContext('2d')
    if (!context) throw new Error(`No canvas of ${size.width} × ${size.height} px`)
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, size.width, size.height)
    if (under) context.drawImage(under, 0, 0, size.width, size.height)
    // The math over the drawings, as the overlay sits over the canvas on screen: once, at 1×, scaled.
    if (over) context.drawImage(over, 0, 0, size.width, size.height)
    return await png(canvas)
  } finally {
    // Let go of the pixels at once: a picture can be 16 Mpx.
    canvas.width = 0
    canvas.height = 0
    if (under) {
      under.width = 0
      under.height = 0
    }
    over?.removeAttribute('src')
  }
}

/** What the print run reads of one picture: the PNG, the region and scale it was drawn at, and the math's SVG. */
export interface InspectedPicture {
  png: Blob
  region: Box
  scale: number
  /** The math's SVG as drawn, for the run to paint the same copies itself and compare; null with no math. */
  svg: string | null
}

/**
 * The print run's way to a picture while nothing in the UI draws one (#488; the chooser's Copy
 * and Save… call `drawPicture` from #489): the picture as `drawPicture` draws it, with the region
 * and the scale it handed the drawings, and the math's SVG built again from the same sheet.
 */
export async function inspectPicture(route: PictureRoute): Promise<InspectedPicture> {
  let seen: { sheet: SheetToPicture; region: Box; scale: number } | null = null
  const png = await drawPicture({
    ...route,
    sheet: () => {
      const sheet = route.sheet()
      return {
        ...sheet,
        drawingsOn: (region, scale) => {
          seen = { sheet, region, scale }
          return sheet.drawingsOn(region, scale)
        },
      }
    },
  })
  const drawn = seen as { sheet: SheetToPicture; region: Box; scale: number } | null
  if (!drawn) throw new Error('The picture was drawn without its region')
  const { sheet, region, scale } = drawn
  const svg = sheet.elements.length ? mathSvg(route.doc, sheet, region, await pictureStyles(appSheets(route.doc), route.ownFile), sheet.clip) : null
  return { png, region, scale, svg }
}
