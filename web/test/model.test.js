// El estimador del navegador (lib/model.js) recorre el árbol exportado por analysis/pipeline.py.
// Estas pruebas garantizan que da exactamente lo mismo que scikit-learn en TODOS los escenarios de la interfaz.
import { describe, expect, it } from 'vitest'
import { leafOf, predict, predictDay, model, metrics, toNorm } from '../src/lib/model'
import parity from './fixtures/model-parity.json'

describe('estimador', () => {
  it('coincide con scikit-learn en todos los escenarios posibles de la interfaz', () => {
    const { order, values, pred } = parity
    expect(order).toEqual(['hr', 'workingday', 'weathersit', 'tempC', 'yr'])
    let i = 0, mismatches = []
    for (const hr of values.hr) for (const workingday of values.workingday) for (const weathersit of values.weathersit)
      for (const tempC of values.tempC) for (const yr of values.yr) {
        const v = leafOf({ hr, workingday, weathersit, tempC, yr }).v
        if (v !== pred[i]) mismatches.push({ hr, workingday, weathersit, tempC, yr, js: v, sklearn: pred[i] })
        i++
      }
    expect(i).toBe(pred.length)
    expect(mismatches.slice(0, 5)).toEqual([])
  })

  it('el árbol exportado es coherente (índices válidos, hojas con rango)', () => {
    const N = model.nodes.length
    model.nodes.forEach((n) => {
      if (n.f === undefined) {
        expect(n.lo).toBeLessThanOrEqual(n.hi)
        expect(n.n).toBeGreaterThan(0)
      } else {
        expect(n.l).toBeGreaterThan(0); expect(n.l).toBeLessThan(N)
        expect(n.r).toBeGreaterThan(0); expect(n.r).toBeLessThan(N)
        expect(model.features[n.f]).toBeDefined()
      }
    })
  })

  it('las estimaciones nunca son negativas y la curva diaria tiene 24 horas', () => {
    const day = predictDay({ hr: 0, workingday: 1, weathersit: 4, tempC: -8, yr: 0 })
    expect(day).toHaveLength(24)
    day.forEach((v) => expect(v).toBeGreaterThanOrEqual(0))
  })

  it('la temperatura se normaliza con el mismo rango que el dataset', () => {
    expect(toNorm(model.tempRange[0])).toBe(0)
    expect(toNorm(model.tempRange[1])).toBe(1)
  })

  it('el modelo elegido mejora todas las referencias', () => {
    const chosen = metrics.baselines.at(-1).mae
    metrics.baselines.slice(0, -1).forEach((b) => expect(chosen).toBeLessThan(b.mae))
    expect(metrics.mae).toBe(chosen)
  })

  it('el modelo lleva su trazabilidad (dataset y versión)', () => {
    expect(model.meta.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(model.meta.rows).toBe(metrics.split.train + metrics.split.test)
  })

  it('ejemplo del enunciado: las 18:00 superan a las 08:00 en un laborable', () => {
    const base = { workingday: 1, weathersit: 1, tempC: 20, yr: 1 }
    expect(predict({ ...base, hr: 18 }).value).toBeGreaterThan(predict({ ...base, hr: 8 }).value)
  })
})
