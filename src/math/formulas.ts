/**
 * The formula library's built-in entries (docs/spec-v1.md section 8a, An
 * entry). Pure data, with no math.js and no words: an entry holds its math as
 * a line writes it, and the text tables hold its name, description, notes,
 * assumptions and keywords, keyed by its `id` (`formulas.entries`), and each
 * group's name, keyed by the group's id (`formulas.groups`). An entry holds no
 * expected numbers: `formulas.reference.ts` works each result out from the
 * inputs, and the book check (`formulas.test.ts`) compares the two.
 */

/** A group's key in the text tables' `formulas.groups` (section 8a, The built-in set). */
export type FormulaGroupId =
  | 'sectionProperties'
  | 'stress'
  | 'beamDeflection'
  | 'buckling'
  | 'energyRotation'
  | 'fluidMechanics'
  | 'electricityMagnetism'

/** The seven groups, in the order the Formulas tab lists them. */
export const FORMULA_GROUPS: readonly FormulaGroupId[] = [
  'sectionProperties',
  'stress',
  'beamDeflection',
  'buckling',
  'energyRotation',
  'fluidMechanics',
  'electricityMagnetism',
]

/** An input line: `name = value`, with the example value and its unit as inserted (`'200 GPa'`). */
export interface FormulaInput {
  name: string
  value: string
}

/** A result line: `name = expr`, then ` in <in>` when the entry carries a display unit. */
export interface FormulaResult {
  name: string
  expr: string
  /**
   * The unit the result is tested in (`'N'`), never inserted: the sheet's unit
   * system still picks what the user sees. A result of another dimension fails
   * the book check's conversion.
   */
  unit: string
  /** A display unit inserted as `in` on the line (`'1/s'` on ω). */
  in?: string
}

export interface FormulaEntry {
  id: string
  group: FormulaGroupId
  /** The input lines, in order, each with its example value. */
  inputs: readonly FormulaInput[]
  /** The result lines, in order, below the inputs. */
  formulas: readonly FormulaResult[]
  /** The citation with its locator, as the source comment line writes it; never translated. */
  source: string
  /** A second case for the book check: some inputs' values, by name, in place of the examples. */
  check: Readonly<Record<string, string>>
}

/**
 * The built-in entries, group by group. The names follow the naming rule
 * (section 8a, An entry): the textbook letter and a short subscript, never a
 * name the engine knows. Each locator is checked by a person with the book in
 * hand before the release (section 8a, The book check); until then it is
 * unverified.
 */
