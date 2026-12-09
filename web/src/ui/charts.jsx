// Gráficos SVG ligeros con tooltip al pasar el ratón (sin dependencias)
import { useState } from 'react'

export const C = { blue: '#3b9cf0', orange: '#e8792c', teal: '#1fae8a', grid: 'rgba(148,163,196,0.14)', axis: '#8794b0' }

const niceMax = (v) => {
  const p = Math.pow(10, Math.floor(Math.log10(v || 1)))
  const m = [1, 2, 2.5, 5, 10].find((k) => k * p >= v) || 10
  return m * p
}

function Tip({ x, y, w, children }) {
  const left = Math.min(Math.max(x, 70), w - 70)
  return (
    <div className="tip" style={{ left, top: y }}>
      {children}
    </div>
  )
}

/** Líneas: series = [{name, color, values, dash}] */
export function LineChart({ series, labels, height = 200, unit = '', marker, fmtX = (l) => l, yMax, area = true }) {
  const [hover, setHover] = useState(null)
  const W = 520, H = height, L = 40, R = 12, T = 12, B = 26
  const n = labels.length
  const max = yMax || niceMax(Math.max(...series.flatMap((s) => s.values)) * 1.05)
  const x = (i) => L + (i / (n - 1)) * (W - L - R)
  const y = (v) => T + (1 - v / max) * (H - T - B)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((k) => k * max)
  const step = Math.ceil(n / 8)
  return (
    <div className="chart" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          const px = ((e.clientX - r.left) / r.width) * W
          const i = Math.round(((px - L) / (W - L - R)) * (n - 1))
          setHover(i >= 0 && i < n ? { i, cx: (x(i) / W) * r.width } : null)
        }}>
        <defs>
          {series.map((s, k) => (
            <linearGradient key={k} id={`g${k}${s.color.slice(1)}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={s.color} stopOpacity="0.28" />
              <stop offset="1" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={C.grid} />
            <text x={L - 6} y={y(t) + 4} textAnchor="end" className="ax">{Math.round(t)}</text>
          </g>
        ))}
        {labels.map((l, i) => i % step === 0 && (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="ax">{fmtX(l)}</text>
        ))}
        {marker != null && <line x1={x(marker)} x2={x(marker)} y1={T} y2={H - B} stroke="#fff" strokeOpacity="0.35" strokeDasharray="3 4" />}
        {series.map((s, k) => {
          const d = s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
          return (
            <g key={k}>
              {area && !s.dash && <path d={`${d}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={`url(#g${k}${s.color.slice(1)})`} />}
              <path d={d} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash ? '5 5' : undefined} strokeLinejoin="round" />
            </g>
          )
        })}
        {hover && (
          <g>
            <line x1={x(hover.i)} x2={x(hover.i)} y1={T} y2={H - B} stroke="#fff" strokeOpacity="0.5" />
            {series.map((s, k) => <circle key={k} cx={x(hover.i)} cy={y(s.values[hover.i])} r="4.5" fill={s.color} stroke="#0d1424" strokeWidth="2" />)}
          </g>
        )}
        <rect x={L} y={T} width={W - L - R} height={H - T - B} fill="transparent" />
      </svg>
      {hover && (
        <Tip x={hover.cx} y={4} w={9999}>
          <b>{fmtX(labels[hover.i])}</b>
          {series.map((s, k) => (
            <div key={k}><i style={{ background: s.color }} />{s.name}: <b>{Math.round(s.values[hover.i])}</b>{unit}</div>
          ))}
        </Tip>
      )}
      {series.length > 1 && (
        <div className="legend">{series.map((s, k) => <span key={k}><i style={{ background: s.color }} className={s.dash ? 'dash' : ''} />{s.name}</span>)}</div>
      )}
    </div>
  )
}

