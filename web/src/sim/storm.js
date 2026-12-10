// Simulación 01 · "Tormenta repentina" (Sudden Storm)
// Qué sale de los DATOS y qué es SUPUESTO:
//  · Demanda con sol y con tormenta → estimador (árbol de decisión), mismo escenario y solo cambia el clima.
//  · Quién abandona la bici con lluvia (ocasionales vs abonados) → histórico (trends.stormSim, pipeline.py).
//  · Tarifa, duración media y respuesta al precio → SUPUESTOS DE NEGOCIO (ECON en common.js), visibles en la interfaz.
import { predict, predictDay, trends } from '../lib/model'
import { makeNumbers, makeOutcome, makeOptions, makeBadges, decisionLook, optionLabel, eur, pctAbs } from './common'

export const BASE = { hr: 13, workingday: 0, weathersit: 1, tempC: 24, yr: 1 } // sábado, 13:00, sol, 24 °C, 2012
export const STORM = { ...BASE, weathersit: 4 }
const H = trends.stormSim
// histórico con nombres genéricos (ref = antes del imprevisto, hit = durante)
export const HIST = { shareRef: H.casualShareSun, shareHit: H.casualShareRain, casualDrop: H.casualDrop, registeredDrop: H.registeredDrop }

export const N = makeNumbers({
  ref: predict(BASE).value, hit: predict(STORM).value,
  shareRef: HIST.shareRef, shareHit: HIST.shareHit,
  dayRef: predictDay(BASE), dayHit: predictDay(STORM),
})
export const outcome = makeOutcome(N, HIST.shareHit)
export const OPTIONS = makeOptions('Mantener tarifas y esperar a que escampe.')
export const BADGES = makeBadges('durante la tormenta')

// Guion: cada paso define clima, demanda, plano de cámara y cuánto dura su animación antes de poder avanzar.
// kind: intro · event (el imprevisto) · impact (la demanda cae) · decide · outcome
export const STEPS = [
  { id: 'calm', kind: 'intro', label: 'Calma', weather: 1, demand: 'ref', shot: 'calm', dur: 5.5,
    eyebrow: 'Paso 1 · La calma', title: 'Sábado, 13:00. Santander pedalea',
    text: () => `Sol, 24 °C y fin de semana. Con estas condiciones el estimador prevé ${N.ref} alquileres por hora: carriles llenos y paseo marítimo animado.` },
  { id: 'storm', kind: 'event', label: 'Aviso', weather: 4, demand: 'ref', shot: 'sky', dur: 5,
    eyebrow: 'Paso 2 · El aviso', title: '¡Tormenta repentina!',
    text: () => 'Un frente atlántico entra por la bahía. En pocos minutos el cielo se cierra, cae una tromba de agua y empiezan los relámpagos.' },
  { id: 'shelter', kind: 'impact', label: 'Refugio', weather: 4, demand: 'hit', shot: 'street', dur: 7,
    eyebrow: 'Paso 3 · Todos a cubierto', title: () => `La demanda cae un ${Math.abs(N.dropPct)} %`,
    text: () => `Los ciclistas dejan la bici y corren a resguardarse; el autobús y el taxi ganan viajes. El estimador pasa de ${N.ref} a ${N.hit} alquileres por hora. Según el histórico, los que más abandonan son los ocasionales, que pagan por viaje (−${pctAbs(HIST.casualDrop)} %), frente a los abonados (−${pctAbs(HIST.registeredDrop)} %).` },
  { id: 'decide', kind: 'decide', label: 'Decisión', weather: 4, demand: 'hit', shot: 'decide', dur: 0,
    eyebrow: 'Paso 4 · Tu decisión', title: '¿Qué haces durante la tormenta?',
    text: () => 'Elige una medida para la próxima hora. No sabrás su efecto hasta que la confirmes.' },
  { id: 'outcome', kind: 'outcome', label: 'Resultado', weather: 4, demand: 'result', shot: 'outcome', dur: 4,
    eyebrow: 'Paso 5 · Consecuencias', title: () => '', text: () => '' },
]

// Planos de cámara (posición, objetivo, suavizado en segundos)
export const SHOTS = {
  calm: { from: { pos: [-40, 112, 150], target: [4, 0, 2] }, pos: [-12, 44, 64], target: [3, 0, 0], smooth: 2.6 },
  sky: { pos: [-4, 6, 40], target: [2, 10, 0], smooth: 1.5, delay: 900 }, // nubes arriba, ciudad abajo
  street: { pos: [0, 13, 26], target: [-1, 0, 6], smooth: 1.4 }, // carril de la bahía con edificios detrás
  decide: { pos: [-2, 19, 35], target: [0, 0, 3], smooth: 1.6 },
  outcome: { pos: [-6, 24, 42], target: [0, 0, 0], smooth: 1.8 },
}

