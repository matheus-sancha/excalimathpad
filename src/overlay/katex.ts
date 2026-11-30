import { useSyncExternalStore } from 'react'

/**
 * TeX to HTML with KaTeX, loaded on first use (`katexModule.ts`), so the entry
 * chunk doesn't carry it. Until it has loaded, `texToHtml` gives null and the
 * grid shows each line's source as plain text; the rows then re-render, and the
 * elements re-measure, once.
 */
type Katex = (typeof import('./katexModule.ts'))['default']

let katex: Katex | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

/** Starts loading KaTeX, once; resolves when it is ready. */
export function loadKatex(): Promise<void> {
  loading ??= import('./katexModule.ts').then((module) => {
    katex = module.default
    listeners.forEach((listener) => listener())
  })
  return loading
}

export const isKatexReady = () => katex !== null

/** True once KaTeX has loaded; starts loading it. Re-renders when it arrives. */
export function useKatexReady(): boolean {
  return useSyncExternalStore(subscribe, isKatexReady)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  void loadKatex()
  return () => listeners.delete(listener)
}

// Every row re-renders on each keystroke; most of its TeX hasn't changed.
const cache = new Map<string, string | null>()
const CACHE_LIMIT = 2000

/**
 * The TeX as KaTeX's HTML. Null until KaTeX has loaded, or when it can't render
 * the TeX: the caller shows plain text, so a typesetting bug never hides a line.
 */
export function texToHtml(tex: string): string | null {
  if (!katex) return null
  const cached = cache.get(tex)
  if (cached !== undefined) return cached
  let html: string | null
  try {
    html = katex.renderToString(tex, { throwOnError: true, strict: 'ignore' })
  } catch {
    html = null
  }
  if (cache.size >= CACHE_LIMIT) cache.clear()
  cache.set(tex, html)
  return html
}

/**
 * KaTeX's faces that a sheet's math is drawn in, as CSS font shorthands: every one the plugin
 * ships (`katexFonts.ts` drops four families no line typesets in).
 */
const MATH_FACES = [
  '16px KaTeX_Main',
  'italic 16px KaTeX_Main',
  'bold 16px KaTeX_Main',
  'italic bold 16px KaTeX_Main',
  'italic 16px KaTeX_Math',
  'italic bold 16px KaTeX_Math',
  '16px KaTeX_Size1',
  '16px KaTeX_Size2',
  '16px KaTeX_Size3',
  '16px KaTeX_Size4',
  '16px KaTeX_AMS',
  '16px KaTeX_Typewriter',
]

/** How long a proposal's Insert waits for the faces at most: a slow network never holds it longer. */
export const FACES_WAIT_MS = 1000

/**
 * KaTeX loaded and its faces ready in `doc`, so math drawn next lays out once, at its final size
 * (docs/spec-v1.md section 14, 0.9.0, the column: a face arriving a frame after the first layout
 * moved the elements below it). Never rejects; gives up after `FACES_WAIT_MS`.
 */
export async function mathReady(doc: Document): Promise<void> {
  // The sheet's own window: a pop-out's, in a vault.
  const view = doc.defaultView ?? window
  let timer: number | undefined
  const late = new Promise<void>((resolve) => {
    timer = view.setTimeout(resolve, FACES_WAIT_MS)
  })
  const faces = Promise.all(MATH_FACES.map((face) => doc.fonts?.load(face).catch(() => [])))
  try {
    await Promise.race([Promise.all([loadKatex(), faces]), late])
  } catch {
    // A face that can't load is drawn in its fallback, as anywhere else.
  } finally {
    view.clearTimeout(timer)
  }
}
