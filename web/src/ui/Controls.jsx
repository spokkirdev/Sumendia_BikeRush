import { useStore } from '../store'
import { WEATHER, fmtHour } from '../lib/model'
import Icon from './Icon'

const weatherIcon = (c) => WEATHER[c - 1].icon
export const tempLabel = (c) => (c < 5 ? 'Frío' : c < 15 ? 'Fresco' : c < 25 ? 'Templado' : c < 32 ? 'Calor' : 'Mucho calor')
export const hourLabel = (h) => (h < 6 ? 'Madrugada' : h < 12 ? 'Mañana' : h < 15 ? 'Mediodía' : h < 21 ? 'Tarde' : 'Noche')

function Range({ value, min, max, step = 1, onChange, ticks, gradient }) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div className="range">
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--pct': `${pct}%`, '--track': gradient || 'linear-gradient(90deg,#3b9cf0,#7cc4ff)' }} />
      {ticks && <div className="ticks">{ticks.map((t) => <span key={t}>{t}</span>)}</div>}
    </div>
  )
}

export function HourControl({ compact }) {
  const hr = useStore((s) => s.params.hr)
  const setParam = useStore((s) => s.setParam)
  const playing = useStore((s) => s.playing)
  const setPlaying = useStore((s) => s.setPlaying)
  return (
    <div className="ctl">
      <div className="ctl-head">
        <span className="ctl-title"><Icon name="clock" size={16} /> Hora del día</span>
        <span className="ctl-val">{fmtHour(hr)} <em>{hourLabel(hr)}</em></span>
      </div>
      <div className="row">
        <button className={`iconbtn ${playing ? 'on' : ''}`} title={playing ? 'Pausar' : 'Reproducir un día completo'} onClick={() => setPlaying(!playing)}>
          <Icon name={playing ? 'pause' : 'play'} size={15} />
        </button>
        <Range value={hr} min={0} max={23} onChange={(v) => { setPlaying(false); setParam('hr', v) }} ticks={compact ? null : ['0h', '6h', '12h', '18h', '23h']}
          gradient="linear-gradient(90deg,#1b2350,#f0a36b 28%,#7cc4ff 50%,#ff8a5c 82%,#1b2350)" />
      </div>
    </div>
  )
}

export function WeatherControl() {
  const w = useStore((s) => s.params.weathersit)
  const setParam = useStore((s) => s.setParam)
  return (
    <div className="ctl">
      <div className="ctl-head">
        <span className="ctl-title"><Icon name={weatherIcon(w)} size={16} /> Clima</span>
        <span className="ctl-val">{WEATHER[w - 1].label}</span>
      </div>
      <Range value={w} min={1} max={4} onChange={(v) => setParam('weathersit', v)} gradient="linear-gradient(90deg,#f6c445,#9fb3c8,#5d7a99,#3b4252)" />
      <div className="seg four">
        {WEATHER.map((x) => (
          <button key={x.code} className={w === x.code ? 'on' : ''} onClick={() => setParam('weathersit', x.code)} title={x.label}>
            <Icon name={x.icon} size={18} /><span>{x.short}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function TempControl() {
  const t = useStore((s) => s.params.tempC)
  const setParam = useStore((s) => s.setParam)
  return (
    <div className="ctl">
      <div className="ctl-head">
        <span className="ctl-title"><Icon name="thermo" size={16} /> Temperatura</span>
        <span className="ctl-val">{t} °C <em>{tempLabel(t)}</em></span>
      </div>
      <Range value={t} min={-6} max={38} onChange={(v) => setParam('tempC', v)} ticks={['-6°', '5°', '16°', '27°', '38°']}
        gradient="linear-gradient(90deg,#6fb7ff,#9be7d8 35%,#ffd36b 65%,#ff6b4a)" />
    </div>
  )
}

export function DayControl() {
  const d = useStore((s) => s.params.workingday)
  const setParam = useStore((s) => s.setParam)
  return (
    <div className="ctl">
      <div className="ctl-head">
        <span className="ctl-title"><Icon name={d ? 'briefcase' : 'beach'} size={16} /> Tipo de jornada</span>
        <span className="ctl-val">{d ? 'Laborable' : 'Festivo / finde'}</span>
      </div>
      <Range value={d} min={0} max={1} onChange={(v) => setParam('workingday', v)} gradient="linear-gradient(90deg,#e8792c,#3b9cf0)" />
      <div className="seg">
        <button className={d === 1 ? 'on' : ''} onClick={() => setParam('workingday', 1)}><Icon name="briefcase" size={17} /><span>Laborable</span></button>
        <button className={d === 0 ? 'on' : ''} onClick={() => setParam('workingday', 0)}><Icon name="beach" size={17} /><span>Festivo</span></button>
      </div>
    </div>
  )
}

export function YearControl() {
  const y = useStore((s) => s.params.yr)
  const setParam = useStore((s) => s.setParam)
  return (
    <div className="ctl">
      <div className="ctl-head">
        <span className="ctl-title"><Icon name="growth" size={16} /> Madurez del servicio</span>
        <span className="ctl-val">{y ? '2012 · consolidado' : '2011 · lanzamiento'}</span>
      </div>
      <Range value={y} min={0} max={1} onChange={(v) => setParam('yr', v)} gradient="linear-gradient(90deg,#8794b0,#1fae8a)" />
      <div className="seg">
        <button className={y === 0 ? 'on' : ''} onClick={() => setParam('yr', 0)}><span>2011</span></button>
        <button className={y === 1 ? 'on' : ''} onClick={() => setParam('yr', 1)}><span>2012</span></button>
      </div>
    </div>
  )
}

export const CONTROLS = { hr: HourControl, weathersit: WeatherControl, tempC: TempControl, workingday: DayControl, yr: YearControl }