/** Lo que la escena debe mostrar en cada paso */
export function sceneFor(sim) {
  const step = STEPS[sim.step]
  const demand = step.demand === 'ref' ? N.ref : step.demand === 'hit' ? N.hit : (sim.result?.riders ?? N.hit)
  const stormy = step.weather === 4
  const after = stormy && step.kind !== 'event'
  return {
    params: { ...BASE, weathersit: step.weather },
    demand,
    dismount: true,
    refuge: 'shelter', // los ciclistas corren a los portales
    buses: after ? 8 : 3,
    carBoost: after ? 1.4 : 1,
    tagsAt: [-2, -2], // estaciones del centro
    ...decisionLook(step, sim),
  }
}

// Textos y efectos propios de esta simulación (SimHud los usa sin saber de qué imprevisto se trata)
export const UI = {
  icon: 'storm',
  vs: 'frente al sol',
  start: 'Situación inicial · sábado soleado',
  banner: (step) =>
    step.kind === 'event' ? { kind: 'alert', icon: 'storm', title: 'Alerta meteorológica', text: 'Tormenta sobre la bahía de Santander' }
    : step.kind === 'impact' ? { kind: 'alert', icon: 'users', title: 'Usuarios buscando refugio', text: 'Se cierran alquileres en toda la isla' }
    : null,
  // guion de efectos: at(ms, fn) programa; fx = { shake, strike, flash }
  effects: (step, sim, at, fx) => {
    if (step.kind === 'event') {
      at(450, () => { fx.shake(); fx.strike(); fx.flash() })
      at(1900, () => fx.strike())
      at(3300, () => { fx.strike(); fx.flash() })
    }
    if (step.kind === 'impact') at(400, () => fx.strike())
    if (step.kind === 'outcome' && sim.result?.choice.kind === 'none') at(900, () => fx.strike())
  },
  // textos del informe PDF (src/report/reports.js)
  report: {
    situation: 'Un sábado soleado de 2012 (13:00, 24 °C) se tuerce de golpe: entra una tormenta sobre la ciudad. Impacto en la demanda, decisión tomada y comparativa de todas las medidas posibles.',
    ref: 'sábado 13:00, sol y 24 °C', short: 'la tormenta', event: 'la tormenta', cause: 'el clima',
    hist: 'fines de semana de 11 a 15 h, lluvia frente a sol',
    caveat: '**Tormenta.** El histórico solo tiene 3 horas de tormenta, así que el estimador la trata como lluvia: la caída real podría ser mayor.',
  },
  curve: { title: 'El día, con y sin tormenta', sub: 'Estimador · sábado, 24 °C', refName: 'Sol', hitName: 'Tormenta', hitColor: '#94a3b8' },
  who: { sub: 'Histórico · fines de semana 11–15 h · lluvia frente a sol',
    note: () => `Los ocasionales pagan por viaje: son el ${Math.round(HIST.shareHit)} % de los viajes con lluvia y los únicos a los que mueve el precio.` },
  money: { ref: 'Con sol', hit: 'Con tormenta' },
  compare: { sub: 'Misma tormenta, misma hora',
    note: () => `La tormenta se llevó ${N.lost} alquileres/h. Ninguna tarifa los devuelve todos: el clima pesa mucho más que el precio.` },
  outcome: (r) => {
    const c = r.choice
    if (c.kind === 'none') return { title: 'La tormenta manda',
      text: `Sin medidas, la demanda se queda en ${N.hit} alquileres/h y los ingresos por viajes ocasionales bajan de ${eur(N.revRef)} a ${eur(N.revHit)} por hora. No sacrificas margen: cuando escampe, la demanda volverá sola.` }
    return { title: null,
      text: `${c.kind === 'free' ? 'Lo gratis atrae más que una rebaja equivalente, pero cada trayecto corto deja de facturar. ' : ''}La medida solo mueve a los ocasionales (con lluvia, el ${Math.round(HIST.shareHit)} % de los viajes). Recuperas ${r.dRiders} de los ${N.lost} alquileres que se llevó la tormenta (${r.recoveredPct} %) y los ingresos quedan en ${eur(r.revenue)}/h (${r.dRevPct > 0 ? '+' : r.dRevPct < 0 ? '−' : ''}${Math.abs(r.dRevPct)} % frente a no hacer nada).` }
  },
}
export { optionLabel }
