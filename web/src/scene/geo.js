import * as THREE from 'three'

// ---------- utilidades
export function rng(seed = 1) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}
export const lerp = (a, b, t) => a + (b - a) * t
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
/** Objetos temporales para colocar instancias en cada fotograma sin crear basura; z es la matriz que oculta una instancia */
export const scratch = () => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), d: new THREE.Vector3(), s: new THREE.Vector3(), e: new THREE.Euler(), z: new THREE.Matrix4().makeScale(0, 0, 0) })
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }

export function inPoly([x, z], poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j]
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz))
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz))
}
export function distToPath([x, z], pts, closed = true) {
  let d = Infinity
  const n = pts.length
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i], b = pts[(i + 1) % n]
    d = Math.min(d, segDist(x, z, a[0], a[1], b[0], b[1]))
  }
  return d
}

// ---------- Santander estilizado (x = este, z = sur). La bahía queda al sur.
export const LAND = [
  [-44, -2], [-43, -9], [-38, -15], [-31, -21], [-22, -25], [-12, -27.5], [-2, -29], [8, -30], [18, -31],
  [24, -31.5], [29, -30.5], [33, -28], [35.5, -24], [36, -19], [37.2, -15], [38.2, -10], [38.4, -6],
  [39.5, -3.5], [38.6, -1], [38.8, 2], [41, 3.4], [45.5, 4.4], [49.2, 7], [50.6, 11], [49, 15], [44.5, 17],
  [40, 15.8], [36.5, 13.2], [32, 12.2], [26, 11.6], [18, 12], [12, 12.3], [6, 12.4], [0, 12.6],
  [-8, 13.4], [-16, 14.6], [-24, 15.5], [-32, 15.8], [-38, 14], [-42, 9], [-44.5, 3],
]
// Orilla sur (bahía de Santander): Somo, Pedreña, El Puntal y Peña Cabarga
export const SOUTH = [
  [-56, 34], [-40, 30.5], [-26, 31.5], [-12, 33], [2, 32], [14, 30.5], [26, 31], [34, 34.5], [40, 40],
  [36, 48], [20, 54], [0, 58], [-20, 57], [-40, 52], [-56, 45],
]
export const PUNTAL = [[22, 29.5], [36, 24], [46, 21.5], [50, 23], [44, 26.5], [34, 30], [26, 31.5]]

export const SEA_R = 74

// Zonas urbanas pavimentadas
export const URBAN = [
  [[-40, 13.5], [-41, 4], [-36, -4], [-26, -8], [-14, -9], [0, -12], [14, -12], [22, -6], [26, 2], [30, 10.5], [20, 10.8], [0, 11.3], [-20, 13.6]],
  [[16, -8], [20, -20], [28, -24], [34, -20], [36.4, -13], [36.6, -4], [35.5, 4], [30, 6], [24, 2]],
]

// Sección tipo de las vías (unidades de la escena)
export const X = {
  bikeBase: 1.5, bikeLane: 1.1,      // carril bici: base gris + banda roja
  ringOffset: 2.3, ringAsphalt: 1.6, ringCurb: 2.6, // avenida paralela al anillo ciclista (hacia el interior)
  promOffset: 1.35, promWidth: 0.9,  // paseo peatonal hacia el mar
  loopWalk: 2.4,                     // aceras a ambos lados de los otros carriles bici
  streetAsphalt: 1.6, streetCurb: 2.6,
  lightOffset: 1.0,
}

