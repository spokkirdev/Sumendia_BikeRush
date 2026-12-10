// Los tres informes PDF se generan sin errores con escenarios representativos (también los extremos).
import { describe, expect, it } from 'vitest'
import { cardsReport, islandReport, simReport } from '../src/report/reports'
import { SIMS } from '../src/sim/index'
import { DEFAULT_PARAMS } from '../src/store'

const pages = (r) => r.pdf.getNumberOfPages()
const bytes = (r) => r.pdf.output('arraybuffer').byteLength

describe('informes PDF', () => {
  it('claves de la demanda (fin de las cartas)', () => {
    const r = cardsReport({ hits: 5, total: 7, score: 650 })
    expect(pages(r)).toBeGreaterThanOrEqual(2)
    expect(bytes(r)).toBeGreaterThan(10000)
  })

  it.each([
    ['referencia igual al escenario', DEFAULT_PARAMS, DEFAULT_PARAMS],
    ['solo cambia la hora', { ...DEFAULT_PARAMS, hr: 18 }, { ...DEFAULT_PARAMS, hr: 8 }],
    ['madrugada con tormenta y frío', { hr: 4, workingday: 0, weathersit: 4, tempC: -6, yr: 0 }, DEFAULT_PARAMS],
  ])('escenario de la isla: %s', (_, params, reference) => {
    const r = islandReport({ params, reference, done: {}, score: 0 })
    expect(pages(r)).toBeGreaterThanOrEqual(2)
  })

  it.each(Object.keys(SIMS))('simulación %s con cada tipo de decisión', (id) => {
    for (const c of [{ kind: 'none' }, { kind: 'discount', x: 20 }, { kind: 'free', x: 30 }]) {
      const r = simReport({ id, result: SIMS[id].outcome(c) })
      expect(pages(r)).toBeGreaterThanOrEqual(2)
    }
  })
})
