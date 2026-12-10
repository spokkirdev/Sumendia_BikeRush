import { create } from 'zustand'
import { detectTier, initialMode, saveMode } from './lib/quality'
import { trends } from './lib/model'

// cifra derivada del histórico para el texto de la misión «Viaje a 2011»
const DROP_2011 = Math.round((1 - trends.growth.y2011 / trends.growth.y2012) * 100)

export const DEFAULT_PARAMS = { hr: 13, workingday: 1, weathersit: 1, tempC: 20, yr: 1 }

// Misiones encadenadas: guían al jugador para descubrir, una a una, las reacciones de la ciudad.
// check(ctx) recibe { params, pred, reference, chartsOpen }
export const MISSIONS = [
  { id: 'morning', title: 'Arranca la jornada', goal: 'Pon las 08:00 de un día laborable', hint: 'Toca el icono de Hora sobre la Catedral, o usa el menú Parámetros.', marker: 'hr', view: 'centro', pts: 50,
    learn: 'Primer pico del día: la ciudad va a trabajar en bici. Fíjate en cómo se llenan los carriles rojos y en el tráfico de la Calle Burgos.',
    check: ({ params: p }) => p.hr === 8 && p.workingday === 1 },
  { id: 'rush', title: 'Hora punta', goal: 'Supera las 700 bicis/hora', hint: 'Prueba la salida del trabajo (17–18 h), laborable, con sol y unos 25–30 °C.', marker: 'hr', view: 'overview', pts: 75,
    learn: 'Récord. La vuelta a casa es el momento de mayor demanda: más de 230 ciclistas a la vez en la isla.',
    check: ({ pred }) => pred.value > 700 },
  { id: 'compare', title: '08:00 vs 18:00', goal: 'Fija una referencia a las 08:00 y compárala con las 18:00', hint: 'Pon las 08:00, pulsa "Fijar como referencia" en el panel inferior y cambia la hora a 18:00.', marker: 'hr', view: 'overview', pts: 100,
    learn: 'La diferencia la calcula el estimador con el resto de condiciones fijas. Mira la variación en % del panel inferior.',
    check: ({ params: p, reference: r }) => r.hr === 8 && p.hr === 18 && ['workingday', 'weathersit', 'tempC', 'yr'].every((k) => p[k] === r[k]) },
  { id: 'night', title: 'Santander de noche', goal: 'Lleva el reloj a las 22:00 o más tarde', hint: 'Arrastra la hora hacia la noche y mira hacia Cabo Mayor.', marker: 'hr', view: 'faro', pts: 50,
    learn: 'Se encienden ventanas, farolas y el haz del faro, y los coches llevan las luces puestas. La demanda cae en picado.',
    check: ({ params: p }) => p.hr >= 22 || p.hr <= 4 },
  { id: 'calm', title: 'Ciudad dormida', goal: 'Baja de 15 bicis/hora', hint: 'La madrugada (3–5 h) es el valle de la demanda.', marker: 'hr', view: 'overview', pts: 50,
    learn: 'A las 4:00 apenas quedan unos pocos ciclistas: es el mínimo del histórico.',
    check: ({ pred }) => pred.value < 15 },
  { id: 'storm', title: 'Cazatormentas', goal: 'Lanza una tormenta sobre la ciudad', hint: 'Toca el icono de Clima sobre El Sardinero y elige Tormenta.', marker: 'weathersit', view: 'overview', pts: 50,
    learn: 'Relámpagos, lluvia intensa y calles vacías. Con mal tiempo la demanda se desploma.',
    check: ({ params: p }) => p.weathersit === 4 },
  { id: 'summer', title: 'Domingo de playa', goal: 'Festivo, despejado y más de 28 °C', hint: 'Cambia la jornada a Festivo (icono del puerto), el clima a Sol y sube la temperatura en la Magdalena.', marker: 'workingday', view: 'sardinero', pts: 75,
    learn: 'La playa de El Sardinero se llena de sombrillas y salen veleros a la bahía. La curva pasa de dos picos a un pico de ocio a mediodía.',
    check: ({ params: p }) => !p.workingday && p.weathersit === 1 && p.tempC > 28 },
  { id: 'snow', title: 'Ola de frío', goal: 'Haz que nieve: 2 °C o menos y precipitación', hint: 'Baja la temperatura y elige Lluvia o Tormenta.', marker: 'tempC', view: 'centro', pts: 75,
    learn: 'Nieva y los árboles y prados se escarchan. Con frío, la demanda es una fracción de la de verano.',
    check: ({ params: p }) => p.tempC <= 2 && p.weathersit >= 3 },
  { id: 'past', title: 'Viaje a 2011', goal: 'Vuelve al año de lanzamiento del servicio', hint: 'Toca el icono Año sobre las lomas del oeste.', marker: 'yr', view: 'overview', pts: 50,
    learn: `En 2011 había la mitad de estaciones y la demanda media era un ${DROP_2011}\u00a0% menor: el servicio aún se estaba dando a conocer.`,
    check: ({ params: p }) => p.yr === 0 },
  { id: 'charts', title: 'Analista', goal: 'Abre el panel de tendencias', hint: 'Botón Tendencias, abajo a la derecha.', marker: null, view: null, pts: 25,
    learn: 'Ahí tienes las curvas del histórico, la de tu escenario y el error del modelo.',
    check: ({ chartsOpen }) => chartsOpen },
]