// Recorridos ciclistas (bucles cerrados)
export const LOOPS = [
  { name: 'Anillo de la bahía', pts: [[-36, 9], [-26, 12], [-16, 11.6], [-6, 10], [4, 10.1], [14, 10.2], [24, 9.4], [31, 9.8], [35.4, 6.5], [35.6, 0], [34.6, -8], [34.2, -15], [31.5, -22.5], [24, -27], [12, -26.5], [0, -25.2], [-12, -23.5], [-24, -20.5], [-33, -15], [-39.5, -7], [-40.5, 2]] },
  { name: 'Centro', pts: [[-18.5, 1.2], [-9, 1.4], [1, 1.2], [10.5, 0.6], [11.5, -7.5], [4, -10], [-8, -10], [-18.2, -6.5]] },
  { name: 'La Magdalena', pts: [[38.8, 8.2], [41, 6.6], [41.9, 8.8], [41.6, 12], [40.2, 13.5], [38.4, 11.4]] },
  { name: 'Lomas del oeste', pts: [[-33, -6.5], [-27, -13], [-18, -16.5], [-9, -17.2], [-6, -13.5], [-14, -12.5], [-24, -9]] },
]

// Lugares emblemáticos (posición; r = radio aproximado para etiquetas/cámara)
export const LANDMARKS = {
  magdalena: { name: 'Palacio de la Magdalena', pos: [46.3, 10.8] },
  botin: { name: 'Centro Botín', pos: [5, 14.2] },
  catedral: { name: 'Catedral de Santander', pos: [-5, 4.6] },
  banco: { name: 'Banco Santander (el Arco)', pos: [-13, 5.2] },
  ayto: { name: 'Ayuntamiento', pos: [-8, -6.5] },
  mercado: { name: 'Mercado de la Esperanza', pos: [-2.8, -6.6] },
  porticada: { name: 'Plaza Porticada', pos: [3.6, -6.5] },
  pereda: { name: 'Jardines de Pereda', pos: [1.2, 4.6] },
  casino: { name: 'Gran Casino del Sardinero', pos: [29.3, -5] },
  hotel: { name: 'Hotel Real', pos: [29.6, 3.4] },
  faro: { name: 'Faro de Cabo Mayor', pos: [27, -29.2] },
  estadio: { name: 'Estadio El Sardinero', pos: [19.8, -18.4] },
  grua: { name: 'Grúa de Piedra', pos: [12.5, 12.75] },
  embarcadero: { name: 'Palacete del Embarcadero', pos: [10.6, 13.8] },
  puertochico: { name: 'Puertochico', pos: [23, 14] },
  puerto: { name: 'Puerto y Estación Marítima', pos: [-33, 13] },
  piquio: { name: 'Jardines de Piquío', pos: [38.4, -7.6] },
  mouro: { name: 'Isla de Mouro', pos: [57, 2] },
  cabarga: { name: 'Peña Cabarga', pos: [-24, 46] },
  somo: { name: 'Playa de Somo', pos: [30, 27] },
  sardinero: { name: 'Playas del Sardinero', pos: [38.8, -12] },
}

// Huellas reales en planta de cada monumento (rectángulos orientados: centro, ancho x, fondo z, giro)
export const FOOTPRINTS = {
  magdalena: { cx: 46.3, cz: 10.8, w: 6.4, d: 6.4, rot: 0, circle: 3.0 },
  catedral: { cx: -5, cz: 4.6, w: 5.2, d: 2.7, rot: 0.1 },
  bancoW: { cx: -15.9, cz: 5.2, w: 2.8, d: 2.2, rot: 0 },
  bancoE: { cx: -10.1, cz: 5.2, w: 2.8, d: 2.2, rot: 0 },
  ayto: { cx: -8, cz: -6.5, w: 3.6, d: 2.4, rot: 0 },
  mercado: { cx: -2.8, cz: -6.6, w: 3.4, d: 2.4, rot: 0 },
  porticada: { cx: 3.6, cz: -6.5, w: 4.4, d: 2.8, rot: 0 },
  pereda: { cx: 1.2, cz: 4.6, w: 4.6, d: 2.6, rot: 0 },
  casino: { cx: 29.3, cz: -5, w: 5.6, d: 3, rot: Math.PI / 2 },
  hotel: { cx: 29.6, cz: 3.4, w: 3.6, d: 1.9, rot: 0 },
  faro: { cx: 27.4, cz: -29.2, w: 2.6, d: 1.4, rot: 0 },
  estadio: { cx: 19.8, cz: -18.4, w: 9.4, d: 6.6, rot: 0.25 },
  puerto: { cx: -34.6, cz: 13.6, w: 3.4, d: 1.6, rot: 0, water: true },
}

