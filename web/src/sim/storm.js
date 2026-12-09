// Simulación 01 · "Tormenta repentina" (Sudden Storm)
// Qué sale de los DATOS y qué es SUPUESTO:
//  · Demanda con sol y con tormenta → estimador (árbol de decisión), mismo escenario y solo cambia el clima.
//  · Quién abandona la bici con lluvia (ocasionales vs abonados) → histórico (trends.stormSim, pipeline.py).
//  · Tarifa, duración media y respuesta al precio → SUPUESTOS DE NEGOCIO (ECON), visibles en la interfaz.
import { predict, predictDay, trends } from '../lib/model'

export const BASE = { hr: 13, workingday: 0, weathersit: 1, tempC: 24, yr: 1 } // sábado, 13:00, sol, 24 °C, 2012
export const STORM = { ...BASE, weathersit: 4 }
export const HIST = trends.stormSim

// Supuestos de negocio (no salen del dataset: el histórico no tiene precios)
export const ECON = {
  perMin: 0.15, // € por minuto que paga un usuario ocasional
  meanMin: 15, // duración media del trayecto (distribución exponencial)
  elasticity: 0.5, // +0,5 % de viajes ocasionales por cada 1 % de rebaja efectiva
  zeroPrice: 1.5, // "efecto precio cero": lo gratis atrae 1,5 veces más que una rebaja equivalente
}
export const FARE = ECON.perMin * ECON.meanMin // ingreso medio por viaje ocasional (2,25 €)

const sun = predict(BASE).value
const storm = predict(STORM).value
export const N = {
  sun, storm, lost: sun - storm,
  dropPct: Math.round(((storm - sun) / sun) * 100),
  revSun: sun * (HIST.casualShareSun / 100) * FARE,
  revStorm: storm * (HIST.casualShareRain / 100) * FARE,
  daySun: predictDay(BASE), dayStorm: predictDay(STORM),
}

export const OPTIONS = [
  { kind: 'discount', title: 'Rebajar el precio', icon: 'tag', xs: [10, 20, 30, 50], def: 20, chip: (x) => `−${x} %`,
    desc: 'Una rebaja temporal para los usuarios que pagan por viaje.' },
  { kind: 'free', title: 'Minutos gratis', icon: 'clock', xs: [5, 10, 15, 30], def: 10, chip: (x) => `${x} min`,
    desc: 'Los primeros minutos de cada viaje no se cobran.' },
  { kind: 'none', title: 'No hacer nada', icon: 'pause', desc: 'Mantener tarifas y esperar a que escampe.' },
]
export const optionLabel = (c) => (c.kind === 'discount' ? `Rebaja del ${c.x} %` : c.kind === 'free' ? `Primeros ${c.x} min gratis` : 'Sin medidas')

/** Consecuencia estimada de una decisión durante la tormenta */
export function outcome(c) {
  const casual = storm * (HIST.casualShareRain / 100)
  const registered = storm - casual
  const priceFactor = c.kind === 'discount' ? 1 - c.x / 100 : c.kind === 'free' ? Math.exp(-c.x / ECON.meanMin) : 1
  const cut = 1 - priceFactor
  const uplift = ECON.elasticity * cut * (c.kind === 'free' ? ECON.zeroPrice : 1)
  // nunca se recupera más de lo que se llevó la tormenta
  const casual2 = Math.min(casual * (1 + uplift), sun - registered)
  const riders = Math.round(registered + casual2)
  const revenue = casual2 * FARE * priceFactor
  const base = { riders: storm, revenue: N.revStorm }
  return {
    choice: c, riders, revenue, priceFactor,
    dRiders: riders - storm,
    dRevPct: Math.round((revenue / base.revenue - 1) * 100),
    recoveredPct: Math.round(((riders - storm) / N.lost) * 100),
    badges: {
      cash: revenue >= base.revenue * 0.9, // "Caja protegida"
      city: riders - storm >= storm * 0.05, // "Ciudad en marcha"
    },
  }
}

