// Maquetación de los informes PDF: A4 vertical, milímetros, tipografía Helvetica (incluida en todo lector de PDF).
// Este módulo y jsPDF solo se cargan al pulsar un botón de informe (import dinámico en ReportButton).
import { jsPDF } from 'jspdf'

export const COL = {
  navy: '#0f1b2d', ink: '#14213d', text: '#1f2937', muted: '#5b6472', faint: '#9aa3af', line: '#e3e7ee', soft: '#f3f6fa',
  blue: '#1f7fd6', orange: '#e8792c', green: '#15803d', red: '#c2410c', teal: '#0d9488', gray: '#94a3b8', amber: '#d97706', sky: '#7fd3ff',
}

// Helvetica estándar usa WinAnsi: tildes, ñ, €, °, · y — sí; el signo menos, ≈, ≥ o → no.
const SAFE = [[/−/g, '-'], [/≈/g, '~'], [/≥/g, '>='], [/≤/g, '<='], [/→/g, '->'], [/[\u2009\u202f]/g, '\u00a0']]
export const safe = (s) => SAFE.reduce((t, [a, b]) => t.replace(a, b), String(s ?? ''))
// el espacio de no separación solo sirve para no partir líneas; se dibuja como un espacio normal
const plain = (s) => safe(s).replace(/\u00a0/g, ' ')

const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
export const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('') }
const PT = 0.3528 // mm por punto tipográfico

/** Máximo "redondo" para un eje: 4–5 marcas limpias */
export function niceStep(span, ticks = 4) {
  const raw = span / ticks, p = Math.pow(10, Math.floor(Math.log10(raw)))
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw)
}
const niceMax = (v, ticks = 4) => { const s = niceStep(v || 1, ticks); return { max: Math.ceil((v || 1) / s) * s, step: s } }

/** "Texto con **negrita**" → tramos */
export const rt = (s, c) => String(s).split('**').map((t, i) => ({ t, b: i % 2 === 1, c }))

export class Report {
  constructor({ title, subtitle, tag, file }) {
    this.pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
    this.W = 210; this.H = 297; this.M = 16; this.CW = this.W - 2 * this.M
    this.bottom = this.H - 18
    this.meta = { title, subtitle, tag, file }
    this.date = new Date()
    this.pdf.setProperties({ title: safe(title), subject: safe(subtitle), author: 'Bike Rush · Santander', creator: 'Bike Rush' })
    this.cover()
  }

