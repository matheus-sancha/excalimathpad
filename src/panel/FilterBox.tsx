/**
 * A tab's filter box (section 8): the Variables, Constants, Symbols and
 * Formulas tabs each have one at the top. It takes focus, so typing in it
 * leaves the open line (`panelPresses.ts`).
 */
export function FilterBox({
  label,
  value,
  onChange,
}: {
  /** The tab's words for it, its placeholder and its name. */
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <input
      className="sheet-panel__filter"
      // Not `type="search"`: Excalidraw counts only text, number and password
      // inputs as fields, and runs its shortcuts on keys from any other.
      type="text"
      role="searchbox"
      placeholder={label}
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}
