// The print run's measure of a picture (docs/spec-v1.md section 14, 0.14.0: Export, Tests): the
// PNG's size against the scale rule, and its math's placement by the probe's measure
// (docs/research/export-png-route.md, Measured; `export-png-route/blocks.py.txt`): the share of
// inked 8 × 8 blocks whose mean darkness differs by more than 40/255 from the engine's own paint
// of the same math, at the best shift of up to 3 px. A misplaced glyph moves whole blocks of ink;
// antialiasing and hinting don't.
//
// The engine's own paint is the picture's own copies, taken out of its SVG and laid out as a page
// of their own in Chromium, at the picture's scale as the device pixel ratio: the same DOM and
// CSS, drawn by the engine instead of through an image. It holds the math alone, so only the
// blocks it inks are judged; the drawings under the math are Excalidraw's, the same canvas as on
// screen, and are judged by the picture's size and by eye.

/** The scale rule (section 11a), written again here so the run doesn't read it from the app. */
export const ruleScale = (width, height) => Math.min(2, Math.sqrt(4096 ** 2 / (width * height)), 8192 / width, 8192 / height)

/** A PNG's width and height, from its header. */
export function pngSize(bytes) {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (!signature.every((byte, i) => bytes[i] === byte)) return null
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

/** The block measure, run in a page: `a` the picture, `b` the engine's paint, as data: URLs. */
function blocksInPage([a, b]) {
  const load = (src) =>
    new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error('A PNG could not be decoded'))
      image.src = src
    })
  /**
   * Darkness, 255 less PIL's luminance rounded, as a summed-area table one wider and taller than
   * the image. A picture is at most about 4096² px, so its sum fits 32 bits (255 × 4096² < 2³²).
   */
  const integral = (image, width, height) => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, width, height)
    const table = new Uint32Array((width + 1) * (height + 1))
    for (let y = 0; y < height; y += 1) {
      let row = 0
      for (let x = 0; x < width; x += 1) {
        const at = (y * width + x) * 4
        row += 255 - Math.round((data[at] * 299 + data[at + 1] * 587 + data[at + 2] * 114) / 1000)
        table[(y + 1) * (width + 1) + x + 1] = table[y * (width + 1) + x + 1] + row
      }
    }
    return table
  }
  return Promise.all([load(a), load(b)]).then(([picture, paint]) => {
    const width = Math.min(picture.naturalWidth, paint.naturalWidth)
    const height = Math.min(picture.naturalHeight, paint.naturalHeight)
    const A = integral(picture, width, height)
    const B = integral(paint, width, height)
    const mean = (table, x, y) =>
      (table[(y + 8) * (width + 1) + x + 8] - table[y * (width + 1) + x + 8] - table[(y + 8) * (width + 1) + x] + table[y * (width + 1) + x]) / 64
    const across = Math.floor((width - 6) / 8)
    const down = Math.floor((height - 6) / 8)
    let best = null
    for (let dy = -3; dy <= 3; dy += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        let inked = 0
        let differ = 0
        for (let i = 0; i < down; i += 1) {
          for (let j = 0; j < across; j += 1) {
            const ax = 3 + dx + 8 * j
            const ay = 3 + dy + 8 * i
            if (ax < 0 || ay < 0 || ax + 8 > width || ay + 8 > height) continue
            const mb = mean(B, 3 + 8 * j, 3 + 8 * i)
            if (mb <= 8) continue
            inked += 1
            if (Math.abs(mean(A, ax, ay) - mb) > 40) differ += 1
          }
        }
        if (!best || differ < best.differ) best = { differ, inked, dx, dy }
      }
    }
    return { ...best, width, height, sizes: [picture.naturalWidth, picture.naturalHeight, paint.naturalWidth, paint.naturalHeight] }
  })
}

/**
 * The math's placement in `png` (a Buffer), against the engine's own paint of the copies in `svg`
 * at `scale`: the blocks the paint inks, and how many of them differ in the picture.
 */
export async function measurePlacement(browser, { png, svg, region, scale }) {
  const context = await browser.newContext({
    viewport: { width: Math.ceil(region.width), height: Math.ceil(region.height) },
    deviceScaleFactor: scale,
  })
  try {
    const page = await context.newPage()
    // Nothing is fetched: the copies' fonts are data: URLs in their own CSS.
    await page.route('**/*', (route) => route.abort())
    await page.setContent('<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body style="margin:0;background:#fff"></body></html>')
    await page.evaluate((svg) => {
      const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml')
      const holder = parsed.querySelector('foreignObject > div')
      if (!holder) throw new Error('The picture’s SVG holds no foreignObject')
      // At the page's top-left, as the image's own box is, whatever the app's CSS says of a body.
      const copy = document.importNode(holder, true)
      copy.style.position = 'absolute'
      copy.style.left = '0'
      copy.style.top = '0'
      document.body.append(copy)
      // Laid out now, so the faces it uses start loading before `fonts.ready` is read.
      void copy.offsetHeight
    }, svg)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(300)
    const paint = await page.screenshot({ clip: { x: 0, y: 0, width: region.width, height: region.height } })
    const fonts = await page.evaluate(() => [...document.fonts].filter((face) => face.status === 'loaded').map((face) => face.family))
    const measured = await page.evaluate(blocksInPage, [`data:image/png;base64,${png.toString('base64')}`, `data:image/png;base64,${paint.toString('base64')}`])
    return { ...measured, katex: fonts.filter((family) => family.includes('KaTeX')).length }
  } finally {
    await context.close()
  }
}
