import { splitLines } from '../math/evaluate.ts'
import { commitFormat, lineFormats, storeFormats } from '../math/lineForm.ts'

/**
 * The one line shown as raw source (docs/spec-v1.md section 4). UI state: it is
 * never in the scene or the file. `text` is what the user has typed so far, and
 * `caret` is where the field puts the caret when it opens.
 */
export interface LineEdit {
  anchorId: string
  lineIndex: number
  text: string
  caret: number
  /**
   * Goes up each time the app rewrites the text of the open line (a format or
   * Rules list press that moves a typed clause out): the field takes only what
   * the user types, so it is mounted again.
   */
  revision?: number
  /**
   * The line's stored format as it is being typed in the Rules list (section
   * 4, Rules list, M4e): a condition not saved yet. The sheet runs from it, as
   * it does from `text`, and it reaches the scene when the condition is saved
   * or the edit leaves the line. Unset while nothing is being typed there.
   */
  stored?: string
}

/**
 * The `lineIndex` of an edit that is on the element's title, not on a line
 * (docs/spec-v1.md section 4). The title sits above line 0.
 */
export const TITLE_LINE = -1

/** The ways an edit leaves a line, or tries to. */
export type LineMove =
  | { kind: 'up' }
  | { kind: 'down' }
  /** Enter: `from` and `to` are the selection; the caret alone has `from === to`. */
  | { kind: 'split'; from: number; to: number }
  /** Backspace at the start of the line. */
  | { kind: 'join' }
  /** A paste of several lines into a line's field (section 4): the clipboard's lines, from `pastedLines`. */
  | { kind: 'paste'; lines: readonly string[] }
  /** The bar's Title button: the edit goes to the element's title. */
  | { kind: 'title' }
  /** Esc, a click outside, or anything else that ends the edit. */
  | { kind: 'leave' }

/** What a move leads to: the source the scene should hold, and the next edit. */
export interface LineMoveResult {
  source: string
  /** The lines' stored formats the scene should hold, written with the source (section 7, M4e). */
  formats: string
  /** The title the scene should hold: changed only by an edit on the title. */
  title: string
  edit: LineEdit | null
  /**
   * The edit left an element with no text and no title, new or emptied: the
   * element is removed, and nothing is written (docs/spec-v1.md section 4).
   */
  remove: boolean
}

/**
 * False for an empty element: no line holds anything but spaces. A comment is
 * text, so an element holding only comments isn't empty.
 */
export function hasText(source: string): boolean {
  return splitLines(source).some((line) => line.trim() !== '')
}

export function startLineEdit(
  source: string,
  anchorId: string,
  lineIndex: number,
  title = '',
): LineEdit {
  const text = lineIndex === TITLE_LINE ? title : (splitLines(source)[lineIndex] ?? '')
  return { anchorId, lineIndex, text, caret: text.length }
}

/** The source as the sheet should evaluate it while `edit` is open. */
export function withTypedLine(source: string, edit: LineEdit): string {
  const lines = splitLines(source)
  // An edit on the title types nothing into the lines.
  if (edit.lineIndex === TITLE_LINE) return source
  if (edit.lineIndex >= lines.length || lines[edit.lineIndex] === edit.text) return source
  lines[edit.lineIndex] = edit.text
  return lines.join('\n')
}

/**
 * The lines' stored formats as the sheet should read them while `edit` is
 * open: the scene's, with the format being typed in the Rules list, if any, in
 * the open line's place.
 */
export function withTypedFormat(source: string, formats: string, edit: LineEdit): string {
  const count = splitLines(source).length
  if (edit.stored === undefined || edit.lineIndex === TITLE_LINE || edit.lineIndex >= count) return formats
  const entries = lineFormats(formats, count)
  if (entries[edit.lineIndex] === edit.stored) return formats
  entries[edit.lineIndex] = edit.stored
  return storeFormats(entries)
}

/**
 * What a line commit writes (docs/spec-v1.md section 3, Where a line's format
 * lives, M4e): the typed text with its clause moved out, into the line's
 * stored format, in front of what is stored. The same strings come back when
 * that changes nothing.
 */
export function commitTypedLine(source: string, formats: string, edit: LineEdit): { source: string; formats: string } {
  const lines = splitLines(source)
  if (edit.lineIndex === TITLE_LINE || edit.lineIndex >= lines.length) return { source, formats }
  const entries = lineFormats(formats, lines.length)
  const { text, stored } = commitFormat(edit.text, entries[edit.lineIndex])
  if (text === lines[edit.lineIndex] && stored === entries[edit.lineIndex]) return { source, formats }
  lines[edit.lineIndex] = text
  entries[edit.lineIndex] = stored
  return { source: lines.join('\n'), formats: storeFormats(entries) }
}

/**
 * The lines of a paste into a line's field (docs/spec-v1.md section 4, A paste of several
 * lines becomes lines), or null when the text has no newline and pastes at the caret as
 * before. `\r\n` is one newline; a final newline adds no line; blank lines inside are kept.
 */
export function pastedLines(text: string): string[] | null {
  if (!/[\r\n]/.test(text)) return null
  const lines = text.split(/\r\n?|\n/)
  // A newline splits the text in two at least, so a line is left after the final one goes.
  if (lines.at(-1) === '') lines.pop()
  return lines
}