// Encuadres de cámara para "volar" a cada zona
export const VIEWS = {
  overview: { label: 'Vista general', target: [4, 0, 2], pos: [-14, 62, 92] },
  centro: { label: 'Centro y Catedral', target: [-4, 0, 2], pos: [-13, 18, 30] },
  botin: { label: 'Centro Botín', target: [6, 1, 12], pos: [-2, 10, 30] },
  sardinero: { label: 'El Sardinero', target: [32, 0, -9], pos: [58, 18, 0] },
  magdalena: { label: 'La Magdalena', target: [44, 2, 10], pos: [60, 16, 30] },
  faro: { label: 'Cabo Mayor', target: [28, 2, -26], pos: [44, 16, -50] },
  puerto: { label: 'Puerto', target: [-32, 0, 12], pos: [-50, 16, 34] },
  top: { label: 'Plano', hidden: true, target: [3, 0, -6], pos: [3, 120, 2] },
}

export const shapeFrom = (poly) => {
  const s = new THREE.Shape()
  poly.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)))
  s.closePath()
  return s
}

export const curveFrom = (pts, y = 0.06) =>
  new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, y, z)), true, 'centripetal', 0.5)

// ---------- Ambiente a partir de los parámetros (hora, clima, temperatura)
const KEYS = [
  // h, cielo arriba, cielo abajo, luz sol, intensidad sol, ambiente
  [0, '#070b1d', '#141b3d', '#5a6fb5', 0.0, 0.32],
  [5, '#0a1028', '#1e2550', '#6a7cc0', 0.0, 0.34],
  [6.5, '#27315f', '#f0a36b', '#ffb37a', 0.6, 0.5],
  [8, '#4f86c9', '#f6d3a8', '#ffe2bd', 1.6, 0.7],
  [12, '#3c86d8', '#bfe0ff', '#fff6e8', 2.4, 0.85],
  [17, '#4c86cf', '#d8e6f5', '#fff0d8', 2.0, 0.8],
  [19.5, '#3b3570', '#ff8a5c', '#ff9a62', 0.9, 0.55],
  [21, '#121a40', '#3b2f63', '#7b80c9', 0.05, 0.38],
  [24, '#070b1d', '#141b3d', '#5a6fb5', 0.0, 0.32],
]
const tmpA = new THREE.Color(), tmpB = new THREE.Color()
const mixHex = (a, b, t) => tmpA.set(a).lerp(tmpB.set(b), t).clone()

