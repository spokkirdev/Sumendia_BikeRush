import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { trends, metrics } from '../lib/model'
import Icon from '../ui/Icon'
import ReportButton from '../ui/ReportButton'
import { LineChart, BarChart, HBars, C } from '../ui/charts'

const BASE = 100
const FEAT_ES = { hr: 'Hora', temp: 'Temperatura', yr: 'Año', workingday: 'Tipo de jornada', weathersit: 'Clima' }

export function CardChart({ kind }) {
  const h = trends.hourly
  switch (kind) {
    case 'hourly-workday': {
      const peak = h.workday.indexOf(Math.max(...h.workday))
      return <LineChart labels={h.hours} series={[{ name: 'Laborable', color: C.blue, values: h.workday }]} marker={peak} fmtX={(l) => `${l}h`} unit=" /h" height={170} />
    }
    case 'hourly-both':
      return <LineChart labels={h.hours} series={[{ name: 'Laborable', color: C.blue, values: h.workday }, { name: 'No laborable', color: C.orange, values: h.offday }]} fmtX={(l) => `${l}h`} unit=" /h" height={170} />
    case 'weather':
      return <BarChart height={170} unit=" alquileres/h" highlight={2} items={trends.weather.filter((w) => w.n > 10).map((w) => ({ label: w.label, value: w.mean, note: `${w.n} horas registradas` }))} />
    case 'temperature':
      return <BarChart height={170} unit=" alquileres/h" items={trends.temperature.map((t) => ({ label: `${t.from}°`, tip: `${t.from} a ${t.to} °C`, value: t.mean, note: `${t.n} horas` }))} color={C.orange} />
    case 'monthly': {
      const M = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
      return <LineChart labels={trends.monthly.months} fmtX={(m) => M[m - 1]} series={[{ name: '2011', color: C.orange, values: trends.monthly.y2011 }, { name: '2012', color: C.blue, values: trends.monthly.y2012 }]} unit=" /h" height={170} />
    }
    case 'casual':
      return <HBars unit=" %" max={100} items={[
        { label: 'No laborable', value: trends.casualShare.offday, color: C.orange },
        { label: 'Laborable', value: trends.casualShare.workday, color: C.blue }]} />
    case 'importance':
      return <HBars unit=" %" items={metrics.importance.map((d) => ({ label: FEAT_ES[d.feature], value: d.value }))} color={C.teal} />
    default: return null
  }
}