/** Where a caret is once a clause has gone from the text around it. */
function caretAfterCommit(before: string, after: string, caret: number): number {
  let same = 0
  while (same < after.length && before[same] === after[same]) same++
  return caret <= same ? caret : Math.max(same, caret - (before.length - after.length))
}

/**
 * What each way of leaving a line does (docs/spec-v1.md section 6). `source` and
 * `formats` are the scene's. The returned source and formats are the same
 * strings when the move commits nothing, so a line left unchanged writes
 * nothing. A split's first half keeps the line's stored format and the new
 * line starts with none; a join keeps the upper line's, or the lower line's
 * when the upper has none (section 3). A move with nowhere to go
 * (up from the first line, down from the last, join on the first) keeps the
 * edit open and commits nothing, because the edit hasn't left its line. Only a
 * leave can remove the element: the other moves stay inside it.
 */
export function applyLineMove(
  source: string,
  edit: LineEdit,
  move: LineMove,
  title = '',
  formats = '',
): LineMoveResult {
  if (edit.lineIndex === TITLE_LINE) return { ...applyTitleMove(source, edit, move, title), formats }
  const lines = splitLines(source)
  const entries = lineFormats(formats, lines.length)
  const { anchorId, lineIndex, text } = edit
  const stay = { source, formats, title, edit, remove: false }
  const toTitle = (): LineMoveResult => ({
    ...commitTypedLine(source, formats, edit),
    title,
    edit: startLineEdit(source, anchorId, TITLE_LINE, title),
    remove: false,
  })

  switch (move.kind) {
    case 'leave': {
      const typed = withTypedLine(source, edit)
      // A title is text too: an element holding only a title is kept.
      return { ...commitTypedLine(source, formats, edit), title, edit: null, remove: !hasText(typed) && title === '' }
    }

    case 'title':
      return toTitle()

    case 'up':
    case 'down': {
      const target = lineIndex + (move.kind === 'up' ? -1 : 1)
      // Up from the first line goes to the title, adding one if there is none.
      if (target < 0) return toTitle()
      if (target >= lines.length) return stay
      return {
        ...commitTypedLine(source, formats, edit),
        title,
        edit: startLineEdit(source, anchorId, target),
        remove: false,
      }
    }

    case 'split': {
      // Each half is committed: a clause typed in it moves out (section 3).
      const before = commitFormat(text.slice(0, move.from), entries[lineIndex] ?? '')
      const after = commitFormat(text.slice(move.to), '')
      lines.splice(lineIndex, 1, before.text, after.text)
      entries.splice(lineIndex, 1, before.stored, after.stored)
      return {
        source: lines.join('\n'),
        formats: storeFormats(entries),
        title,
        edit: { anchorId, lineIndex: lineIndex + 1, text: after.text, caret: 0 },
        remove: false,
      }
    }

    case 'paste': {
      // Whole lines only: a blank open line gives its place to them, and a line with text is
      // committed whole with the pasted lines below it, wherever the caret was. Each pasted
      // line is committed as a typed one, so its clause moves out, and none starts with a
      // stored format (section 4, A paste of several lines becomes lines).
      const pasted = move.lines.map((line) => commitFormat(line, ''))
      const blank = text.trim() === ''
      const kept = blank ? [] : [commitFormat(text, entries[lineIndex] ?? '')]
      const written = [...kept, ...pasted]
      lines.splice(lineIndex, 1, ...written.map((line) => line.text))
      entries.splice(lineIndex, 1, ...written.map((line) => line.stored))
      const last = written.at(-1)?.text ?? ''
      return {
        source: lines.join('\n'),
        formats: storeFormats(entries),
        title,
        // A new field each time, even on the same line: the field takes only what is typed.
        edit: { anchorId, lineIndex: lineIndex + written.length - 1, text: last, caret: last.length, revision: (edit.revision ?? 0) + 1 },
        remove: false,
      }
    }

    case 'join': {
      if (lineIndex === 0) return stay
      const above = lines[lineIndex - 1]
      const typed = above + text
      const joined = commitFormat(typed, entries[lineIndex - 1] || (entries[lineIndex] ?? ''))
      lines.splice(lineIndex - 1, 2, joined.text)
      entries.splice(lineIndex - 1, 2, joined.stored)
      return {
        source: lines.join('\n'),
        formats: storeFormats(entries),
        title,
        edit: {
          anchorId,
          lineIndex: lineIndex - 1,
          text: joined.text,
          caret: caretAfterCommit(typed, joined.text, above.length),
        },
        remove: false,
      }
    }
  }
}

/**
 * The moves of an edit on the title. Down and Enter commit the title and go to
 * the first line; leaving commits it. Up, Backspace at the start and the Title
 * button have nowhere to go. The title is its text trimmed, so an empty one, or
 * one of only spaces, removes the header.
 */
function applyTitleMove(
  source: string,
  edit: LineEdit,
  move: LineMove,
  sceneTitle: string,
): Omit<LineMoveResult, 'formats'> {
  const title = edit.text.trim()
  switch (move.kind) {
    case 'leave':
      return { source, title, edit: null, remove: !hasText(source) && title === '' }
    case 'down':
    case 'split':
      return { source, title, edit: startLineEdit(source, edit.anchorId, 0), remove: false }
    case 'up':
    case 'join':
    case 'title':
    case 'paste':
      // The edit hasn't left the title, so nothing is committed. (A paste of lines never
      // reaches it: the title's field keeps "a pasted newline becomes a space".)
      return { source, title: sceneTitle, edit, remove: false }
  }
}
