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
  // The normal; the label sits `offset` along it, and the extension lines run back the other way,
  // towards the drawing, by `reach`, and 3 px past the line on the label's side.
  const [nx, ny] = [uy, -ux]
  const side = offset < 0 ? -1 : 1
  const parts = []
  if (reach) {
    for (const [x, y] of [[x1, y1], [x2, y2]]) {
      parts.push(`<path d="M${n(x + side * nx * 3)} ${n(y + side * ny * 3)}L${n(x - side * nx * reach)} ${n(y - side * ny * reach)}" stroke-width="${THIN}"/>`)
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

/** A straight arrow from `from` to `to`, its head at `to`, labelled `name` at `at` when given. */
export function arrow({ from: [x1, y1], to: [x2, y2], name, at, anchor = 'middle', width = STROKE }) {
  const length = Math.hypot(x2 - x1, y2 - y1) || 1
  const [ex, ey] = [x2 - ((x2 - x1) / length) * ARROW, y2 - ((y2 - y1) / length) * ARROW]
  const stroke = width === STROKE ? '' : ` stroke-width="${width}"`
  const shapes = `<path d="M${n(x1)} ${n(y1)}L${n(ex)} ${n(ey)}"${stroke}/>` + arrowhead(x2, y2, x2 - x1, y2 - y1)
  return { shapes, labels: name ? [figureLabel(name, at[0], at[1], anchor)] : [] }
}

/** A turning arrow: an arc about (cx, cy), radii `rx` and `ry`, from angle `a1` to `a2` (degrees), its head at `a2`. */
export function turn({ centre: [cx, cy], rx, ry, from: a1, to: a2, name, at, anchor = 'start' }) {
  const point = (a) => [cx + rx * Math.cos((a * Math.PI) / 180), cy + ry * Math.sin((a * Math.PI) / 180)]
  const [[x1, y1], [x2, y2]] = [point(a1), point(a2)]
  const [bx, by] = point(a2 - Math.sign(a2 - a1) * 8)
  const large = Math.abs(a2 - a1) > 180 ? 1 : 0
  const sweep = a2 > a1 ? 1 : 0
  const shapes = `<path d="M${n(x1)} ${n(y1)}A${n(rx)} ${n(ry)} 0 ${large} ${sweep} ${n(bx)} ${n(by)}"/>` + arrowhead(x2, y2, x2 - bx, y2 - by)
  return { shapes, labels: name ? [figureLabel(name, at[0], at[1], anchor)] : [] }
}

/** A plane stress element: a square at (x, y), side `a`, with its normal and shear stresses on each face. */
function stressElement(x, y, a) {
  const [cx, cy, g, L] = [x + a / 2, y + a / 2, 6, 30]
  return [
    section([[x, y], [x + a, y], [x + a, y + a], [x, y + a]]),
    arrow({ from: [x + a + g, cy], to: [x + a + g + L, cy], name: 'sigma_x', at: [x + a + g + L + 4, cy + 4], anchor: 'start' }),
    arrow({ from: [x - g, cy], to: [x - g - L, cy] }),
    arrow({ from: [cx, y - g], to: [cx, y - g - L], name: 'sigma_y', at: [cx + 6, y - g - L + 6], anchor: 'start' }),
    arrow({ from: [cx, y + a + g], to: [cx, y + a + g + L] }),
    arrow({ from: [x + a + 3, y + a - 6], to: [x + a + 3, y + 6], width: THIN, name: 'tau_xy', at: [x + a + 8, y + 18], anchor: 'start' }),
    arrow({ from: [x - 3, y + 6], to: [x - 3, y + a - 6], width: THIN }),
    arrow({ from: [x + 6, y - 3], to: [x + a - 6, y - 3], width: THIN }),
    arrow({ from: [x + a - 6, y + a + 3], to: [x + 6, y + a + 3], width: THIN }),
  ]
}

/** A fixed end: a hatched wall at x, from y − h/2 to y + h/2, on the `side` (−1 left, 1 right) away from the beam. */
export function wall({ x, y, h = 44, side = -1, id }) {
  const [x0, w] = [side < 0 ? x - 12 : x, 12]
  const outline = `M${n(x0)} ${n(y - h / 2)}L${n(x0 + w)} ${n(y - h / 2)}L${n(x0 + w)} ${n(y + h / 2)}L${n(x0)} ${n(y + h / 2)}Z`
  return {
    shapes: hatching({ id, outline, box: [x0, y - h / 2, w, h], gap: 6 }).shapes + `<path d="M${n(x)} ${n(y - h / 2)}L${n(x)} ${n(y + h / 2)}"/>`,
    labels: [],
  }
}

/** A roller support under (x, y): a triangle on two wheels above a ground line. */
export function roller({ at: [x, y] }) {
  const g = y + 12
  return {
    shapes:
      `<path d="M${n(x)} ${n(y)}L${n(x - 8)} ${n(g - 4)}L${n(x + 8)} ${n(g - 4)}Z"/>` +
      `<circle cx="${n(x - 4)}" cy="${n(g - 2)}" r="2" stroke-width="${THIN}"/><circle cx="${n(x + 4)}" cy="${n(g - 2)}" r="2" stroke-width="${THIN}"/>` +
      `<path d="M${n(x - 14)} ${n(g)}L${n(x + 14)} ${n(g)}"/>`,
    labels: [],
  }
}

/** A uniform load from x1 to x2 on a beam at y: a line `rise` px above it and arrows down to it, labelled above. */
export function uniform({ from: x1, to: x2, y, rise = 22, name }) {
  const count = Math.max(2, Math.round((x2 - x1) / 18))
  const arrows = []
  for (let i = 0; i <= count; i++) {
    const x = x1 + ((x2 - x1) * i) / count
    arrows.push(`<path d="M${n(x)} ${n(y - rise)}L${n(x)} ${n(y - 2 - ARROW)}" stroke-width="${THIN}"/>` + arrowhead(x, y - 2, 0, 1))
  }
  return {
    shapes: `<path d="M${n(x1)} ${n(y - rise)}L${n(x2)} ${n(y - rise)}"/>` + arrows.join(''),
    labels: name ? [figureLabel(name, (x1 + x2) / 2, y - rise - 6)] : [],
  }
}

/** A beam from x1 to x2 at y, thick, with its deflected shape dashed through the points `bent` (a quadratic or cubic path). */
export function beam({ from: x1, to: x2, y, bent }) {
  return {
    shapes: `<path d="M${n(x1)} ${n(y)}L${n(x2)} ${n(y)}" stroke-width="3"/>` + (bent ? `<path d="${bent}" stroke-width="${THIN}" stroke-dasharray="4 3"/>` : ''),
    labels: [],
  }
}

/** The ground from x1 to x2 at y: a line with short hatching under it. */
export function ground({ from: x1, to: x2, y }) {
  const ticks = []
  for (let x = x1; x < x2 - 4; x += 8) ticks.push(`M${n(x)} ${n(y + 6)}L${n(x + 6)} ${n(y)}`)
  return { shapes: `<path d="M${n(x1)} ${n(y)}L${n(x2)} ${n(y)}"/><path d="${ticks.join('')}" stroke-width="${THIN}"/>`, labels: [] }
}

/** A block, its corners [x, y, w, h], with its name written in the middle when given. */
export function block([x, y, w, h], name) {
  return { shapes: section([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]).shapes, labels: name ? [figureLabel(name, x + w / 2, y + h / 2 + FIGURE_FONT_SIZE / 3)] : [] }
}

/** A wheel or disc about (cx, cy): its outline, its centre dot and a radius arrow at `angle` (degrees), labelled `name`. */
export function wheel({ centre: [cx, cy], r, angle = -35, name }) {
  const [c, s] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)]
  return {
    shapes: `<path d="${circlePath(cx, cy, r)}"/><circle cx="${n(cx)}" cy="${n(cy)}" r="2" fill="currentColor" stroke="none"/>`,
    labels: [],
    extra: arrow({ from: [cx, cy], to: [cx + c * r, cy + s * r], width: THIN, name, at: [cx + c * r * 0.5 - s * 10, cy + s * r * 0.5 + c * 10 + 4] }),
  }
}

