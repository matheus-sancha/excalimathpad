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

/** A circle's outline about (cx, cy), as a closed path of two arcs. */
function circlePath(cx, cy, r) {
  return `M${n(cx - r)} ${n(cy)}A${n(r)} ${n(r)} 0 1 0 ${n(cx + r)} ${n(cy)}A${n(r)} ${n(r)} 0 1 0 ${n(cx - r)} ${n(cy)}Z`
}

/** Rectangle `[x, y, w, h]`'s outline, as `section`'s. */
function rectPath([x, y, w, h]) {
  return `M${n(x)} ${n(y)}L${n(x + w)} ${n(y)}L${n(x + w)} ${n(y + h)}L${n(x)} ${n(y + h)}Z`
}

/**
 * A hollow section's outline: the outer path and the inner one, the space between them hatched
 * with `hatching({ ..., hollow: true })` (even-odd).
 */
export function hollow(outer, inner) {
  const d = outer + inner
  return { shapes: `<path d="${d}"/>`, labels: [], outline: d }
}

/** A solid circle's outline, as `section`'s. */
export function disc(cx, cy, r) {
  const d = circlePath(cx, cy, r)
  return { shapes: `<path d="${d}"/>`, labels: [], outline: d }
}

/** Hatching inside a closed path: 45° thin lines, `gap` px apart, clipped to it (even-odd when `hollow`). */
export function hatching({ id, outline, box: [x, y, w, h], gap = 9, hollow = false }) {
  const lines = []
  for (let c = -h; c < w; c += gap) {
    lines.push(`M${n(x + c)} ${n(y + h)}L${n(x + c + h)} ${n(y)}`)
  }
  const rule = hollow ? ' clip-rule="evenodd"' : ''
  return {
    shapes: `<clipPath id="${id}"><path d="${outline}"${rule}/></clipPath><path d="${lines.join('')}" stroke-width="${THIN}" clip-path="url(#${id})"/>`,
    labels: [],
  }
}

/** A plain label `name` at (x, y), for a thickness too thin to dimension, with a thin leader to `to`. */
export function tag({ name, at: [x, y], to, anchor = 'start' }) {
  const shapes = to ? `<path d="M${n(x - (anchor === 'start' ? 3 : -3))} ${n(y - FIGURE_FONT_SIZE / 3)}L${n(to[0])} ${n(to[1])}" stroke-width="${THIN}"/>` : ''
  return { shapes, labels: [figureLabel(name, x, y, anchor)] }
}

/** A load arrow ending at (x, y), coming from `length` px above it, labelled `name` beside its tail. */
export function load({ at: [x, y], length = 34, name }) {
  const shapes = `<path d="M${n(x)} ${n(y - length)}L${n(x)} ${n(y - ARROW)}"/>` + arrowhead(x, y, 0, 1)
  return { shapes, labels: name ? [figureLabel(name, x + 8, y - length + FIGURE_FONT_SIZE / 2, 'start')] : [] }
}

/** A pin support under (x, y): a triangle on a hatched ground line. */
export function pin({ at: [x, y] }) {
  const s = 1
  const [h, w] = [12 * s, 8]
  const g = y + h
  const ticks = [-12, -6, 0, 6].map((dx) => `M${n(x + dx)} ${n(g + 6 * s)}L${n(x + dx + 6)} ${n(g)}`).join('')
  return {
    shapes:
      `<path d="M${n(x)} ${n(y)}L${n(x - w)} ${n(g)}L${n(x + w)} ${n(g)}Z"/>` +
      `<path d="M${n(x - 14)} ${n(g)}L${n(x + 14)} ${n(g)}"/><path d="${ticks}" stroke-width="${THIN}"/>`,
    labels: [],
  }
}

/**
 * A column from (x, top) to (x, bottom), pinned to the ground below and free to move down at its
 * hinged top, its buckled shape dashed beside it, bowing `bow` px.
 */
