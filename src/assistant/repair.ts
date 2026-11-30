import type { Words } from '../text/words.ts'
import { checkProposal, lineFails, type CheckedLine, type CheckSheet, type ProposalCheck } from './check.ts'
import { listedLine, type ListingMap } from './listing.ts'
import { isProposal, PROPOSAL_PARTS, readProposal, type ProposalParts } from './proposal.ts'

/**
 * The repair turn (docs/spec-v1.md section 8, Proposals, The check; section 12a, A Send may hold
 * one repair turn; section 14, 0.9.0). When an answer's proposal has a line the engine refuses or
 * warns about, or a list or plot with a failed point, the Send asks once more, to the same host:
 * what it carried, the first answer, and this message. `repairOf` is the pure part: whether a
 * repair turn is made, how many lines it fixes, and the message it sends. The conversation makes
 * the request (`conversation.ts`), never a second.
 */

/** The repair turn's fixed message (section 8, the paragraph after the instructions). */
export const REPAIR_MESSAGE =
  "The app ran your lines. This is how the engine reads them, with each line's result, error and warnings. Fix every line with an error or a warning, and write every block again in the same form."

export interface Repair {
  /** The proposed lines the engine refused or warned about, or with a failed point: "Fixing 3 lines…". */
  lines: number
  /** The fixed message, then the proposal as the engine read it. */
  message: string
}

/**
 * Whether a proposed line asks for the repair turn: refused, warned about, or a list or plot with a
 * failed point. A name the sheet already assigns is no reason (the card says it), and neither is a
 * line below a change that turns into an error: only the proposed lines are read.
 */
export function needsRepair({ line }: CheckedLine): boolean {
  return lineFails(line) || (line?.warnings.length ?? 0) > 0
}

/**
 * The proposal as the engine read it, block by block in the card's order (the line changes, then
 * the new math elements), each under the mark the model wrote, so it can write every block again
 * in the same form: each line numbered within its block, with its rows as the listing writes them.
 * A change that doesn't fit wasn't run, so its lines go with no rows.
 */
function proposalText(checked: ProposalCheck, w: Words): string {
  const blocks = [
    ...checked.changes.map(({ change, after }) => ({
      mark: `Change [${change.label}]:`,
      lines: after.length > 0 ? after : change.lines.map((text) => ({ text, line: undefined })),
    })),
    ...checked.elements.map(({ title, lines }) => ({ mark: title === null ? 'Title:' : `Title: ${title}`, lines })),
  ]
  return blocks
    .map(({ mark, lines }) => [mark, ...lines.flatMap(({ text, line }, i) => listedLine(i + 1, text, line, w))].join('\n'))
    .join('\n\n')
}

/**
 * The repair turn an answer asks for, or `null`: no proposal (a part off in this build reads no
 * mark), or every proposed line clean. `map` is the Send's, `sheet` the sheet as it is now (where
 * the card checks it), `w` the words results are worded in.
 */
export function repairOf(
  answer: string,
  map: ListingMap | null,
  sheet: CheckSheet,
  w: Words,
  parts: ProposalParts = PROPOSAL_PARTS,
): Repair | null {
  const proposal = readProposal(answer, map, parts)
  if (!isProposal(proposal)) return null
  const checked = checkProposal(sheet, proposal)
  const proposed = [...checked.changes.flatMap(({ after }) => after), ...checked.elements.flatMap(({ lines }) => lines)]
  const lines = proposed.filter(needsRepair).length
  if (lines === 0) return null
  return { lines, message: `${REPAIR_MESSAGE}\n\n${proposalText(checked, w)}\n` }
}
