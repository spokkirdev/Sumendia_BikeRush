import { useEffect, useMemo, useRef, useState } from 'react'
import World from './scene/World'
import { environment, VIEWS } from './scene/geo'
import CardGame from './cards/CardGame'
import ChartsPanel from './ui/ChartsPanel'
import { HourControl, WeatherControl, TempControl, DayControl, YearControl } from './ui/Controls'
import Icon from './ui/Icon'
import ReportButton from './ui/ReportButton'
import { QuizCard, QuizModal, useQuiz } from './quiz/Quiz'
import { QUIZ_PTS } from './quiz/questions'
import { useStore, MISSIONS, level, currentMission } from './store'
import { predict, metrics, WEATHER, fmtHour } from './lib/model'
import { SimHud, SimPicker } from './sim/SimHud'
import { simById } from './sim/index'
import { useCompact } from './ui/useMedia'
import { TIER_LABEL } from './lib/quality'
import { ErrorBoundary, SceneFallback } from './ui/ErrorBoundary'

/** Interpola hora, temperatura y clima para que la luz y el cielo cambien con suavidad */
function useSmoothParams(params) {
  const [disp, setDisp] = useState({ h: params.hr, t: params.tempC, w: params.weathersit })
  const cur = useRef(disp)
  useEffect(() => {
    const from = { ...cur.current }
    let dh = params.hr - from.h
    if (dh > 12) dh -= 24
    if (dh < -12) dh += 24
    // el cielo tarda más en cerrarse que el reloj en avanzar
    // un salto grande de temperatura (ola de calor) también sube despacio, como un termómetro
    const start = performance.now(), dur = Math.abs(params.weathersit - from.w) > 0.01 ? 2600 : Math.abs(params.tempC - from.t) > 6 ? 4200 : 900
    let raf, frame = 0
    const tick = (now) => {
      const k = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - k, 3)
      const next = { h: (((from.h + dh * e) % 24) + 24) % 24, t: from.t + (params.tempC - from.t) * e, w: from.w + (params.weathersit - from.w) * e }
      cur.current = next
      if (frame++ % 2 === 0 || k === 1) setDisp(next)
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [params.hr, params.tempC, params.weathersit])
  return disp
}

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const describe = (p) => `${fmtHour(p.hr)} · ${p.workingday ? 'Laborable' : 'Festivo'} · ${WEATHER[p.weathersit - 1].short} · ${p.tempC} °C · ${p.yr ? 2012 : 2011}`

function TopLeft() {
  const score = useStore((s) => s.score)
  const done = useStore((s) => s.done)
  const [open, setOpen] = useState(false)
  const lv = level(score)
  const prog = lv.next ? (score - lv.from) / (lv.next - lv.from) : 1
  return (
    <div className="topleft">
      <div className="brand">
        <div className="logo-sm">BIKE<span>RUSH</span></div>
        <div className="brand-sub">Santander · sala de mando</div>
      </div>
      <button className="glass levelcard" onClick={() => setOpen(!open)}>
        <div className="lv-row"><Icon name="trophy" size={16} /><b>{score}</b><span>pts</span><em>{lv.name}</em></div>
        <div className="lv-bar"><i style={{ width: `${prog * 100}%` }} /></div>
        <div className="lv-next">{lv.next ? `${lv.next - score} pts para ${lv.nextName}` : 'Nivel máximo'} · <span className="nowrap">Misiones {Object.keys(done).length}/{MISSIONS.length}</span></div>
      </button>
      <MissionCard />
      <QuizCard />
      {open && (
        <div className="glass missions">
          <div className="eyebrow">Misiones</div>
          <QuizRow />
          {MISSIONS.map((m) => (
            <div key={m.id} className={`mission ${done[m.id] ? 'ok' : ''}`}>
              <span className="mc">{done[m.id] ? <Icon name="check" size={14} /> : null}</span>
              <div><b>{m.title}</b><small>{m.goal}</small></div>
              <em>+{m.pts}</em>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** Fila del reto periódico dentro de la lista de misiones */
function QuizRow() {
  const { ready, left } = useQuiz()
  const open = useStore((s) => s.openQuiz)
  const s = Math.ceil(left / 1000)
  return (
    <button className={`mission quiz-row ${ready ? 'ready' : ''}`} onClick={() => ready && open()} disabled={!ready}>
      <span className="mc">{ready ? <Icon name="play" size={12} /> : <Icon name="clock" size={12} />}</span>
      <div><b>Reto de decisión (periódico)</b><small>{ready ? 'Nueva pregunta: pulsa para responder' : `Siguiente pregunta en ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`}</small></div>
      <em>+{QUIZ_PTS}</em>
    </button>
  )
}

function MissionCard() {
  const done = useStore((s) => s.done)
  const celebrate = useStore((s) => s.celebrate)
  const compact = useCompact()
  const [open, setOpen] = useState(false) // en pantallas compactas la misión se muestra plegada
  const m = currentMission(done)
  const n = Object.keys(done).length
  useEffect(() => setOpen(false), [m?.id])
  const guide = () => {
    const st = useStore.getState()
    st.setMenu(false)
    if (m.view) st.setFocus(m.view)
    if (m.marker) setTimeout(() => useStore.getState().setActiveMarker(m.marker), 900)
  }
  if (celebrate) {
    return (
      <div className="glass mission-card win" key={`w-${celebrate.id}`}>
        <div className="mc-top"><span className="mc-tag win"><Icon name="check" size={13} /> Misión cumplida</span><span className="mc-pts">+{celebrate.pts} pts</span></div>
        <b className="mc-title">{celebrate.title}</b>
        <p className="mc-learn"><Icon name="info" size={14} /> {celebrate.learn}</p>
        <div className="mc-timer"><i /></div>
      </div>
    )
  }
  if (!m) {
    return (
      <div className="glass mission-card done">
        <div className="mc-top"><span className="mc-tag win"><Icon name="trophy" size={13} /> Todas las misiones</span></div>
        <b className="mc-title">Has descubierto toda la ciudad</b>
        <p className="mc-learn">Sigue explorando escenarios libremente o fija referencias para comparar decisiones.</p>
      </div>
    )
  }
  if (compact && !open) {
    return (
      <div className="glass mission-card mini" key={`mini-${m.id}`}>
        <button className="mc-mini" onClick={() => setOpen(true)} aria-label="Ver la misión">
          <span className="mc-tag"><Icon name="pin" size={12} /> {n + 1}/{MISSIONS.length}</span>
          <span className="mc-mini-goal">{m.goal}</span>
          <Icon name="chevron" size={14} />
        </button>
        {(m.view || m.marker) && <button className="btn primary xs" onClick={guide} aria-label="Guíame"><Icon name="map" size={14} /></button>}
      </div>
    )
  }
  return (
    <div className="glass mission-card" key={m.id}>
      <div className="mc-top">
        <span className="mc-tag"><Icon name="pin" size={13} /> Misión {n + 1}/{MISSIONS.length}</span>
        <span className="mc-pts">+{m.pts} pts</span>
        {compact && <button className="mc-fold" onClick={() => setOpen(false)} aria-label="Plegar la misión"><Icon name="x" size={14} /></button>}
      </div>
      <b className="mc-title">{m.title}</b>
      <div className="mc-goal"><Icon name="arrow" size={14} /> {m.goal}</div>
      <p className="mc-hint">{m.hint}</p>
      <div className="mc-steps">{MISSIONS.map((x) => <i key={x.id} className={done[x.id] ? 'ok' : x.id === m.id ? 'now' : ''} />)}</div>
      {(m.view || m.marker) && <button className="btn primary sm" onClick={guide}><Icon name="map" size={14} /> Guíame</button>}
    </div>
  )
}

function Menu() {
  const open = useStore((s) => s.menuOpen)
  const setMenu = useStore((s) => s.setMenu)
  const labels = useStore((s) => s.labels)
  const setLabels = useStore((s) => s.setLabels)
  return (
    <div className="topright">
      <div className="tr-row">
        <button className="glass menubtn sims" onClick={() => { setMenu(false); useStore.setState({ phase: 'simpick' }) }} aria-label="Simulaciones">
          <Icon name="storm" size={18} /> <span className="lbl">Simulaciones</span>
        </button>
        <button className={`glass menubtn ${open ? 'on' : ''}`} onClick={() => setMenu(!open)} aria-label="Parámetros">
          <Icon name={open ? 'x' : 'sliders'} size={18} /> <span className="lbl">Parámetros</span>
        </button>
        <ReportButton kind="island" className="glass menubtn" label="Informe PDF" size={18}
          args={() => { const s = useStore.getState(); return { params: s.params, reference: s.reference, done: s.done, score: s.score } }} />
      </div>
      {open && (
        <div className="glass menu">
          <div className="menu-head"><div className="eyebrow">Escenario</div><small>Mientras este panel está abierto se ocultan los controles de la isla.</small></div>
          <HourControl />
          <WeatherControl />
          <TempControl />
          <DayControl />
          <YearControl />
          <label className="switch"><input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} /><i /> Mostrar nombres de lugares</label>
          <QualityControl />
        </div>
      )}
    </div>
  )
}

/** Calidad gráfica: automática (recomendada) o fija; en automático se muestra el nivel que se está usando */
function QualityControl() {
  const mode = useStore((s) => s.qualityMode)
  const quality = useStore((s) => s.quality)
  const setMode = useStore((s) => s.setQualityMode)
  return (
    <div className="ctl quality">
      <div className="ctl-head">
        <span className="ctl-title"><Icon name="gauge" size={15} /> Calidad gráfica</span>
        <span className="ctl-val">{TIER_LABEL[quality]}{mode === 'auto' && <em>automática</em>}</span>
      </div>
      <div className="seg four">
        {['auto', 'high', 'medium', 'low'].map((k) => <button key={k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{TIER_LABEL[k]}</button>)}
      </div>
      <small className="ctl-note">Si la isla va a tirones, baja la calidad: se ven las mismas cifras y los mismos ciclistas, con menos sombras y efectos.</small>
    </div>
  )
}

function Dock({ pred }) {
  const reference = useStore((s) => s.reference)
  const params = useStore((s) => s.params)
  const pin = useStore((s) => s.pinReference)
  const reset = useStore((s) => s.resetAll)
  const ref = predict(reference)
  const delta = pred.value - ref.value
  const pct = ref.value ? Math.round((delta / ref.value) * 100) : 0
  const isRef = JSON.stringify(params) === JSON.stringify(reference)
  const max = Math.max(pred.value, ref.value, 1)
  return (
    <div className="dock glass">
      <div className="kpi">
        <small>Escenario actual</small>
        <b className="blue">{pred.value}<span>/h</span></b>
        <em className="wrap">{describe(params)}</em>
      </div>
      <div className="kpi bars">
        <div className="vs"><span>Actual</span><i style={{ width: `${(pred.value / max) * 100}%`, background: '#3b9cf0' }} /><b>{pred.value}</b></div>
        <div className="vs"><span>Referencia</span><i style={{ width: `${(ref.value / max) * 100}%`, background: '#e8792c' }} /><b>{ref.value}</b></div>
      </div>
      <div className="kpi">
        <small>Variación</small>
        <b className={delta > 0 ? 'up' : delta < 0 ? 'down' : ''}>{delta > 0 ? '+' : ''}{pct}<span>%</span></b>
        <em>{delta > 0 ? '+' : ''}{delta} bicis/h <span className="lbl-s">vs. ref. {ref.value}</span></em>
      </div>
      <div className="kpi model" title="Error absoluto medio en el 20 % final del histórico (datos que el modelo no vio al entrenar)">
        <small>Modelo</small>
        <b className="sm">Árbol de decisión</b>
        <em>MAE ±{Math.round(metrics.mae)} bicis/h</em>
      </div>
      <div className="dock-actions">
        <button className="btn primary sm" onClick={pin} disabled={isRef} aria-label="Fijar como referencia"><Icon name="pin" size={15} /> <span className="lbl">Fijar como referencia</span><span className="lbl-s">Fijar</span></button>
        <button className="btn ghost sm" onClick={reset} aria-label="Restablecer"><Icon name="refresh" size={15} /> <span className="lbl">Restablecer</span></button>
      </div>
    </div>
  )
}

function Zones() {
  const focus = useStore((s) => s.focus)
  const setFocus = useStore((s) => s.setFocus)
  return (
    <div className="zones">
      <span className="zl"><Icon name="map" size={14} /> Ir a</span>
      {Object.entries(VIEWS).filter(([, v]) => !v.hidden).map(([k, v]) => <button key={k} className={focus === k ? 'on' : ''} onClick={() => setFocus(k)}>{v.label}</button>)}
    </div>
  )
}

export default function App() {
  const phase = useStore((s) => s.phase)
  const quality = useStore((s) => s.quality)
  const storeParams = useStore((s) => s.params)
  const reference = useStore((s) => s.reference)
  const playing = useStore((s) => s.playing)
  const sim = useStore((s) => s.sim)
  // en simulación la escena la dicta el guion (clima, demanda, tráfico), no los parámetros del jugador
  const simScene = useMemo(() => (phase === 'sim' && sim ? simById(sim.id).sceneFor(sim) : null), [phase, sim])
  const params = simScene ? simScene.params : storeParams
  const chartsOpen = useStore((s) => s.chartsOpen)
  const setCharts = useStore((s) => s.setCharts)
  const complete = useStore((s) => s.complete)
  const done = useStore((s) => s.done)
  const pred = useMemo(() => (simScene ? { ...predict(params), value: simScene.demand } : predict(params)), [params, simScene])
  const disp = useSmoothParams(params)
  const heatFx = !!simScene?.heatFx
  const env = useMemo(() => {
    // ola de calor: calima, sol más blanco y fuerte; sigue a la temperatura suavizada (sube con el termómetro)
    const heat = heatFx ? clamp01((disp.t - 27) / 8) : 0
    return environment({ hr: Math.floor(disp.h), weathersit: disp.w, tempC: disp.t, heat }, disp.h % 1)
  }, [disp, heatFx])

  // reproducir un día completo
  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => { const s = useStore.getState(); s.setParam('hr', (s.params.hr + 1) % 24) }, 1100)
    return () => clearInterval(id)
  }, [playing])

  // misiones (se pueden completar en cualquier orden; la tarjeta guía por la siguiente)
  useEffect(() => {
    if (phase !== 'island') return
    const ctx = { params, pred, reference, chartsOpen }
    MISSIONS.forEach((m) => { if (m.check(ctx)) complete(m.id) })
  }, [pred, params, reference, phase, complete, chartsOpen])


  return (
    <div className={`app phase-${phase} q-${quality}`} style={{ '--sky-top': env.skyTop, '--sky-bot': env.skyBot }}>
      <div className="sky" />
      <div className="canvas-wrap"><ErrorBoundary fallback={<SceneFallback />}><World env={env} params={params} pred={pred} sim={simScene} /></ErrorBoundary></div>
      {env.heat > 0.01 && <div className="heat-veil" style={{ opacity: env.heat }} />}
      {phase === 'island' && !useStore.getState().clean && (
        <>
          <TopLeft />
          <Menu />
          <Zones />
          <Dock pred={pred} />
          <button className={`glass chartsbtn ${chartsOpen ? 'on' : ''} ${currentMission(done)?.id === 'charts' ? 'guided' : ''}`} onClick={() => setCharts(!chartsOpen)} aria-label="Tendencias">
            <Icon name="chart" size={18} /> <span className="lbl">Tendencias</span>
          </button>
          <ChartsPanel />
          <QuizModal />
          <div className="hint-orbit"><span className="lbl">Arrastra para girar · rueda o pellizco para hacer zoom · clic en los iconos flotantes para cambiar parámetros</span><span className="lbl-s">Arrastra para girar · pellizca para hacer zoom · toca los iconos</span></div>
        </>
      )}
      {phase === 'simpick' && <SimPicker />}
      {phase === 'sim' && sim && <SimHud sim={sim} />}
      <CardGame />
    </div>
  )
}