export function environment({ hr, weathersit, tempC, heat = 0 }, frac = 0) {
  const h = hr + frac
  let k = 0
  while (k < KEYS.length - 2 && KEYS[k + 1][0] <= h) k++
  const A = KEYS[k], B = KEYS[k + 1]
  const t = clamp((h - A[0]) / (B[0] - A[0]))
  // weathersit puede ser fraccionario (transición suave entre climas, p. ej. en la simulación de tormenta)
  const W = (arr) => { const i = clamp(Math.floor(weathersit), 1, 4), j = Math.min(4, i + 1); return lerp(arr[i], arr[j], clamp(weathersit - i)) }
  const grey = W([0, 0, 0.42, 0.62, 0.8])
  const dark = W([0, 0, 0.18, 0.35, 0.55])
  const skyTop = mixHex(A[1], B[1], t), skyBot = mixHex(A[2], B[2], t)
  const g = new THREE.Color('#7d8796')
  skyTop.lerp(g, grey * 0.75).multiplyScalar(1 - dark * 0.6)
  skyBot.lerp(g, grey * 0.8).multiplyScalar(1 - dark * 0.5)
  // ola de calor: cielo blanquecino (calima) y horizonte dorado; sol más blanco y fuerte
  if (heat > 0) { skyTop.lerp(new THREE.Color('#b4c8d6'), heat * 0.5); skyBot.lerp(new THREE.Color('#f3cf98'), heat * 0.65) }
  const sunColor = mixHex(A[3], B[3], t).lerp(new THREE.Color('#c7d0dc'), grey * 0.7).lerp(new THREE.Color('#fff1d2'), heat * 0.6)
  const sun = lerp(A[4], B[4], t) * (1 - grey * 0.65) * (1 + heat * 0.3)
  const ambient = lerp(A[5], B[5], t) * (1 - dark * 0.35)
  // posición del sol: amanece por el este (+x) y se pone por el oeste
  const ang = ((h - 6) / 14) * Math.PI
  const sunPos = [Math.cos(ang) * 80, Math.max(8, Math.sin(ang) * 90), -30]
  const night = 1 - smooth(5.5, 8, h) + smooth(19.5, 21.5, h)
  const nightF = clamp(night)
  return {
    skyTop: `#${skyTop.getHexString()}`, skyBot: `#${skyBot.getHexString()}`,
    sunColor, sun, ambient, sunPos, night: nightF,
    fog: W([0, 0, 0.004, 0.007, 0.011]) + heat * 0.0028, heat,
    cold: clamp((6 - tempC) / 12), hot: clamp((tempC - 22) / 14),
    water: new THREE.Color('#1f7fa8').lerp(new THREE.Color('#0b2a4a'), nightF * 0.8).lerp(new THREE.Color('#4b5d6b'), grey * 0.5),
  }
}

// ---------- red viaria para coches (además de los carriles bici)
export function offsetPath(pts, d, closed = true) {
  const n = pts.length
  return pts.map((p, i) => {
    const a = closed || i > 0 ? pts[(i - 1 + n) % n] : p
    const b = closed || i < n - 1 ? pts[(i + 1) % n] : p
    let dx = b[0] - a[0], dz = b[1] - a[1]
    const l = Math.hypot(dx, dz) || 1
    dx /= l; dz /= l
    return [p[0] - dz * d, p[1] + dx * d]
  })
}

// Anillo ciclista muestreado y sentido "hacia el interior"
const RING_PTS = curveFrom(LOOPS[0].pts).getSpacedPoints(240).slice(0, -1).map((v) => [v.x, v.z])
const inlandScore = (q) => q.reduce((a, p) => a + (inPoly(p, LAND) ? distToPath(p, LAND) : -50), 0)
export const INWARD = inlandScore(offsetPath(RING_PTS, 2)) > inlandScore(offsetPath(RING_PTS, -2)) ? 1 : -1
export const RING_BIKE = RING_PTS
export const RING_ROAD = offsetPath(RING_PTS, X.ringOffset * INWARD)
export const PROMENADE = offsetPath(RING_PTS, -X.promOffset * INWARD)

