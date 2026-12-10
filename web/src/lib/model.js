// Estimador en el navegador: recorre el árbol de decisión exportado por analysis/pipeline.py
import model from '../data/model.json'
import trends from '../data/trends.json'

export { model, trends }
export const metrics = model.metrics
const [TMIN, TMAX] = model.tempRange
export const toNorm = (c) => (c - TMIN) / (TMAX - TMIN)

const FEAT = model.features // ["hr","workingday","weathersit","temp","yr"]

/** Hoja del árbol para un escenario (exportada para la prueba de paridad con scikit-learn) */
export function leafOf(p) {
  const x = { hr: p.hr, workingday: p.workingday, weathersit: p.weathersit, temp: toNorm(p.tempC), yr: p.yr }
  const nodes = model.nodes
  let i = 0
  while (nodes[i].f !== undefined) {
    const n = nodes[i]
    i = x[FEAT[n.f]] <= n.t ? n.l : n.r
  }
  return nodes[i]
}

/** Estimación de alquileres/hora para un escenario */
export function predict(p) {
  const n = leafOf(p)
  return { value: Math.max(0, Math.round(n.v)), lo: Math.round(n.lo), hi: Math.round(n.hi), n: n.n }
}

/** Curva de 24 h del escenario (el resto de parámetros fijos) */
export function predictDay(p) {
  return Array.from({ length: 24 }, (_, hr) => predict({ ...p, hr }).value)
}

/** Nombre de cada variable del modelo en la interfaz */
export const FEATURE_ES = { hr: 'Hora', temp: 'Temperatura', yr: 'Año', workingday: 'Tipo de jornada', weathersit: 'Clima' }

/** Estimación de la referencia y variación del escenario actual frente a ella */
export function vsReference(pred, reference) {
  const ref = predict(reference)
  const delta = pred.value - ref.value
  return { ref, delta, pct: ref.value ? Math.round((delta / ref.value) * 100) : 0 }
}

export const WEATHER = [
  { code: 1, label: 'Despejado', short: 'Sol', icon: 'sun' },
  { code: 2, label: 'Nublado / niebla', short: 'Nubes', icon: 'cloud' },
  { code: 3, label: 'Lluvia ligera', short: 'Lluvia', icon: 'rain' },
  { code: 4, label: 'Tormenta', short: 'Tormenta', icon: 'storm' },
]

export const fmtHour = (h) => `${String(h).padStart(2, '0')}:00`
