// Formato de cifras en español, común a la interfaz, los retos y los informes.
// Los signos se calculan (nunca se escriben a mano) y usan el signo menos tipográfico (−).

/** Espacio de no separación entre cifra y unidad («13 %», «28 °C»), para que no se partan */
export const NB = ' '
export const n0 = (v) => Math.round(v).toLocaleString('es-ES')
const sgn = (v) => (v > 0 ? '+' : v < 0 ? '−' : '')
/** Cifra con su signo: +12 · −5 · 0 */
export const signed = (v) => `${sgn(Math.round(v))}${n0(Math.abs(v))}`
/** Porcentaje sin signo: 12 % */
export const pct = (v) => `${Math.round(Math.abs(v))}${NB}%`
/** Porcentaje con su signo: +12 % · −5 % (se redondea antes, para que signo y cifra coincidan: −0,4 → 0 %) */
export const spct = (v) => { const k = Math.round(v); return `${sgn(k)}${Math.abs(k)}${NB}%` }
