// Interfaz del modo simulación: minimalista, narrativa y sin navegación libre hasta terminar.
import { useEffect, useRef, useState } from 'react'
import { useStore, level } from '../store'
import Icon from '../ui/Icon'
import ReportButton from '../ui/ReportButton'
import { LineChart, HBars, C } from '../ui/charts'
import { useCountUp } from '../scene/Counter'
import { ridersFor } from '../scene/Life'
import { useCompact } from '../ui/useMedia'
import { ECON, FARE, COMPLETE_PTS, optionLabel, eur, pctAbs } from './common'
import { SIMULATIONS, simById } from './index'

const val = (v) => (typeof v === 'function' ? v() : v)
const sign = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : '0')
const stepIndex = (S, kind) => S.STEPS.findIndex((s) => s.kind === kind)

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
  const S = simById(sim.id)
  const step = S.STEPS[sim.step]
  const simReady = useStore((s) => s.simReady)
  const simGo = useStore((s) => s.simGo)
  const [flash, setFlash] = useState({ n: 0, kind: '' })

  // guion de efectos (propio de cada simulación) y temporizador "listo para avanzar"
  useEffect(() => {
    const st = useStore.getState()
    const T = []
    const at = (ms, fn) => T.push(setTimeout(fn, ms))
    const fx = { shake: st.triggerShake, strike: st.triggerStrike, flash: (kind = '') => setFlash((f) => ({ n: f.n + 1, kind })) }
    S.UI.effects(step, sim, at, fx)
    if (step.dur > 0) at(step.dur * 1000, simReady)
    return () => T.forEach(clearTimeout)
  }, [sim.step]) // eslint-disable-line react-hooks/exhaustive-deps

  // teclado: Espacio / Intro / → avanzan cuando el paso está listo
  useEffect(() => {
    const onKey = (e) => {
      const s = useStore.getState().sim
      if (!s) return
      const steps = simById(s.id).STEPS
      if (!s.ready || steps[s.step].kind === 'decide' || s.step >= steps.length - 1) return
      // con un botón o enlace enfocado, Espacio e Intro son suyos (p. ej. «Salir de la simulación»)
      if ((e.key === ' ' || e.key === 'Enter') && e.target.closest?.('button, a, input, select, textarea, [role="button"]')) return
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); simGo(s.step + 1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [simGo])

  // pantallas compactas: las gráficas laterales no caben junto al panel narrativo; se abren con un botón
  const compact = useCompact()
  const [side, setSide] = useState(false)
  useEffect(() => setSide(false), [sim.step])
  const hasSide = ['impact', 'decide', 'outcome'].includes(step.kind)
  return (
    <>
      {flash.n > 0 && <div className={`sim-flash ${flash.kind}`} key={flash.n} />}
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
  const S = simById(sim.id)
  return (
    <div className="sim-top">
      <div className="brand">
        <div className="logo-sm">BIKE<span>RUSH</span></div>
        <div className="brand-sub">Simulación · {SIMULATIONS.find((s) => s.id === sim.id).title}</div>
      </div>
      <div className="glass sim-score"><Icon name="trophy" size={16} /><b>{v}</b><span>pts</span><em>{lv.name}</em></div>
      {sim.step < S.STEPS.length - 1 && <button className="sim-exit" onClick={() => exit('island')}><Icon name="x" size={13} /> <span className="lbl">Salir de la simulación</span><span className="lbl-s">Salir</span></button>}
    </div>
  )
}

// Aviso flotante superior para los eventos del guion
function Banner({ sim }) {
  const S = simById(sim.id)
  const step = S.STEPS[sim.step]
  let b = S.UI.banner(step, sim)
  if (step.kind === 'outcome' && sim.result) {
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
  const S = simById(sim.id), N = S.N
  const step = S.STEPS[sim.step]
  const target = step.demand === 'ref' ? N.ref : step.demand === 'hit' ? N.hit : (sim.result?.riders ?? N.hit)
  const ms = step.kind === 'impact' ? 6500 : step.kind === 'outcome' ? 2600 : 800
  const v = useCountUp(target, ms)
  const [hist, setHist] = useState([])
  const live = useRef(v); live.current = v
  useEffect(() => {
    const id = setInterval(() => setHist((h) => [...h.slice(-89), live.current]), 160)
    return () => clearInterval(id)
  }, [])
  const delta = v - N.ref
  const pct = Math.round((delta / N.ref) * 100)
  const W = 260, H = 54
  const max = N.ref * 1.08
  const pts = hist.map((y, i) => `${(i / 89) * W},${H - (y / max) * H}`).join(' ')
  const falling = v < N.ref - 2
  const chip = S.UI.chip?.(step)
  return (
    <div className={`glass sim-kpi ${falling ? 'down' : ''}`}>
      <div className="sk-label"><Icon name="bike" size={15} /> Alquileres estimados / hora{chip && <TempChip chip={chip} />}</div>
      <div className="sk-value">{v.toLocaleString('es-ES')}</div>
      <div className={`sk-delta ${delta < 0 ? 'down' : delta > 0 ? 'up' : 'eq'}`}>
        {delta === 0 ? S.UI.start : <>{delta < 0 ? '▼' : '▲'} {sign(delta)} ({sign(pct)}&nbsp;%) {S.UI.vs}</>}
      </div>
      <svg className="sk-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <line x1="0" x2={W} y1={H - (N.ref / max) * H} y2={H - (N.ref / max) * H} className="ref" />
        {hist.length > 1 && <polyline points={pts} className="line" />}
      </svg>
      <div className="sk-sub">≈ {ridersFor(v)} ciclistas en la isla · 1 ciclista ≈ 3 alquileres/h</div>
    </div>
  )
}

/** Termómetro del KPI: la temperatura sube con la escena */
function TempChip({ chip }) {
  const t = useCountUp(chip.value, 3800)
  return <span className={`sk-chip ${t >= 30 ? 'hot' : ''}`}><Icon name={chip.icon} size={13} />{t}{chip.unit}</span>
}

// Gráficas laterales: aparecen solo cuando aportan contexto
function SidePanels({ sim, onClose }) {
  const S = simById(sim.id), N = S.N, HIST = S.HIST, U = S.UI
  const id = S.STEPS[sim.step].kind
  const hours = Array.from({ length: 24 }, (_, i) => i)
  return (
    <div className={`sim-side ${onClose ? 'sheet' : ''}`}>
      {onClose && <button className="sim-side-close" onClick={onClose}><Icon name="x" size={14} /> Cerrar gráficas</button>}
      {(id === 'impact') && (
        <div className="glass sim-panel" key="curve">
          <div className="sp-head"><b>{U.curve.title}</b><small>{U.curve.sub}</small></div>
          <LineChart labels={hours} fmtX={(h) => `${h}h`} unit=" /h" height={150} marker={13}
            series={[{ name: U.curve.refName, color: C.blue, values: N.dayRef }, { name: U.curve.hitName, color: U.curve.hitColor, values: N.dayHit }]} />
        </div>
      )}
      {(id === 'impact' || id === 'decide') && (
        <div className="glass sim-panel" key="who" style={{ animationDelay: id === 'impact' ? '1.2s' : '0s' }}>
          <div className="sp-head"><b>¿Quién deja la bici?</b><small>{U.who.sub}</small></div>
          <HBars unit={"\u00a0%"} max={60} items={[
            { label: 'Ocasionales', value: pctAbs(HIST.casualDrop), color: '#fb7185' },
            { label: 'Abonados', value: pctAbs(HIST.registeredDrop), color: '#94a3b8' }]} />
          <p className="sp-note">{U.who.note()}</p>
        </div>
      )}
      {id === 'decide' && (
        <div className="glass sim-panel" key="money">
          <div className="sp-head"><b>Lo que está en juego</b><small>Ingresos por viajes ocasionales, por hora</small></div>
          <div className="money">
            <div><small>{U.money.ref}</small><b>{eur(N.revRef)}</b></div>
            <Icon name="arrow" size={16} />
            <div className="bad"><small>{U.money.hit}</small><b>{eur(N.revHit)}</b></div>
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
  const S = simById(sim.id), N = S.N
  const c = sim.result.choice
  const rows = [
    { kind: 'none' },
    { kind: 'discount', x: c.kind === 'discount' ? c.x : 20 },
    { kind: 'free', x: c.kind === 'free' ? c.x : 10 },
  ].map((o) => ({ ...S.outcome(o), label: optionLabel(o), me: o.kind === c.kind }))
  const maxR = Math.max(...rows.map((r) => r.riders), N.hit)
  const maxE = Math.max(...rows.map((r) => r.revenue))
  return (
    <div className="glass sim-panel" style={{ animationDelay: '1.6s' }}>
      <div className="sp-head"><b>¿Y si hubieras elegido otra cosa?</b><small>{S.UI.compare.sub}</small></div>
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
      <p className="sp-note">{S.UI.compare.note()}</p>
    </div>
  )
}

// ---------------------------------------------------------------- panel narrativo inferior
function Story({ sim }) {
  const S = simById(sim.id)
  const step = S.STEPS[sim.step]
  return (
    <div className={`glass story ${step.kind}`}>
      <div className="story-steps">
        {S.STEPS.map((s, i) => (
          <div key={s.id} className={i < sim.step ? 'done' : i === sim.step ? 'now' : ''}>
            <i>{i < sim.step ? <Icon name="check" size={11} /> : i + 1}</i><span>{s.label}</span>
          </div>
        ))}
      </div>
      {step.kind === 'decide' ? <Decide sim={sim} /> : step.kind === 'outcome' ? <Outcome sim={sim} /> : <Narrative sim={sim} />}
    </div>
  )
}

function Narrative({ sim }) {
  const step = simById(sim.id).STEPS[sim.step]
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
  const S = simById(sim.id)
  const c = sim.choice
  const confirm = () => {
    const res = S.outcome(c)
    const awards = [{ key: 'complete', pts: COMPLETE_PTS }, ...Object.entries(res.badges).filter(([, ok]) => ok).map(([k]) => ({ key: k, pts: S.BADGES[k].pts }))]
    resolve(res, awards)
    simGo(stepIndex(S, 'outcome'))
  }
  const step = S.STEPS[sim.step]
  return (
    <div className="story-body decide" key="decide">
      <div className="story-text">
        <div className="eyebrow">{step.eyebrow}</div>
        <h3>{val(step.title)}</h3>
        <p>{val(step.text)}</p>
      </div>
      <div className="options">
        {S.OPTIONS.map((o) => {
          const on = c?.kind === o.kind
          return (
            <div key={o.kind} className={`option ${on ? 'on' : ''}`} role="button" tabIndex={0}
              onClick={() => !on && choose({ kind: o.kind, x: o.def })}
              onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!on) choose({ kind: o.kind, x: o.def }) } }}>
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
  const S = simById(sim.id)
  const r = sim.result
  const simGo = useStore((s) => s.simGo)
  const exit = useStore((s) => s.exitSim)
  const startSim = useStore((s) => s.startSim)
  const simReady = sim.ready
  const c = r.choice
  const story = S.UI.outcome(r)
  const title = story.title || `${optionLabel(c)}: ${sign(r.dRiders)} alquileres/h`
  const text = story.text
  const fresh = sim.fresh || []
  return (
    <div className="story-body outcome" key="outcome">
      <div className="story-text">
        <div className="eyebrow">{S.STEPS[sim.step].eyebrow}</div>
        <h3>{title}</h3>
        <p>{text}</p>
        <div className="badges">
          {Object.entries(S.BADGES).map(([k, b]) => (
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
        <button className="btn primary sm" onClick={() => simGo(stepIndex(S, 'decide'))}><Icon name="refresh" size={15} /> Probar otra decisión</button>
        <button className="btn ghost sm" onClick={() => exit('island')}><Icon name="map" size={15} /> Explorar la isla</button>
        <button className="btn ghost sm" onClick={() => exit('simpick')}><Icon name="play" size={15} /> Otras simulaciones</button>
        <button className="btn ghost sm" onClick={() => startSim(sim.id)}><Icon name={S.UI.icon} size={15} /> Repetir desde el principio</button>
        <ReportButton kind="sim" className="btn ghost sm accent" label="Informe PDF" short="Informe PDF" args={() => ({ id: sim.id, result: sim.result })} />
      </div>
    </div>
  )
}
