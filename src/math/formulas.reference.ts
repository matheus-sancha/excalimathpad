/**
 * The formula library's reference (docs/spec-v1.md section 8a, The book
 * check): one plain-number function per built-in entry, keyed by its id, from
 * its inputs in SI base units to its results in SI base units, each by name.
 * It never imports math.js, so it checks the engine by another route: the
 * book check converts each case's inputs to SI, calls the entry's function and
 * compares every result with the engine's at 4 significant figures. Each
 * function is written from the entry's formula with its values re-derived,
 * never from a book's answer, and holds no numbers of the cases.
 */

/** Inputs or results, in SI base units, by name. */
export type SiValues = Readonly<Record<string, number>>

export type FormulaReference = (inputs: SiValues) => SiValues

export const FORMULA_REFERENCE: Readonly<Record<string, FormulaReference>> = {
  // Solid rectangle, bending about the centroidal axis parallel to the width b.
  rectangle: ({ b_r, h_r }) => ({
    A_r: b_r * h_r,
    I_r: (b_r * h_r ** 3) / 12,
    // Section modulus I / c, with c = h / 2 the extreme fibre's distance.
    W_r: (b_r * h_r ** 3) / 12 / (h_r / 2),
  }),
}
