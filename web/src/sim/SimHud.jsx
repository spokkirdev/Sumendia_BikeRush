// Interfaz del modo simulación: minimalista, narrativa y sin navegación libre hasta terminar.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore, level } from '../store'
import Icon from '../ui/Icon'
import { LineChart, HBars, C } from '../ui/charts'
import { useCountUp } from '../scene/Counter'
import { ridersFor } from '../scene/Life'
import { useCompact } from '../ui/useMedia'
import { STEPS, N, HIST, ECON, FARE, OPTIONS, BADGES, COMPLETE_PTS, SIMULATIONS, outcome, optionLabel, stepIndex, eur, pctAbs } from './storm'

const val = (v) => (typeof v === 'function' ? v() : v)
const sign = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : '0')

// ---------------------------------------------------------------- selector de simulaciones
export function SimPicker() {
  const start = useStore((s) => s.startSim)
  const awards = useStore((s) => s.simAwards)
  return (
    <div className="overlay simpick">
      <div className="simpick-in">
        <div className="eyebrow"><Icon name="play" size={14} /> Modo simulación</div>
        <h2>Elige una situación</h2>
        <p className="lead small">Vive un imprevisto en Santander, mira cómo reacciona la ciudad y decide qué hacer. Todas las cifras de demanda salen del estimador.</p>
        <div className="sim-cards">
          {SIMULATIONS.map((s) => (
            <button key={s.id} className={`sim-card ${s.ready ? '' : 'soon'}`} disabled={!s.ready} onClick={() => s.ready && start(s.id)}>
              <div className="sc-top">
                <span className="sc-ico"><Icon name={s.icon} size={26} /></span>
                {s.ready ? (awards[`${s.id}:complete`] ? <span className="sc-badge ok"><Icon name="check" size={12} /> Completada</span> : <span className="sc-badge">Disponible</span>) : <span className="sc-badge dev">En desarrollo</span>}
              </div>
              <small className="sc-code">{s.code}</small>
              <b>{s.title}</b>
              <p>{s.desc}</p>
              <div className="sc-meta">{s.meta.map((m) => <span key={m}>{m}</span>)}</div>
              {s.ready && <span className="sc-go">Comenzar <Icon name="arrow" size={16} /></span>}
            </button>
          ))}
        </div>
        <button className="btn ghost" onClick={() => useStore.setState({ phase: 'island' })}><Icon name="map" size={16} /> Prefiero visitar la isla</button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- HUD
export function SimHud({ sim }) {
  const step = STEPS[sim.step]
  const simReady = useStore((s) => s.simReady)
  const simGo = useStore((s) => s.simGo)
  const [flash, setFlash] = useState(0)

  // guion de efectos y temporizador "listo para avanzar"
  useEffect(() => {
    const st = useStore.getState()
    const T = []
    const at = (ms, fn) => T.push(setTimeout(fn, ms))
    if (step.id === 'storm') {
      at(450, () => { st.triggerShake(); st.triggerStrike(); setFlash((f) => f + 1) })
      at(1900, () => st.triggerStrike())
      at(3300, () => { st.triggerStrike(); setFlash((f) => f + 1) })
    }
    if (step.id === 'shelter') at(400, () => st.triggerStrike())
    if (step.id === 'outcome' && sim.result?.choice.kind === 'none') at(900, () => st.triggerStrike())
    if (step.dur > 0) at(step.dur * 1000, simReady)
    return () => T.forEach(clearTimeout)
  }, [sim.step]) // eslint-disable-line react-hooks/exhaustive-deps

  // teclado: Espacio / Intro / → avanzan cuando el paso está listo
  useEffect(() => {
    const onKey = (e) => {
      const s = useStore.getState().sim
      if (!s || !s.ready || STEPS[s.step].id === 'decide' || s.step >= STEPS.length - 1) return
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); simGo(s.step + 1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [simGo])

  // pantallas compactas: las gráficas laterales no caben junto al panel narrativo; se abren con un botón
  const compact = useCompact()
  const [side, setSide] = useState(false)
  useEffect(() => setSide(false), [sim.step])
  const hasSide = ['shelter', 'decide', 'outcome'].includes(step.id)
  return (
    <>
      {flash > 0 && <div className="sim-flash" key={flash} />}
      <SimTop sim={sim} />
      <Banner sim={sim} />
      <LiveKpi sim={sim} />
      {(!compact || side) && <SidePanels sim={sim} onClose={compact ? () => setSide(false) : null} />}
      {compact && hasSide && !side && <button className="glass sim-charts-btn" onClick={() => setSide(true)}><Icon name="chart" size={16} /> Gráficas</button>}
      <Story sim={sim} />
    </>
  )
}

function SimTop({ sim }) {
  const score = useStore((s) => s.score)
  const exit = useStore((s) => s.exitSim)
  const lv = level(score)
  const v = useCountUp(score, 900)
  return (
    <div className="sim-top">
      <div className="brand">
        <div className="logo-sm">BIKE<span>RUSH</span></div>
        <div className="brand-sub">Simulación · {SIMULATIONS.find((s) => s.id === sim.id).title}</div>
      </div>
      <div className="glass sim-score"><Icon name="trophy" size={16} /><b>{v}</b><span>pts</span><em>{lv.name}</em></div>
      {sim.step < STEPS.length - 1 && <button className="sim-exit" onClick={() => exit('island')}><Icon name="x" size={13} /> <span className="lbl">Salir de la simulación</span><span className="lbl-s">Salir</span></button>}
    </div>
  )
}

// Aviso flotante superior para los eventos del guion
function Banner({ sim }) {
  const step = STEPS[sim.step]
  let b = null
  if (step.id === 'storm') b = { kind: 'alert', icon: 'storm', title: 'Alerta meteorológica', text: 'Tormenta sobre la bahía de Santander' }
  if (step.id === 'shelter') b = { kind: 'alert', icon: 'users', title: 'Usuarios buscando refugio', text: 'Se cierran alquileres en toda la isla' }
  if (step.id === 'outcome' && sim.result) {
    const c = sim.result.choice
    b = c.kind === 'none' ? { kind: 'info', icon: 'pause', title: 'Decisión aplicada', text: 'Tarifas sin cambios' }
      : { kind: c.kind === 'free' ? 'good' : 'warn', icon: c.kind === 'free' ? 'clock' : 'tag', title: 'Decisión aplicada', text: `${optionLabel(c)} en todas las estaciones` }
  }
  if (!b) return null
  return (
    <div className={`sim-banner ${b.kind}`} key={`${sim.step}-${sim.result?.choice.kind}`}>
      <span className="sb-ico"><Icon name={b.icon} size={18} /></span>
      <div><small>{b.title}</small><b>{b.text}</b></div>
    </div>
  )
}

// KPI en vivo: alquileres/hora con su evolución durante la simulación
function LiveKpi({ sim }) {
  const step = STEPS[sim.step]
  const target = step.demand === 'sun' ? N.sun : step.demand === 'storm' ? N.storm : (sim.result?.riders ?? N.storm)
  const ms = step.id === 'shelter' ? 6500 : step.id === 'outcome' ? 2600 : 800
  const v = useCountUp(target, ms)
  const [hist, setHist] = useState([])
  const live = useRef(v); live.current = v
  useEffect(() => {
    const id = setInterval(() => setHist((h) => [...h.slice(-89), live.current]), 160)
    return () => clearInterval(id)
  }, [])
  const delta = v - N.sun
  const pct = Math.round((delta / N.sun) * 100)
  const W = 260, H = 54
  const max = N.sun * 1.08
  const pts = hist.map((y, i) => `${(i / 89) * W},${H - (y / max) * H}`).join(' ')
  const falling = v < N.sun - 2
  return (
    <div className={`glass sim-kpi ${falling ? 'down' : ''}`}>
      <div className="sk-label"><Icon name="bike" size={15} /> Alquileres estimados / hora</div>
      <div className="sk-value">{v.toLocaleString('es-ES')}</div>
      <div className={`sk-delta ${delta < 0 ? 'down' : delta > 0 ? 'up' : 'eq'}`}>
        {delta === 0 ? 'Situación inicial · sábado soleado' : <>{delta < 0 ? '▼' : '▲'} {sign(delta)} ({sign(pct)}&nbsp;%) frente al sol</>}
      </div>
      <svg className="sk-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <line x1="0" x2={W} y1={H - (N.sun / max) * H} y2={H - (N.sun / max) * H} className="ref" />
        {hist.length > 1 && <polyline points={pts} className="line" />}
      </svg>
      <div className="sk-sub">≈ {ridersFor(v)} ciclistas en la isla · 1 ciclista ≈ 3 alquileres/h</div>
    </div>
  )
}

// Gráficas laterales: aparecen solo cuando aportan contexto
function SidePanels({ sim, onClose }) {
  const id = STEPS[sim.step].id
  const hours = Array.from({ length: 24 }, (_, i) => i)
  return (
    <div className={`sim-side ${onClose ? 'sheet' : ''}`}>
      {onClose && <button className="sim-side-close" onClick={onClose}><Icon name="x" size={14} /> Cerrar gráficas</button>}
      {(id === 'shelter') && (
        <div className="glass sim-panel" key="curve">
          <div className="sp-head"><b>El día, con y sin tormenta</b><small>Estimador · sábado, 24&nbsp;°C</small></div>
          <LineChart labels={hours} fmtX={(h) => `${h}h`} unit=" /h" height={150} marker={13}
            series={[{ name: 'Sol', color: C.blue, values: N.daySun }, { name: 'Tormenta', color: '#94a3b8', values: N.dayStorm }]} />
        </div>
      )}
      {(id === 'shelter' || id === 'decide') && (
        <div className="glass sim-panel" key="who" style={{ animationDelay: id === 'shelter' ? '1.2s' : '0s' }}>
          <div className="sp-head"><b>¿Quién deja la bici?</b><small>Histórico · fines de semana 11–15&nbsp;h · lluvia frente a sol</small></div>
          <HBars unit={"\u00a0%"} max={60} items={[
            { label: 'Ocasionales', value: pctAbs(HIST.casualDrop), color: '#fb7185' },
            { label: 'Abonados', value: pctAbs(HIST.registeredDrop), color: '#94a3b8' }]} />
          <p className="sp-note">Los ocasionales pagan por viaje: son el {Math.round(HIST.casualShareRain)}&nbsp;% de los viajes con lluvia y los únicos a los que mueve el precio.</p>
        </div>
      )}
      {id === 'decide' && (
        <div className="glass sim-panel" key="money">
          <div className="sp-head"><b>Lo que está en juego</b><small>Ingresos por viajes ocasionales, por hora</small></div>
          <div className="money">
            <div><small>Con sol</small><b>{eur(N.revSun)}</b></div>
            <Icon name="arrow" size={16} />
            <div className="bad"><small>Con tormenta</small><b>{eur(N.revStorm)}</b></div>
          </div>
          <Assumptions />
        </div>
      )}
      {id === 'outcome' && sim.result && <Compare sim={sim} />}
    </div>
  )
}

function Assumptions() {
  return (
    <details className="assume">
      <summary><Icon name="info" size={13} /> Supuestos de negocio</summary>
      <ul>
        <li>Tarifa ocasional: {ECON.perMin.toLocaleString('es-ES')}&nbsp;€/min; trayecto medio de {ECON.meanMin}&nbsp;min (≈ {FARE.toLocaleString('es-ES')}&nbsp;€/viaje).</li>
        <li>Los abonados pagan una cuota fija: el precio por viaje no les afecta.</li>
        <li>Elasticidad al precio de los ocasionales: −{ECON.elasticity.toLocaleString('es-ES')}. Lo gratis atrae ×{ECON.zeroPrice.toLocaleString('es-ES')} ("efecto precio cero").</li>
        <li>La demanda sale del estimador; el reparto entre ocasionales y abonados, del histórico.</li>
      </ul>
    </details>
  )
}

// Comparativa revelada tras decidir: qué habría pasado con cada opción
function Compare({ sim }) {
  const c = sim.result.choice
  const rows = [
    { kind: 'none' },
    { kind: 'discount', x: c.kind === 'discount' ? c.x : 20 },
    { kind: 'free', x: c.kind === 'free' ? c.x : 10 },
  ].map((o) => ({ ...outcome(o), label: optionLabel(o), me: o.kind === c.kind }))
  const maxR = Math.max(...rows.map((r) => r.riders), N.storm)
  const maxE = Math.max(...rows.map((r) => r.revenue))
  return (
    <div className="glass sim-panel" style={{ animationDelay: '1.6s' }}>
      <div className="sp-head"><b>¿Y si hubieras elegido otra cosa?</b><small>Misma tormenta, misma hora</small></div>
      <div className="cmp">
        <div className="cmp-h"><span /><span>Alquileres/h</span><span>Ingresos/h</span></div>
        {rows.map((r) => (
          <div key={r.label} className={`cmp-r ${r.me ? 'me' : ''}`}>
            <span className="cl">{r.me && <Icon name="check" size={12} />} {r.label}</span>
            <span className="cb"><i style={{ width: `${(r.riders / maxR) * 100}%` }} /><em>{r.riders}</em></span>
            <span className="cb money"><i style={{ width: `${(r.revenue / maxE) * 100}%` }} /><em>{eur(r.revenue)}</em></span>
          </div>
        ))}
      </div>
      <p className="sp-note">La tormenta se llevó {N.lost} alquileres/h. Ninguna tarifa los devuelve todos: el clima pesa mucho más que el precio.</p>
    </div>
  )
}

// ---------------------------------------------------------------- panel narrativo inferior
function Story({ sim }) {
  const step = STEPS[sim.step]
  return (
    <div className={`glass story ${step.id}`}>
      <div className="story-steps">
        {STEPS.map((s, i) => (
          <div key={s.id} className={i < sim.step ? 'done' : i === sim.step ? 'now' : ''}>
            <i>{i < sim.step ? <Icon name="check" size={11} /> : i + 1}</i><span>{s.label}</span>
          </div>
        ))}
      </div>
      {step.id === 'decide' ? <Decide sim={sim} /> : step.id === 'outcome' ? <Outcome sim={sim} /> : <Narrative sim={sim} />}
    </div>
  )
}

function Narrative({ sim }) {
  const step = STEPS[sim.step]
  const simGo = useStore((s) => s.simGo)
  return (
    <div className="story-body" key={sim.step}>
      <div className="story-text">
        <div className="eyebrow">{step.eyebrow}</div>
        <h3>{val(step.title)}</h3>
        <p>{val(step.text)}</p>
      </div>
      <PlayButton ready={sim.ready} dur={step.dur} onClick={() => simGo(sim.step + 1)} />
    </div>
  )
}

function PlayButton({ ready, dur, onClick, label = 'Siguiente' }) {
  return (
    <div className={`play-wrap ${ready ? 'ready' : ''}`}>
      <button className="play" disabled={!ready} onClick={onClick} aria-label={label}>
        <svg viewBox="0 0 64 64" className="ring"><circle cx="32" cy="32" r="29" className="bg" /><circle cx="32" cy="32" r="29" className="fg" style={{ animationDuration: `${dur}s` }} /></svg>
        <Icon name="play" size={24} />
      </button>
      <small>{ready ? label : 'Observa…'}</small>
    </div>
  )
}

function Decide({ sim }) {
  const choose = useStore((s) => s.simChoose)
  const resolve = useStore((s) => s.simResolve)
  const simGo = useStore((s) => s.simGo)
  const c = sim.choice
  const confirm = () => {
    const res = outcome(c)
    const awards = [{ key: 'complete', pts: COMPLETE_PTS }, ...Object.entries(res.badges).filter(([, ok]) => ok).map(([k]) => ({ key: k, pts: BADGES[k].pts }))]
    resolve(res, awards)
    simGo(stepIndex('outcome'))
  }
  const step = STEPS[sim.step]
  return (
    <div className="story-body decide" key="decide">
      <div className="story-text">
        <div className="eyebrow">{step.eyebrow}</div>
        <h3>{val(step.title)}</h3>
        <p>{val(step.text)}</p>
      </div>
      <div className="options">
        {OPTIONS.map((o) => {
          const on = c?.kind === o.kind
          return (
            <div key={o.kind} className={`option ${on ? 'on' : ''}`} role="button" tabIndex={0}
              onClick={() => !on && choose({ kind: o.kind, x: o.def })} onKeyDown={(e) => e.key === 'Enter' && choose({ kind: o.kind, x: o.def })}>
              <div className="op-head"><span className="op-ico"><Icon name={o.icon} size={18} /></span><b>{o.title}</b></div>
              <small>{o.desc}</small>
              {o.xs && (
                <div className="op-chips">
                  {o.xs.map((x) => (
                    <button key={x} className={on && c.x === x ? 'on' : ''} onClick={(e) => { e.stopPropagation(); choose({ kind: o.kind, x }) }}>{o.chip(x)}</button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <button className="btn primary big confirm" disabled={!c} onClick={confirm}>
        <Icon name="check" size={18} /> {c ? `Confirmar: ${optionLabel(c).toLowerCase()}` : 'Elige una medida'}
      </button>
    </div>
  )
}

function Outcome({ sim }) {
  const r = sim.result
  const simGo = useStore((s) => s.simGo)
  const exit = useStore((s) => s.exitSim)
  const startSim = useStore((s) => s.startSim)
  const simReady = sim.ready
  const c = r.choice
  const share = Math.round(HIST.casualShareRain)
  const title = c.kind === 'none' ? 'La tormenta manda' : `${optionLabel(c)}: ${sign(r.dRiders)} alquileres/h`
  const text = c.kind === 'none'
    ? `Sin medidas, la demanda se queda en ${N.storm} alquileres/h y los ingresos por viajes ocasionales bajan de ${eur(N.revSun)} a ${eur(N.revStorm)} por hora. No sacrificas margen: cuando escampe, la demanda volverá sola.`
    : `${c.kind === 'free' ? 'Lo gratis atrae más que una rebaja equivalente, pero cada trayecto corto deja de facturar. ' : ''}La medida solo mueve a los ocasionales (con lluvia, el ${share} % de los viajes). Recuperas ${r.dRiders} de los ${N.lost} alquileres que se llevó la tormenta (${r.recoveredPct} %) y los ingresos quedan en ${eur(r.revenue)}/h (${sign(r.dRevPct)} % frente a no hacer nada).`
  const fresh = sim.fresh || []
  return (
    <div className="story-body outcome" key="outcome">
      <div className="story-text">
        <div className="eyebrow">Paso 5 · Consecuencias</div>
        <h3>{title}</h3>
        <p>{text}</p>
        <div className="badges">
          {Object.entries(BADGES).map(([k, b]) => (
            <span key={k} className={`badge ${r.badges[k] ? 'ok' : ''}`} title={b.desc}>
              <Icon name={r.badges[k] ? 'trophy' : 'x'} size={13} /> {b.title}{r.badges[k] && fresh.includes(k) ? ` +${b.pts}` : ''}
            </span>
          ))}
          {sim.gained > 0 && <span className="gain">+{sim.gained} pts</span>}
        </div>
      </div>
      <div className="out-kpis">
        <div><small>Alquileres/h</small><b>{r.riders}</b><em className={r.dRiders > 0 ? 'up' : ''}>{sign(r.dRiders)} frente a no hacer nada</em></div>
        <div><small>Ingresos/h</small><b>{eur(r.revenue)}</b><em className={r.dRevPct < 0 ? 'down' : ''}>{sign(r.dRevPct)}&nbsp;% frente a no hacer nada</em></div>
      </div>
      <div className={`out-actions ${simReady ? 'ready' : ''}`}>
        <button className="btn primary sm" onClick={() => simGo(stepIndex('decide'))}><Icon name="refresh" size={15} /> Probar otra decisión</button>
        <button className="btn ghost sm" onClick={() => exit('island')}><Icon name="map" size={15} /> Explorar la isla</button>
        <button className="btn ghost sm" onClick={() => exit('simpick')}><Icon name="play" size={15} /> Otras simulaciones</button>
        <button className="btn ghost sm" onClick={() => startSim(sim.id)}><Icon name="storm" size={15} /> Repetir desde el principio</button>
      </div>
    </div>
  )
}
