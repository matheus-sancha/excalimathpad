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

/** ∫ f from a to b, by Simpson's rule over `n` (even) strips. */
function simpson(f: (x: number) => number, a: number, b: number, n = 2000): number {
  const h = (b - a) / n
  let sum = f(a) + f(b)
  for (let i = 1; i < n; i++) sum += f(a + i * h) * (i % 2 ? 4 : 2)
  return (sum * h) / 3
}

/** The largest |f| over [a, b], sampled at `n` steps and at the points `at`. */
function largest(f: (x: number) => number, a: number, b: number, at: readonly number[] = [], n = 4000): number {
  let most = 0
  for (let i = 0; i <= n; i++) most = Math.max(most, Math.abs(f(a + ((b - a) * i) / n)))
  for (const x of at) most = Math.max(most, Math.abs(f(x)))
  return most
}

/** A simply supported span L's moment under a unit load at `s`, at x. */
const unitMoment = (L: number, s: number) => (x: number) => (x <= s ? ((L - s) * x) / L : (s * (L - x)) / L)

/**
 * A beam's deflection at a point by virtual work: ∫ M m dx / (E I), with m the moment of a unit
 * load there on a released (statically determinate) beam, which holds for a fixed-fixed beam too.
 */
const deflection = (M: (x: number) => number, m: (x: number) => number, L: number, EI: number) => simpson((x) => M(x) * m(x), 0, L) / EI

