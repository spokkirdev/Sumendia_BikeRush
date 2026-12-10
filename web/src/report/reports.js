// Contenido de los informes PDF. Toda cifra sale del histórico (trends.json), del estimador (predict) o de los
// supuestos de negocio declarados (ECON). Los textos de cada simulación están en su UI.report (storm.js, heat.js).
import { Report, COL, mix } from './pdf'
import { predict, predictDay, trends, metrics, WEATHER, fmtHour } from '../lib/model'
import { MISSIONS, level } from '../store'
import { SIMS, SIMULATIONS } from '../sim/index'
import { ECON, FARE, optionLabel } from '../sim/common'

const NB = ' '
const n0 = (v) => Math.round(v).toLocaleString('es-ES')
const dec = (v) => v.toLocaleString('es-ES', { maximumFractionDigits: 2 })
const sgn = (v) => (v > 0 ? '+' : v < 0 ? '−' : '')
const pc = (v) => `${sgn(Math.round(v))}${Math.abs(Math.round(v))}${NB}%`
const sg = (v) => `${sgn(Math.round(v))}${n0(Math.abs(v))}`
const eu = (v) => `${n0(v)}${NB}€`
const deg = (v) => `${v}${NB}°C`
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const sum = (a) => a.reduce((s, v) => s + v, 0)
const argmax = (a) => a.indexOf(Math.max(...a))
const argmin = (a) => a.indexOf(Math.min(...a))
const best = (arr, f) => arr.reduce((b, o) => (f(o) > f(b) ? o : b), arr[0])
const fdate = (s) => new Date(`${s}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
const stamp = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const WX = (code) => WEATHER[code - 1].label.toLowerCase()
const describe = (p) => `${fmtHour(p.hr)} · ${p.workingday ? 'laborable' : 'festivo'} · ${WX(p.weathersit)} · ${deg(p.tempC)} · ${p.yr ? 2012 : 2011}`

const MAE = Math.round(metrics.mae)
const FOOT = `Datos: UCI Bike Sharing Dataset (Washington D.C., 2011–2012, CC BY 4.0) · Estimador: árbol de decisión, error medio ±${MAE} alquileres/h`
const baseline = (name) => metrics.baselines.find((b) => b.name === name)?.mae

/** Sección final común: de dónde salen las cifras y cuánto fiarse de ellas */
function method(r, extra = []) {
  const s = metrics.split
  r.section('Cómo leer estas cifras', 'Método y límites')
  r.bullets([
    `**Datos.** ${n0(trends.overall.rows)} horas de alquileres de un servicio de bicicleta compartida de Washington D.C., del ${fdate(trends.overall.from)} al ${fdate(trends.overall.to)}. Santander es la ambientación visual: las cifras describen un servicio real comparable, no el de Santander.`,
    `**Estimador.** Árbol de decisión que usa la hora, el tipo de jornada, el clima, la temperatura y el año. Se validó con el último 20${NB}% del histórico, que no vio al entrenar (${n0(s.test)} horas, del ${fdate(s.testFrom)} al ${fdate(s.testTo)}): se equivoca de media en ±${MAE} alquileres/h (el ${Math.round(metrics.maeRel)}${NB}% de la demanda media), frente a ±${n0(baseline('Media global'))} si se usara siempre la media y ±${n0(baseline('Media por hora × tipo de día'))} con una media por hora y tipo de día.`,
    `**Rango probable.** Intervalo en el que cayó la mitad central (del 25 al 75${NB}%) de las horas históricas con condiciones parecidas.`,
    `**Diferencias pequeñas.** Una variación menor que el error medio (±${MAE} alquileres/h) es orientativa: conviene confirmarla antes de decidir con ella.`,
    ...extra,
  ], { size: 8.4, color: COL.muted, mark: COL.gray })
}

// ================================================================ 1 · Juego de cartas
export function cardsReport({ hits, total, score }) {
  const h = trends.hourly
  const pW = argmax(h.workday), pO = argmax(h.offday)
  const pAm = argmax(h.workday.slice(0, 12))
  const rain = trends.weather.find((w) => w.code === 3), storm = trends.weather.find((w) => w.code === 4)
  const cold = trends.temperature[0], warm = best(trends.temperature, (t) => t.mean)
  const imp = Object.fromEntries(metrics.importance.map((d) => [d.feature, d.value]))
  const r = new Report({
    title: 'Claves de la demanda de bicicleta compartida',
    subtitle: 'Siete patrones del histórico que conviene tener presentes antes de decidir sobre flota, tarifas y servicio.',
    tag: 'Informe de exploración', file: `bike-rush-claves-demanda-${stamp()}.pdf`,
  })
  r.kpis([
    { label: 'Demanda media', value: `${n0(trends.overall.mean)}/h`, sub: `alquileres por hora; récord de ${n0(trends.overall.max)}` },
    { label: 'Hora punta', value: fmtHour(h.hours[pW]), sub: `${n0(h.workday[pW])} alquileres/h en día laborable`, color: COL.orange },
    { label: 'Crecimiento anual', value: pc(trends.growth.pct), sub: `de ${n0(trends.growth.y2011)} a ${n0(trends.growth.y2012)} alquileres/h entre 2011 y 2012`, color: COL.green },
    { label: 'Fiabilidad', value: `±${MAE}/h`, sub: 'error medio del estimador con datos que no vio al entrenar', color: COL.teal },
  ])

  r.section('Resumen ejecutivo', 'Lo que dicen los datos')
  r.bullets(trends.cards.map((c) => `**${c.title}${/[?!]$/.test(c.title) ? '' : '.'}** ${c.insight}`))

  r.section('Qué significa para el negocio', 'Implicaciones')
  r.bullets([
    `**Flota y reequilibrio.** En laborable hay dos picos: a las ${fmtHour(pAm)} (${n0(h.workday[pAm])}/h) y a las ${fmtHour(pW)} (${n0(h.workday[pW])}/h). Las estaciones de origen deben estar llenas antes de cada pico y las de destino, con huecos libres. En festivo basta con preparar el mediodía (máximo a las ${fmtHour(pO)}, ${n0(h.offday[pO])}/h).`,
    `**Clima.** La lluvia ligera recorta la demanda un ${Math.round(Math.abs(rain.vsClear))} % frente a un día despejado${storm ? ` (con tormenta, un ${Math.round(Math.abs(storm.vsClear))} %, aunque solo hay ${storm.n} horas registradas)` : ''}. Los días de lluvia, cuando sobran bicis, son los mejores para mantenimiento y redistribución.`,
    `**Temporada.** Entre ${warm.from} y ${deg(warm.to)} se alquilan ${Math.round(warm.mean / cold.mean)} veces más bicis que entre ${cold.from} y ${deg(cold.to)} (${n0(warm.mean)} frente a ${n0(cold.mean)}/h). Las revisiones grandes encajan en invierno; la capacidad máxima, en los meses templados.`,
    `**Clientes y tarifas.** En festivo, el ${Math.round(trends.casualShare.offday)}${NB}% de los viajes son de usuarios ocasionales, que pagan por viaje; en laborable, solo el ${Math.round(trends.casualShare.workday)}${NB}%. Las promociones por viaje tienen sentido el fin de semana; entre semana manda el abono.`,
    `**Capacidad.** La demanda creció un ${Math.round(trends.growth.pct)} % en un año: hay que dimensionar estaciones y flota para la demanda que viene, no para la de hoy.`,
    `**Previsión.** La hora del día explica el ${Math.round(imp.hr)}${NB}% de lo que predice el estimador y la temperatura, el ${Math.round(imp.temp)}${NB}%. Son las dos variables que hay que vigilar para anticipar la demanda.`,
  ], { mark: COL.orange })

  r.section('Los patrones, en gráficas', 'Histórico 2011–2012')
  const M = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
  r.figures([
    { title: 'La curva del día', sub: 'Alquileres medios por hora, laborable frente a festivo',
      draw: r.lineChart({ labels: h.hours, fmtX: (l) => `${l}h`, series: [{ name: 'Laborable', color: COL.blue, values: h.workday, area: true }, { name: 'Festivo', color: COL.orange, values: h.offday }] }) },
    { title: 'El clima', sub: 'Alquileres medios por hora según el tiempo',
      draw: r.barChart({ items: trends.weather.filter((w) => w.n > 10).map((w) => ({ label: w.label, value: w.mean, color: w.code === 1 ? COL.blue : w.code === 3 ? COL.orange : COL.gray })) }) },
  ])
  r.figures([
    { title: 'La temperatura', sub: 'Alquileres medios por hora en tramos de 4 °C (desde la temperatura indicada)',
      draw: r.barChart({ items: trends.temperature.map((t) => ({ label: `${t.from}°`, value: t.mean, color: t === warm ? COL.orange : mix(COL.orange, '#ffffff', 0.35) })) }) },
    { title: 'El crecimiento', sub: 'Alquileres medios por hora en cada mes',
      draw: r.lineChart({ labels: trends.monthly.months, every: 1, fmtX: (m) => M[m - 1], series: [{ name: '2011', color: COL.gray, values: trends.monthly.y2011 }, { name: '2012', color: COL.green, values: trends.monthly.y2012, area: true }] }) },
  ])
  const FEAT = { hr: 'Hora', temp: 'Temperatura', yr: 'Año', workingday: 'Jornada', weathersit: 'Clima' }
  r.figures([
    { title: 'Quién pedalea', sub: '% de viajes de usuarios ocasionales (pagan por viaje)',
      draw: r.hbars({ max: 100, labelW: 24, items: [{ label: 'Festivo', value: trends.casualShare.offday, color: COL.orange, valueLabel: `${Math.round(trends.casualShare.offday)}${NB}%` }, { label: 'Laborable', value: trends.casualShare.workday, color: COL.blue, valueLabel: `${Math.round(trends.casualShare.workday)}${NB}%` }] }) },
    { title: 'Lo que más pesa en la previsión', sub: 'Importancia de cada variable en el estimador',
      draw: r.hbars({ max: 100, labelW: 24, items: metrics.importance.map((d) => ({ label: FEAT[d.feature], value: d.value, color: COL.teal, valueLabel: `${Math.round(d.value)}${NB}%` })) }) },
  ], 38)

  if (total) r.para(`**Tu resultado en la exploración:** ${hits} de ${total} patrones acertados · ${n0(score)} puntos.`, { size: 8.4, color: COL.muted })
  method(r)
  r.finish(FOOT)
  return r
}

// ================================================================ 2 · Isla (escenario libre)
export function islandReport({ params: p, reference, done, score }) {
  const cur = predict(p), ref = predict(reference)
  const same = ['hr', 'workingday', 'weathersit', 'tempC', 'yr'].every((k) => p[k] === reference[k])
  const day = predictDay(p), dayRef = predictDay(reference)
  const pk = argmax(day), lo = argmin(day)
  const delta = cur.value - ref.value, dPct = ref.value ? (delta / ref.value) * 100 : 0

  // sensibilidad: cambia un solo factor y deja el resto como en el escenario actual
  const v = (k, val) => predict({ ...p, [k]: val }).value
  const temps = [...new Set([0, 5, 10, 15, 20, 25, 30, 35, p.tempC])].sort((a, b) => a - b)
  const F = [
    { key: 'hr', name: 'la hora', label: 'Hora', note: 'a lo largo del día', vars: day.map((value, hr) => ({ value, lab: fmtHour(hr), cur: hr === p.hr })) },
    { key: 'tempC', name: 'la temperatura', label: 'Temperatura', note: 'de 0 a 35 °C', vars: temps.map((t) => ({ value: v('tempC', t), lab: deg(t), phrase: `con ${deg(t)}`, cur: t === p.tempC })) },
    { key: 'weathersit', name: 'el clima', label: 'Clima', note: 'de despejado a tormenta', vars: WEATHER.map((w) => ({ value: v('weathersit', w.code), lab: w.label, phrase: `con clima ${w.label.toLowerCase()}`, cur: w.code === p.weathersit })) },
    { key: 'workingday', name: 'el tipo de jornada', label: 'Jornada', note: 'laborable o festivo', vars: [1, 0].map((d) => ({ value: v('workingday', d), lab: d ? 'Laborable' : 'Festivo', phrase: d ? 'en día laborable' : 'en festivo', cur: d === p.workingday })) },
    { key: 'yr', name: 'el año', label: 'Año', note: 'madurez del servicio', vars: [0, 1].map((y) => ({ value: v('yr', y), lab: y ? '2012' : '2011', cur: y === p.yr })) },
  ].map((f) => {
    const mn = f.vars.reduce((a, b) => (b.value < a.value ? b : a)), mx = f.vars.reduce((a, b) => (b.value > a.value ? b : a))
    return { ...f, min: mn.value, max: mx.value, minLab: mn.lab, maxLab: mx.lab, spread: mx.value - mn.value }
  })
  const ranked = [...F].sort((a, b) => b.spread - a.spread)
  const levers = F.filter((f) => f.key !== 'hr' && f.key !== 'yr').flatMap((f) => f.vars.filter((x) => !x.cur).map((x) => ({ ...x, f })))
  const up = best(levers, (x) => x.value), down = best(levers, (x) => -x.value)

  const r = new Report({
    title: 'Informe de escenario',
    subtitle: `${cap(describe(p))}. Estimación de demanda, comparación con la referencia y análisis de sensibilidad.`,
    tag: 'Sala de mando · isla', file: `bike-rush-escenario-${stamp()}.pdf`,
  })
  r.kpis([
    { label: 'Demanda estimada', value: `${n0(cur.value)}/h`, sub: `rango probable ${n0(cur.lo)}–${n0(cur.hi)} alquileres/h` },
    { label: 'Referencia', value: `${n0(ref.value)}/h`, sub: same ? 'igual que el escenario actual' : describe(reference), color: COL.orange },
    { label: 'Variación', value: same ? '—' : pc(dPct), sub: same ? 'fija otra referencia para comparar' : `${sg(delta)} alquileres/h frente a la referencia`, color: delta > 0 ? COL.green : delta < 0 ? COL.red : COL.ink },
    { label: 'Día completo', value: n0(sum(day)), sub: 'alquileres en 24 h con estas condiciones', color: COL.teal },
  ])

  r.section('Resumen ejecutivo', 'Lo esencial')
  const bl = [`**Estimación.** Con ${describe(p)}, el estimador prevé **${n0(cur.value)} alquileres/h** (rango probable ${n0(cur.lo)}–${n0(cur.hi)}).`]
  if (same) bl.push('**Comparación.** La referencia coincide con el escenario actual. En la isla, pulsa «Fijar como referencia», cambia una condición y vuelve a descargar el informe para ver la diferencia.')
  else bl.push(`**Frente a la referencia** (${describe(reference)}: ${n0(ref.value)}/h), la demanda ${delta >= 0 ? 'sube' : 'baja'} **${pc(dPct)}** (${sg(delta)} alquileres/h).${Math.abs(delta) < MAE ? ` La diferencia es menor que el error medio del modelo (±${MAE}): tómala como orientativa.` : ''}`)
  bl.push(`**El día.** Con estas condiciones, la demanda máxima llega a las ${fmtHour(pk)} (${n0(day[pk])}/h) y la mínima, a las ${fmtHour(lo)} (${n0(day[lo])}/h).`)
  if (!(up && up.value > cur.value)) bl.push('**Sin margen al alza.** Para esta hora, ninguna otra temperatura, clima o tipo de jornada daría más demanda que el escenario actual.')
  if (up && up.value > cur.value) bl.push(`**Lo que más la subiría** sin cambiar la hora: ${up.phrase}, ${n0(up.value)}/h (${pc(((up.value - cur.value) / Math.max(cur.value, 1)) * 100)}).`)
  if (down && down.value < cur.value) bl.push(`**Lo que más la hundiría:** ${down.phrase}, ${n0(down.value)}/h (${pc(((down.value - cur.value) / Math.max(cur.value, 1)) * 100)}).`)
  r.bullets(bl)
  r.callout(`En este escenario, lo que más mueve la demanda es **${ranked[0].name}** (de ${n0(ranked[0].min)} a ${n0(ranked[0].max)} alquileres/h), seguido de **${ranked[1].name}** (de ${n0(ranked[1].min)} a ${n0(ranked[1].max)}). Son las dos variables en torno a las que conviene planificar flota y personal.`, { title: 'Lectura para dirección', color: COL.orange })

  // si la referencia solo cambia la hora, las dos curvas coinciden: se marca su hora en vez de repetir la curva
  const onlyHr = !same && ['workingday', 'weathersit', 'tempC', 'yr'].every((k) => p[k] === reference[k])
  const markers = [{ i: p.hr, label: `Ahora · ${n0(cur.value)}/h`, color: COL.blue }, ...(onlyHr ? [{ i: reference.hr, label: `Referencia · ${n0(ref.value)}/h`, color: COL.orange }] : [])]
  r.figures([{ title: 'La demanda a lo largo del día', sub: same ? 'Estimador · resto de condiciones fijas' : onlyHr ? 'Estimador · la referencia solo cambia la hora, así que comparte la curva' : 'Estimador · escenario actual frente a la referencia (resto de condiciones fijas en cada uno)',
    draw: r.lineChart({ labels: day.map((_, i) => i), fmtX: (l) => `${l}h`, markers,
      series: [{ name: 'Escenario actual', color: COL.blue, values: day, area: true }, ...(same || onlyHr ? [] : [{ name: 'Referencia', color: COL.orange, values: dayRef, dash: true }])] }) }], 58)

  r.section('Análisis de sensibilidad', '¿Qué pasa si cambia una sola condición?', F.length * 11 + 30)
  r.para('Cada barra va de la demanda mínima a la máxima que se alcanza cambiando solo ese factor; el resto de condiciones se quedan como en el escenario actual.', { size: 8.6, color: COL.muted })
  r.figures([{ title: 'Margen de cada factor', draw: r.tornado({ cur: cur.value, rows: ranked.map((f) => ({ label: f.label, note: f.note, min: f.min, max: f.max, minLab: f.minLab, maxLab: f.maxLab })) }) }], F.length * 11 + 7)
  const rows = []
  F.filter((f) => f.key !== 'hr').forEach((f) => f.vars.forEach((x, i) => rows.push({
    hl: x.cur,
    cells: [i === 0 ? f.label : '', `${x.lab}${x.cur ? ' (actual)' : ''}`, n0(x.value), x.cur ? '—' : sg(x.value - cur.value), x.cur ? '—' : pc(((x.value - cur.value) / Math.max(cur.value, 1)) * 100)],
    colors: [COL.ink, COL.text, COL.text, x.value > cur.value ? COL.green : x.value < cur.value ? COL.red : COL.text, x.value > cur.value ? COL.green : x.value < cur.value ? COL.red : COL.text],
  })))
  r.table([{ h: 'Factor', w: 0.18, bold: true }, { h: 'Valor', w: 0.3 }, { h: 'Alquileres/h', w: 0.18, align: 'right' }, { h: 'Diferencia', w: 0.17, align: 'right' }, { h: 'Variación', w: 0.17, align: 'right' }], rows)

  const n = Object.keys(done).length
  r.para(`**Tu sesión en la sala de mando:** ${n} de ${MISSIONS.length} misiones · ${n0(score)} puntos · nivel «${level(score).name}».`, { size: 8.4, color: COL.muted })
  method(r, ['**Una condición cada vez.** El análisis de sensibilidad cambia un solo factor; en la realidad, el clima y la temperatura suelen moverse juntos.'])
  r.finish(FOOT)
  return r
}

// ================================================================ 3 · Simulaciones
export function simReport({ id, result: me }) {
  const S = SIMS[id], N = S.N, R = S.UI.report, C = S.UI.curve, info = SIMULATIONS.find((s) => s.id === id)
  const opts = [{ kind: 'none' }, ...S.OPTIONS.filter((o) => o.xs).flatMap((o) => o.xs.map((x) => ({ kind: o.kind, x })))]
  const all = opts.map((c) => ({ ...S.outcome(c), label: optionLabel(c) }))
  const isMe = (o) => o.choice.kind === me.choice.kind && (o.choice.x ?? null) === (me.choice.x ?? null)
  const none = all[0]
  const bestRev = best(all, (o) => o.revenue), bestRiders = best(all, (o) => o.riders)
  const city = all.filter((o) => o.badges.city), cheapCity = city.length ? best(city, (o) => o.revenue) : null
  const cashActs = all.filter((o) => o.badges.cash && o.choice.kind !== 'none'), bestCash = cashActs.length ? best(cashActs, (o) => o.riders) : null
  const both = all.some((o) => o.badges.cash && o.badges.city)
  const revDrop = (N.revHit / N.revRef - 1) * 100
  const share = Math.round(S.HIST.shareHit)
  const badgeList = (o) => Object.entries(S.BADGES).filter(([k]) => o.badges[k]).map(([, b]) => b.title)

  const r = new Report({
    title: `Simulación: ${info.title}`,
    subtitle: R.situation,
    tag: 'Informe de simulación', file: `bike-rush-simulacion-${id === 'heat' ? 'ola-de-calor' : 'tormenta'}-${stamp()}.pdf`,
  })
  r.kpis([
    { label: 'Demanda antes', value: `${n0(N.ref)}/h`, sub: R.ref },
    { label: `Durante ${R.short}`, value: `${n0(N.hit)}/h`, sub: `${pc(N.dropPct)} · ${n0(N.lost)} alquileres/h menos`, color: COL.red },
    { label: 'Ingresos en juego', value: `${eu(N.revHit)}/h`, sub: `viajes ocasionales; antes, ${eu(N.revRef)} (${pc(revDrop)})`, color: COL.amber },
    { label: 'Tu decisión', value: `${n0(me.riders)}/h`, sub: `${optionLabel(me.choice)} · ${eu(me.revenue)}/h`, color: COL.green },
  ])

  r.section('Resumen ejecutivo', 'Lo esencial')
  const bl = [
    `**Impacto.** ${cap(R.event)} recorta la demanda un **${Math.abs(N.dropPct)}${NB}%**: de ${n0(N.ref)} a ${n0(N.hit)} alquileres/h, ${n0(N.lost)} menos cada hora. Los ingresos por viajes ocasionales bajan de ${eu(N.revRef)} a ${eu(N.revHit)} por hora.`,
    `**Quién se va.** Según el histórico (${R.hist}), los usuarios ocasionales caen un ${Math.round(Math.abs(S.HIST.casualDrop))}${NB}% y los abonados, un ${Math.round(Math.abs(S.HIST.registeredDrop))}${NB}%. Solo los ocasionales pagan por viaje: son los únicos a los que mueve el precio.`,
    me.choice.kind === 'none'
      ? `**Tu decisión: no hacer nada.** La demanda se queda en ${n0(N.hit)} alquileres/h y conservas ${eu(me.revenue)}/h de ingresos${isMe(bestRev) ? ', el máximo posible en esta situación' : ''}.`
      : `**Tu decisión: ${optionLabel(me.choice).toLowerCase()}.** ${n0(me.riders)} alquileres/h (${sg(me.dRiders)} frente a no hacer nada; recuperas el ${me.recoveredPct}${NB}% de lo perdido) e ingresos de ${eu(me.revenue)}/h (${pc(me.dRevPct)} frente a no hacer nada). Insignias: ${badgeList(me).join(' y ') || 'ninguna'}.`,
    `**Si la prioridad es la caja:** ${bestRev.label.toLowerCase()} (${eu(bestRev.revenue)}/h)${bestCash ? `; ${cashActs.length === 1 ? 'la única medida activa que la protege es' : 'la medida activa que la protege con más viajes es'} ${bestCash.label.toLowerCase()}, con ${n0(bestCash.riders)} alquileres/h (${sg(bestCash.dRiders)})` : ''}.`,
    `**Si la prioridad es recuperar viajes:** ${bestRiders.label.toLowerCase()} da ${n0(bestRiders.riders)} alquileres/h (recupera el ${bestRiders.recoveredPct}${NB}%), pero los ingresos caen a ${eu(bestRiders.revenue)}/h (${pc(bestRiders.dRevPct)}).${cheapCity && cheapCity !== bestRiders ? ` La opción que alcanza «Ciudad en marcha» perdiendo menos ingresos es ${cheapCity.label.toLowerCase()}: ${n0(cheapCity.riders)} alquileres/h y ${eu(cheapCity.revenue)}/h (${pc(cheapCity.dRevPct)}).` : ''}`,
  ]
  if (!both) bl.push('**No hay opción perfecta.** Ninguna medida protege la caja y recupera viajes a la vez: la decisión depende de qué objetivo prime ese día.')
  r.bullets(bl)
  const activesLose = all.filter((o) => o.choice.kind !== 'none').every((o) => o.revenue < none.revenue)
  r.callout(`${cap(R.cause)} pesa más que el precio: ni la medida más agresiva (${bestRiders.label.toLowerCase()}) devuelve todo lo perdido; recupera el ${bestRiders.recoveredPct}${NB}%. Las tarifas solo mueven a los ocasionales, el ${share}${NB}% de los viajes durante ${R.event}.${activesLose ? ' Todas las medidas reducen los ingresos: tienen sentido si el objetivo es mantener el servicio activo y la imagen de marca; si el objetivo es el margen, lo más rentable es no actuar y dejar que la demanda vuelva sola.' : ''}`, { title: 'Lectura para dirección', color: COL.orange })

  r.section('Matriz de decisión', 'Todas las opciones, misma situación', 60)
  const tone = (v) => (v > 0 ? COL.green : v < 0 ? COL.red : COL.text)
  r.table([
    { h: 'Medida', w: 0.24, bold: true }, { h: 'Alquileres/h', w: 0.12, align: 'right' }, { h: 'Frente a nada', w: 0.12, align: 'right' }, { h: 'Recupera', w: 0.1, align: 'right' },
    { h: 'Ingresos/h', w: 0.12, align: 'right' }, { h: 'Frente a nada', w: 0.12, align: 'right' }, { h: 'Insignias', w: 0.18 },
  ], all.map((o) => {
    const isNone = o.choice.kind === 'none'
    return {
      hl: isMe(o),
      cells: [`${o.label}${isMe(o) ? ' (tu decisión)' : ''}`, n0(o.riders), isNone ? '—' : sg(o.dRiders), isNone ? '—' : `${o.recoveredPct}${NB}%`, eu(o.revenue), isNone ? '—' : pc(o.dRevPct), badgeList(o).join(', ') || '—'],
      colors: [COL.ink, COL.text, tone(o.dRiders), COL.text, COL.text, tone(o.dRevPct), badgeList(o).length ? COL.green : COL.faint],
    }
  }), { keep: true })
  r.para(`Insignias: «${S.BADGES.cash.title}» = ${S.BADGES.cash.desc.charAt(0).toLowerCase()}${S.BADGES.cash.desc.slice(1)} «${S.BADGES.city.title}» = ${S.BADGES.city.desc.charAt(0).toLowerCase()}${S.BADGES.city.desc.slice(1)}`, { size: 7.8, color: COL.muted })

  const short = (c) => (c.kind === 'none' ? 'Sin medidas' : c.kind === 'discount' ? `−${c.x}${NB}%` : `${c.x} min gratis`)
  r.figures([{ title: 'Viajes frente a ingresos', sub: 'Cada punto es una opción. Ámbar: rebajas · verde: minutos gratis · gris: sin medidas. El círculo marca tu decisión.',
    draw: r.scatter({ xLab: 'Alquileres por hora', yLab: 'Ingresos por hora (€)', points: all.map((o) => ({ x: o.riders, y: o.revenue, label: short(o.choice), me: isMe(o), color: o.choice.kind === 'none' ? COL.gray : o.choice.kind === 'discount' ? COL.amber : COL.green })) }) }], 66)

  r.figures([
    { title: 'El día, con y sin el imprevisto', sub: `Estimador · ${C.sub.replace(/^Estimador · /, '')}`,
      draw: r.lineChart({ labels: N.dayRef.map((_, i) => i), fmtX: (l) => `${l}h`, marker: { i: S.BASE.hr, label: 'Simulación' },
        series: [{ name: C.refName, color: COL.blue, values: N.dayRef, area: true }, { name: C.hitName, color: C.hitColor, values: N.dayHit }] }) },
    { title: '¿Quién deja la bici?', sub: `Caída de viajes · histórico, ${R.hist}`,
      draw: r.hbars({ labelW: 24, max: 100, items: [
        { label: 'Ocasionales', value: S.HIST.casualDrop, color: COL.orange, valueLabel: pc(S.HIST.casualDrop) },
        { label: 'Abonados', value: S.HIST.registeredDrop, color: COL.blue, valueLabel: pc(S.HIST.registeredDrop) }] }) },
  ], 46)

  r.section('Supuestos de negocio', 'No salen de los datos')
  r.para('El histórico no tiene precios. Para traducir la demanda a ingresos, la simulación usa estos supuestos, iguales en todas las simulaciones:', { size: 8.8 })
  r.table([{ h: 'Supuesto', w: 0.3, bold: true }, { h: 'Valor', w: 0.25 }, { h: 'Qué implica', w: 0.45 }], [
    { cells: ['Precio para ocasionales', `${dec(ECON.perMin)}${NB}€ por minuto`, 'Base de los ingresos por viaje.'] },
    { cells: ['Duración media del viaje', `${ECON.meanMin} min`, `Ingreso medio de ${dec(FARE)}${NB}€ por viaje ocasional.`] },
    { cells: ['Respuesta al precio', `+${dec(ECON.elasticity)}${NB}% de viajes por cada 1${NB}% de rebaja`, 'Solo para ocasionales: los abonados pagan cuota fija y sus ingresos no cambian.'] },
    { cells: ['Efecto «gratis»', `×${dec(ECON.zeroPrice)}`, 'Lo gratis atrae más que una rebaja equivalente.'] },
    { cells: ['Techo de recuperación', 'Lo perdido', 'Ninguna medida devuelve más viajes de los que se llevó el imprevisto.'] },
  ])
  r.para('Si las tarifas o la sensibilidad al precio de tu servicio son otras, cambian las cifras de ingresos y de recuperación; la caída de la demanda, que sale del estimador, no.', { size: 8.4, color: COL.muted })

  method(r, [R.caveat])
  r.finish(FOOT)
  return r
}

const BUILD = { cards: cardsReport, island: islandReport, sim: simReport }

/** Genera el informe y lo descarga */
export function download(kind, args) {
  const r = BUILD[kind](args)
  r.pdf.save(r.meta.file)
}
