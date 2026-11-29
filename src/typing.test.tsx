import { expect, it, vi } from 'vitest'
import { acceptanceSheet, guideSheets, report, sheetChecker } from './test/sheetStates.tsx'
import { applyLineMove, pastedLines, startLineEdit } from './overlay/lineEdit.ts'
import { splitLines } from './math/evaluate.ts'

/**
 * The typing test (docs/spec-v1.md section 14, M4e): every Math guide example
 * and every acceptance sheet, typed one character at a time with the lines
 * above in place, through the engine and the view. It fails on any throw and
 * on any state that reaches the per-line guard (section 4, Unexpected
 * failures): a half-typed line is the sheet's own error, never the app's.
 *
 * It reads its lines from the guide and from `docs/acceptance/*.md`, so it
 * grows with them: the pump sheet and the true-position sheet. Each guide
 * example is also pasted whole, as a copy from another sheet or a block of
 * suggested lines comes (section 4, A paste of several lines becomes lines, 0.7.0).
 */
const ACCEPTANCE = import.meta.glob<string>('../docs/acceptance/*.md', { query: '?raw', import: 'default', eager: true })

it('types every guide example and acceptance sheet one character at a time', { timeout: 900_000 }, async () => {
  const sheets = [
    ...guideSheets(),
    ...Object.entries(ACCEPTANCE).map(([path, text]) => acceptanceSheet(path.replace(/^.*\//, ''), text)),
  ]
  // The guide's sections with examples, the pump sheet's 43 lines and the true-position sheet's 9.
  expect(sheets.filter(({ name }) => name.startsWith('guide: ')).length).toBeGreaterThanOrEqual(13)
  expect(sheets.find(({ name }) => name === 'pump-sizing.md')?.lines).toHaveLength(43)
  expect(sheets.find(({ name }) => name === 'true-position.md')?.lines).toHaveLength(9)
  for (const { name, lines } of sheets) expect(lines.length, name).toBeGreaterThan(0)

  const checker = await sheetChecker()
  // React reports a render's throw here; anything else printed is a finding too.
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  for (const sheet of sheets) {
    sheet.lines.forEach((full, k) => {
      const above = sheet.lines.slice(0, k)
      for (let end = 1; end <= full.length; end++) checker.check(sheet.name, [...above, full.slice(0, end)], k)
    })
  }
  // A paste of several lines: each guide example, copied with Windows newlines and a final
  // one, onto a blank line and below a line with text, as the line's field writes it.
  for (const { name, lines } of sheets.filter((sheet) => sheet.name.startsWith('guide: '))) {
    const clipboard = `${lines.join('\r\n')}\r\n`
    for (const [where, source, open] of [
      ['onto a blank line', '', 0],
      ['below a line with text', 'x_0 = 1', 0],
    ] as const) {
      const pasted = applyLineMove(source, startLineEdit(source, 'a', open), { kind: 'paste', lines: pastedLines(clipboard)! })
      const texts = splitLines(pasted.source)
      const from = texts.length - lines.length
      expect(texts.slice(from), `${name}, pasted ${where}`).toHaveLength(lines.length)
      // A clause moved into the stored format reads as it did typed (section 3), and the
      // checker takes no formats: the pasted lines are checked as copied, where the paste put them.
      checker.check(`${name}, pasted ${where}`, [...texts.slice(0, from), ...lines], null, from)
    }
  }
  const printed = errors.mock.calls.map((call) => call.map(String).join(' ').slice(0, 300))
  errors.mockRestore()

  expect(checker.states()).toBeGreaterThan(4000)
  expect(report(checker.findings), `${checker.findings.length} findings`).toBe('')
  expect([...new Set(printed)]).toEqual([])
})
