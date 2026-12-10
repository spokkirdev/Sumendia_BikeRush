// Simulación 02 · "Ola de calor" (Heat Wave)
// Qué sale de los DATOS y qué es SUPUESTO:
//  · Demanda con 24 °C y con 35 °C → estimador (árbol de decisión), mismo sábado soleado y solo cambia la temperatura.
//  · Quién abandona la bici con calor extremo (ocasionales vs abonados) → histórico (trends.heatSim, pipeline.py).
//  · Tarifa, duración media y respuesta al precio → los mismos SUPUESTOS DE NEGOCIO que la tormenta (ECON en common.js).
import { predict, predictDay, trends } from '../lib/model'
import { makeNumbers, makeOutcome, makeOptions, makeBadges, decisionLook, eur, pctAbs } from './common'

export const BASE = { hr: 13, workingday: 0, weathersit: 1, tempC: 24, yr: 1 } // el mismo sábado de la tormenta
export const HOT_C = 35
export const HEAT = { ...BASE, tempC: HOT_C }
const H = trends.heatSim
export const HIST = { shareRef: H.casualShareMild, shareHit: H.casualShareHot, casualDrop: H.casualDrop, registeredDrop: H.registeredDrop, hot: H.hot, mild: H.mild }

export const N = makeNumbers({
  ref: predict(BASE).value, hit: predict(HEAT).value,
  shareRef: HIST.shareRef, shareHit: HIST.shareHit,
  dayRef: predictDay(BASE), dayHit: predictDay(HEAT),
})
export const outcome = makeOutcome(N, HIST.shareHit)
export const OPTIONS = makeOptions('Mantener tarifas y esperar a que afloje el calor.')
export const BADGES = makeBadges('durante la ola de calor')

// Guion (misma forma que storm.js). temp: temperatura de la escena en ese paso.
export const STEPS = [
  { id: 'calm', kind: 'intro', label: 'Calma', temp: 24, demand: 'ref', shot: 'beach', dur: 5.5,
    eyebrow: 'Paso 1 · Día de playa', title: 'Sábado, 13:00. El Sardinero se llena',
    text: () => `Sol, 24 °C y fin de semana. Sombrillas en la arena y bicis por el paseo: el estimador prevé ${N.ref} alquileres por hora.` },
  { id: 'heat', kind: 'event', label: 'Aviso', temp: HOT_C, demand: 'ref', shot: 'haze', dur: 6,
    eyebrow: 'Paso 2 · El aviso', title: '¡Ola de calor!',
    text: () => `Entra viento sur y en menos de una hora el termómetro sube de 24 a ${HOT_C} °C. El asfalto quema, el aire tiembla sobre la arena y el vapor sube del paseo.` },
  { id: 'shore', kind: 'impact', label: 'A la orilla', temp: HOT_C, demand: 'hit', shot: 'shore', dur: 7,
    eyebrow: 'Paso 3 · Buscando el fresco', title: () => `La demanda cae un ${Math.abs(N.dropPct)} %`,
    text: () => `Pedalear a ${HOT_C} °C agota: muchos ciclistas aparcan la bici y bajan a la orilla a refrescarse. El estimador pasa de ${N.ref} a ${N.hit} alquileres por hora. Según el histórico, con más de ${HIST.hot} °C los que más abandonan son los ocasionales (−${pctAbs(HIST.casualDrop)} %), frente a los abonados (−${pctAbs(HIST.registeredDrop)} %).` },
  { id: 'decide', kind: 'decide', label: 'Decisión', temp: HOT_C, demand: 'hit', shot: 'decide', dur: 0,
    eyebrow: 'Paso 4 · Tu decisión', title: '¿Qué haces durante la ola de calor?',
    text: () => 'Elige una medida para la próxima hora. No sabrás su efecto hasta que la confirmes.' },
  { id: 'outcome', kind: 'outcome', label: 'Resultado', temp: HOT_C, demand: 'result', shot: 'outcome', dur: 4,
    eyebrow: 'Paso 5 · Consecuencias', title: () => '', text: () => '' },
]

// Planos de cámara: todo gira en torno a la playa del Sardinero (costa este) y su paseo
export const SHOTS = {
  // (el objetivo va algo por debajo del suelo para que la playa quede por encima del panel inferior)
  beach: { from: { pos: [95, 95, 70], target: [18, 0, -4] }, pos: [58, 14, 4], target: [38.5, -1.5, -8], smooth: 2.6 },
  haze: { pos: [48, 5.5, -24], target: [37, 1.5, -6], smooth: 1.6, delay: 500 }, // a ras de arena: vapor y calima
  shore: { pos: [51, 11, 1], target: [37, -0.5, -9], smooth: 1.5 }, // paseo y orilla: los ciclistas bajan a la playa
  decide: { pos: [61, 19, 8], target: [39, -3, -7], smooth: 1.6 },
  outcome: { pos: [64, 24, 12], target: [38.5, -3.5, -6], smooth: 1.8 },
}