/** A pipe from x1 to x2, its axis at y, its inner diameter `d` px: two walls, the axis dash-dotted. */
export function pipe({ from: x1, to: x2, y, d }) {
  return {
    shapes:
      `<path d="M${n(x1)} ${n(y - d / 2)}L${n(x2)} ${n(y - d / 2)}M${n(x1)} ${n(y + d / 2)}L${n(x2)} ${n(y + d / 2)}"/>` +
      `<path d="M${n(x1 - 8)} ${n(y)}L${n(x2 + 8)} ${n(y)}" stroke-width="${THIN}" stroke-dasharray="10 3 2 3"/>`,
    labels: [],
  }
}

/** A free surface at y from x1 to x2, with its small inverted-triangle mark at `mark`. */
export function surface({ from: x1, to: x2, y, mark }) {
  return {
    shapes:
      `<path d="M${n(x1)} ${n(y)}L${n(x2)} ${n(y)}" stroke-width="${THIN}"/>` +
      `<path d="M${n(mark - 5)} ${n(y - 8)}L${n(mark + 5)} ${n(y - 8)}L${n(mark)} ${n(y - 1)}Z" stroke-width="${THIN}"/>`,
    labels: [],
  }
}

/** A resistor from (x1, y) to (x2, y): leads, and a zigzag of six points in its middle 36 px. Vertical when `vertical`. */
export function resistor({ from: x1, to: x2, y, vertical = false }) {
  const mid = (x1 + x2) / 2
  const points = [[x1, 0], [mid - 18, 0]]
  for (let i = 0; i < 6; i++) points.push([mid - 15 + i * 6, i % 2 ? 6 : -6])
  points.push([mid + 18, 0], [x2, 0])
  const d = points.map(([a, b], i) => `${i ? 'L' : 'M'}${n(vertical ? y + b : a)} ${n(vertical ? a : y + b)}`).join('')
  return { shapes: `<path d="${d}"/>`, labels: [] }
}

