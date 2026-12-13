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
  // The outer rectangle less the inner one, both centred on the same axis.
  hollowRectangle: ({ b_o, h_o, b_i, h_i }) => {
    const I = (b_o * h_o ** 3) / 12 - (b_i * h_i ** 3) / 12
    return { A_h: b_o * h_o - b_i * h_i, I_h: I, W_h: I / (h_o / 2) }
  },
  // A solid circle from its radius: ∫ y² dA = π r⁴ / 4, and the polar moment twice that.
  circle: ({ d_c }) => {
    const r = d_c / 2
    const I = (Math.PI * r ** 4) / 4
    return { A_c: Math.PI * r ** 2, I_c: I, W_c: I / r, J_c: 2 * I }
  },
  // The outer circle less the inner one.
  tube: ({ d_o, d_i }) => {
    const [R, r] = [d_o / 2, d_i / 2]
    const I = (Math.PI * (R ** 4 - r ** 4)) / 4
    return { A_t: Math.PI * (R ** 2 - r ** 2), I_t: I, W_t: I / R, J_t: 2 * I }
  },
  // Two flanges and the web between them, each a rectangle moved to the centroid (parallel axes).
  iSection: ({ h_ib, b_f, t_f, t_w }) => {
    const web = h_ib - 2 * t_f
    const flange = (b_f * t_f ** 3) / 12 + b_f * t_f * ((h_ib - t_f) / 2) ** 2
    const I = 2 * flange + (t_w * web ** 3) / 12
    return { A_ib: 2 * b_f * t_f + web * t_w, I_ib: I, W_ib: I / (h_ib / 2) }
  },
  // Steiner: the second moment about an axis d from the centroidal one, parallel to it.
  parallelAxis: ({ I_g, A_g, d_g }) => ({ I_a: I_g + A_g * d_g * d_g }),
  // Euler's critical load over the effective length K L.
  euler: ({ E_y, I_z, L_b, K_b }) => {
    const effective = K_b * L_b
    return { P_cr: (Math.PI * Math.PI * E_y * I_z) / (effective * effective) }
  },
  // The radius of gyration, the slenderness K L / r, and where Euler's stress meets S_y / 2.
  slenderness: ({ L_b, K_b, I_z, A_z, E_y, S_y }) => {
    const r = Math.sqrt(I_z / A_z)
    return { r_g: r, lambda_s: (K_b * L_b) / r, lambda_t: Math.PI * Math.sqrt((2 * E_y) / S_y) }
  },
  // Johnson's parabola: S_y less S_y² λ² / (4 π² E), tangent to Euler's at the transition.
  johnson: ({ A_z, S_y, E_y, lambda_s }) => {
    const stress = S_y - (S_y * S_y * lambda_s * lambda_s) / (4 * Math.PI * Math.PI * E_y)
    return { S_cr: stress, P_J: stress * A_z }
  },
  // Force over the area it acts on.
  axialStress: ({ F_a, A_s }) => ({ sigma_a: F_a / A_s }),
  // The moment over the section modulus I / c.
  bendingStress: ({ M_b, c_f, I_b }) => ({ sigma_b: M_b / (I_b / c_f) }),
  // The shear flow V Q / I spread over the width at the cut.
  transverseShear: ({ V_s, Q_s, I_s, b_s }) => ({ tau_s: (V_s * Q_s) / I_s / b_s }),
  // A solid round shaft from its radius: J = π r⁴ / 2, τ = T r / J, θ = T L / (G J) in radians.
  torsion: ({ T_t, d_t, L_t, G_t }) => {
    const r = d_t / 2
    const J = (Math.PI * r ** 4) / 2
    return { J_p: J, tau_t: (T_t * r) / J, theta_t: (T_t * L_t) / (G_t * J) }
  },
  // A thin cylinder from its radius: hoop p r / t, and the axial stress half of it.
  pressureVessel: ({ p_v, d_v, t_v }) => {
    const hoop = (p_v * (d_v / 2)) / t_v
    return { sigma_h: hoop, sigma_l: hoop / 2 }
  },
  // Mohr's circle: centre and radius.
  principalStresses: ({ sigma_x, sigma_y, tau_xy }) => {
    const centre = (sigma_x + sigma_y) / 2
    const radius = Math.hypot((sigma_x - sigma_y) / 2, tau_xy)
    return { sigma_1: centre + radius, sigma_2: centre - radius, tau_max: radius }
  },
  // From the principal stresses: sqrt(σ1² − σ1 σ2 + σ2²).
  vonMises: ({ sigma_x, sigma_y, tau_xy }) => {
    const centre = (sigma_x + sigma_y) / 2
    const radius = Math.hypot((sigma_x - sigma_y) / 2, tau_xy)
    const [s1, s2] = [centre + radius, centre - radius]
    return { sigma_vm: Math.sqrt(s1 * s1 - s1 * s2 + s2 * s2) }
  },
}