/** Standard gravity, in m/s², as defined (CGPM 1901). */
const STANDARD_GRAVITY = 9.80665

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
  // Beams: the moment along the span from statics, its largest value sampled, and the deflection
  // where it is largest by virtual work (the tip of a cantilever, a symmetric span's middle).
  // A cantilever fixed at x = 0: a unit load at the tip bends it by L − x.
  cantileverEndLoad: ({ F_p, L_b, E_y, I_z }) => {
    const M = (x: number) => F_p * (L_b - x)
    return { M_max: largest(M, 0, L_b), y_max: deflection(M, (x) => L_b - x, L_b, E_y * I_z) }
  },
  cantileverUniform: ({ w_u, L_b, E_y, I_z }) => {
    const M = (x: number) => (w_u * (L_b - x) ** 2) / 2
    return { M_max: largest(M, 0, L_b), y_max: deflection(M, (x) => L_b - x, L_b, E_y * I_z) }
  },
  simplyCentreLoad: ({ F_p, L_b, E_y, I_z }) => {
    const M = (x: number) => F_p * unitMoment(L_b, L_b / 2)(x)
    return { M_max: largest(M, 0, L_b, [L_b / 2]), y_max: deflection(M, unitMoment(L_b, L_b / 2), L_b, E_y * I_z) }
  },
  // The load a from the left support. The deflection is largest where the slope is zero: the slope
  // at s by virtual work with a unit couple there (its moment −x / L, then 1 − x / L), its root found
  // by bisection, and given from the right (farther) support.
  simplyOffCentreLoad: ({ F_p, a_p, L_b, E_y, I_z }) => {
    const M = (x: number) => F_p * unitMoment(L_b, a_p)(x)
    const couple = (s: number) => (x: number) => (x < s ? -x / L_b : 1 - x / L_b)
    const pieces = (f: (x: number) => number, cuts: number[]) => {
      const ends = [0, ...cuts.sort((p, q) => p - q), L_b]
      return ends.slice(1).reduce((sum, end, i) => sum + simpson(f, ends[i], end), 0)
    }
    const slope = (s: number) => pieces((x) => M(x) * couple(s)(x), [a_p, s])
    let [lo, hi] = [a_p, L_b]
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2
      if (Math.sign(slope(mid)) === Math.sign(slope(lo))) lo = mid
      else hi = mid
    }
    const s = (lo + hi) / 2
    const y = pieces((x) => M(x) * unitMoment(L_b, s)(x), [a_p, s]) / (E_y * I_z)
    return { M_max: largest(M, 0, L_b, [a_p]), y_max: y, x_max: L_b - s }
  },
  simplyUniform: ({ w_u, L_b, E_y, I_z }) => {
    const M = (x: number) => (w_u * x * (L_b - x)) / 2
    return { M_max: largest(M, 0, L_b), y_max: deflection(M, unitMoment(L_b, L_b / 2), L_b, E_y * I_z) }
  },
  // Fixed at both ends: the simply supported moment less the end moment, w L² / 12 by symmetry and
  // zero end slope (∫ M dx = 0); its largest value is at the ends.
  fixedUniform: ({ w_u, L_b, E_y, I_z }) => {
    const free = (x: number) => (w_u * x * (L_b - x)) / 2
    const end = simpson(free, 0, L_b) / L_b
    const M = (x: number) => free(x) - end
    return { M_max: largest(M, 0, L_b), y_max: deflection(M, unitMoment(L_b, L_b / 2), L_b, E_y * I_z) }
  },
  // n turns a second (rpm arrives in SI as turns per second), a full turn 2π: ω in 1/s, the rim v = ω r.
  angularVelocity: ({ n_s, r_w }) => {
    const omega = n_s * 2 * Math.PI
    return { omega_s: omega, v_r: omega * r_w }
  },
  // Work per turn, 2π T, times turns per second, with ω as 2π n.
  powerTorque: ({ T_s, omega_s }) => ({ P_s: 2 * Math.PI * T_s * (omega_s / (2 * Math.PI)) }),
  // The moment of a force about a point, with the arm perpendicular to it.
  torqueForce: ({ F_t, r_t }) => ({ T_f: F_t * r_t }),
  // Work per metre times metres per second.
  powerForceSpeed: ({ F_d, v_d }) => ({ P_d: F_d * v_d }),
  // The work to bring the mass to v under a constant force: F s with v² = 2 a s.
  kineticEnergy: ({ m_k, v_k }) => {
    const [a, s] = [1, (v_k * v_k) / 2]
    return { E_k: m_k * a * s }
  },
  // The disc's ∫ r² dm over rings of mass 2 m r dr / R², then ½ I ω².
  rotationalEnergy: ({ m_d, r_d, omega_d }) => {
    const I = simpson((r) => r * r * ((2 * m_d * r) / (r_d * r_d)), 0, r_d)
    return { I_d: I, E_r: (I * omega_d * omega_d) / 2 }
  },
  // The weight m g lifted through h.
  potentialEnergy: ({ m_l, h_p }) => ({ E_p: m_l * STANDARD_GRAVITY * h_p }),
  // The flow through a round section from its radius, at the mean velocity.
  volumetricFlow: ({ D_i, v_m }) => {
    const A = Math.PI * (D_i / 2) ** 2
    return { A_i: A, Q_v: A * v_m }
  },
  // Mass per volume times volume per second.
  massFlow: ({ rho_w, Q_v }) => ({ m_f: rho_w * Q_v }),
  // dp / dz = ρ g, integrated down from the free surface (gauge zero there).
  hydrostaticPressure: ({ rho_w, h_w }) => ({ p_h: simpson(() => rho_w * STANDARD_GRAVITY, 0, h_w) }),
  // Energy per volume along a streamline: pressure, kinetic and potential, the same at 1 and 2.
  bernoulli: ({ p_1, v_1, z_1, v_2, z_2, rho_w }) => {
    const energy = p_1 + (rho_w * v_1 * v_1) / 2 + rho_w * STANDARD_GRAVITY * z_1
    return { p_2: energy - (rho_w * v_2 * v_2) / 2 - rho_w * STANDARD_GRAVITY * z_2 }
  },
  // With the kinematic viscosity ν = μ / ρ: v D / ν.
  reynolds: ({ rho_w, v_m, D_i, mu_w }) => ({ Re_d: (v_m * D_i) / (mu_w / rho_w) }),
  // The pressure loss f (L / D) ρ v² / 2 first, then the head it is: Δp / (ρ g).
  darcyWeisbach: ({ f_D, L_p, D_i, v_m, rho_w }) => {
    const loss = (f_D * (L_p / D_i) * rho_w * v_m * v_m) / 2
    return { h_f: loss / (rho_w * STANDARD_GRAVITY), dp_f: loss }
  },
  // Pressure times volume is work: per second, power.
  hydraulicPower: ({ Q_v, dp_p }) => ({ P_h: dp_p * Q_v }),
  // The voltage across R carrying I, and the heat it gives, I² R.
  ohmsLaw: ({ R_o, I_R }) => ({ U_R: R_o * I_R, P_R: I_R * I_R * R_o }),
  // In series the voltages add for one current; in parallel the conductances add for one voltage.
  resistors: ({ R_1, R_2, R_3 }) => ({ R_s: R_1 + R_2 + R_3, R_p: 1 / [R_1, R_2, R_3].reduce((sum, R) => sum + 1 / R, 0) }),
  // The charge over the current that would fill it at the start: C U / (U / R).
  rcTimeConstant: ({ R_c, C_c }) => ({ tau_c: (C_c * 1) / (1 / R_c) }),
  // The work to charge C to U, ∫ C u du, and to bring L's current to I, ∫ L i di.
  storedEnergy: ({ C_c, U_c, L_i, I_i }) => ({
    E_C: simpson((u) => C_c * u, 0, U_c),
    E_L: simpson((i) => L_i * i, 0, I_i),
  }),
  // |I L × B| with I L along x and B in the xy plane at θ from it (θ arrives in radians): the cross
  // product's z part, (I L)ₓ B_y − (I L)_y Bₓ, with (I L)_y zero.
  conductorForce: ({ B_f, I_f, L_f, theta_f }) => {
    const [ILx, ILy, Bx, By] = [I_f * L_f, 0, B_f * Math.cos(theta_f), B_f * Math.sin(theta_f)]
    return { F_B: Math.abs(ILx * By - ILy * Bx) }
  },
  // Three phases, each its line-to-neutral voltage U_L / √3 times I_L times the power factor.
  threePhasePower: ({ U_L, I_L, phi_p }) => ({ P_3: 3 * (U_L / Math.sqrt(3)) * I_L * Math.cos(phi_p) }),
}
