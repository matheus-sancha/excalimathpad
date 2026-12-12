/**
 * The figure generator (docs/spec-v1.md section 8a, Figures): one SVG per built-in entry, built
 * from shared drawing parts and one short recipe per entry, and committed. Every figure shares
 * one stroke width, one font and one scale, is drawn in `currentColor` and is 240 px wide, its
 * height from its own drawing. Labels are symbol names only (`figureLabel`), so one SVG serves
 * both languages. Drawn from scratch: no book's figure is copied (section 8a, What is copied).
 *
 *   node scripts/figures.mjs           writes src/figures/<id>.svg and src/figures/figures.ts
 *
 * `figures.test.ts` builds them again and holds the committed files to it byte for byte, and
 * holds every entry to a figure whose labels all name its inputs or results. A content ticket
 * adds its parts here and a recipe per entry; the parts below stay as they are.
 */
import { writeFile, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FIGURE_FONT, FIGURE_FONT_SIZE, figureLabel, round } from '../src/math/figureLabel.ts'

/** The figures' width in px, the one stroke width, and the gap between a drawing and its dimension. */
export const FIGURE_WIDTH = 240
const STROKE = 1.5
const THIN = 0.9
const ARROW = 6

const n = round

// ── Parts ──────────────────────────────────────────────────────────────────────────────────────

/** An arrowhead with its tip at (x, y), pointing along (dx, dy). */
function arrowhead(x, y, dx, dy) {
  const length = Math.hypot(dx, dy) || 1
  const [ux, uy] = [dx / length, dy / length]
  const [bx, by] = [x - ux * ARROW, y - uy * ARROW]
  const [px, py] = [-uy * (ARROW / 2.6), ux * (ARROW / 2.6)]
  return `<path d="M${n(x)} ${n(y)}L${n(bx + px)} ${n(by + py)}L${n(bx - px)} ${n(by - py)}Z" fill="currentColor" stroke="none"/>`
}

/**
 * A dimension line from (x1, y1) to (x2, y2), with an arrowhead at each end, thin extension
 * lines back to the drawing by `reach` (perpendicular, towards the drawing), and its label
 * `name` beside its middle, `offset` px out from the line.
 */
export function dimension({ from: [x1, y1], to: [x2, y2], name, reach = 0, offset = 14 }) {
  const length = Math.hypot(x2 - x1, y2 - y1) || 1
  const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length]
  // The normal away from the drawing: extension lines run back along it by `reach`.
  const [nx, ny] = [uy, -ux]
  const parts = []
  if (reach) {
    for (const [x, y] of [[x1, y1], [x2, y2]]) {
      parts.push(`<path d="M${n(x + nx * 3)} ${n(y + ny * 3)}L${n(x - nx * reach)} ${n(y - ny * reach)}" stroke-width="${THIN}"/>`)
    }
  }
  parts.push(`<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" stroke-width="${THIN}"/>`)
  parts.push(arrowhead(x1, y1, x1 - x2, y1 - y2), arrowhead(x2, y2, x2 - x1, y2 - y1))
  const [mx, my] = [(x1 + x2) / 2 + nx * offset, (y1 + y2) / 2 + ny * offset + FIGURE_FONT_SIZE / 3]
  return { shapes: parts.join(''), labels: [figureLabel(name, mx, my)] }
}

/** A section's outline: a closed path through `points`, drawn at the one stroke width. */
export function section(points) {
  const d = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${n(x)} ${n(y)}`).join('') + 'Z'
  return { shapes: `<path d="${d}"/>`, labels: [], outline: d }
}

/** Hatching inside a closed path: 45° thin lines, `gap` px apart, clipped to it. */
export function hatching({ id, outline, box: [x, y, w, h], gap = 9 }) {
  const lines = []
  for (let c = -h; c < w; c += gap) {
    lines.push(`M${n(x + c)} ${n(y + h)}L${n(x + c + h)} ${n(y)}`)
  }
  return {
    shapes: `<clipPath id="${id}"><path d="${outline}"/></clipPath><path d="${lines.join('')}" stroke-width="${THIN}" clip-path="url(#${id})"/>`,
    labels: [],
  }
}

/** A centre line (dash and dot) from (x1, y1) to (x2, y2), labelled at its end with `name` when given. */
export function centreLine({ from: [x1, y1], to: [x2, y2], name }) {
  const shapes = `<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" stroke-width="${THIN}" stroke-dasharray="10 3 2 3"/>`
  return { shapes, labels: name ? [figureLabel(name, x2 + 4, y2 + FIGURE_FONT_SIZE / 3, 'start')] : [] }
}

// ── Recipes ────────────────────────────────────────────────────────────────────────────────────

/** One recipe per entry, by its id: its height in px and its parts. */
export const RECIPES = {
  // A solid rectangle, hatched, with its width b_r below, its height h_r to the left, and the
  // centroidal axis that I_r and W_r are about, parallel to b_r.
  rectangle: () => {
    const [x, y, w, h] = [80, 16, 72, 144]
    const outline = section([[x, y], [x + w, y], [x + w, y + h], [x, y + h]])
    return {
      height: 206,
      parts: [
        hatching({ id: 'fig-rectangle-hatch', outline: outline.outline, box: [x, y, w, h] }),
        outline,
        centreLine({ from: [x - 18, y + h / 2], to: [x + w + 18, y + h / 2], name: 'I_r' }),
        dimension({ from: [x, y + h + 18], to: [x + w, y + h + 18], name: 'b_r', reach: 18, offset: -14 }),
        dimension({ from: [x - 24, y + h], to: [x - 24, y], name: 'h_r', reach: 24, offset: 16 }),
      ],
    }
  },
}

/** One entry's SVG, as committed. */
export function figureSvg(id) {
  const { height, parts } = RECIPES[id]()
  const shapes = parts.map((part) => part.shapes).join('')
  const labels = parts.flatMap((part) => part.labels).join('')
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FIGURE_WIDTH} ${height}" width="${FIGURE_WIDTH}" height="${height}" ` +
    `fill="none" stroke="currentColor" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">` +
    `${shapes}<g fill="currentColor" stroke="none" font-family="${FIGURE_FONT}" font-size="${FIGURE_FONT_SIZE}" font-style="italic">${labels}</g></svg>\n`
  )
}

/** Every figure's file, by its path from the repository's root. */
export function buildFigures() {
  const ids = Object.keys(RECIPES).sort()
  const files = Object.fromEntries(ids.map((id) => [`src/figures/${id}.svg`, figureSvg(id)]))
  const table = ids.map((id) => `  ${JSON.stringify(id)}: ${JSON.stringify(files[`src/figures/${id}.svg`].trimEnd())},`).join('\n')
  files['src/figures/figures.ts'] =
    '// Generated by scripts/figures.mjs from its recipes: do not edit. Run `node scripts/figures.mjs`.\n' +
    '/** Each built-in entry\'s figure (docs/spec-v1.md section 8a, Figures), its SVG by entry id. */\n' +
    `export const FIGURES: Readonly<Record<string, string>> = {\n${table}\n}\n`
  return files
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  for (const [path, text] of Object.entries(buildFigures())) {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), text)
    console.log(`${path}  ${Buffer.byteLength(text)} bytes`)
  }
}
