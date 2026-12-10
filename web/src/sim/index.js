// Registro de simulaciones: cada una es un módulo con la misma forma (STEPS, SHOTS, sceneFor, N, HIST, outcome, OPTIONS, BADGES, UI)
import * as storm from './storm'
import * as heat from './heat'

export const SIMS = { storm, heat }
export const simById = (id) => SIMS[id] || storm

export const SIMULATIONS = [
  { id: 'storm', code: 'Sudden Storm', title: 'Tormenta repentina', icon: 'storm', ready: true,
    desc: 'Un sábado soleado se tuerce de golpe. Mira cómo reacciona la ciudad y decide qué hacer con las tarifas.',
    meta: ['5 pasos', '≈ 3 min', 'Decisión de precios'] },
  { id: 'heat', code: 'Heat Wave', title: 'Ola de calor', icon: 'thermo', ready: true,
    desc: `El termómetro sube a ${heat.HOT_C} °C en pleno día de playa. Mira quién deja la bici y decide qué hacer con las tarifas.`,
    meta: ['5 pasos', '≈ 3 min', 'Decisión de precios'] },
]