export const BADGES = {
  cash: { title: 'Caja protegida', desc: 'Conservas al menos el 90 % de los ingresos de no hacer nada.', pts: 50 },
  city: { title: 'Ciudad en marcha', desc: 'Recuperas al menos un 5 % más de viajes durante la tormenta.', pts: 50 },
}
export const COMPLETE_PTS = 100

export const pctAbs = (v) => Math.round(Math.abs(v))
export const eur = (v) => `${Math.round(v).toLocaleString('es-ES')} €`

// Guion: cada paso define clima, demanda, plano de cámara y cuánto dura su animación antes de poder avanzar
export const STEPS = [
  { id: 'calm', label: 'Calma', weather: 1, demand: 'sun', shot: 'calm', dur: 5.5,
    eyebrow: 'Paso 1 · La calma', title: 'Sábado, 13:00. Santander pedalea',
    text: () => `Sol, 24 °C y fin de semana. Con estas condiciones el estimador prevé ${sun} alquileres por hora: carriles llenos y paseo marítimo animado.` },
  { id: 'storm', label: 'Aviso', weather: 4, demand: 'sun', shot: 'sky', dur: 5,
    eyebrow: 'Paso 2 · El aviso', title: '¡Tormenta repentina!',
    text: () => 'Un frente atlántico entra por la bahía. En pocos minutos el cielo se cierra, cae una tromba de agua y empiezan los relámpagos.' },
  { id: 'shelter', label: 'Refugio', weather: 4, demand: 'storm', shot: 'street', dur: 7,
    eyebrow: 'Paso 3 · Todos a cubierto', title: () => `La demanda cae un ${Math.abs(N.dropPct)} %`,
    text: () => `Los ciclistas dejan la bici y corren a resguardarse; el autobús y el taxi ganan viajes. El estimador pasa de ${sun} a ${storm} alquileres por hora. Según el histórico, los que más abandonan son los ocasionales, que pagan por viaje (−${pctAbs(HIST.casualDrop)} %), frente a los abonados (−${pctAbs(HIST.registeredDrop)} %).` },
  { id: 'decide', label: 'Decisión', weather: 4, demand: 'storm', shot: 'decide', dur: 0,
    eyebrow: 'Paso 4 · Tu decisión', title: '¿Qué haces durante la tormenta?',
    text: () => 'Elige una medida para la próxima hora. No sabrás su efecto hasta que la confirmes.' },
  { id: 'outcome', label: 'Resultado', weather: 4, demand: 'result', shot: 'outcome', dur: 4,
    eyebrow: 'Paso 5 · Consecuencias', title: () => '', text: () => '' },
]
export const stepIndex = (id) => STEPS.findIndex((s) => s.id === id)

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
  const demand = step.demand === 'sun' ? sun : step.demand === 'storm' ? storm : (sim.result?.riders ?? storm)
  const stormy = step.weather === 4
  return {
    params: { ...BASE, weathersit: step.weather },
    demand,
    dismount: true,
    buses: stormy && step.id !== 'storm' ? 8 : 3,
    carBoost: stormy && step.id !== 'storm' ? 1.4 : 1,
    halo: step.id === 'outcome' && sim.result ? (sim.result.choice.kind === 'free' ? '#4ade80' : sim.result.choice.kind === 'discount' ? '#fbbf24' : '#7fd3ff') : '#7fd3ff',
    tags: step.id === 'outcome' && sim.result && sim.result.choice.kind !== 'none' ? sim.result.choice : null,
  }
}

export const SIMULATIONS = [
  { id: 'storm', code: 'Sudden Storm', title: 'Tormenta repentina', icon: 'storm', ready: true,
    desc: 'Un sábado soleado se tuerce de golpe. Mira cómo reacciona la ciudad y decide qué hacer con las tarifas.',
    meta: ['5 pasos', '≈ 3 min', 'Decisión de precios'] },
  { id: 'heat', code: 'Heat Wave', title: 'Ola de calor', icon: 'thermo', ready: false,
    desc: 'Tres días por encima de 35 °C. ¿Cuándo deja de compensar pedalear?',
    meta: ['En desarrollo'] },
]