export const useStore = create((set, get) => ({
  phase: 'intro', // intro | cards | simpick | sim | island
  clean: typeof location !== 'undefined' && new URLSearchParams(location.search).has('clean'), // capturas sin interfaz
  setPhase: (phase) => set({ phase }),

  // calidad gráfica: qualityMode es la preferencia (auto | high | medium | low); quality, el nivel efectivo
  qualityMode: initialMode(),
  quality: initialMode() === 'auto' ? detectTier() : initialMode(),
  setQualityMode: (mode) => { saveMode(mode); set({ qualityMode: mode, quality: mode === 'auto' ? detectTier() : mode }) },
  degrade: (tier) => set((s) => (s.qualityMode === 'auto' ? { quality: tier } : {})), // solo en automático

  params: { ...DEFAULT_PARAMS },
  reference: { ...DEFAULT_PARAMS },
  setParam: (k, v) => set((s) => ({ params: { ...s.params, [k]: v } })),
  setParams: (p) => set((s) => ({ params: { ...s.params, ...p } })),
  pinReference: () => set((s) => ({ reference: { ...s.params } })),
  resetAll: () => set({ params: { ...DEFAULT_PARAMS }, reference: { ...DEFAULT_PARAMS } }),

  score: 0,
  cardHits: 0,
  addScore: (n) => set((s) => ({ score: s.score + n })),
  setCardResult: (hits) => set({ cardHits: hits }),

  menuOpen: false,
  chartsOpen: false,
  labels: true,
  playing: false,
  activeMarker: null,
  setMenu: (menuOpen) => set({ menuOpen, activeMarker: null }),
  setCharts: (chartsOpen) => set({ chartsOpen }),
  setLabels: (labels) => set({ labels }),
  setPlaying: (playing) => set({ playing }),
  setActiveMarker: (activeMarker) => set({ activeMarker }),

  focus: 'overview',
  setFocus: (focus) => set({ focus }),

  // ---------- modo simulación (guion por pasos; ver src/sim/index.js, storm.js y heat.js)
  sim: null, // { id, step, ready, choice, result, gained }
  simAwards: {}, // premios ya cobrados: { 'storm:complete': true, 'storm:cash': true, ... }
  shake: 0, // marca de tiempo del último temblor de cámara
  strike: 0, // contador: cada incremento lanza un rayo inmediato
  startSim: (id) => set({ phase: 'sim', sim: { id, step: 0, ready: false, choice: null, result: null, gained: 0 }, menuOpen: false, chartsOpen: false, activeMarker: null, playing: false }),
  simReady: () => set((s) => (s.sim && !s.sim.ready ? { sim: { ...s.sim, ready: true } } : {})),
  simGo: (step) => set((s) => ({ sim: { ...s.sim, step, ready: false } })),
  simChoose: (choice) => set((s) => ({ sim: { ...s.sim, choice } })),
  simResolve: (result, awards) => {
    const s = get()
    const fresh = awards.filter((a) => !s.simAwards[`${s.sim.id}:${a.key}`])
    const gained = fresh.reduce((n, a) => n + a.pts, 0)
    const simAwards = { ...s.simAwards }
    fresh.forEach((a) => (simAwards[`${s.sim.id}:${a.key}`] = true))
    set({ sim: { ...s.sim, result, gained, fresh: fresh.map((a) => a.key) }, simAwards, score: s.score + gained })
  },
  exitSim: (phase = 'island') => set({ phase, sim: null }),
  triggerShake: () => set({ shake: performance.now() }),
  triggerStrike: () => set((s) => ({ strike: s.strike + 1 })),

  // ---------- reto de decisión periódico (isla; preguntas en src/quiz/questions.js)
  quizAt: 0, // momento (ms) en que se desbloquea el siguiente reto; 0 = disponible ya
  quizN: 0, // retos respondidos (y posición de la siguiente pregunta)
  quizHits: 0,
  quizLast: null, // { ok, pts } del último reto
  quizOpen: false,
  openQuiz: () => set({ quizOpen: true, menuOpen: false, activeMarker: null }),
  closeQuiz: () => set({ quizOpen: false }),
  answerQuiz: (ok, pts, every) => set((s) => ({
    score: s.score + (ok ? pts : 0), quizN: s.quizN + 1, quizHits: s.quizHits + (ok ? 1 : 0),
    quizAt: Date.now() + every, quizLast: { ok, pts: ok ? pts : 0 },
  })),

  done: {},
  celebrate: null,
  complete: (id) => {
    const s = get()
    if (s.done[id]) return
    const m = MISSIONS.find((x) => x.id === id)
    set({ done: { ...s.done, [id]: true }, score: s.score + m.pts, celebrate: m })
    setTimeout(() => set((st) => (st.celebrate === m ? { celebrate: null } : {})), 6500)
  },
}))

export const level = (score) => {
  const L = [
    [0, 'Becario de movilidad'], [300, 'Analista'], [600, 'Jefe de operaciones'],
    [900, 'Director de movilidad'], [1300, 'CEO de la ciudad'],
  ]
  let cur = L[0], next = null
  for (let i = 0; i < L.length; i++) if (score >= L[i][0]) { cur = L[i]; next = L[i + 1] || null }
  return { name: cur[1], from: cur[0], next: next ? next[0] : null, nextName: next ? next[1] : null }
}

export const currentMission = (done) => MISSIONS.find((m) => !done[m.id]) || null