export const FORMULA_ENTRIES: readonly FormulaEntry[] = [
  {
    id: 'rectangle',
    group: 'sectionProperties',
    inputs: [
      { name: 'b_r', value: '50 mm' },
      { name: 'h_r', value: '100 mm' },
    ],
    formulas: [
      { name: 'A_r', expr: 'b_r * h_r', unit: 'mm^2' },
      { name: 'I_r', expr: 'b_r * h_r^3 / 12', unit: 'mm^4' },
      { name: 'W_r', expr: 'b_r * h_r^2 / 6', unit: 'mm^3' },
    ],
    source: 'Shigley, Mechanical Engineering Design, 11th ed., Table A-18',
    check: { b_r: '2 cm', h_r: '0.24 m' },
  },
  {
    id: 'hollowRectangle',
    group: 'sectionProperties',
    inputs: [
      { name: 'b_o', value: '60 mm' },
      { name: 'h_o', value: '120 mm' },
      { name: 'b_i', value: '50 mm' },
      { name: 'h_i', value: '110 mm' },
    ],
    formulas: [
      { name: 'A_h', expr: 'b_o * h_o - b_i * h_i', unit: 'mm^2' },
      { name: 'I_h', expr: '(b_o * h_o^3 - b_i * h_i^3) / 12', unit: 'mm^4' },
      { name: 'W_h', expr: '2 * I_h / h_o', unit: 'mm^3' },
    ],
    source: "Roark's Formulas for Stress and Strain, 9th ed., Table A.1",
    check: { b_o: '8 cm', h_o: '0.2 m', b_i: '70 mm', h_i: '18 cm' },
  },
  {
    id: 'circle',
    group: 'sectionProperties',
    inputs: [{ name: 'd_c', value: '40 mm' }],
    formulas: [
      { name: 'A_c', expr: 'pi * d_c^2 / 4', unit: 'mm^2' },
      { name: 'I_c', expr: 'pi * d_c^4 / 64', unit: 'mm^4' },
      { name: 'W_c', expr: 'pi * d_c^3 / 32', unit: 'mm^3' },
      { name: 'J_c', expr: 'pi * d_c^4 / 32', unit: 'mm^4' },
    ],
    source: 'Shigley, Mechanical Engineering Design, 11th ed., Table A-18',
    check: { d_c: '0.1 m' },
  },
  {
    id: 'tube',
    group: 'sectionProperties',
    inputs: [
      { name: 'd_o', value: '60 mm' },
      { name: 'd_i', value: '50 mm' },
    ],
    formulas: [
      { name: 'A_t', expr: 'pi * (d_o^2 - d_i^2) / 4', unit: 'mm^2' },
      { name: 'I_t', expr: 'pi * (d_o^4 - d_i^4) / 64', unit: 'mm^4' },
      { name: 'W_t', expr: '2 * I_t / d_o', unit: 'mm^3' },
      { name: 'J_t', expr: 'pi * (d_o^4 - d_i^4) / 32', unit: 'mm^4' },
    ],
    source: 'Shigley, Mechanical Engineering Design, 11th ed., Table A-18',
    check: { d_o: '0.1 m', d_i: '8 cm' },
  },
  {
    id: 'iSection',
    group: 'sectionProperties',
    inputs: [
      { name: 'h_ib', value: '200 mm' },
      { name: 'b_f', value: '100 mm' },
      { name: 't_f', value: '8 mm' },
      { name: 't_w', value: '6 mm' },
    ],
    formulas: [
      { name: 'A_ib', expr: '2 * b_f * t_f + (h_ib - 2 * t_f) * t_w', unit: 'mm^2' },
      { name: 'I_ib', expr: '(b_f * h_ib^3 - (b_f - t_w) * (h_ib - 2 * t_f)^3) / 12', unit: 'mm^4' },
      { name: 'W_ib', expr: '2 * I_ib / h_ib', unit: 'mm^3' },
    ],
    source: "Roark's Formulas for Stress and Strain, 9th ed., Table A.1",
    check: { h_ib: '0.3 m', b_f: '15 cm', t_f: '10 mm', t_w: '7 mm' },
  },
  {
    id: 'parallelAxis',
    group: 'sectionProperties',
    inputs: [
      { name: 'I_g', value: '200 cm^4' },
      { name: 'A_g', value: '30 cm^2' },
      { name: 'd_g', value: '50 mm' },
    ],
    formulas: [{ name: 'I_a', expr: 'I_g + A_g * d_g^2', unit: 'mm^4' }],
    source: "Roark's Formulas for Stress and Strain, 9th ed., Appendix A",
    check: { I_g: '120 cm^4', A_g: '1500 mm^2', d_g: '0.1 m' },
  },
  {
    id: 'euler',
    group: 'buckling',
    inputs: [
      { name: 'E_y', value: '200 GPa' },
      { name: 'I_z', value: '150 cm^4' },
      { name: 'L_b', value: '2 m' },
      { name: 'K_b', value: '1' },
    ],
    formulas: [{ name: 'P_cr', expr: 'pi^2 * E_y * I_z / (K_b * L_b)^2', unit: 'N' }],
    source: 'Shigley, Mechanical Engineering Design, 11th ed., Sec. 4-12',
    check: { E_y: '70 GPa', I_z: '30 cm^4', L_b: '1200 mm', K_b: '0.7' },
  },
  {
    id: 'slenderness',
    group: 'buckling',
    inputs: [
      { name: 'L_b', value: '2 m' },
      { name: 'K_b', value: '1' },
      { name: 'I_z', value: '150 cm^4' },
      { name: 'A_z', value: '20 cm^2' },
      { name: 'E_y', value: '200 GPa' },
      { name: 'S_y', value: '250 MPa' },
    ],
    formulas: [
      { name: 'r_g', expr: 'sqrt(I_z / A_z)', unit: 'mm' },
      { name: 'lambda_s', expr: 'K_b * L_b / r_g', unit: '' },
      { name: 'lambda_t', expr: 'sqrt(2 * pi^2 * E_y / S_y)', unit: '' },
    ],
    source: 'Shigley, Mechanical Engineering Design, 11th ed., Sec. 4-12 and 4-13',
    check: { L_b: '900 mm', K_b: '2', I_z: '30 cm^4', A_z: '1200 mm^2', E_y: '70 GPa', S_y: '0.28 GPa' },
  },
  {
    id: 'johnson',
    group: 'buckling',
    inputs: [
      { name: 'A_z', value: '20 cm^2' },
      { name: 'S_y', value: '250 MPa' },
      { name: 'E_y', value: '200 GPa' },
      { name: 'lambda_s', value: '75' },
    ],
    formulas: [
      { name: 'S_cr', expr: 'S_y - (S_y * lambda_s / (2 * pi))^2 / E_y', unit: 'MPa' },
      { name: 'P_J', expr: 'S_cr * A_z', unit: 'N' },
    ],
    source: 'Shigley, Mechanical Engineering Design, 11th ed., Sec. 4-13',
    check: { A_z: '1500 mm^2', S_y: '350 MPa', E_y: '210 GPa', lambda_s: '60' },
  },
  {
    id: 'axialStress',
    group: 'stress',
    inputs: [
      { name: 'F_a', value: '20 kN' },
      { name: 'A_s', value: '400 mm^2' },
    ],
    formulas: [{ name: 'sigma_a', expr: 'F_a / A_s', unit: 'MPa' }],
    source: 'Shigley, Mechanical Engineering Design, 11th ed., Sec. 3-8',
    check: { F_a: '3500 N', A_s: '0.5 cm^2' },
  },
  {
    id: 'bendingStress',
    group: 'stress',
    inputs: [
      { name: 'M_b', value: '5 kN*m' },
      { name: 'c_f', value: '50 mm' },
      { name: 'I_b', value: '400 cm^4' },
    ],
    formulas: [{ name: 'sigma_b', expr: 'M_b * c_f / I_b', unit: 'MPa' }],
    source: 'Shigley, Mechanical Engineering Design, 11th ed., Sec. 3-10',
    check: { M_b: '800 N*m', c_f: '3 cm', I_b: '2e6 mm^4' },
  },
  {
    id: 'transverseShear',
    group: 'stress',
    inputs: [
      { name: 'V_s', value: '10 kN' },
      { name: 'Q_s', value: '60 cm^3' },
      { name: 'I_s', value: '400 cm^4' },
      { name: 'b_s', value: '50 mm' },
    ],
    formulas: [{ name: 'tau_s', expr: 'V_s * Q_s / (I_s * b_s)', unit: 'MPa' }],
    source: 'Shigley, Mechanical Engineering Design, 11th ed., Sec. 3-11',
    check: { V_s: '2500 N', Q_s: '15000 mm^3', I_s: '90 cm^4', b_s: '0.02 m' },
  },
  {
    id: 'torsion',
    group: 'stress',
    inputs: [
      { name: 'T_t', value: '500 N*m' },
      { name: 'd_t', value: '40 mm' },
      { name: 'L_t', value: '1 m' },
      { name: 'G_t', value: '80 GPa' },
    ],
    formulas: [
      { name: 'J_p', expr: 'pi * d_t^4 / 32', unit: 'mm^4' },
      { name: 'tau_t', expr: 'T_t * (d_t / 2) / J_p', unit: 'MPa' },
      { name: 'theta_t', expr: 'T_t * L_t / (G_t * J_p)', unit: '' },
    ],
    source: 'Shigley, Mechanical Engineering Design, 11th ed., Sec. 3-12',
    check: { T_t: '1.2 kN*m', d_t: '0.05 m', L_t: '750 mm', G_t: '27 GPa' },
  },
  {
    id: 'pressureVessel',
    group: 'stress',
    inputs: [
      { name: 'p_v', value: '2 MPa' },
      { name: 'd_v', value: '500 mm' },
      { name: 't_v', value: '5 mm' },
    ],
    formulas: [
      { name: 'sigma_h', expr: 'p_v * d_v / (2 * t_v)', unit: 'MPa' },
      { name: 'sigma_l', expr: 'p_v * d_v / (4 * t_v)', unit: 'MPa' },
    ],
    source: 'Shigley, Mechanical Engineering Design, 11th ed., Sec. 3-14',
    check: { p_v: '10 bar', d_v: '1.2 m', t_v: '8 mm' },
  },
  {
    id: 'principalStresses',
    group: 'stress',
    inputs: [
      { name: 'sigma_x', value: '80 MPa' },
      { name: 'sigma_y', value: '-40 MPa' },
      { name: 'tau_xy', value: '30 MPa' },
    ],
    formulas: [
      { name: 'sigma_1', expr: '(sigma_x + sigma_y) / 2 + sqrt(((sigma_x - sigma_y) / 2)^2 + tau_xy^2)', unit: 'MPa' },
      { name: 'sigma_2', expr: '(sigma_x + sigma_y) / 2 - sqrt(((sigma_x - sigma_y) / 2)^2 + tau_xy^2)', unit: 'MPa' },
      { name: 'tau_max', expr: 'sqrt(((sigma_x - sigma_y) / 2)^2 + tau_xy^2)', unit: 'MPa' },
    ],
    source: 'Shigley, Mechanical Engineering Design, 11th ed., Sec. 3-6',
    check: { sigma_x: '15 MPa', sigma_y: '0.05 GPa', tau_xy: '-20 MPa' },
  },
  {
    id: 'vonMises',
    group: 'stress',
    inputs: [
      { name: 'sigma_x', value: '80 MPa' },
      { name: 'sigma_y', value: '-40 MPa' },
      { name: 'tau_xy', value: '30 MPa' },
    ],
    formulas: [{ name: 'sigma_vm', expr: 'sqrt(sigma_x^2 - sigma_x * sigma_y + sigma_y^2 + 3 * tau_xy^2)', unit: 'MPa' }],
    source: 'Shigley, Mechanical Engineering Design, 11th ed., Sec. 5-5',
    check: { sigma_x: '120 MPa', sigma_y: '35 MPa', tau_xy: '-0.06 GPa' },
  },
  {
    id: 'cantileverEndLoad',
    group: 'beamDeflection',
    inputs: [
      { name: 'F_p', value: '5 kN' },
      { name: 'L_b', value: '3 m' },
      { name: 'E_y', value: '200 GPa' },
      { name: 'I_z', value: '800 cm^4' },
    ],
    formulas: [
      { name: 'M_max', expr: 'F_p * L_b', unit: 'N*m' },
      { name: 'y_max', expr: 'F_p * L_b^3 / (3 * E_y * I_z)', unit: 'mm' },
    ],
    source: "Shigley, Mechanical Engineering Design, 11th ed., Table A-9, case 1",
    check: { F_p: '800 N', L_b: '1200 mm', E_y: '70 GPa', I_z: '45 cm^4' },
  },
  {
    id: 'cantileverUniform',
    group: 'beamDeflection',
    inputs: [
      { name: 'w_u', value: '4 kN/m' },
      { name: 'L_b', value: '3 m' },
      { name: 'E_y', value: '200 GPa' },
      { name: 'I_z', value: '800 cm^4' },
    ],
    formulas: [
      { name: 'M_max', expr: 'w_u * L_b^2 / 2', unit: 'N*m' },
      { name: 'y_max', expr: 'w_u * L_b^4 / (8 * E_y * I_z)', unit: 'mm' },
    ],
    source: "Shigley, Mechanical Engineering Design, 11th ed., Table A-9, case 3",
    check: { w_u: '600 N/m', L_b: '2.5 m', E_y: '110 GPa', I_z: '2e6 mm^4' },
  },
  {
    id: 'simplyCentreLoad',
    group: 'beamDeflection',
    inputs: [
      { name: 'F_p', value: '10 kN' },
      { name: 'L_b', value: '3 m' },
      { name: 'E_y', value: '200 GPa' },
      { name: 'I_z', value: '800 cm^4' },
    ],
    formulas: [
      { name: 'M_max', expr: 'F_p * L_b / 4', unit: 'N*m' },
      { name: 'y_max', expr: 'F_p * L_b^3 / (48 * E_y * I_z)', unit: 'mm' },
    ],
    source: "Shigley, Mechanical Engineering Design, 11th ed., Table A-9, case 5",
    check: { F_p: '2.4 kN', L_b: '5 m', E_y: '12 GPa', I_z: '1.5e8 mm^4' },
  },
  {
    id: 'simplyOffCentreLoad',
    group: 'beamDeflection',
    inputs: [
      { name: 'F_p', value: '10 kN' },
      { name: 'a_p', value: '1 m' },
      { name: 'L_b', value: '3 m' },
      { name: 'E_y', value: '200 GPa' },
      { name: 'I_z', value: '800 cm^4' },
    ],
    formulas: [
      { name: 'M_max', expr: 'F_p * a_p * (L_b - a_p) / L_b', unit: 'N*m' },
      { name: 'y_max', expr: 'F_p * a_p * (L_b^2 - a_p^2)^(3/2) / (9 * sqrt(3) * E_y * I_z * L_b)', unit: 'mm' },
      { name: 'x_max', expr: 'sqrt((L_b^2 - a_p^2) / 3)', unit: 'mm' },
    ],
    source: "Shigley, Mechanical Engineering Design, 11th ed., Table A-9, case 6",
    check: { F_p: '3 kN', a_p: '2 m', L_b: '6 m', E_y: '70 GPa', I_z: '1200 cm^4' },
  },
  {
    id: 'simplyUniform',
    group: 'beamDeflection',
    inputs: [
      { name: 'w_u', value: '4 kN/m' },
      { name: 'L_b', value: '3 m' },
      { name: 'E_y', value: '200 GPa' },
      { name: 'I_z', value: '800 cm^4' },
    ],
    formulas: [
      { name: 'M_max', expr: 'w_u * L_b^2 / 8', unit: 'N*m' },
      { name: 'y_max', expr: '5 * w_u * L_b^4 / (384 * E_y * I_z)', unit: 'mm' },
    ],
    source: "Shigley, Mechanical Engineering Design, 11th ed., Table A-9, case 7",
    check: { w_u: '1.5 kN/m', L_b: '4.5 m', E_y: '11 GPa', I_z: '9e7 mm^4' },
  },
  {
    id: 'fixedUniform',
    group: 'beamDeflection',
    inputs: [
      { name: 'w_u', value: '4 kN/m' },
      { name: 'L_b', value: '3 m' },
      { name: 'E_y', value: '200 GPa' },
      { name: 'I_z', value: '800 cm^4' },
    ],
    formulas: [
      { name: 'M_max', expr: 'w_u * L_b^2 / 12', unit: 'N*m' },
      { name: 'y_max', expr: 'w_u * L_b^4 / (384 * E_y * I_z)', unit: 'mm' },
    ],
    source: "Shigley, Mechanical Engineering Design, 11th ed., Table A-9, case 14",
    check: { w_u: '12 kN/m', L_b: '6 m', E_y: '210 GPa', I_z: '3000 cm^4' },
  },
  {
    id: 'angularVelocity',
    group: 'energyRotation',
    inputs: [
      { name: 'n_s', value: '1500 rpm' },
      { name: 'r_w', value: '200 mm' },
    ],
    formulas: [
      { name: 'omega_s', expr: '2 * pi * n_s', unit: 's^-1', in: '1/s' },
      { name: 'v_r', expr: 'omega_s * r_w', unit: 'm/s' },
    ],
    source: 'Hibbeler, Engineering Mechanics: Dynamics, 14th ed., Sec. 16-3',
    check: { n_s: '50 Hz', r_w: '0.65 m' },
  },
  {
    id: 'powerTorque',
    group: 'energyRotation',
    inputs: [
      { name: 'T_s', value: '200 N*m' },
      { name: 'omega_s', value: '150 / s' },
    ],
    formulas: [{ name: 'P_s', expr: 'T_s * omega_s', unit: 'W' }],
    source: 'Hibbeler, Engineering Mechanics: Dynamics, 14th ed., Sec. 18-4',
    check: { T_s: '0.8 kN*m', omega_s: '400 / s' },
  },
  {
    id: 'torqueForce',
    group: 'energyRotation',
    inputs: [
      { name: 'F_t', value: '250 N' },
      { name: 'r_t', value: '400 mm' },
    ],
    formulas: [{ name: 'T_f', expr: 'F_t * r_t', unit: 'N*m' }],
    source: 'Hibbeler, Engineering Mechanics: Statics, 14th ed., Sec. 4-1',
    check: { F_t: '1.2 kN', r_t: '35 cm' },
  },
  {
    id: 'powerForceSpeed',
    group: 'energyRotation',
    inputs: [
      { name: 'F_d', value: '1.5 kN' },
      { name: 'v_d', value: '2 m/s' },
    ],
    formulas: [{ name: 'P_d', expr: 'F_d * v_d', unit: 'W' }],
    source: 'Hibbeler, Engineering Mechanics: Dynamics, 14th ed., Sec. 14-4',
    check: { F_d: '400 N', v_d: '0.5 m/s' },
  },
  {
    id: 'kineticEnergy',
    group: 'energyRotation',
    inputs: [
      { name: 'm_k', value: '1200 kg' },
      { name: 'v_k', value: '25 m/s' },
    ],
    formulas: [{ name: 'E_k', expr: 'm_k * v_k^2 / 2', unit: 'J' }],
    source: 'Hibbeler, Engineering Mechanics: Dynamics, 14th ed., Sec. 14-1',
    check: { m_k: '0.08 kg', v_k: '120 m/s' },
  },
  {
    id: 'rotationalEnergy',
    group: 'energyRotation',
    inputs: [
      { name: 'm_d', value: '20 kg' },
      { name: 'r_d', value: '250 mm' },
      { name: 'omega_d', value: '100 / s' },
    ],
    formulas: [
      { name: 'I_d', expr: 'm_d * r_d^2 / 2', unit: 'kg*m^2' },
      { name: 'E_r', expr: 'I_d * omega_d^2 / 2', unit: 'J' },
    ],
    source: 'Hibbeler, Engineering Mechanics: Dynamics, 14th ed., Sec. 18-1',
    check: { m_d: '3500 g', r_d: '0.6 m', omega_d: '250 / s' },
  },
  {
    id: 'potentialEnergy',
    group: 'energyRotation',
    inputs: [
      { name: 'm_l', value: '50 kg' },
      { name: 'h_p', value: '10 m' },
    ],
    formulas: [{ name: 'E_p', expr: 'm_l * gravity * h_p', unit: 'J' }],
    source: 'Hibbeler, Engineering Mechanics: Dynamics, 14th ed., Sec. 14-5',
    check: { m_l: '2500 g', h_p: '120 cm' },
  },
  {
    id: 'volumetricFlow',
    group: 'fluidMechanics',
    inputs: [
      { name: 'D_i', value: '80 mm' },
      { name: 'v_m', value: '1.8 m/s' },
    ],
    formulas: [
      { name: 'A_i', expr: 'pi * D_i^2 / 4', unit: 'mm^2' },
      { name: 'Q_v', expr: 'A_i * v_m', unit: 'm^3/s' },
    ],
    source: 'Munson et al., Fundamentals of Fluid Mechanics, 7th ed., Sec. 3.6.2',
    check: { D_i: '0.25 m', v_m: '90 cm/s' },
  },
  {
    id: 'massFlow',
    group: 'fluidMechanics',
    inputs: [
      { name: 'rho_w', value: '1000 kg/m^3' },
      { name: 'Q_v', value: '9 L/s' },
    ],
    formulas: [{ name: 'm_f', expr: 'rho_w * Q_v', unit: 'kg/s' }],
    source: 'Munson et al., Fundamentals of Fluid Mechanics, 7th ed., Sec. 5.1.2',
    check: { rho_w: '1.2 kg/m^3', Q_v: '0.5 m^3/s' },
  },
  {
    id: 'hydrostaticPressure',
    group: 'fluidMechanics',
    inputs: [
      { name: 'rho_w', value: '1000 kg/m^3' },
      { name: 'h_w', value: '5 m' },
    ],
    formulas: [{ name: 'p_h', expr: 'rho_w * gravity * h_w', unit: 'kPa' }],
    source: 'Munson et al., Fundamentals of Fluid Mechanics, 7th ed., Sec. 2.3',
    check: { rho_w: '1025 kg/m^3', h_w: '350 cm' },
  },
  {
    id: 'bernoulli',
    group: 'fluidMechanics',
    inputs: [
      { name: 'p_1', value: '200 kPa' },
      { name: 'v_1', value: '1.5 m/s' },
      { name: 'z_1', value: '0 m' },
      { name: 'v_2', value: '3 m/s' },
      { name: 'z_2', value: '4 m' },
      { name: 'rho_w', value: '1000 kg/m^3' },
    ],
    formulas: [{ name: 'p_2', expr: 'p_1 + rho_w * (v_1^2 - v_2^2) / 2 + rho_w * gravity * (z_1 - z_2)', unit: 'kPa' }],
    source: 'Munson et al., Fundamentals of Fluid Mechanics, 7th ed., Sec. 3.2',
    check: { p_1: '3 bar', v_1: '2 m/s', z_1: '1.5 m', v_2: '0.5 m/s', z_2: '0 m', rho_w: '850 kg/m^3' },
  },
  {
    id: 'reynolds',
    group: 'fluidMechanics',
    inputs: [
      { name: 'rho_w', value: '1000 kg/m^3' },
      { name: 'v_m', value: '1.8 m/s' },
      { name: 'D_i', value: '80 mm' },
      { name: 'mu_w', value: '1.002 mPa*s' },
    ],
    formulas: [{ name: 'Re_d', expr: 'rho_w * v_m * D_i / mu_w', unit: '' }],
    source: 'Munson et al., Fundamentals of Fluid Mechanics, 7th ed., Sec. 8.1.1',
    check: { rho_w: '1.2 kg/m^3', v_m: '15 m/s', D_i: '0.3 m', mu_w: '1.8e-5 Pa*s' },
  },
  {
    id: 'darcyWeisbach',
    group: 'fluidMechanics',
    inputs: [
      { name: 'f_D', value: '0.02' },
      { name: 'L_p', value: '120 m' },
      { name: 'D_i', value: '80 mm' },
      { name: 'v_m', value: '1.8 m/s' },
      { name: 'rho_w', value: '1000 kg/m^3' },
    ],
    formulas: [
      { name: 'h_f', expr: 'f_D * L_p / D_i * v_m^2 / (2 * gravity)', unit: 'm' },
      { name: 'dp_f', expr: 'rho_w * gravity * h_f', unit: 'kPa' },
    ],
    source: 'Munson et al., Fundamentals of Fluid Mechanics, 7th ed., Sec. 8.4',
    check: { f_D: '0.035', L_p: '0.5 km', D_i: '0.15 m', v_m: '120 cm/s', rho_w: '880 kg/m^3' },
  },
  {
    id: 'hydraulicPower',
    group: 'fluidMechanics',
    inputs: [
      { name: 'Q_v', value: '9 L/s' },
      { name: 'dp_p', value: '300 kPa' },
    ],
    formulas: [{ name: 'P_h', expr: 'Q_v * dp_p', unit: 'W' }],
    source: 'Munson et al., Fundamentals of Fluid Mechanics, 7th ed., Sec. 5.3.3',
    check: { Q_v: '0.12 m^3/s', dp_p: '6 bar' },
  },
  {
    id: 'ohmsLaw',
    group: 'electricityMagnetism',
    inputs: [
      { name: 'R_o', value: '47 ohm' },
      { name: 'I_R', value: '250 mA' },
    ],
    formulas: [
      { name: 'U_R', expr: 'R_o * I_R', unit: 'V' },
      { name: 'P_R', expr: 'U_R * I_R', unit: 'W' },
    ],
    source: 'Nilsson & Riedel, Electric Circuits, 11th ed., Sec. 2.2',
    check: { R_o: '2.2 kohm', I_R: '0.004 A' },
  },
  {
    id: 'resistors',
    group: 'electricityMagnetism',
    inputs: [
      { name: 'R_1', value: '100 ohm' },
      { name: 'R_2', value: '220 ohm' },
      { name: 'R_3', value: '470 ohm' },
    ],
    formulas: [
      { name: 'R_s', expr: 'R_1 + R_2 + R_3', unit: 'ohm' },
      { name: 'R_p', expr: '1 / (1 / R_1 + 1 / R_2 + 1 / R_3)', unit: 'ohm' },
    ],
    source: 'Nilsson & Riedel, Electric Circuits, 11th ed., Sec. 3.1 and 3.2',
    check: { R_1: '1 kohm', R_2: '1500 ohm', R_3: '0.01 Mohm' },
  },
  {
    id: 'rcTimeConstant',
    group: 'electricityMagnetism',
    inputs: [
      { name: 'R_c', value: '10 kohm' },
      { name: 'C_c', value: '100 uF' },
    ],
    formulas: [{ name: 'tau_c', expr: 'R_c * C_c', unit: 's' }],
    source: 'Nilsson & Riedel, Electric Circuits, 11th ed., Sec. 7.2',
    check: { R_c: '330 ohm', C_c: '4.7 nF' },
  },
  {
    id: 'storedEnergy',
    group: 'electricityMagnetism',
    inputs: [
      { name: 'C_c', value: '100 uF' },
      { name: 'U_c', value: '400 V' },
      { name: 'L_i', value: '50 mH' },
      { name: 'I_i', value: '10 A' },
    ],
    formulas: [
      { name: 'E_C', expr: 'C_c * U_c^2 / 2', unit: 'J' },
      { name: 'E_L', expr: 'L_i * I_i^2 / 2', unit: 'J' },
    ],
    source: 'Nilsson & Riedel, Electric Circuits, 11th ed., Sec. 6.1 and 6.2',
    check: { C_c: '2200 uF', U_c: '24 V', L_i: '0.3 H', I_i: '1500 mA' },
  },
  {
    id: 'conductorForce',
    group: 'electricityMagnetism',
    inputs: [
      { name: 'B_f', value: '0.8 T' },
      { name: 'I_f', value: '20 A' },
      { name: 'L_f', value: '150 mm' },
      { name: 'theta_f', value: '90 deg' },
    ],
    formulas: [{ name: 'F_B', expr: 'B_f * I_f * L_f * sin(theta_f)', unit: 'N' }],
    source: 'Halliday, Resnick & Walker, Fundamentals of Physics, 10th ed., Sec. 28-6',
    check: { B_f: '1200 mT', I_f: '3 A', L_f: '0.5 m', theta_f: '30 deg' },
  },
  {
    id: 'threePhasePower',
    group: 'electricityMagnetism',
    inputs: [
      { name: 'U_L', value: '400 V' },
      { name: 'I_L', value: '32 A' },
      { name: 'phi_p', value: '30 deg' },
    ],
    formulas: [{ name: 'P_3', expr: 'sqrt(3) * U_L * I_L * cos(phi_p)', unit: 'W' }],
    source: 'Nilsson & Riedel, Electric Circuits, 11th ed., Sec. 11.6',
    check: { U_L: '13.8 kV', I_L: '0.2 kA', phi_p: '18 deg' },
  },
]

/** A math line of an entry's block: an input's or a result's, by its name. */
export interface FormulaLine {
  name: string
  role: 'input' | 'result'
  /** The line's code, with no note: `b_r = 50 mm`, `A_r = b_r * h_r`. */
  code: string
}

/**
 * The math lines of an entry's block, inputs then results, in the entry's
 * order (section 8a, Placing an entry, items 3 and 4), each input with its
 * example value or the one `values` gives it. The same in every language by
 * construction; the insert adds the title, the comment lines and the notes.
 */
export function formulaLines(entry: FormulaEntry, values: Readonly<Record<string, string>> = {}): FormulaLine[] {
  return [
    ...entry.inputs.map(({ name, value }): FormulaLine => ({
      name,
      role: 'input',
      code: `${name} = ${values[name] ?? value}`,
    })),
    ...entry.formulas.map(({ name, expr, in: shown }): FormulaLine => ({
      name,
      role: 'result',
      code: shown === undefined ? `${name} = ${expr}` : `${name} = ${expr} in ${shown}`,
    })),
  ]
}
