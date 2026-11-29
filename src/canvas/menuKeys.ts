/**
 * A key on a focused entry of one of Excalidraw's menus (☰ and its
 * Preferences submenu, More tools) never reaches the canvas (docs/spec-v1.md
 * section 8, Preferences). Excalidraw runs its letter shortcuts on any key
 * from an element that isn't a text field, and its menus are inside its
 * container, so R on a focused entry picked the rectangle tool, and Delete
 * would delete the selected element (as a focused `<select>` once did, #143).
 *
 * A capture listener on `root` stops such a key before Excalidraw's own
 * handler, a React prop that hears it later. The keys a menu is worked with
 * (Esc, Enter, Tab, Space, the arrows, Home, End) go on to the menu. Not
 * public API: `App.preferences.test.tsx` holds it, with the control of the
 * same key on the canvas. Returns the function that stops.
 */
const MENU = '.dropdown-menu, .excalidraw-main-menu-preferences-submenu, [role="menu"]'

/** The keys a menu itself answers to. */
const MENU_KEYS = new Set(['Escape', 'Enter', 'Tab', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'])

export function keepMenuKeys(root: HTMLElement): () => void {
  const onKeyDown = (event: KeyboardEvent) => {
    const target = event.target
    if (!(target instanceof root.ownerDocument.defaultView!.Element) || !target.closest(MENU)) return
    if (MENU_KEYS.has(event.key)) return
    event.stopPropagation()
  }
  root.addEventListener('keydown', onKeyDown, true)
  return () => root.removeEventListener('keydown', onKeyDown, true)
}
