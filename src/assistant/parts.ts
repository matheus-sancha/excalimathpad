/*
 * The proposal parts (docs/spec-v1.md section 8, Proposals; section 14, 0.9.0). Imports
 * nothing, so Node runs it as it is: `instructions.ts` reads it, and the assistant run
 * imports that.
 */

/**
 * Which parts a build reads (section 14, 0.9.0). Each part had a build-time switch until #321
 * turned both on; the type stays so a part off can still be read and tested, and so a part that
 * must be held back again needs no new plumbing.
 */
export interface ProposalParts {
  elements: boolean
  changes: boolean
}

/** The build's own parts: both on in every build since #321. */
export const PROPOSAL_PARTS: ProposalParts = { elements: true, changes: true }
