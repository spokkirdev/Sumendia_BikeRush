// Contenido calculado: simulaciones, misiones (con cifras escritas a mano) y retos de decisión.
// Si se reentrena el modelo o cambian los supuestos de negocio, estas pruebas avisan de los textos que quedan desfasados.
import { describe, expect, it } from 'vitest'
import { predict, trends } from '../src/lib/model'
import { SIMS, SIMULATIONS } from '../src/sim/index'
import { MISSIONS, DEFAULT_PARAMS, level } from '../src/store'
import { QUIZ_COUNT, quizQuestion } from '../src/quiz/questions'

const UI_SCENARIOS = []
for (let hr = 0; hr < 24; hr++) for (const workingday of [0, 1]) for (const weathersit of [1, 2, 3, 4])
  for (let tempC = -6; tempC <= 38; tempC++) for (const yr of [0, 1]) UI_SCENARIOS.push({ hr, workingday, weathersit, tempC, yr })
const maxDemand = Math.max(...UI_SCENARIOS.map((p) => predict(p).value))
const minDemand = Math.min(...UI_SCENARIOS.map((p) => predict(p).value))

// todas las opciones que ofrece el panel de decisión
const allChoices = (S) => [{ kind: 'none' }, ...S.OPTIONS.filter((o) => o.xs).flatMap((o) => o.xs.map((x) => ({ kind: o.kind, x })))]
// texto sin restos de una plantilla mal rellenada
const clean = (s) => expect(String(s)).not.toMatch(/undefined|NaN|null|Infinity|\[object/)

describe.each(Object.keys(SIMS))('simulación %s', (id) => {
  const S = SIMS[id], N = S.N

  it('está registrada en el selector', () => expect(SIMULATIONS.some((s) => s.id === id)).toBe(true))

  it('el imprevisto reduce la demanda y los ingresos', () => {
    expect(N.hit).toBeLessThan(N.ref)
    expect(N.revHit).toBeLessThan(N.revRef)
    expect(N.dayRef).toHaveLength(24)
  })

  it('ninguna medida recupera más de lo perdido ni empeora la demanda', () => {
    allChoices(S).forEach((c) => {
      const o = S.outcome(c)
      expect(o.riders).toBeGreaterThanOrEqual(N.hit)
      expect(o.riders).toBeLessThanOrEqual(N.ref)
      expect(o.revenue).toBeGreaterThan(0)
    })
  })

  it('el dilema es intencionado: ninguna opción consigue las dos insignias', () => {
    allChoices(S).forEach((c) => {
      const b = S.outcome(c).badges
      expect(b.cash && b.city).toBe(false)
    })
  })

  it('el guion está completo y cada paso tiene su plano de cámara', () => {
    const kinds = S.STEPS.map((s) => s.kind)
    expect(kinds).toEqual(['intro', 'event', 'impact', 'decide', 'outcome'])
    S.STEPS.forEach((s) => expect(S.SHOTS[s.shot]).toBeDefined())
  })

  it('los textos se rellenan sin huecos en cada paso y con cada decisión', () => {
    S.STEPS.forEach((step, i) => {
      ;[step.title, step.text].forEach((t) => clean(typeof t === 'function' ? t() : t))
      const scene = S.sceneFor({ id, step: i, result: S.outcome({ kind: 'free', x: 10 }) })
      expect(scene.demand).toBeGreaterThan(0)
    })
    allChoices(S).forEach((c) => { const r = S.outcome(c), t = S.UI.outcome(r); clean(t.text); clean(t.title ?? '') })
    clean(S.UI.who.note()); clean(S.UI.compare.note())
  })
})

describe('cifras documentadas de las simulaciones (CLAUDE.local.md §6)', () => {
  it('tormenta: 612 → 335 alquileres/h', () => { expect(SIMS.storm.N.ref).toBe(612); expect(SIMS.storm.N.hit).toBe(335) })
  it('ola de calor: 612 → 479 alquileres/h', () => { expect(SIMS.heat.N.ref).toBe(612); expect(SIMS.heat.N.hit).toBe(479) })
})

describe('misiones', () => {
  it('ninguna se cumple sola con el escenario inicial', () => {
    const ctx = { params: DEFAULT_PARAMS, pred: predict(DEFAULT_PARAMS), reference: DEFAULT_PARAMS, chartsOpen: false }
    MISSIONS.forEach((m) => expect([m.id, m.check(ctx)]).toEqual([m.id, false]))
  })

  it('ids únicos y campos obligatorios', () => {
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length)
    MISSIONS.forEach((m) => ['title', 'goal', 'hint', 'learn'].forEach((k) => expect(m[k]).toBeTruthy()))
  })

  // cifras escritas a mano en los textos de store.js: si cambia el modelo, hay que revisarlas
  it('«Hora punta»: superar 700 bicis/h es posible y eso son más de 230 ciclistas', () => {
    expect(maxDemand).toBeGreaterThan(700)
    expect(Math.round(701 / 3)).toBeGreaterThan(230)
  })
  it('«Ciudad dormida»: bajar de 15 bicis/h es posible', () => expect(minDemand).toBeLessThan(15))
  it('«Viaje a 2011»: el porcentaje sale del histórico', () => {
    const g = trends.growth, pct = Math.round((1 - g.y2011 / g.y2012) * 100)
    expect(MISSIONS.find((m) => m.id === 'past').learn).toContain(`${pct}\u00a0% menor`)
  })
})

describe('niveles', () => {
  it('suben con la puntuación', () => {
    expect(level(0).name).toBe('Becario de movilidad')
    expect(level(5000).next).toBeNull()
  })
})

describe('retos de decisión', () => {
  const qs = Array.from({ length: QUIZ_COUNT }, (_, n) => quizQuestion(n))

  it('cada pregunta sale una vez antes de repetirse', () => {
    expect(new Set(qs.map((q) => q.id)).size).toBe(QUIZ_COUNT)
  })

  it.each(qs.map((q) => [q.id, q]))('%s: dos respuestas distintas y textos completos', (_, q) => {
    expect(q.correct).not.toBe(q.wrong)
    ;[q.title, q.question, q.correct, q.wrong, q.insight].forEach(clean)
  })
})
