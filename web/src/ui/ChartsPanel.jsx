import { useState } from 'react'
import { useStore } from '../store'
import { trends, metrics, predictDay, WEATHER, fmtHour } from '../lib/model'
import { LineChart, BarChart, HBars, Heatmap, C } from './charts'
import Icon from './Icon'

const M = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const FEAT_ES = { hr: 'Hora', temp: 'Temperatura', yr: 'Año', workingday: 'Tipo de jornada', weathersit: 'Clima' }
const desc = (p) => `${fmtHour(p.hr)} · ${p.workingday ? 'laborable' : 'festivo'} · ${WEATHER[p.weathersit - 1].short.toLowerCase()} · ${p.tempC} °C · ${p.yr ? 2012 : 2011}`

const TABS = [
  ['day', 'Tu escenario'], ['daytype', 'Laborable vs festivo'], ['weather', 'Clima'], ['temp', 'Temperatura'],
  ['heat', 'Semana'], ['growth', 'Crecimiento'], ['model', 'El modelo'],
]

export default function ChartsPanel() {
  const open = useStore((s) => s.chartsOpen)
  const setOpen = useStore((s) => s.setCharts)
  const params = useStore((s) => s.params)
  const reference = useStore((s) => s.reference)
  const [tab, setTab] = useState('day')
  if (!open) return null
  const h = trends.hourly
  let body
  switch (tab) {
    case 'day': {
      const cur = predictDay(params), ref = predictDay(reference)
      const peak = cur.indexOf(Math.max(...cur))
      body = (
        <>
          <p className="ch-lead">Curva de 24 horas que da el estimador para tu escenario, frente a la referencia fijada. La línea vertical marca la hora seleccionada.</p>
          <LineChart labels={h.hours} fmtX={(l) => `${l}h`} unit=" /h" marker={params.hr}
            series={[{ name: 'Escenario actual', color: C.blue, values: cur }, { name: 'Referencia', color: C.orange, values: ref, dash: true }]} />
          <div className="facts">
            <div><small>Pico del escenario</small><b>{fmtHour(peak)} · {cur[peak]} /h</b></div>
            <div><small>Total estimado del día</small><b>{cur.reduce((a, b) => a + b, 0).toLocaleString('es-ES')}</b></div>
            <div><small>Referencia</small><b className="sm">{desc(reference)}</b></div>
          </div>
        </>
      )
      break
    }
    case 'daytype':
      body = (<>
        <p className="ch-lead">Media histórica por hora. Los laborables tienen dos picos (ir y volver del trabajo); los festivos, una curva de ocio centrada en el mediodía.</p>
        <LineChart labels={h.hours} fmtX={(l) => `${l}h`} unit=" /h" series={[{ name: 'Laborable', color: C.blue, values: h.workday }, { name: 'No laborable', color: C.orange, values: h.offday }]} />
      </>)
      break
    case 'weather':
      body = (<>
        <p className="ch-lead">Alquileres medios por hora según el clima registrado. La lluvia ligera reduce la demanda un {Math.abs(trends.weather[2].vsClear)} % frente a un día despejado.</p>
        <BarChart unit=" /h" items={trends.weather.map((w) => ({ label: w.label, value: w.mean, note: `${w.n.toLocaleString('es-ES')} horas${w.n < 10 ? ' · muestra mínima' : ''}`, color: w.n < 10 ? '#5b6680' : undefined }))} />
        <p className="note">La categoría Tormenta solo tiene {trends.weather[3]?.n} horas en el histórico: tómala como orientativa.</p>
      </>)
      break
    case 'temp':
      body = (<>
        <p className="ch-lead">Alquileres medios por hora según la temperatura (tramos de 4 °C). La demanda crece con el calor hasta el tramo de 28–32 °C y baja con calor extremo.</p>
        <BarChart unit=" /h" color={C.orange} items={trends.temperature.map((t) => ({ label: `${t.from}°`, tip: `${t.from} a ${t.to} °C`, value: t.mean, note: `${t.n.toLocaleString('es-ES')} horas` }))} />
      </>)
      break
    case 'heat':
      body = (<>
        <p className="ch-lead">Media de alquileres por día de la semana y hora. Se ven las franjas de hora punta de lunes a viernes y el "bloque" de ocio del fin de semana.</p>
        <Heatmap days={trends.heatmap.days} values={trends.heatmap.values} />
      </>)
      break
    case 'growth':
      body = (<>
        <p className="ch-lead">Media mensual de alquileres por hora. En 2012 la demanda creció un {trends.growth.pct} %: el servicio estaba en plena adopción.</p>
        <LineChart labels={trends.monthly.months} fmtX={(m) => M[m - 1]} unit=" /h" series={[{ name: '2011', color: C.orange, values: trends.monthly.y2011 }, { name: '2012', color: C.blue, values: trends.monthly.y2012 }]} />
      </>)
      break
    case 'model': {
      const wk = metrics.week
      body = (<>
        <p className="ch-lead">Árbol de decisión (profundidad {metrics.depth}, {metrics.leaves.toLocaleString('es-ES')} hojas) entrenado con el 80 % más antiguo y evaluado en el último 20 % ({metrics.split.testFrom} → {metrics.split.testTo}). Sin usar casual ni registered.</p>
        <div className="facts">
          <div><small>MAE en prueba</small><b>±{metrics.mae} bicis/h</b></div>
          <div><small>Error relativo</small><b>{metrics.maeRel} % de la media</b></div>
          <div><small>Horas de prueba</small><b>{metrics.split.test.toLocaleString('es-ES')}</b></div>
        </div>
        <h4>Error medio (MAE) frente a alternativas: menos es mejor</h4>
        <HBars unit="" items={metrics.baselines.map((b, i) => ({ label: b.name, value: b.mae, color: i === metrics.baselines.length - 1 ? C.teal : '#5b6680' }))} />
        <h4>Una semana de prueba: real frente a estimado</h4>
        <LineChart height={170} labels={wk.actual.map((_, i) => i)} fmtX={(i) => `D${Math.floor(i / 24) + 1} ${i % 24}h`} unit=" /h" area={false}
          series={[{ name: 'Real', color: C.orange, values: wk.actual }, { name: 'Estimado', color: C.blue, values: wk.pred }]} />
        <h4>Importancia de cada variable</h4>
        <HBars unit=" %" color={C.teal} items={metrics.importance.map((d) => ({ label: FEAT_ES[d.feature], value: d.value }))} />
      </>)
      break
    }
    default: body = null
  }
  return (
    <aside className="charts-panel">
      <header>
        <div><div className="eyebrow">Tendencias del histórico y del estimador</div><h3>Panel de análisis</h3></div>
        <button className="iconbtn" onClick={() => setOpen(false)} aria-label="Cerrar"><Icon name="x" size={16} /></button>
      </header>
      <nav className="tabs">{TABS.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</nav>
      <div className="ch-body">{body}</div>
    </aside>
  )
}