/** Barras verticales: items = [{label, value, color?, note?}] */
export function BarChart({ items, height = 190, unit = '', color = C.blue, highlight }) {
  const [hover, setHover] = useState(null)
  const W = 520, H = height, L = 40, R = 8, T = 18, B = 34
  const max = niceMax(Math.max(...items.map((d) => d.value)) * 1.08)
  const bw = (W - L - R) / items.length
  const y = (v) => T + (1 - v / max) * (H - T - B)
  return (
    <div className="chart" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img">
        {[0, 0.5, 1].map((k, i) => (
          <g key={i}>
            <line x1={L} x2={W - R} y1={y(k * max)} y2={y(k * max)} stroke={C.grid} />
            <text x={L - 6} y={y(k * max) + 4} textAnchor="end" className="ax">{Math.round(k * max)}</text>
          </g>
        ))}
        {items.map((d, i) => {
          const h = Math.max(2, y(0) - y(d.value))
          const bx = L + i * bw + 2, w = bw - 4
          const r = Math.min(4, w / 2)
          const top = y(0) - h
          return (
            <g key={i} onMouseEnter={(e) => setHover({ i, cx: ((L + i * bw + bw / 2) / W) * e.currentTarget.ownerSVGElement.getBoundingClientRect().width })}>
              <rect x={L + i * bw} y={T} width={bw} height={H - T - B} fill="transparent" />
              <path d={`M${bx},${y(0)}V${top + r}Q${bx},${top} ${bx + r},${top}H${bx + w - r}Q${bx + w},${top} ${bx + w},${top + r}V${y(0)}Z`}
                fill={d.color || color} opacity={highlight == null || highlight === i || hover?.i === i ? 1 : 0.45} />
              <text x={L + i * bw + bw / 2} y={H - 18} textAnchor="middle" className="ax">{d.label}</text>
              {d.sub && <text x={L + i * bw + bw / 2} y={H - 5} textAnchor="middle" className="ax sub">{d.sub}</text>}
              {(highlight === i) && <text x={L + i * bw + bw / 2} y={top - 5} textAnchor="middle" className="val">{Math.round(d.value)}</text>}
            </g>
          )
        })}
      </svg>
      {hover && (
        <Tip x={hover.cx} y={4} w={9999}>
          <b>{items[hover.i].tip || items[hover.i].label}</b>
          <div>{Math.round(items[hover.i].value * 10) / 10}{unit}</div>
          {items[hover.i].note && <div className="muted">{items[hover.i].note}</div>}
        </Tip>
      )}
    </div>
  )
}

/** Barras horizontales con etiqueta y valor */
export function HBars({ items, unit = '', color = C.blue, max }) {
  const m = max || Math.max(...items.map((d) => d.value))
  return (
    <div className="hbars">
      {items.map((d, i) => (
        <div className="hbar" key={i} title={`${d.label}: ${d.value}${unit}`}>
          <span className="hl">{d.label}</span>
          <span className="track"><span className="fill" style={{ width: `${(d.value / m) * 100}%`, background: d.color || color }} /></span>
          <span className="hv">{d.value}{unit}</span>
        </div>
      ))}
    </div>
  )
}

/** Mapa de calor día × hora (rampa secuencial de un solo tono) */
export function Heatmap({ days, values }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(...values.flat())
  const W = 520, L = 34, T = 6, cw = (W - L - 6) / 24, ch = 20
  const H = T + ch * days.length + 22
  const col = (v) => {
    const t = Math.pow(v / max, 0.8)
    // rampa azul: de superficie oscura a azul claro
    const a = [22, 34, 58], b = [96, 178, 255]
    const c = a.map((x, k) => Math.round(x + (b[k] - x) * t))
    return `rgb(${c.join(',')})`
  }
  return (
    <div className="chart" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img">
        {days.map((d, r) => (
          <g key={r}>
            <text x={L - 6} y={T + r * ch + 14} textAnchor="end" className="ax">{d}</text>
            {values[r].map((v, h) => (
              <rect key={h} x={L + h * cw + 1} y={T + r * ch + 1} width={cw - 2} height={ch - 2} rx="3" fill={col(v)}
                stroke={hover && hover.r === r && hover.h === h ? '#fff' : 'none'}
                onMouseEnter={(e) => setHover({ r, h, v, cx: ((L + h * cw) / W) * e.currentTarget.ownerSVGElement.getBoundingClientRect().width })} />
            ))}
          </g>
        ))}
        {[0, 4, 8, 12, 16, 20].map((h) => <text key={h} x={L + h * cw + cw / 2} y={H - 6} textAnchor="middle" className="ax">{h}h</text>)}
      </svg>
      {hover && <Tip x={hover.cx} y={4} w={9999}><b>{days[hover.r]} · {hover.h}:00</b><div>{hover.v} alquileres/h de media</div></Tip>}
      <div className="legend ramp"><span>Menos</span><i className="rampbar" /><span>Más</span></div>
    </div>
  )
}