/** Lo que la escena debe mostrar en cada paso */
export function sceneFor(sim) {
  const step = STEPS[sim.step]
  const demand = step.demand === 'ref' ? N.ref : step.demand === 'hit' ? N.hit : (sim.result?.riders ?? N.hit)
  const after = step.kind !== 'intro' && step.kind !== 'event'
  return {
    params: { ...BASE, tempC: step.temp },
    demand,
    dismount: true,
    refuge: 'coast', // los ciclistas bajan a la orilla
    heatFx: true, // vapor, calima y tono cálido (su intensidad sigue a la temperatura suavizada)
    buses: after ? 5 : 3,
    carBoost: after ? 1.15 : 1,
    pedF: after ? 0.45 : step.kind === 'event' ? 0.75 : 1, // calles vacías a pleno sol
    crowd: step.kind === 'intro' ? null : 1, // la playa se llena
    swimmers: step.kind === 'intro' ? 8 : step.kind === 'event' ? 18 : 46,
    tagsAt: [33, -9], // estaciones del Sardinero
    ...decisionLook(step, sim),
  }
}

export const UI = {
  icon: 'thermo',
  vs: `frente a los 24 °C`,
  start: 'Situación inicial · sábado de playa',
  chip: (step) => ({ icon: 'thermo', value: step.temp, unit: ' °C', hot: step.temp >= 30 }),
  banner: (step) =>
    step.kind === 'event' ? { kind: 'heat', icon: 'thermo', title: 'Alerta por ola de calor', text: `${HOT_C} °C en Santander · evita el sol en las horas centrales` }
    : step.kind === 'impact' ? { kind: 'heat', icon: 'users', title: 'Ciclistas buscando el fresco', text: 'Se cierran alquileres y la orilla se llena' }
    : null,
  effects: (step, sim, at, fx) => {
    if (step.kind === 'event') { at(700, () => fx.flash('heat')); at(3200, () => fx.flash('heat')) }
  },
  // textos del informe PDF (src/report/reports.js)
  report: {
    situation: `El mismo sábado de playa de 2012 (13:00) pasa de 24 a ${HOT_C} °C. Impacto en la demanda, decisión tomada y comparativa de todas las medidas posibles.`,
    ref: 'sábado 13:00, sol y 24 °C', short: 'el calor', event: 'la ola de calor', cause: 'el calor',
    hist: `fines de semana de 11 a 15 h, despejado, más de ${HIST.hot} °C frente a ${HIST.mild[0]}–${HIST.mild[1]} °C`,
    caveat: `**Calor extremo.** Hay pocas horas por encima de 36 °C en el histórico; por eso la simulación usa ${HOT_C} °C, donde el estimador es coherente con la caída observada (−${Math.abs(Math.round(H.totalDrop))} %).`,
  },
  curve: { title: 'El día, con y sin calor', sub: `Estimador · sábado · 24 frente a ${HOT_C} °C`, refName: '24 °C', hitName: `${HOT_C} °C`, hitColor: '#fb923c' },
  who: { sub: `Histórico · fines de semana 11–15 h · despejado · más de ${HIST.hot} °C frente a ${HIST.mild[0]}–${HIST.mild[1]} °C`,
    note: () => `Los ocasionales pagan por viaje y son los que más se retiran: con calor extremo son el ${Math.round(HIST.shareHit)} % de los viajes, frente al ${Math.round(HIST.shareRef)} % con temperatura agradable.` },
  money: { ref: 'Con 24 °C', hit: `Con ${HOT_C} °C` },
  compare: { sub: 'Misma ola de calor, misma hora',
    note: () => `El calor se llevó ${N.lost} alquileres/h. Ninguna tarifa enfría la calle: el precio solo mueve a los ocasionales.` },
  outcome: (r) => {
    const c = r.choice
    if (c.kind === 'none') return { title: 'El calor manda',
      text: `Sin medidas, la demanda se queda en ${N.hit} alquileres/h y los ingresos por viajes ocasionales bajan de ${eur(N.revRef)} a ${eur(N.revHit)} por hora. Conservas el margen, pero la orilla sigue llena y las bicis, en las estaciones. Cuando afloje el calor, la demanda volverá sola.` }
    const lead = c.kind === 'free'
      ? 'Los trayectos cortos hasta la playa salen casi gratis y el paseo vuelve a llenarse de bicis, pero cada viaje corto deja de facturar. '
      : 'Una rebaja no quita el calor: anima a algunos a volver a la bici, pero no a todos. '
    return { title: null,
      text: `${lead}La medida solo mueve a los ocasionales (con calor extremo, el ${Math.round(HIST.shareHit)} % de los viajes). Recuperas ${r.dRiders} de los ${N.lost} alquileres que se llevó el calor (${r.recoveredPct} %) y los ingresos quedan en ${eur(r.revenue)}/h (${r.dRevPct > 0 ? '+' : r.dRevPct < 0 ? '−' : ''}${Math.abs(r.dRevPct)} % frente a no hacer nada).` }
  },
}