// Calles para coches (polilíneas abiertas: los coches van y vuelven). Sus extremos se ajustan a la avenida.
const STREET_DEF = [
  { name: 'Calle Burgos', pts: [[-37, -1], [-28, -2.2], [-18, -3.4], [-6, -3.6], [6, -3.4], [16, -4.5], [23, -8], [33, -11]] },
  { name: 'Calle San Fernando', pts: [[-13, 9], [-13, 2], [-13.4, -6], [-14.5, -13.5], [-14.5, -21]] },
  { name: 'Calle Cádiz', pts: [[16.2, 8], [16.4, 2], [16.4, -4.5]] },
  { name: 'Calle Joaquín Costa', pts: [[26, 8], [25.8, 0], [25.8, -8], [26.6, -16], [28, -24]] },
]
function snapEnd(p) {
  let best = null, bd = 1e9
  for (const q of RING_ROAD) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = q } }
  return bd < 4.5 ? [best[0], best[1]] : p
}
const STREETS = STREET_DEF.map((s) => {
  const pts = s.pts.slice()
  pts[0] = snapEnd(pts[0]); pts[pts.length - 1] = snapEnd(pts[pts.length - 1])
  return { ...s, pts }
})
export const STREET_PTS = STREETS.map((s) => new THREE.CatmullRomCurve3(s.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal').getSpacedPoints(90).map((v) => [v.x, v.z]))

// Todas las franjas ocupadas por vías (para edificios, árboles y auditoría). hw = semiancho total.
export const ROADS = [
  ...LOOPS.map((l, i) => ({ name: 'bici:' + l.name, kind: 'bike', closed: true, hw: i === 0 ? X.bikeBase / 2 : X.loopWalk / 2,
    pts: i === 0 ? RING_PTS : curveFrom(l.pts).getSpacedPoints(160).slice(0, -1).map((v) => [v.x, v.z]) })),
  { name: 'avenida', kind: 'car', closed: true, hw: X.ringCurb / 2, pts: RING_ROAD },
  { name: 'paseo', kind: 'walk', closed: true, hw: X.promWidth / 2, pts: PROMENADE },
  ...STREETS.map((s, i) => ({ name: 'calle:' + s.name, kind: 'car', closed: false, hw: X.streetCurb / 2, pts: STREET_PTS[i] })),
]

// ---------- geometría de rectángulos orientados
export function rectCorners({ cx, cz, w, d, rot }) {
  const c = Math.cos(rot), s = Math.sin(rot)
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]) => [cx + x * c + z * s, cz - x * s + z * c])
}
function segSeg(a, b, c, d) {
  const f = (p, q, r) => { const dx = r[0] - q[0], dz = r[1] - q[1], l = dx * dx + dz * dz; const t = l ? clamp(((p[0] - q[0]) * dx + (p[1] - q[1]) * dz) / l) : 0; return Math.hypot(p[0] - q[0] - t * dx, p[1] - q[1] - t * dz) }
  return Math.min(f(a, c, d), f(b, c, d), f(c, a, b), f(d, a, b))
}
/** Distancia de una polilínea a la huella (0 si la toca) */
export function rectDist(f, pts, closed = true) {
  if (f.circle) return Math.max(0, distToPath([f.cx, f.cz], pts, closed) - f.circle)
  const R = rectCorners(f)
  if (pts.some((p) => inPoly(p, R))) return 0
  let d = Infinity
  const n = pts.length
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < 4; k++) d = Math.min(d, segSeg(pts[i], pts[(i + 1) % n], R[k], R[(k + 1) % 4]))
  return d
}
export function pointRectDist(p, f) {
  if (f.circle) return Math.max(0, Math.hypot(p[0] - f.cx, p[1] - f.cz) - f.circle)
  const R = rectCorners(f)
  if (inPoly(p, R)) return 0
  return distToPath(p, R, true)
}

/** ¿Se solapan dos rectángulos orientados? (teorema del eje separador) */
export function rectsOverlap(A, B, gap = 0) {
  const a = rectCorners({ ...A, w: A.w + gap, d: A.d + gap }), b = rectCorners({ ...B, w: B.w + gap, d: B.d + gap })
  for (const poly of [a, b]) for (let i = 0; i < 4; i++) {
    const p = poly[i], q = poly[(i + 1) % 4], nx = -(q[1] - p[1]), nz = q[0] - p[0]
    let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity
    for (const c of a) { const v = c[0] * nx + c[1] * nz; amin = Math.min(amin, v); amax = Math.max(amax, v) }
    for (const c of b) { const v = c[0] * nx + c[1] * nz; bmin = Math.min(bmin, v); bmax = Math.max(bmax, v) }
    if (amax < bmin || bmax < amin) return false
  }
  return true
}
/** Distancia mínima entre un rectángulo y la costa */
export function rectCoast(f) { return Math.min(...rectCorners(f).map((c) => (inPoly(c, LAND) ? distToPath(c, LAND) : -1))) }