/** A capacitor from (x1, y) to (x2, y): leads to two plates 6 px apart. */
export function capacitor({ from: x1, to: x2, y }) {
  const mid = (x1 + x2) / 2
  return {
    shapes: `<path d="M${n(x1)} ${n(y)}L${n(mid - 3)} ${n(y)}M${n(mid + 3)} ${n(y)}L${n(x2)} ${n(y)}"/><path d="M${n(mid - 3)} ${n(y - 12)}L${n(mid - 3)} ${n(y + 12)}M${n(mid + 3)} ${n(y - 12)}L${n(mid + 3)} ${n(y + 12)}" stroke-width="2"/>`,
    labels: [],
  }
}

/** An inductor from (x1, y) to (x2, y): leads to four loops in its middle 40 px. */
export function coil({ from: x1, to: x2, y }) {
  const mid = (x1 + x2) / 2
  let d = `M${n(x1)} ${n(y)}L${n(mid - 20)} ${n(y)}`
  for (let i = 0; i < 4; i++) d += `A5 6 0 0 1 ${n(mid - 20 + (i + 1) * 10)} ${n(y)}`
  return { shapes: `<path d="${d}L${n(x2)} ${n(y)}"/>`, labels: [] }
}

/** A wire through the points, as one path. */
export function wire(points) {
  return { shapes: `<path d="${points.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join('')}"/>`, labels: [] }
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
  // A bar pulled at both ends, its section hatched in the middle.
  axialStress: () => {
    const [x, y, w, h] = [56, 40, 128, 36]
    const cut = x + w / 2
    const face = section([[cut - 6, y], [cut + 6, y], [cut + 6, y + h], [cut - 6, y + h]])
    return {
      height: 116,
      parts: [
        section([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]),
        hatching({ id: 'fig-axialStress-hatch', outline: face.outline, box: [cut - 6, y, 12, h], gap: 5 }),
        arrow({ from: [x + w, y + h / 2], to: [x + w + 40, y + h / 2], name: 'F_a', at: [x + w + 24, y + h / 2 - 8] }),
        arrow({ from: [x, y + h / 2], to: [x - 40, y + h / 2], name: 'F_a', at: [x - 24, y + h / 2 - 8] }),
        tag({ name: 'A_s', at: [cut + 14, y + h + 24], to: [cut + 2, y + h - 4] }),
      ],
    }
  },
  // A section, its neutral axis, the fibre c_f from it, and the stress growing with the distance.
  bendingStress: () => {
    const [x, y, w, h] = [40, 24, 56, 140]
    const axis = y + h / 2
    const outline = section([[x, y], [x + w, y], [x + w, y + h], [x, y + h]])
    const [base, spread] = [168, 36]
    return {
      height: 190,
      parts: [
        hatching({ id: 'fig-bendingStress-hatch', outline: outline.outline, box: [x, y, w, h] }),
        outline,
        centreLine({ from: [x - 14, axis], to: [base + spread + 6, axis], name: 'I_b' }),
        dimension({ from: [x + w + 18, axis], to: [x + w + 18, y], name: 'c_f', reach: 18, offset: -12 }),
        { shapes: `<path d="M${base} ${y}L${base} ${y + h}M${base - spread} ${y}L${base + spread} ${y + h}" stroke-width="${THIN}"/>`, labels: [] },
        arrow({ from: [base, y], to: [base - spread, y], width: THIN, name: 'sigma_b', at: [base - spread / 2, y - 6] }),
        arrow({ from: [base, y + h], to: [base + spread, y + h], width: THIN }),
      ],
    }
  },
  // A section cut at a height: the part beyond the cut (Q_s) hatched, the width b_s there.
  transverseShear: () => {
    const [x, y, w, h, cut] = [80, 30, 72, 140, 60]
    const beyond = section([[x, y], [x + w, y], [x + w, y + cut], [x, y + cut]])
    return {
      height: 214,
      parts: [
        hatching({ id: 'fig-transverseShear-hatch', outline: beyond.outline, box: [x, y, w, cut] }),
        section([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]),
        { shapes: `<path d="M${x - 10} ${y + cut}L${x + w + 10} ${y + cut}" stroke-width="${THIN}" stroke-dasharray="4 3"/>`, labels: [] },
        tag({ name: 'Q_s', at: [x + w + 18, y + 20], to: [x + w - 10, y + 20] }),
        centreLine({ from: [x - 14, y + h / 2], to: [x + w + 14, y + h / 2], name: 'I_s' }),
        dimension({ from: [x, y + h + 14], to: [x + w, y + h + 14], name: 'b_s', reach: h + 14 - cut, offset: -14 }),
        arrow({ from: [x - 30, y + 20], to: [x - 30, y + 80], name: 'V_s', at: [x - 36, y + 54], anchor: 'end' }),
      ],
    }
  },
  // A shaft held at a wall, twisted at its free end, its length and diameter dimensioned.
  torsion: () => {
    const [x, y, w, d] = [40, 60, 150, 40]
    const wall = section([[x - 14, y - 26], [x, y - 26], [x, y + d + 26], [x - 14, y + d + 26]])
    return {
      height: 160,
      parts: [
        hatching({ id: 'fig-torsion-hatch', outline: wall.outline, box: [x - 14, y - 26, 14, d + 52], gap: 6 }),
        { shapes: `<path d="M${x} ${y - 26}L${x} ${y + d + 26}"/>`, labels: [] },
        section([[x, y], [x + w, y], [x + w, y + d], [x, y + d]]),
        { shapes: `<ellipse cx="${x + w}" cy="${y + d / 2}" rx="7" ry="${d / 2}" stroke-width="${THIN}"/>`, labels: [] },
        turn({ centre: [x + w + 18, y + d / 2], rx: 10, ry: d / 2 + 8, from: -80, to: 80, name: 'T_t', at: [x + w + 32, y + 2] }),
        dimension({ from: [x, y + d + 40], to: [x + w, y + d + 40], name: 'L_t', reach: 40, offset: -14 }),
        dimension({ from: [x + w - 30, y + d], to: [x + w - 30, y], name: 'd_t', offset: 12 }),
      ],
    }
  },
  // A thin cylinder's cross-section, the pressure pushing out on its wall.
  pressureVessel: () => {
    const [cx, cy, R, t] = [116, 82, 64, 6]
    const outline = hollow(circlePath(cx, cy, R), circlePath(cx, cy, R - t))
    const pushes = [30, 150, 270].map((a) => {
      const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]
      return arrow({ from: [cx + c * (R - t - 26), cy + s * (R - t - 26)], to: [cx + c * (R - t - 3), cy + s * (R - t - 3)], width: THIN })
    })
    return {
      height: 190,
      parts: [
        hatching({ id: 'fig-pressureVessel-hatch', outline: outline.outline, box: [cx - R, cy - R, 2 * R, 2 * R], gap: 4, hollow: true }),
        outline,
        ...pushes,
        tag({ name: 'p_v', at: [cx + 20, cy - 26] }),
        dimension({ from: [cx - R + t, cy + 10], to: [cx + R - t, cy + 10], name: 'd_v', offset: -14 }),
        tag({ name: 't_v', at: [cx + R + 12, cy - R + 8], to: [cx + R * 0.72, cy - R * 0.7] }),
      ],
    }
  },
  // A plane stress element, the stresses on its faces.
  principalStresses: () => ({ height: 180, parts: stressElement(84, 56, 70) }),
  vonMises: () => ({ height: 180, parts: stressElement(84, 56, 70) }),
  // Beams: the span L_b dimensioned below, the load above, the deflected shape dashed.
  cantileverEndLoad: () => {
    const [x1, x2, y] = [36, 184, 64]
    return {
      height: 144,
      parts: [
        wall({ x: x1, y, id: 'fig-cantileverEndLoad-hatch' }),
        beam({ from: x1, to: x2, y, bent: `M${x1} ${y}Q${(x1 + x2) / 2} ${y} ${x2} ${y + 22}` }),
        load({ at: [x2, y - 3], length: 34, name: 'F_p' }),
        dimension({ from: [x1, y + 48], to: [x2, y + 48], name: 'L_b', reach: 44, offset: -14 }),
        dimension({ from: [x2 + 14, y], to: [x2 + 14, y + 22], name: 'y_max', offset: 22 }),
      ],
    }
  },
  cantileverUniform: () => {
    const [x1, x2, y] = [36, 184, 64]
    return {
      height: 144,
      parts: [
        wall({ x: x1, y, id: 'fig-cantileverUniform-hatch' }),
        beam({ from: x1, to: x2, y, bent: `M${x1} ${y}Q${(x1 + x2) / 2} ${y} ${x2} ${y + 22}` }),
        uniform({ from: x1 + 4, to: x2, y, name: 'w_u' }),
        dimension({ from: [x1, y + 48], to: [x2, y + 48], name: 'L_b', reach: 44, offset: -14 }),
        dimension({ from: [x2 + 14, y], to: [x2 + 14, y + 22], name: 'y_max', offset: 22 }),
      ],
    }
  },
  simplyCentreLoad: () => {
    const [x1, x2, y] = [30, 210, 64]
    return {
      height: 152,
      parts: [
        pin({ at: [x1, y + 2] }),
        roller({ at: [x2, y + 2] }),
        beam({ from: x1, to: x2, y, bent: `M${x1} ${y}Q${(x1 + x2) / 2} ${y + 40} ${x2} ${y}` }),
        load({ at: [(x1 + x2) / 2, y - 3], length: 34, name: 'F_p' }),
        dimension({ from: [x1, y + 56], to: [x2, y + 56], name: 'L_b', reach: 40, offset: -14 }),
      ],
    }
  },
  simplyOffCentreLoad: () => {
    const [x1, x2, y, a] = [30, 210, 64, 60]
    return {
      height: 152,
      parts: [
        pin({ at: [x1, y + 2] }),
        roller({ at: [x2, y + 2] }),
        beam({ from: x1, to: x2, y, bent: `M${x1} ${y}C${x1 + 50} ${y + 26} ${x1 + 120} ${y + 28} ${x2} ${y}` }),
        load({ at: [x1 + a, y - 3], length: 34, name: 'F_p' }),
        dimension({ from: [x1, y - 48], to: [x1 + a, y - 48], name: 'a_p', reach: 44, offset: 10 }),
        dimension({ from: [x1, y + 56], to: [x2, y + 56], name: 'L_b', reach: 40, offset: -14 }),
      ],
    }
  },
  simplyUniform: () => {
    const [x1, x2, y] = [30, 210, 64]
    return {
      height: 152,
      parts: [
        pin({ at: [x1, y + 2] }),
        roller({ at: [x2, y + 2] }),
        beam({ from: x1, to: x2, y, bent: `M${x1} ${y}Q${(x1 + x2) / 2} ${y + 40} ${x2} ${y}` }),
        uniform({ from: x1, to: x2, y, name: 'w_u' }),
        dimension({ from: [x1, y + 56], to: [x2, y + 56], name: 'L_b', reach: 40, offset: -14 }),
      ],
    }
  },
  fixedUniform: () => {
    const [x1, x2, y] = [36, 204, 64]
    return {
      height: 144,
      parts: [
        wall({ x: x1, y, id: 'fig-fixedUniform-left' }),
        wall({ x: x2, y, side: 1, id: 'fig-fixedUniform-right' }),
        beam({ from: x1, to: x2, y, bent: `M${x1} ${y}C${x1 + 50} ${y} ${x1 + 50} ${y + 20} ${(x1 + x2) / 2} ${y + 20}S${x2} ${y} ${x2} ${y}` }),
        uniform({ from: x1 + 4, to: x2 - 4, y, name: 'w_u' }),
        dimension({ from: [x1, y + 48], to: [x2, y + 48], name: 'L_b', reach: 26, offset: -14 }),
      ],
    }
  },
  // Energy and rotation: a wheel turning, its rim point moving along its path.
  angularVelocity: () => {
    const [cx, cy, r] = [104, 86, 62]
    const w = wheel({ centre: [cx, cy], r, angle: -40, name: 'r_w' })
    const [px, py] = [cx + r * Math.cos((-40 * Math.PI) / 180), cy + r * Math.sin((-40 * Math.PI) / 180)]
    return {
      height: 166,
      parts: [
        w,
        w.extra,
        arrow({ from: [px, py], to: [px + 0.64 * 44, py + 0.77 * 44], name: 'v_r', at: [px + 34, py + 26], anchor: 'start' }),
        turn({ centre: [cx, cy], rx: 24, ry: 24, from: 100, to: 260, name: 'omega_s', at: [cx - 30, cy + 34], anchor: 'end' }),
      ],
    }
  },
  // A shaft turning under its torque.
  powerTorque: () => {
    const [x, y, w, d] = [40, 60, 150, 36]
    return {
      height: 140,
      parts: [
        section([[x, y], [x + w, y], [x + w, y + d], [x, y + d]]),
        { shapes: `<ellipse cx="${x + w}" cy="${y + d / 2}" rx="6" ry="${d / 2}" stroke-width="${THIN}"/>`, labels: [] },
        centreLine({ from: [x - 14, y + d / 2], to: [x + w + 34, y + d / 2] }),
        turn({ centre: [x + w + 18, y + d / 2], rx: 10, ry: d / 2 + 8, from: -80, to: 80, name: 'T_s', at: [x + w + 32, y - 2] }),
        turn({ centre: [x + 50, y + d / 2], rx: 10, ry: d / 2 + 10, from: 100, to: 260, name: 'omega_s', at: [x + 50, y - 18], anchor: 'middle' }),
      ],
    }
  },
  // A lever about its pivot, the force at its end, square to it.
  torqueForce: () => {
    const [px, py, L] = [52, 70, 144]
    return {
      height: 150,
      parts: [
        { shapes: `<path d="M${px} ${py}L${px + L} ${py}" stroke-width="4"/><circle cx="${px}" cy="${py}" r="6" fill="currentColor" stroke="none"/>`, labels: [] },
        arrow({ from: [px + L, py - 44], to: [px + L, py - 4], name: 'F_t', at: [px + L + 8, py - 30], anchor: 'start' }),
        turn({ centre: [px, py], rx: 22, ry: 22, from: 200, to: 330, name: 'T_f', at: [px, py - 30], anchor: 'middle' }),
        dimension({ from: [px + L, py + 30], to: [px, py + 30], name: 'r_t', reach: 30, offset: 14 }),
      ],
    }
  },
  // A block driven along the ground by a force, moving at a speed.
  powerForceSpeed: () => {
    const [x, y, w, h] = [56, 60, 70, 50]
    return {
      height: 140,
      parts: [
        ground({ from: 24, to: 216, y: y + h }),
        block([x, y, w, h]),
        arrow({ from: [x + w, y + h / 2], to: [x + w + 56, y + h / 2], name: 'F_d', at: [x + w + 30, y + h / 2 - 8] }),
        arrow({ from: [x + 6, y - 16], to: [x + w + 20, y - 16], width: THIN, name: 'v_d', at: [x + w + 26, y - 12], anchor: 'start' }),
      ],
    }
  },
  // A mass moving at a speed.
  kineticEnergy: () => {
    const [x, y, w, h] = [64, 50, 80, 56]
    return {
      height: 136,
      parts: [
        ground({ from: 24, to: 216, y: y + h }),
        block([x, y, w, h], 'm_k'),
        arrow({ from: [x + 10, y - 16], to: [x + w + 30, y - 16], width: THIN, name: 'v_k', at: [x + w + 36, y - 12], anchor: 'start' }),
      ],
    }
  },
  // A solid disc spinning about its axis.
  rotationalEnergy: () => {
    const [cx, cy, r] = [112, 86, 62]
    const w = wheel({ centre: [cx, cy], r, angle: -30, name: 'r_d' })
    return {
      height: 166,
      parts: [
        w,
        w.extra,
        tag({ name: 'm_d', at: [cx - 22, cy + 30], anchor: 'middle' }),
        turn({ centre: [cx, cy], rx: r + 14, ry: r + 14, from: 200, to: 250, name: 'omega_d', at: [cx - r - 6, cy - r + 2], anchor: 'end' }),
      ],
    }
  },
  // A mass raised through a height above the ground.
  potentialEnergy: () => {
    const [x, y, w, h, g] = [92, 24, 64, 44, 150]
    return {
      height: 176,
      parts: [
        ground({ from: 24, to: 216, y: g }),
        block([x, y, w, h], 'm_l'),
        { shapes: `<path d="M${x} ${g}L${x + w} ${g}" stroke-width="${THIN}" stroke-dasharray="4 3"/>`, labels: [] },
        dimension({ from: [x - 18, g], to: [x - 18, y + h], name: 'h_p', reach: 18, offset: 14 }),
        arrow({ from: [x + w + 24, y + 8], to: [x + w + 24, y + 48], width: THIN }),
      ],
    }
  },
  // Fluid mechanics: a pipe, its inner diameter, the mean velocity along it, the flow out of its end.
  volumetricFlow: () => {
    const [x1, x2, y, d] = [30, 180, 70, 50]
    return {
      height: 136,
      parts: [
        pipe({ from: x1, to: x2, y, d }),
        { shapes: `<ellipse cx="${x2}" cy="${y}" rx="8" ry="${d / 2}" stroke-width="${THIN}"/>`, labels: [] },
        tag({ name: 'A_i', at: [x2 + 14, y - d / 2 - 6], to: [x2 + 4, y - d / 2 + 6] }),
        arrow({ from: [x1 + 50, y - 10], to: [x1 + 100, y - 10], width: THIN, name: 'v_m', at: [x1 + 75, y - 14] }),
        arrow({ from: [x2 + 14, y], to: [x2 + 46, y], name: 'Q_v', at: [x2 + 30, y + 16] }),
        dimension({ from: [x1 + 20, y + d / 2], to: [x1 + 20, y - d / 2], name: 'D_i', offset: -12 }),
      ],
    }
  },
  massFlow: () => {
    const [x1, x2, y, d] = [30, 180, 70, 50]
    return {
      height: 136,
      parts: [
        pipe({ from: x1, to: x2, y, d }),
        tag({ name: 'rho_w', at: [x1 + 60, y + 14], anchor: 'middle' }),
        arrow({ from: [x1 + 40, y - 8], to: [x1 + 110, y - 8], width: THIN, name: 'Q_v', at: [x1 + 75, y - 13] }),
        arrow({ from: [x2 + 4, y], to: [x2 + 46, y], name: 'm_f', at: [x2 + 26, y + 16] }),
      ],
    }
  },
  // A tank, its free surface, the point at depth h_w.
  hydrostaticPressure: () => {
    const [x, y, w, h, top] = [60, 20, 130, 150, 44]
    const point = [x + 84, top + 92]
    return {
      height: 186,
      parts: [
        { shapes: `<path d="M${x} ${y}L${x} ${y + h}L${x + w} ${y + h}L${x + w} ${y}"/>`, labels: [] },
        surface({ from: x, to: x + w, y: top, mark: x + 100 }),
        { shapes: `<circle cx="${point[0]}" cy="${point[1]}" r="3" fill="currentColor" stroke="none"/>`, labels: [] },
        tag({ name: 'p_h', at: [point[0] + 8, point[1] + 4] }),
        tag({ name: 'rho_w', at: [x + 40, y + h - 14], anchor: 'middle' }),
        dimension({ from: [x + 20, point[1]], to: [x + 20, top], name: 'h_w', offset: -12 }),
        { shapes: `<path d="M${x + 14} ${point[1]}L${point[0]} ${point[1]}" stroke-width="${THIN}" stroke-dasharray="3 3"/>`, labels: [] },
      ],
    }
  },
  // A pipe narrowing and rising from 1 to 2, the heights from one datum.
  bernoulli: () => {
    const [x1, x2, y1, y2, d1, d2, datum] = [20, 220, 120, 60, 44, 24, 170]
    const [a, b] = [96, 146]
    const wall = (s) => `M${x1} ${y1 + (s * d1) / 2}L${a} ${y1 + (s * d1) / 2}L${b} ${y2 + (s * d2) / 2}L${x2} ${y2 + (s * d2) / 2}`
    return {
      height: 196,
      parts: [
        { shapes: `<path d="${wall(-1)}${wall(1)}"/>`, labels: [] },
        { shapes: `<path d="M${x1} ${datum}L${x2} ${datum}" stroke-width="${THIN}" stroke-dasharray="6 3"/>`, labels: [] },
        arrow({ from: [x1 + 16, y1], to: [x1 + 56, y1], width: THIN, name: 'v_1', at: [x1 + 36, y1 - 6] }),
        arrow({ from: [b + 14, y2], to: [b + 54, y2], width: THIN, name: 'v_2', at: [b + 34, y2 - d2 / 2 - 6] }),
        tag({ name: 'p_1', at: [x1 + 36, y1 + 15], anchor: 'middle' }),
        tag({ name: 'p_2', at: [b + 34, y2 + d2 / 2 + 16], anchor: 'middle' }),
        dimension({ from: [x1 + 72, datum], to: [x1 + 72, y1], name: 'z_1', offset: -12 }),
        dimension({ from: [x2 - 12, datum], to: [x2 - 12, y2], name: 'z_2', offset: 12 }),
      ],
    }
  },
  // A pipe and what its Reynolds number reads: the density, mean velocity, diameter and viscosity.
  reynolds: () => {
    const [x1, x2, y, d] = [30, 200, 70, 50]
    return {
      height: 136,
      parts: [
        pipe({ from: x1, to: x2, y, d }),
        arrow({ from: [x1 + 50, y - 10], to: [x1 + 100, y - 10], width: THIN, name: 'v_m', at: [x1 + 75, y - 14] }),
        tag({ name: 'rho_w', at: [x1 + 130, y + 16], anchor: 'middle' }),
        tag({ name: 'mu_w', at: [x1 + 160, y + 16], anchor: 'middle' }),
        dimension({ from: [x1 + 20, y + d / 2], to: [x1 + 20, y - d / 2], name: 'D_i', offset: -12 }),
      ],
    }
  },
  // A pipe of length L_p with a tube rising at each end: the water in the second stands h_f lower.
  darcyWeisbach: () => {
    const [x1, x2, y, d] = [24, 216, 110, 34]
    const [t1, t2, top1, top2] = [56, 184, 26, 58]
    const tube = (x, top) =>
      `<path d="M${x - 5} ${y - d / 2}L${x - 5} ${top - 8}M${x + 5} ${y - d / 2}L${x + 5} ${top - 8}"/>` +
      `<path d="M${x - 5} ${top}L${x + 5} ${top}" stroke-width="${THIN}"/>`
    return {
      height: 190,
      parts: [
        pipe({ from: x1, to: x2, y, d }),
        { shapes: tube(t1, top1) + tube(t2, top2) + `<path d="M${t1 + 5} ${top1}L${t2 + 30} ${top1}" stroke-width="${THIN}" stroke-dasharray="3 3"/>`, labels: [] },
        dimension({ from: [t2 + 24, top2], to: [t2 + 24, top1], name: 'h_f', offset: -12 }),
        arrow({ from: [x1 + 70, y - 6], to: [x1 + 112, y - 6], width: THIN, name: 'v_m', at: [x1 + 91, y - 10] }),
        dimension({ from: [t1 - 5, y + d / 2 + 26], to: [t2 + 5, y + d / 2 + 26], name: 'L_p', offset: -14 }),
        dimension({ from: [x2 - 10, y + d / 2], to: [x2 - 10, y - d / 2], name: 'D_i', offset: -12 }),
      ],
    }
  },
  // A pump between two pipes: the flow through it and the pressure it adds.
  hydraulicPower: () => {
    const [cx, cy, r] = [120, 80, 30]
    return {
      height: 150,
      parts: [
        { shapes: `<path d="${circlePath(cx, cy, r)}"/><path d="M${cx - r + 6} ${cy - 14}L${cx + r - 2} ${cy}L${cx - r + 6} ${cy + 14}" stroke-width="${THIN}"/>`, labels: [] },
        pipe({ from: 24, to: cx - r, y: cy, d: 20 }),
        pipe({ from: cx + r, to: 216, y: cy, d: 20 }),
        arrow({ from: [30, cy - 22], to: [70, cy - 22], width: THIN, name: 'Q_v', at: [50, cy - 28] }),
        tag({ name: 'dp_p', at: [cx, cy + r + 22], anchor: 'middle' }),
        tag({ name: 'P_h', at: [cx, cy - r - 10], anchor: 'middle' }),
      ],
    }
  },
  // Electricity: a resistor, the current through it and the voltage across it.
  ohmsLaw: () => {
    const [x1, x2, y] = [40, 200, 70]
    return {
      height: 140,
      parts: [
        resistor({ from: x1, to: x2, y }),
        tag({ name: 'R_o', at: [120, y - 14], anchor: 'middle' }),
        arrow({ from: [x1 + 6, y - 8], to: [x1 + 40, y - 8], width: THIN, name: 'I_R', at: [x1 + 23, y - 14] }),
        { shapes: `<circle cx="${x1}" cy="${y}" r="3"/><circle cx="${x2}" cy="${y}" r="3"/>`, labels: [] },
        arrow({ from: [x2, y + 30], to: [x1, y + 30], width: THIN, name: 'U_R', at: [120, y + 48] }),
      ],
    }
  },
  // Three resistors in series above, the same three in parallel below.
  resistors: () => {
    const y = 34
    const [px1, px2, top, gap] = [56, 184, 104, 30]
    return {
      height: 210,
      parts: [
        resistor({ from: 20, to: 87, y }),
        resistor({ from: 87, to: 153, y }),
        resistor({ from: 153, to: 220, y }),
        tag({ name: 'R_1', at: [53, y - 12], anchor: 'middle' }),
        tag({ name: 'R_2', at: [120, y - 12], anchor: 'middle' }),
        tag({ name: 'R_3', at: [187, y - 12], anchor: 'middle' }),
        tag({ name: 'R_s', at: [120, y + 26], anchor: 'middle' }),
        resistor({ from: px1, to: px2, y: top }),
        resistor({ from: px1, to: px2, y: top + gap }),
        resistor({ from: px1, to: px2, y: top + 2 * gap }),
        wire([[px1, top], [px1, top + 2 * gap]]),
        wire([[px2, top], [px2, top + 2 * gap]]),
        wire([[24, top + gap], [px1, top + gap]]),
        wire([[px2, top + gap], [216, top + gap]]),
        tag({ name: 'R_p', at: [120, top + 2 * gap + 26], anchor: 'middle' }),
      ],
    }
  },
  // A resistor charging a capacitor from a source, through a switch.
  rcTimeConstant: () => {
    const [l, r, t, b] = [40, 200, 30, 120]
    return {
      height: 150,
      parts: [
        resistor({ from: l + 30, to: r - 30, y: t }),
        wire([[l, t], [l + 30, t]]),
        wire([[r - 30, t], [r, t], [r, (t + b) / 2 - 18]]),
        { shapes: `<path d="M${r - 12} ${(t + b) / 2 - 3}L${r + 12} ${(t + b) / 2 - 3}M${r - 12} ${(t + b) / 2 + 3}L${r + 12} ${(t + b) / 2 + 3}" stroke-width="2"/>`, labels: [] },
        wire([[r, (t + b) / 2 - 3], [r, (t + b) / 2 - 18]]),
        wire([[r, (t + b) / 2 + 3], [r, b], [l, b], [l, (t + b) / 2 + 10]]),
        { shapes: `<path d="M${l - 10} ${(t + b) / 2 + 4}L${l + 10} ${(t + b) / 2 + 4}" stroke-width="2"/><path d="M${l - 6} ${(t + b) / 2 - 4}L${l + 6} ${(t + b) / 2 - 4}"/>`, labels: [] },
        wire([[l, (t + b) / 2 - 4], [l, t]]),
        tag({ name: 'R_c', at: [120, t - 12], anchor: 'middle' }),
        tag({ name: 'C_c', at: [r + 18, (t + b) / 2 + 4] }),
      ],
    }
  },
  // A charged capacitor and an inductor carrying a current.
  storedEnergy: () => {
    const [y1, y2] = [44, 124]
    return {
      height: 166,
      parts: [
        capacitor({ from: 40, to: 200, y: y1 }),
        tag({ name: 'C_c', at: [120, y1 - 18], anchor: 'middle' }),
        arrow({ from: [200, y1 + 24], to: [40, y1 + 24], width: THIN, name: 'U_c', at: [80, y1 + 40] }),
        coil({ from: 40, to: 200, y: y2 }),
        tag({ name: 'L_i', at: [120, y2 - 16], anchor: 'middle' }),
        arrow({ from: [46, y2 - 8], to: [86, y2 - 8], width: THIN, name: 'I_i', at: [66, y2 - 14] }),
      ],
    }
  },
  // A wire across a field going into the page, the current along it and the force on it.
  conductorForce: () => {
    const [x1, x2, y] = [30, 210, 100]
    const crosses = []
    for (let gx = 40; gx <= 200; gx += 32) {
      for (const gy of [44, 140]) crosses.push(`M${gx - 4} ${gy - 4}L${gx + 4} ${gy + 4}M${gx + 4} ${gy - 4}L${gx - 4} ${gy + 4}`)
    }
    return {
      height: 176,
      parts: [
        { shapes: `<path d="${crosses.join('')}" stroke-width="${THIN}"/>`, labels: [] },
        tag({ name: 'B_f', at: [214, 48] }),
        { shapes: `<path d="M${x1} ${y}L${x2} ${y}" stroke-width="3"/>`, labels: [] },
        arrow({ from: [x1 + 20, y + 12], to: [x1 + 70, y + 12], width: THIN, name: 'I_f', at: [x1 + 45, y + 26] }),
        arrow({ from: [120, y - 4], to: [120, y - 46], name: 'F_B', at: [128, y - 34], anchor: 'start' }),
        dimension({ from: [x1 + 90, y + 50], to: [x2, y + 50], name: 'L_f', offset: -14 }),
      ],
    }
  },
  // Three lines to a balanced load: the voltage between two of them and the current in one.
  threePhasePower: () => {
    const ys = [40, 80, 120]
    const [x1, x2] = [24, 160]
    return {
      height: 160,
      parts: [
        ...ys.map((y) => wire([[x1, y], [x2, y]])),
        ...ys.map((y) => ({ shapes: `<circle cx="${x1}" cy="${y}" r="3"/>`, labels: [] })),
        block([x2, 24, 52, 112]),
        arrow({ from: [x1 + 30, ys[0] - 8], to: [x1 + 70, ys[0] - 8], width: THIN, name: 'I_L', at: [x1 + 50, ys[0] - 14] }),
        arrow({ from: [x1 + 100, ys[1]], to: [x1 + 100, ys[0]], width: THIN }),
        tag({ name: 'U_L', at: [x1 + 106, (ys[0] + ys[1]) / 2 + 4] }),
        tag({ name: 'phi_p', at: [x2 + 26, 84], anchor: 'middle' }),
        tag({ name: 'P_3', at: [x2 + 26, 150], anchor: 'middle' }),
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