export function column({ x, top, bottom, bow = 14 }) {
  const mid = (top + bottom) / 2
  return {
    shapes:
      pin({ at: [x, bottom] }).shapes +
      `<circle cx="${n(x)}" cy="${n(top)}" r="3.5"/>` +
      `<path d="M${n(x)} ${n(top + 3.5)}L${n(x)} ${n(bottom)}" stroke-width="2.5"/>` +
      `<path d="M${n(x)} ${n(top)}Q${n(x + bow * 2)} ${n(mid)} ${n(x)} ${n(bottom)}" stroke-width="${THIN}" stroke-dasharray="4 3"/>`,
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
  // A rectangular tube: the wall hatched between the outer and inner rectangles.
  hollowRectangle: () => {
    const [x, y, w, h, t] = [80, 16, 72, 144, 8]
    const outline = hollow(rectPath([x, y, w, h]), rectPath([x + t, y + t, w - 2 * t, h - 2 * t]))
    return {
      height: 206,
      parts: [
        hatching({ id: 'fig-hollowRectangle-hatch', outline: outline.outline, box: [x, y, w, h], gap: 6, hollow: true }),
        outline,
        centreLine({ from: [x - 18, y + h / 2], to: [x + w + 18, y + h / 2], name: 'I_h' }),
        dimension({ from: [x, y + h + 18], to: [x + w, y + h + 18], name: 'b_o', reach: 18, offset: -14 }),
        dimension({ from: [x - 24, y + h], to: [x - 24, y], name: 'h_o', reach: 24, offset: 16 }),
        tag({ name: 'b_i', at: [x + w + 22, y + 22], to: [x + w - t - 6, y + t + 4] }),
        tag({ name: 'h_i', at: [x + w + 22, y + h - 14], to: [x + w - t - 4, y + h - t - 10] }),
      ],
    }
  },
  // A round bar, hatched, its diameter below and a diameter as the axis I_c is about.
  circle: () => {
    const [cx, cy, r] = [116, 80, 60]
    const outline = disc(cx, cy, r)
    return {
      height: 186,
      parts: [
        hatching({ id: 'fig-circle-hatch', outline: outline.outline, box: [cx - r, cy - r, 2 * r, 2 * r] }),
        outline,
        centreLine({ from: [cx - r - 18, cy], to: [cx + r + 18, cy], name: 'I_c' }),
        dimension({ from: [cx - r, cy + r + 18], to: [cx + r, cy + r + 18], name: 'd_c', reach: r + 18, offset: -14 }),
      ],
    }
  },
  // A round tube: the wall hatched, both diameters dimensioned.
  tube: () => {
    const [cx, cy, R, r] = [116, 80, 60, 48]
    const outline = hollow(circlePath(cx, cy, R), circlePath(cx, cy, r))
    return {
      height: 186,
      parts: [
        hatching({ id: 'fig-tube-hatch', outline: outline.outline, box: [cx - R, cy - R, 2 * R, 2 * R], gap: 6, hollow: true }),
        outline,
        centreLine({ from: [cx - R - 18, cy], to: [cx + R + 18, cy], name: 'I_t' }),
        dimension({ from: [cx - R, cy + R + 18], to: [cx + R, cy + R + 18], name: 'd_o', reach: R + 18, offset: -14 }),
        dimension({ from: [cx - r, cy], to: [cx + r, cy], name: 'd_i', offset: 10 }),
      ],
    }
  },
  // An I-section: flange width above, overall height to the left, the thicknesses tagged.
  iSection: () => {
    const [x, y, b, h, tf, tw] = [64, 30, 104, 140, 12, 10]
    const [l, r] = [x + (b - tw) / 2, x + (b + tw) / 2]
    const outline = section([
      [x, y], [x + b, y], [x + b, y + tf], [r, y + tf], [r, y + h - tf], [x + b, y + h - tf], [x + b, y + h],
      [x, y + h], [x, y + h - tf], [l, y + h - tf], [l, y + tf], [x, y + tf],
    ])
    return {
      height: 186,
      parts: [
        hatching({ id: 'fig-iSection-hatch', outline: outline.outline, box: [x, y, b, h], gap: 6 }),
        outline,
        centreLine({ from: [x - 14, y + h / 2], to: [x + b + 14, y + h / 2], name: 'I_ib' }),
        dimension({ from: [x, y - 14], to: [x + b, y - 14], name: 'b_f', reach: 14, offset: 10 }),
        dimension({ from: [x - 24, y + h], to: [x - 24, y], name: 'h_ib', reach: 24, offset: 18 }),
        tag({ name: 't_f', at: [x + b + 14, y + h - 2], to: [x + b - 8, y + h - tf / 2] }),
        tag({ name: 't_w', at: [r + 16, y + h / 2 + 30], to: [r - 2, y + h / 2 + 20] }),
      ],
    }
  },
  // A shape about its centroidal axis, and the parallel axis d_g away.
  parallelAxis: () => {
    const [x, y, w, h] = [70, 16, 70, 56]
    const outline = section([[x, y], [x + w, y], [x + w, y + h], [x, y + h]])
    const [axis, offset] = [y + h / 2, y + h / 2 + 96]
    return {
      height: 160,
      parts: [
        hatching({ id: 'fig-parallelAxis-hatch', outline: outline.outline, box: [x, y, w, h] }),
        outline,
        tag({ name: 'A_g', at: [x + w + 14, y + 12], to: [x + w - 10, y + 12] }),
        centreLine({ from: [x - 30, axis], to: [x + w + 30, axis], name: 'I_g' }),
        centreLine({ from: [x - 30, offset], to: [x + w + 30, offset], name: 'I_a' }),
        dimension({ from: [x - 18, offset], to: [x - 18, axis], name: 'd_g', offset: 14 }),
      ],
    }
  },
  // A pinned column under its critical load, its buckled shape dashed, its length to the left.
  euler: () => {
    const [x, top, bottom] = [112, 52, 192]
    return {
      height: 222,
      parts: [
        column({ x, top, bottom }),
        load({ at: [x, top - 5], length: 34, name: 'P_cr' }),
        dimension({ from: [x - 40, bottom], to: [x - 40, top], name: 'L_b', reach: 32, offset: 14 }),
      ],
    }
  },
  // The column whose length and section give its slenderness.
  slenderness: () => {
    const [x, top, bottom] = [112, 20, 160]
    return {
      height: 190,
      parts: [
        column({ x, top, bottom }),
        dimension({ from: [x - 40, bottom], to: [x - 40, top], name: 'L_b', reach: 32, offset: 14 }),
      ],
    }
  },
  // A shorter column under its critical load, yielding as it bows.
  johnson: () => {
    const [x, top, bottom] = [112, 52, 152]
    return {
      height: 182,
      parts: [
        column({ x, top, bottom, bow: 8 }),
        load({ at: [x, top - 5], length: 34, name: 'P_J' }),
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
