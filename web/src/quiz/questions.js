// Retos de decisión periódicos (isla): preguntas de dos cartas, como las del inicio, pero planteadas como decisiones.
// Cada pregunta se construye en el momento con cifras del histórico (trends), del estimador (predict) o de las
// simulaciones (outcome). La carta falsa es un distractor y se revela como tal; ninguna cifra verdadera se escribe a mano.
import { predict, trends, metrics, fmtHour } from '../lib/model'
import { SIMS } from '../sim/index'
import { eur } from '../sim/common'

export const QUIZ_EVERY = 60 * 1000 // tiempo entre retos: 1 min para la demostración (en un uso real, p. ej. 1 día)
export const QUIZ_PTS = 75

const NB = ' '
const n0 = (v) => Math.round(v).toLocaleString('es-ES')
const pct = (v) => `${Math.round(Math.abs(v))}${NB}%`
/** Variación con su signo calculado (−12 % / +5 %), para no escribir el signo a mano */
const spct = (v) => `${Math.round(v) < 0 ? '−' : Math.round(v) > 0 ? '+' : ''}${pct(v)}`
const H = trends.hourly
const argmax = (a, from = 0, to = a.length) => { let b = from; for (let i = from; i < to; i++) if (a[i] > a[b]) b = i; return b }
const argmin = (a, from = 0, to = a.length) => { let b = from; for (let i = from; i < to; i++) if (a[i] < a[b]) b = i; return b }
/** Ordena dos respuestas: la verdadera es la que cumple la condición */
const pair = (aWins, a, b) => (aWins ? { correct: a, wrong: b } : { correct: b, wrong: a })

