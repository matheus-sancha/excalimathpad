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
