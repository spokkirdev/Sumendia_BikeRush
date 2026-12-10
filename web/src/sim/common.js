// Piezas comunes a todas las simulaciones: supuestos de negocio, opciones de decisión y cálculo de consecuencias.
// Cada simulación (storm.js, heat.js) aporta su escenario (N, HIST), su guion (STEPS, SHOTS, sceneFor) y sus textos (UI).

// Supuestos de negocio (no salen del dataset: el histórico no tiene precios). Son los mismos en toda la ciudad.
export const ECON = {
  perMin: 0.15, // € por minuto que paga un usuario ocasional
  meanMin: 15, // duración media del trayecto (distribución exponencial)
  elasticity: 0.5, // +0,5 % de viajes ocasionales por cada 1 % de rebaja efectiva
  zeroPrice: 1.5, // "efecto precio cero": lo gratis atrae 1,5 veces más que una rebaja equivalente
}
export const FARE = ECON.perMin * ECON.meanMin // ingreso medio por viaje ocasional (2,25 €)
export const COMPLETE_PTS = 100

export const pctAbs = (v) => Math.round(Math.abs(v))
export { signed } from '../lib/format'
export const eur = (v) => `${Math.round(v).toLocaleString('es-ES')} €`
export const optionLabel = (c) => (c.kind === 'discount' ? `Rebaja del ${c.x} %` : c.kind === 'free' ? `Primeros ${c.x} min gratis` : 'Sin medidas')

/** Las tres medidas posibles; solo cambia la descripción de "no hacer nada" según la situación */
export const makeOptions = (noneDesc) => [
  { kind: 'discount', title: 'Rebajar el precio', icon: 'tag', xs: [10, 20, 30, 50], def: 20, chip: (x) => `−${x} %`,
    desc: 'Una rebaja temporal para los usuarios que pagan por viaje.' },
  { kind: 'free', title: 'Minutos gratis', icon: 'clock', xs: [5, 10, 15, 30], def: 10, chip: (x) => `${x} min`,
    desc: 'Los primeros minutos de cada viaje no se cobran.' },
  { kind: 'none', title: 'No hacer nada', icon: 'pause', desc: noneDesc },
]

/**
 * Escenario numérico de una simulación.
 * ref/hit: demanda del estimador antes y durante el imprevisto. shareRef/shareHit: % de viajes ocasionales (histórico).
 */
export function makeNumbers({ ref, hit, shareRef, shareHit, dayRef, dayHit }) {
  return {
    ref, hit, lost: ref - hit,
    dropPct: Math.round(((hit - ref) / ref) * 100),
    revRef: ref * (shareRef / 100) * FARE,
    revHit: hit * (shareHit / 100) * FARE,
    dayRef, dayHit,
  }
}

/**
 * Consecuencia estimada de una decisión.
 * Solo los ocasionales responden al precio (los abonados pagan cuota fija) y nunca se recupera más de lo perdido.
 */
export function makeOutcome(N, shareHit) {
  return (c) => {
    const casual = N.hit * (shareHit / 100)
    const registered = N.hit - casual
    const priceFactor = c.kind === 'discount' ? 1 - c.x / 100 : c.kind === 'free' ? Math.exp(-c.x / ECON.meanMin) : 1
    const cut = 1 - priceFactor
    const uplift = ECON.elasticity * cut * (c.kind === 'free' ? ECON.zeroPrice : 1)
    const casual2 = Math.min(casual * (1 + uplift), N.ref - registered)
    const riders = Math.round(registered + casual2)
    const revenue = casual2 * FARE * priceFactor
    return {
      choice: c, riders, revenue, priceFactor,
      dRiders: riders - N.hit,
      dRevPct: Math.round((revenue / N.revHit - 1) * 100),
      recoveredPct: Math.round(((riders - N.hit) / N.lost) * 100),
      badges: {
        cash: revenue >= N.revHit * 0.9, // "Caja protegida"
        city: riders - N.hit >= N.hit * 0.05, // "Ciudad en marcha"
      },
    }
  }
}

/** Insignias: mismas reglas en todas las simulaciones; el texto nombra el imprevisto */
export const makeBadges = (during) => ({
  cash: { title: 'Caja protegida', desc: 'Conservas al menos el 90 % de los ingresos de no hacer nada.', pts: 50 },
  city: { title: 'Ciudad en marcha', desc: `Recuperas al menos un 5 % más de viajes ${during}.`, pts: 50 },
})

/** Demanda que muestra la escena en un paso: antes del imprevisto, durante o tras la decisión */
export const demandOf = (N, step, sim) => (step.demand === 'ref' ? N.ref : step.demand === 'hit' ? N.hit : (sim.result?.riders ?? N.hit))

/** Color del halo de los ciclistas y etiquetas de las estaciones según la medida aplicada */
export function decisionLook(step, sim) {
  const r = step.kind === 'outcome' ? sim.result : null
  return {
    halo: r ? (r.choice.kind === 'free' ? '#4ade80' : r.choice.kind === 'discount' ? '#fbbf24' : '#7fd3ff') : '#7fd3ff',
    tags: r && r.choice.kind !== 'none' ? r.choice : null,
  }
}