  // ------------------------------------------------------------ primitivas
  fill(c) { this.pdf.setFillColor(...rgb(c)) }
  draw(c, w = 0.25) { this.pdf.setDrawColor(...rgb(c)); this.pdf.setLineWidth(w) }
  font(size, style = 'normal', color = COL.text) { this.pdf.setFont('helvetica', style); this.pdf.setFontSize(size); this.pdf.setTextColor(...rgb(color)) }
  text(s, x, y, opt) { this.pdf.text(plain(s), x, y, opt) }
  tw(s) { return this.measure(plain(s)) }
  /** Ancho sin interletraje: jsPDF mide con kerning pero dibuja sin él, y las palabras quedarían pegadas */
  measure(t) {
    const f = this.pdf.getFont(), key = `${f.fontName}|${f.fontStyle}|${this.pdf.getFontSize()}|`
    this.wcache = this.wcache || new Map()
    let w = 0
    for (const ch of t) {
      let c = this.wcache.get(key + ch)
      if (c === undefined) { c = this.pdf.getTextWidth(ch); this.wcache.set(key + ch, c) }
      w += c
    }
    return w
  }
  lh(size, k = 1.4) { return size * PT * k }
  alpha(a) { this.pdf.setGState(new this.pdf.GState({ opacity: a })) }
  dash(on) { this.pdf.setLineDashPattern(on ? [1.2, 1] : [], 0) }
  line(x1, y1, x2, y2) { this.pdf.line(x1, y1, x2, y2) }
  poly(pts, style) {
    const d = pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]])
    this.pdf.lines(d, pts[0][0], pts[0][1], [1, 1], style, style !== 'S')
  }

  /** Reparte tramos de texto (con negritas y colores) en líneas de ancho w */
  layout(runs, w, size) {
    if (typeof runs === 'string') runs = rt(runs)
    const words = []
    let pend = false // espacio pendiente al final del tramo anterior
    runs.forEach((r) => {
      safe(r.t).split(' ').forEach((t, i) => {
        if (t) { words.push({ t: t.replace(/\u00a0/g, ' '), b: r.b, c: r.c, sp: i > 0 || pend }); pend = false } else if (i > 0) pend = true
      })
    })
    const lines = [[]]
    let lw = 0
    this.pdf.setFontSize(size)
    for (const wd of words) {
      if (!wd.t) continue
      this.pdf.setFont('helvetica', wd.b ? 'bold' : 'normal')
      wd.w = this.measure(wd.t)
      const sw = wd.sp && lines[lines.length - 1].length ? this.measure(' ') : 0
      if (lines[lines.length - 1].length && lw + sw + wd.w > w) { lines.push([]); lw = 0; wd.gap = 0 } else wd.gap = sw
      lines[lines.length - 1].push(wd)
      lw += wd.gap + wd.w
    }
    return lines
  }
  drawLine(words, x, y, size, color) {
    let cx = x
    for (const wd of words) {
      cx += wd.gap
      this.font(size, wd.b ? 'bold' : 'normal', wd.c || color)
      this.pdf.text(wd.t, cx, y)
      cx += wd.w
    }
  }

  // ------------------------------------------------------------ páginas
  cover() {
    const p = this.pdf, M = this.M
    this.fill(COL.navy); p.rect(0, 0, this.W, 48, 'F')
    this.fill(COL.orange); p.rect(0, 48, this.W, 1.1, 'F')
    this.font(7.5, 'bold', COL.sky); this.text('BIKE RUSH · SANTANDER', M, 13, { charSpace: 0.6 })
    this.font(7.5, 'normal', '#a9b6c8'); this.text(this.meta.tag, this.W - M, 13, { align: 'right' })
    this.font(20, 'bold', '#ffffff')
    const t = this.layout(this.meta.title, this.CW, 20)
    let y = 26
    t.forEach((l) => { this.drawLine(l, M, y, 20, '#ffffff'); y += this.lh(20, 1.15) })
    this.font(9.5, 'normal', '#c9d4e3')
    this.layout(this.meta.subtitle, this.CW, 9.5).forEach((l) => { this.drawLine(l, M, y + 1, 9.5, '#c9d4e3'); y += this.lh(9.5) })
    this.font(7.5, 'normal', '#a9b6c8')
    const d = this.date.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
    const h = this.date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
    this.text(`Generado el ${d}, ${h}`, this.W - M, 43, { align: 'right' })
    this.y = 60
  }
  page() {
    this.pdf.addPage()
    this.font(7.5, 'bold', COL.blue); this.text('BIKE RUSH', this.M, 11, { charSpace: 0.4 })
    this.font(7.5, 'normal', COL.muted); this.text(this.meta.title, this.M + 19, 11)
    this.draw(COL.line); this.line(this.M, 14, this.W - this.M, 14)
    this.y = 23
  }
  ensure(h) { if (this.y + h > this.bottom) this.page() }
  gap(h = 4) { this.y += h }

  finish(note) {
    const n = this.pdf.getNumberOfPages()
    for (let i = 1; i <= n; i++) {
      this.pdf.setPage(i)
      this.draw(COL.line); this.line(this.M, this.H - 12.5, this.W - this.M, this.H - 12.5)
      this.font(6.8, 'normal', COL.faint)
      this.text(note, this.M, this.H - 8.5)
      this.text(`Página ${i} de ${n}`, this.W - this.M, this.H - 8.5, { align: 'right' })
    }
    return this.pdf
  }

  // ------------------------------------------------------------ bloques de texto
  section(title, kicker, keep = 0) {
    this.ensure((kicker ? 30 : 24) + keep)
    this.y += 3
    if (kicker) { this.font(7, 'bold', COL.muted); this.text(kicker.toUpperCase(), this.M, this.y, { charSpace: 0.4 }); this.y += 5 }
    this.fill(COL.orange); this.pdf.rect(this.M, this.y - 4.2, 1.3, 5.4, 'F')
    this.font(13, 'bold', COL.ink); this.text(title, this.M + 4, this.y)
    this.y += 6.5
  }
  sub(title) {
    this.ensure(14)
    this.font(9.5, 'bold', COL.ink); this.text(title, this.M, this.y + 1)
    this.y += 5.5
  }
  para(runs, { size = 9.2, color = COL.text, x = this.M, w = this.CW, after = 2.5 } = {}) {
    const lh = this.lh(size)
    this.layout(runs, w, size).forEach((l) => { this.ensure(lh); this.drawLine(l, x, this.y + lh * 0.72, size, color); this.y += lh })
    this.y += after
  }
  bullets(items, { size = 9.2, color = COL.text, mark = COL.blue, after = 1.6 } = {}) {
    const lh = this.lh(size), ind = 4.5
    items.forEach((it) => {
      const lines = this.layout(it, this.CW - ind, size)
      this.ensure(Math.min(lines.length, 2) * lh)
      this.fill(mark); this.pdf.circle(this.M + 1.2, this.y + lh * 0.72 - 1.05, 0.75, 'F')
      lines.forEach((l) => { this.ensure(lh); this.drawLine(l, this.M + ind, this.y + lh * 0.72, size, color); this.y += lh })
      this.y += after
    })
    this.y += 1
  }
  /** Recuadro destacado con barra lateral de color */
  callout(runs, { color = COL.blue, title, size = 9.2 } = {}) {
    const pad = 4, w = this.CW - pad * 2 - 2, lh = this.lh(size)
    const lines = this.layout(runs, w, size)
    const h = lines.length * lh + pad * 2 + (title ? 5.5 : 0)
    this.ensure(h + 2)
    this.fill(mix(color, '#ffffff', 0.9)); this.pdf.rect(this.M, this.y, this.CW, h, 'F')
    this.fill(color); this.pdf.rect(this.M, this.y, 1.4, h, 'F')
    let y = this.y + pad
    if (title) { this.font(8, 'bold', color); this.text(title.toUpperCase(), this.M + pad + 2, y + 3, { charSpace: 0.3 }); y += 5.5 }
    lines.forEach((l) => { this.drawLine(l, this.M + pad + 2, y + lh * 0.72, size, COL.text); y += lh })
    this.y += h + 4
  }
  /** Fila de indicadores: [{ label, value, sub, color }] */
  kpis(items) {
    const gap = 3, n = items.length, w = (this.CW - gap * (n - 1)) / n, h = 25
    this.ensure(h + 3)
    items.forEach((k, i) => {
      const x = this.M + i * (w + gap)
      this.fill(COL.soft); this.pdf.roundedRect(x, this.y, w, h, 1.6, 1.6, 'F')
      this.fill(k.color || COL.blue); this.pdf.rect(x, this.y + 3, 0.9, h - 6, 'F')
      this.font(6.8, 'bold', COL.muted); this.text(k.label.toUpperCase(), x + 4, this.y + 6, { charSpace: 0.25 })
      this.font(15, 'bold', k.color || COL.ink); this.text(k.value, x + 4, this.y + 14)
      if (k.sub) this.layout(k.sub, w - 7, 7).slice(0, 2).forEach((l, j) => this.drawLine(l, x + 4, this.y + 18.6 + j * 3.1, 7, COL.muted))
    })
    this.y += h + 5
  }

  /** Tabla: cols [{ h, w (fracción), align }], rows [{ cells, hl, bold, colors }] */
  table(cols, rows, { size = 8.2, after = 4, keep = false } = {}) {
    const W = this.CW, xs = [], ws = cols.map((c) => c.w * W)
    ws.reduce((x, w) => (xs.push(x), x + w), this.M)
    const lh = this.lh(size, 1.3), padY = 1.6
    const heads = cols.map((c, i) => this.layout([{ t: c.h.toUpperCase(), b: true }], ws[i] - 3, 6.6))
    const headH = Math.max(...heads.map((l) => l.length)) * 2.8 + 2.6
    const head = () => {
      this.ensure(headH + 8)
      heads.forEach((lines, i) => {
        const c = cols[i]
        lines.forEach((l, j) => {
          const lw = l.reduce((s, wd) => s + wd.gap + wd.w, 0)
          const tx = c.align === 'right' ? xs[i] + ws[i] - 1.5 - lw : c.align === 'center' ? xs[i] + (ws[i] - lw) / 2 : xs[i] + 1.5
          this.drawLine(l, tx, this.y + 2.8 + j * 2.8, 6.6, COL.muted)
        })
      })
      this.y += headH
      this.draw(COL.ink, 0.35); this.line(this.M, this.y, this.M + W, this.y)
    }
    const cellsOf = (r) => r.cells.map((v, i) => this.layout(r.bold || cols[i].bold ? [{ t: String(v), b: true }] : String(v), ws[i] - 3, size))
    const heightOf = (cells) => Math.max(...cells.map((c) => c.length)) * lh + padY * 2
    if (keep) { const total = headH + rows.reduce((s, r) => s + heightOf(cellsOf(r)), 0); if (total < this.bottom - 23) this.ensure(total + 2) }
    head()
    rows.forEach((r) => {
      const cells = cellsOf(r)
      const h = heightOf(cells)
      if (this.y + h > this.bottom) { this.page(); head() }
      if (r.hl) { this.fill(mix(COL.blue, '#ffffff', 0.88)); this.pdf.rect(this.M, this.y, W, h, 'F') }
      cells.forEach((lines, i) => {
        const c = cols[i]
        lines.forEach((l, j) => {
          const lw = l.reduce((s, wd) => s + wd.gap + wd.w, 0)
          const tx = c.align === 'right' ? xs[i] + ws[i] - 1.5 - lw : c.align === 'center' ? xs[i] + (ws[i] - lw) / 2 : xs[i] + 1.5
          const color = (r.colors && r.colors[i]) || COL.text
          this.drawLine(l, tx, this.y + padY + lh * 0.75 + j * lh, size, color)
        })
      })
      this.y += h
      this.draw(COL.line, 0.2); this.line(this.M, this.y, this.M + W, this.y)
    })
    this.y += after
  }

  // ------------------------------------------------------------ figuras
  /** Una o dos figuras en fila, con título y subtítulo: figs [{ title, sub, draw(x, y, w, h) }] */
  figures(figs, h = 52) {
    const gap = 7, n = figs.length, w = (this.CW - gap * (n - 1)) / n
    const head = Math.max(...figs.map((f) => (f.sub ? this.layout(f.sub, w, 7).length * 3 : 0))) + 5.5
    this.ensure(head + h + 4)
    figs.forEach((f, i) => {
      const x = this.M + i * (w + gap)
      this.font(9, 'bold', COL.ink); this.text(f.title, x, this.y + 1)
      if (f.sub) this.layout(f.sub, w, 7).forEach((l, j) => this.drawLine(l, x, this.y + 5 + j * 3, 7, COL.muted))
      f.draw(x, this.y + head, w, h)
    })
    this.y += head + h + 6
  }

  axisY(px, py, pw, ph, max, step, fmt) {
    for (let v = 0; v <= max + 1e-9; v += step) {
      const yy = py + ph - (v / max) * ph
      this.draw(v === 0 ? COL.faint : COL.line, v === 0 ? 0.3 : 0.15); this.line(px, yy, px + pw, yy)
      this.font(6.2, 'normal', COL.faint); this.text(fmt(v), px - 1.5, yy + 1, { align: 'right' })
    }
  }
  legend(items, x, y) {
    let cx = x
    this.font(6.6, 'normal', COL.muted)
    items.forEach((s) => {
      this.draw(s.color, 0.9); this.dash(s.dash); this.line(cx, y - 0.9, cx + 4.5, y - 0.9); this.dash(false)
      this.text(s.name, cx + 6, y)
      cx += 6 + this.tw(s.name) + 5
    })
  }

  /** Curva: labels (eje X), series [{ name, color, values, dash, area }], marker { i, label } */
  lineChart({ labels, series, fmtX = (l) => l, every = 3, fmtY = (v) => Math.round(v), marker, markers = marker ? [marker] : [] }) {
    return (x, y, w, h) => {
      const padL = 10, padB = 6, padT = 6, px = x + padL, py = y + padT, pw = w - padL - 1, ph = h - padT - padB
      const { max, step } = niceMax(Math.max(...series.flatMap((s) => s.values)))
      this.axisY(px, py, pw, ph, max, step, fmtY)
      const n = labels.length, X = (i) => px + (i / (n - 1)) * pw, Y = (v) => py + ph - (v / max) * ph
      this.font(6.2, 'normal', COL.faint)
      labels.forEach((l, i) => { if (i % every === 0) this.text(String(fmtX(l)), X(i), py + ph + 4, { align: 'center' }) })
      markers.forEach((mk, k) => {
        const c = mk.color || COL.orange, right = mk.i > n * 0.7
        this.draw(c, 0.3); this.dash(true); this.line(X(mk.i), py, X(mk.i), py + ph); this.dash(false)
        this.font(6.2, 'bold', c); this.text(mk.label, X(mk.i) + (right ? -1 : 1), py + 2.5 + k * 3.2, { align: right ? 'right' : 'left' })
      })
      series.forEach((s) => {
        const pts = s.values.map((v, i) => [X(i), Y(v)])
        if (s.area) { this.fill(s.color); this.alpha(0.12); this.poly([[X(0), Y(0)], ...pts, [X(n - 1), Y(0)]], 'F'); this.alpha(1) }
        this.draw(s.color, 0.7); this.dash(s.dash); this.poly(pts, 'S'); this.dash(false)
      })
      this.legend(series, px, y + 2)
    }
  }

  /** Barras verticales: items [{ label, value, color, hl }] */
  barChart({ items, fmt = (v) => Math.round(v), color = COL.blue }) {
    return (x, y, w, h) => {
      const padL = 10, padB = 8, padT = 4, px = x + padL, py = y + padT, pw = w - padL - 1, ph = h - padT - padB
      const { max, step } = niceMax(Math.max(...items.map((d) => d.value)))
      this.axisY(px, py, pw, ph, max, step, (v) => Math.round(v))
      const slot = pw / items.length, bw = Math.min(slot * 0.66, 14)
      items.forEach((d, i) => {
        const bh = (d.value / max) * ph, bx = px + i * slot + (slot - bw) / 2
        this.fill(d.color || color); this.pdf.rect(bx, py + ph - bh, bw, bh, 'F')
        this.font(6, 'bold', COL.text); this.text(fmt(d.value), bx + bw / 2, py + ph - bh - 1.2, { align: 'center' })
        this.layout(d.label, slot - 0.6, 6).slice(0, 2).forEach((l, j) => {
          const lw = l.reduce((s, wd) => s + wd.gap + wd.w, 0)
          this.drawLine(l, bx + bw / 2 - lw / 2, py + ph + 3.6 + j * 2.6, 6, COL.muted)
        })
      })
    }
  }

  /** Barras horizontales: items [{ label, value, color, valueLabel }] */
  hbars({ items, max, fmt = (v) => Math.round(v), labelW = 30 }) {
    return (x, y, w, h) => {
      const m = max || Math.max(...items.map((d) => Math.abs(d.value))) * 1.15
      const rowH = Math.min(9, h / items.length), bx = x + labelW, bwMax = w - labelW - 14
      items.forEach((d, i) => {
        const cy = y + i * rowH + rowH / 2
        this.font(7.2, 'normal', COL.text); this.text(d.label, x, cy + 1.2)
        this.fill(COL.soft); this.pdf.rect(bx, cy - 2, bwMax, 4, 'F')
        this.fill(d.color || COL.blue); this.pdf.rect(bx, cy - 2, (Math.abs(d.value) / m) * bwMax, 4, 'F')
        this.font(7.2, 'bold', COL.text); this.text(d.valueLabel || fmt(d.value), bx + (Math.abs(d.value) / m) * bwMax + 1.5, cy + 1.2)
      })
    }
  }

  /** Tornado: por cada factor, mínimo y máximo alcanzables; línea con el valor actual */
  tornado({ rows, cur, fmt = (v) => Math.round(v), labelW = 34 }) {
    return (x, y, w, h) => {
      const { max, step } = niceMax(Math.max(...rows.map((r) => r.max), cur))
      const px = x + labelW, pw = w - labelW - 2, rowH = (h - 7) / rows.length, X = (v) => px + (v / max) * pw
      for (let v = 0; v <= max + 1e-9; v += step) {
        this.draw(COL.line, 0.15); this.line(X(v), y, X(v), y + h - 7)
        this.font(6.2, 'normal', COL.faint); this.text(String(Math.round(v)), X(v), y + h - 3, { align: 'center' })
      }
      rows.forEach((r, i) => {
        const cy = y + i * rowH + rowH / 2
        this.font(7.4, 'bold', COL.ink); this.text(r.label, x, cy - 0.2)
        this.font(6.2, 'normal', COL.muted); this.text(r.note || '', x, cy + 2.8)
        this.fill(mix(COL.blue, '#ffffff', 0.55)); this.pdf.rect(X(r.min), cy - 2.4, Math.max(0.6, X(r.max) - X(r.min)), 4.8, 'F')
        this.font(6.2, 'normal', COL.muted)
        this.text(`${fmt(r.min)}${r.minLab ? ` (${r.minLab})` : ''}`, X(r.min) - 1.2, cy + 1, { align: 'right' })
        this.text(`${fmt(r.max)}${r.maxLab ? ` (${r.maxLab})` : ''}`, X(r.max) + 1.2, cy + 1)
      })
      this.draw(COL.orange, 0.45); this.dash(true); this.line(X(cur), y - 1, X(cur), y + h - 7); this.dash(false)
      this.font(6.4, 'bold', COL.orange); this.text(`Escenario actual: ${fmt(cur)}`, X(cur) + 1, y - 1.6)
    }
  }

  /** Dispersión con etiquetas: points [{ x, y, label, color, me }] */
  scatter({ points, fmtX = (v) => Math.round(v), fmtY = (v) => Math.round(v), xLab, yLab }) {
    return (x, y, w, h) => {
      const padL = 13, padB = 10, padT = 3, px = x + padL, py = y + padT, pw = w - padL - 14, ph = h - padT - padB
      const xs = points.map((p) => p.x), ys = points.map((p) => p.y)
      const sx = niceStep(Math.max(...xs) - Math.min(...xs) || 1), x0 = Math.floor(Math.min(...xs) / sx) * sx, x1 = Math.ceil(Math.max(...xs) / sx) * sx
      const { max: y1, step: sy } = niceMax(Math.max(...ys))
      const X = (v) => px + ((v - x0) / (x1 - x0)) * pw, Y = (v) => py + ph - (v / y1) * ph
      this.axisY(px, py, pw, ph, y1, sy, fmtY)
      for (let v = x0; v <= x1 + 1e-9; v += sx) {
        this.draw(COL.line, 0.15); this.line(X(v), py, X(v), py + ph)
        this.font(6.2, 'normal', COL.faint); this.text(fmtX(v), X(v), py + ph + 3.8, { align: 'center' })
      }
      this.font(6.6, 'bold', COL.muted)
      this.text(xLab, px + pw / 2, py + ph + 8.4, { align: 'center' })
      this.text(yLab, px - 9, py + ph / 2, { angle: 90, align: 'center' })
      // etiquetas: a la derecha si cabe; si no, arriba, abajo o a la izquierda (sin pisar puntos ni otras etiquetas)
      const boxes = points.map((p) => ({ x0: X(p.x) - 1.6, x1: X(p.x) + 1.6, y0: Y(p.y) - 1.6, y1: Y(p.y) + 1.6 }))
      const hit = (b) => boxes.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0)
      points.forEach((p) => {
        const cx = X(p.x), cy = Y(p.y)
        if (p.me) { this.draw(COL.ink, 0.45); this.pdf.circle(cx, cy, 2.4, 'S') }
        this.fill(p.color); this.pdf.circle(cx, cy, 1.25, 'F')
        this.font(6.4, p.me ? 'bold' : 'normal', p.me ? COL.ink : COL.muted)
        const lw = this.tw(p.label), d = p.me ? 3.2 : 2.4
        const spots = [[cx + d, cy + 1, 'left'], [cx - lw / 2, cy - d - 0.6, 'left'], [cx - lw / 2, cy + d + 2.4, 'left'], [cx - d - lw, cy + 1, 'left']]
        const at = spots.map(([tx, ty]) => ({ tx, ty, b: { x0: tx, x1: tx + lw, y0: ty - 2.3, y1: ty + 0.6 } })).find((s) => !hit(s.b)) || { tx: cx + d, ty: cy + 1, b: { x0: 0, x1: 0, y0: 0, y1: 0 } }
        boxes.push(at.b)
        this.text(p.label, at.tx, at.ty)
      })
    }
  }
}
