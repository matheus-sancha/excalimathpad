/**
 * The on-screen keyboard's top (docs/spec-v1.md section 8, On a phone, 0.15.0,
 * #552): one reading, shared by the bottom sheet's place and height, the
 * visible area the caret is followed into, and the side the suggestions open
 * on, so none of them counts the keyboard differently.
 *
 * Obsidian's mobile app keeps the page's height under the keyboard and gives
 * the keyboard's as `--keyboard-height` on `<html>`, with `keyboardWillShow`
 * and `keyboardWillHide` on the window; it shortens its own box only once the
 * keyboard has risen, about 0.4 s later. None of the three is in its API or
 * documentation (section 17). In a browser they are absent, and the visual
 * viewport is the only word on a keyboard.
 */

/** The keyboard's height as Obsidian gives it, in px; 0 with none up, or outside its mobile app. */
export function keyboardHeight(view: Window): number {
  const height = parseFloat(view.getComputedStyle(view.document.documentElement).getPropertyValue('--keyboard-height'))
  return height > 0 ? height : 0
}

/**
 * Where the keyboard's top is, in px down the window: the smaller of the
 * visual viewport's bottom and the window's height less Obsidian's keyboard.
 * Both are places on the screen, so a keyboard that both show counts once.
 * With no keyboard it is the window's bottom.
 */
export function keyboardTop(view: Window): number {
  const viewport = view.visualViewport
  const visible = viewport ? viewport.offsetTop + viewport.height : view.innerHeight
  return Math.min(visible, view.innerHeight - keyboardHeight(view))
}

/**
 * Calls `listener` each time the keyboard's top may have moved, or `box`, what
 * the reader lays out against, has a new size (Obsidian shortens its own box
 * with no window event). Returns what stops it.
 */
export function onKeyboard(view: Window & typeof globalThis, box: Element, listener: () => void): () => void {
  const viewport = view.visualViewport
  viewport?.addEventListener('resize', listener)
  viewport?.addEventListener('scroll', listener)
  const events = ['resize', 'keyboardWillShow', 'keyboardWillHide']
  for (const event of events) view.addEventListener(event, listener)
  const style = new view.MutationObserver(listener)
  style.observe(view.document.documentElement, { attributes: true, attributeFilter: ['style'] })
  const size = view.ResizeObserver ? new view.ResizeObserver(listener) : null
  size?.observe(box)
  return () => {
    viewport?.removeEventListener('resize', listener)
    viewport?.removeEventListener('scroll', listener)
    for (const event of events) view.removeEventListener(event, listener)
    style.disconnect()
    size?.disconnect()
  }
}

/**
 * Tells `listener` whether Obsidian reports an on-screen keyboard, at once and
 * on each change (section 8, The conversation, 0.15.0): its height above 0, or
 * `keyboardWillShow` with no `keyboardWillHide` after it. A hardware keyboard,
 * and any browser, reports none. Returns what stops it.
 */
export function onScreenKeyboard(view: Window & typeof globalThis, listener: (up: boolean) => void): () => void {
  let shown = false
  const read = () => listener(shown || keyboardHeight(view) > 0)
  const show = () => {
    shown = true
    read()
  }
  const hide = () => {
    shown = false
    read()
  }
  view.addEventListener('keyboardWillShow', show)
  view.addEventListener('keyboardWillHide', hide)
  const style = new view.MutationObserver(read)
  style.observe(view.document.documentElement, { attributes: true, attributeFilter: ['style'] })
  read()
  return () => {
    view.removeEventListener('keyboardWillShow', show)
    view.removeEventListener('keyboardWillHide', hide)
    style.disconnect()
  }
}