/** Las dos cartas de una ronda (también las usa el reto periódico de la isla) */
export function TwoCards({ icon, options, pick, choose, labels = ['Verdad', 'Falso'] }) {
  return (
    <div className="cards">
      {options.map(([kind, text], k) => {
        const state = !pick ? '' : kind === 'correct' ? 'is-correct' : 'is-wrong'
        const chosen = pick === kind
        return (
          <button key={kind} className={`card ${pick ? 'flipped' : ''} ${state} ${chosen ? 'chosen' : ''}`} style={{ animationDelay: `${k * 0.12}s` }} onClick={() => choose(kind)}>
            <div className="card-inner">
              <div className="face front">
                <span className="corner">{k === 0 ? 'A' : 'B'}</span>
                <Icon name={icon} size={30} className="ficon" />
                <p>{text}</p>
                <span className="hint">Elegir esta carta</span>
              </div>
              <div className="face back">
                <span className="badge">{kind === 'correct' ? <><Icon name="check" size={16} /> {labels[0]}</> : <><Icon name="x" size={16} /> {labels[1]}</>}</span>
                <p>{text}</p>
                {chosen && <span className="you">Tu elección</span>}
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}

function shuffle(cards) {
  return cards.map((c) => ({ ...c, flip: Math.random() < 0.5 }))
}

export default function CardGame() {
  const phase = useStore((s) => s.phase)
  const setPhase = useStore((s) => s.setPhase)
  const addScore = useStore((s) => s.addScore)
  const setCardResult = useStore((s) => s.setCardResult)
  const score = useStore((s) => s.score)
  const rounds = useMemo(() => shuffle(trends.cards), [])
  const [i, setI] = useState(0)
  const [pick, setPick] = useState(null) // 'correct' | 'wrong'
  const [streak, setStreak] = useState(0)
  const [hits, setHits] = useState(0)
  const [gain, setGain] = useState(0)
  const [finished, setFinished] = useState(false)

  if (phase !== 'intro' && phase !== 'cards') return null

  if (phase === 'intro') {
    return (
      <div className="overlay intro">
        <div className="intro-card">
          <div className="eyebrow"><Icon name="bike" size={16} /> Simulador de movilidad · datos reales 2011–2012</div>
          <h1 className="logo">BIKE<span>RUSH</span></h1>
          <p className="lead">Bienvenido a la sala de mando de <b>Santander</b>. Antes de tomar el control de la ciudad, demuestra que entiendes a tus ciclistas.</p>
          <div className="howto">
            <div><b>{rounds.length}</b><span>rondas con tendencias reales del histórico</span></div>
            <div><b>2</b><span>cartas por ronda: una dice la verdad</span></div>
            <div><b>+{BASE}</b><span>por acierto, y bonus por racha</span></div>
          </div>
          <div className="row gap">
            <button className="btn primary big" onClick={() => setPhase('cards')}>Empezar a explorar <Icon name="arrow" size={18} /></button>
            <button className="btn ghost" onClick={() => setPhase('island')}>Ir directo a la isla</button>
          </div>
          <p className="fine">Datos: Bike Sharing Dataset · Hadi Fanaee-T · UCI ML Repository · CC BY 4.0. {trends.overall.rows.toLocaleString('es-ES')} horas registradas.</p>
        </div>
      </div>
    )
  }

  if (finished) {
    const pct = hits / rounds.length
    const title = pct === 1 ? 'Visión de CEO' : pct >= 0.7 ? 'Olfato de director' : pct >= 0.4 ? 'Buen analista' : 'Los datos te sorprendieron'
    return (
      <div className="overlay">
        <div className="summary">
          <div className="trophy"><Icon name="trophy" size={34} /></div>
          <div className="eyebrow">Fase de exploración completada</div>
          <h2>{title}</h2>
          <div className="bigscore"><span>{score}</span> puntos · {hits}/{rounds.length} aciertos</div>
          <div className="learned">
            {rounds.map((r) => (
              <div className="chip" key={r.id}><Icon name={r.icon} size={16} /><span><b>{r.title}{/[?!]$/.test(r.title) ? '' : '.'}</b> {r.correct}</span></div>
            ))}
          </div>
          <p className="lead small">Ahora te toca decidir. ¿Cómo quieres continuar?</p>
          <div className="next-paths">
            <button className="path primary" onClick={() => { setCardResult(hits); setPhase('simpick') }}>
              <span className="path-ico"><Icon name="play" size={22} /></span>
              <span className="path-txt"><b>Comenzar simulación</b><small>Vive una situación real paso a paso y toma decisiones de negocio con el estimador.</small></span>
              <Icon name="arrow" size={18} />
            </button>
            <button className="path" onClick={() => { setCardResult(hits); setPhase('island') }}>
              <span className="path-ico"><Icon name="map" size={22} /></span>
              <span className="path-txt"><b>Visitar la isla</b><small>Explora libremente: cambia hora, clima, temperatura y jornada, y cumple misiones.</small></span>
              <Icon name="arrow" size={18} />
            </button>
          </div>
          <ReportButton kind="cards" className="btn ghost summary-report" label="Descargar el resumen en PDF"
            args={() => ({ hits, total: rounds.length, score: useStore.getState().score })} />
        </div>
      </div>
    )
  }

  const r = rounds[i]
  const options = r.flip ? [['wrong', r.wrong], ['correct', r.correct]] : [['correct', r.correct], ['wrong', r.wrong]]
  const choose = (kind) => {
    if (pick) return
    setPick(kind)
    if (kind === 'correct') {
      const g = BASE + streak * 50
      setGain(g); addScore(g); setStreak(streak + 1); setHits(hits + 1)
    } else { setGain(0); setStreak(0) }
  }
  const next = () => {
    if (i + 1 >= rounds.length) setFinished(true)
    else { setI(i + 1); setPick(null) }
  }

  return (
    <div className="overlay">
      <div className="game">
        <header className="game-head">
          <div className="progress">
            {rounds.map((_, k) => <i key={k} className={k < i ? 'done' : k === i ? 'now' : ''} />)}
          </div>
          <div className="stats">
            <span>Ronda <b>{i + 1}</b>/{rounds.length}</span>
            <span className="pill"><Icon name="trophy" size={14} /> {score}</span>
            {streak > 1 && <span className="pill hot">Racha ×{streak}</span>}
          </div>
        </header>
        <div className="q">
          <div className="qicon"><Icon name={r.icon} size={22} /></div>
          <div>
            <div className="eyebrow">{r.title}</div>
            <h2>{r.question}</h2>
          </div>
        </div>
        <TwoCards key={i} icon={r.icon} options={options} pick={pick} choose={choose} />
        {pick && (
          <div className={`feedback ${pick}`}>
            <div className="fb-head">
              <b>{pick === 'correct' ? `¡Correcto! +${gain} puntos` : 'No era esa. Los datos dicen otra cosa.'}</b>
              <button className="btn primary" onClick={next}>{i + 1 >= rounds.length ? 'Ver resultado' : 'Siguiente tendencia'} <Icon name="arrow" size={16} /></button>
            </div>
            <div className="fb-body">
              <p>{r.insight}</p>
              <div className="fb-chart"><CardChart kind={r.chart} /></div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