const QUESTIONS = [
  () => {
    const am = argmax(H.workday, 0, 12), pm = argmax(H.workday, 12)
    const pmWins = H.workday[pm] >= H.workday[am]
    return { id: 'rebalance', icon: 'clock', title: 'Reequilibrio de flota', chart: 'hourly-workday',
      question: 'Un día laborable solo tienes un camión para llenar estaciones antes de un pico. ¿Cuál priorizas?',
      ...pair(pmWins, `La salida del trabajo, a las ${fmtHour(pm)}`, `La entrada al trabajo, a las ${fmtHour(am)}`),
      insight: `A las ${fmtHour(pm)} se alcanzan ${n0(H.workday[pm])} alquileres/h y a las ${fmtHour(am)}, ${n0(H.workday[am])}. Los dos picos importan, pero si solo puedes reforzar uno, ${pmWins ? 'la tarde' : 'la mañana'} mueve más viajes.` }
  },
  () => {
    const lo = argmin(H.workday), mid = argmin(H.workday, 10, 16)
    return { id: 'maintenance', icon: 'refresh', title: 'Ventana de mantenimiento', chart: 'hourly-workday',
      question: 'Tienes que retirar media flota una hora para revisarla un día laborable. ¿Cuándo afecta a menos viajes?',
      correct: `A las ${fmtHour(lo)}, de madrugada`, wrong: `A las ${fmtHour(mid)}, el valle del mediodía`,
      insight: `A las ${fmtHour(lo)} apenas hay ${n0(H.workday[lo])} alquileres/h; el valle del mediodía (${fmtHour(mid)}) todavía tiene ${n0(H.workday[mid])}. La madrugada es la ventana natural para el mantenimiento.` }
  },
  () => {
    const cs = trends.casualShare
    return { id: 'promo', icon: 'tag', title: 'Promoción para ocasionales', chart: 'casual',
      question: 'Marketing quiere una promoción para los usuarios ocasionales, que pagan por viaje. ¿Cuándo la lanzas?',
      ...pair(cs.offday >= cs.workday, 'Los fines de semana y festivos', 'De lunes a viernes'),
      insight: `En festivo, el ${pct(cs.offday)} de los viajes son de ocasionales; en laborable, solo el ${pct(cs.workday)}. Entre semana manda el abonado, que paga cuota fija y no reacciona a un precio por viaje.` }
  },
  () => {
    const base = { hr: 13, workingday: 0, weathersit: 1, tempC: 24, yr: 1 }
    const sun = predict(base).value, rain = predict({ ...base, weathersit: 3 }).value
    const drop = ((rain - sun) / sun) * 100
    const hist = trends.weather.find((w) => w.code === 3)
    return { id: 'rain', icon: 'rain', title: 'Previsión de lluvia', chart: 'weather',
      question: 'La previsión anuncia lluvia ligera para el sábado a las 13:00 (24 °C). ¿Cuánta demanda pierdes frente a un día de sol?',
      correct: `Alrededor de un ${pct(drop)}`, wrong: `Apenas un ${pct(drop / 4)}: la gente ya ha salido de casa`,
      insight: `El estimador pasa de ${n0(sun)} a ${n0(rain)} alquileres/h (${spct(drop)}). En el histórico, la lluvia ligera recorta la demanda media un ${pct(hist.vsClear)}: conviene planificar con la previsión.` }
  },
  () => {
    const T = trends.temperature, warm = T.reduce((a, b) => (b.mean > a.mean ? b : a)), hot = T[T.length - 1]
    return { id: 'summer', icon: 'thermo', title: 'Flota en verano', chart: 'temperature',
      question: 'En verano, ¿con qué temperatura necesitas más bicis en la calle?',
      correct: `Entre ${warm.from} y ${warm.to}${NB}°C`, wrong: `Por encima de ${hot.from}${NB}°C`,
      insight: `Entre ${warm.from} y ${warm.to}${NB}°C se alquilan ${n0(warm.mean)} bicis/h; por encima de ${hot.from}${NB}°C, ${n0(hot.mean)}. Con calor extremo la demanda vuelve a bajar: más calor no siempre es más negocio.` }
  },
  () => {
    const base = { hr: 18, workingday: 1, weathersit: 1, tempC: 20, yr: 1 }
    const b = predict(base).value, rain = predict({ ...base, weathersit: 3 }).value, cold = predict({ ...base, tempC: 10 }).value
    return { id: 'lever', icon: 'gauge', title: '¿Qué pesa más?', chart: null,
      question: 'Un laborable a las 18:00, con sol y 20 °C. ¿Qué te quitaría más viajes?',
      ...pair(rain <= cold, 'Que caiga una lluvia ligera', 'Que la temperatura baje a 10 °C'),
      insight: `Según el estimador, de ${n0(b)} alquileres/h se pasa a ${n0(rain)} con lluvia ligera (${spct(((rain - b) / b) * 100)}) y a ${n0(cold)} con 10${NB}°C (${spct(((cold - b) / b) * 100)}). Antes de decidir, compara las palancas con el mismo escenario de partida.` }
  },
  () => {
    const S = SIMS.storm, none = S.outcome({ kind: 'none' }), free = S.outcome({ kind: 'free', x: 10 })
    return { id: 'storm-cash', icon: 'storm', title: 'Tormenta y caja', chart: null,
      question: 'Tormenta un sábado a mediodía. Tu prioridad es proteger los ingresos. ¿Qué haces?',
      ...pair(none.revenue >= free.revenue, 'Mantener las tarifas y esperar', 'Regalar los primeros 10 minutos'),
      insight: `Sin medidas ingresas ${eur(none.revenue)}/h por viajes ocasionales. Con 10 minutos gratis recuperas ${n0(free.dRiders)} alquileres/h, pero los ingresos bajan a ${eur(free.revenue)}/h. Para la caja, lo mejor es esperar a que escampe (con los supuestos de precio de la simulación).` }
  },
  () => {
    const Hh = SIMS.heat.HIST
    return { id: 'heat-who', icon: 'users', title: 'Ola de calor', chart: null,
      question: `Ola de calor a ${SIMS.heat.HOT_C} °C. ¿Qué clientes abandonan más la bici?`,
      ...pair(Math.abs(Hh.casualDrop) >= Math.abs(Hh.registeredDrop), 'Los ocasionales, que pagan por viaje', 'Los abonados, que pagan cuota fija'),
      insight: `Con más de ${Hh.hot}${NB}°C, los ocasionales caen un ${pct(Hh.casualDrop)} y los abonados, un ${pct(Hh.registeredDrop)} (histórico, fines de semana a mediodía). Una rebaja de precio solo mueve a una parte de la demanda.` }
  },
  () => {
    const mae = Math.round(metrics.mae), d = Math.round(mae / 2)
    return { id: 'error', icon: 'brain', title: 'Fiarse del modelo', chart: 'importance',
      question: `El estimador dice que un cambio de horario subiría la demanda en ${d} alquileres/h. ¿Lo das por seguro?`,
      correct: 'No: es menos que su error medio; conviene confirmarlo', wrong: 'Sí: el modelo ya ha validado esa cifra',
      insight: `Con datos que no vio al entrenar, el estimador se equivoca de media en ±${mae} alquileres/h. Una diferencia de ${d} está dentro de ese margen: es una pista para probar, no una certeza para invertir.` }
  },
  () => {
    const hr = 1
    return { id: 'night', icon: 'bike', title: 'Servicio nocturno', chart: 'hourly-both',
      question: `¿Qué madrugada necesita más bicis disponibles a la ${fmtHour(hr)}?`,
      ...pair(H.offday[hr] >= H.workday[hr], 'La de un festivo', 'La de un día laborable'),
      insight: `A la ${fmtHour(hr)} de un festivo hay ${n0(H.offday[hr])} alquileres/h; en un laborable, ${n0(H.workday[hr])}. El ocio nocturno del fin de semana también mueve bicis.` }
  },
  () => {
    const g = trends.growth
    return { id: 'growth', icon: 'growth', title: 'Planificar el próximo año', chart: 'monthly',
      question: `El servicio creció un ${pct(g.pct)} en un año. ¿Con qué demanda dimensionas las estaciones del año que viene?`,
      correct: 'Con la tendencia de crecimiento', wrong: 'Con la media de este año, por prudencia',
      insight: `La media pasó de ${n0(g.y2011)} a ${n0(g.y2012)} alquileres/h entre 2011 y 2012. Planificar con la media actual se quedaría corto si el crecimiento continúa, sobre todo en las horas punta.` }
  },
]

// orden aleatorio por sesión; al agotarse, vuelve a empezar
const ORDER = QUESTIONS.map((_, i) => i)
for (let i = ORDER.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ORDER[i], ORDER[j]] = [ORDER[j], ORDER[i]] } // Fisher-Yates
export const QUIZ_COUNT = QUESTIONS.length
export const quizQuestion = (n) => QUESTIONS[ORDER[n % ORDER.length]]()
