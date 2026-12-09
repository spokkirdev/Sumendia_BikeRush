// Trazado urbano generado de forma determinista y SIN solapes:
// cada objeto respeta la franja de todas las vías (ROADS), las huellas de los monumentos y la costa.
// Lo usa la escena (City) y la auditoría (tools/audit.mjs).
import {
  LAND, URBAN, LOOPS, ROADS, FOOTPRINTS, RING_ROAD, RING_BIKE, PROMENADE, STREET_PTS, INWARD, X, LANDMARKS,
  rng, inPoly, distToPath, pointRectDist, offsetPath, curveFrom, rectDist, rectsOverlap, rectCoast,
} from './geo.js'

const FP = Object.values(FOOTPRINTS)
const roadClear = (p, r, margin = 0.2, skip = []) => ROADS.every((R) => skip.includes(R.name) || distToPath(p, R.pts, R.closed) >= R.hw + r + margin)
const fpClear = (p, r, margin = 0.3, skip = []) => Object.entries(FOOTPRINTS).every(([k, f]) => skip.includes(k) || pointRectDist(p, f) >= r + margin)
const coastClear = (p, r) => inPoly(p, LAND) && distToPath(p, LAND) >= r + 0.6
const objs = []
const objClear = (p, r, list = objs) => list.every((o) => !o.solid || (o.rect ? pointRectDist(p, o.rect) >= r : Math.hypot(o.x - p[0], o.z - p[1]) >= (o.core || o.r) + r))

const FACADE = {
  pereda: ['#f6efe1', '#f4ead6', '#efe0c4', '#f8f4ea', '#ecdcc0'],
  ensanche: ['#f1dcb4', '#e9c48f', '#f2d6c9', '#dfe6ea', '#f4d58d', '#e9a984', '#f8e9d2', '#d9c7b0', '#cfe3d8'],
  tower: ['#d9dde0', '#e7e3da', '#c9d3db', '#efe9df'],
  villa: ['#fbf8f2', '#f6f0e4', '#f2e6d4', '#fdfbf6'],
  house: ['#f3ede0', '#efe3c8', '#e8d3b0', '#f0e6da', '#e7c9a8'],
  warehouse: ['#c8ccd2', '#b9a58c', '#d1c3ad', '#9fb0bf'],
  modern: ['#9fb7c9', '#b7c7d3', '#8fa9bd'],
}
const ROOF = { slate: ['#4d5866', '#56606e', '#3f4955'], tile: ['#a8513b', '#b65f45', '#9b4a36', '#c06a4c'], flat: ['#cfc9bd', '#bdb7ab'] }
const pick = (r, a) => a[Math.floor(r() * a.length)]

// ---------------------------------------------------------------- comprobación precisa de un edificio (rectángulo orientado)
const FP_LIST = Object.values(FOOTPRINTS)
const blds = []
function fits(f) {
  const half = Math.hypot(f.w, f.d) / 2
  for (const R of ROADS) {
    const dc = distToPath([f.cx, f.cz], R.pts, R.closed)
    if (dc > R.hw + half + 0.2) continue
    if (dc < R.hw) return false
    if (rectDist(f, R.pts, R.closed) < R.hw + 0.14) return false
  }
  for (const F of FP_LIST) {
    if (F.circle) { if (Math.hypot(F.cx - f.cx, F.cz - f.cz) < F.circle + half + 0.3) return false; continue }
    if (Math.hypot(F.cx - f.cx, F.cz - f.cz) < Math.hypot(F.w, F.d) / 2 + half + 0.3 && rectsOverlap(F, f, 0.45)) return false
  }
  if (rectCoast(f) < 0.55) return false
  // sólo dentro del anillo ciclista (el frente marítimo queda libre: paseo, jardines y playa)
  if (!inPoly([f.cx, f.cz], RING_BIKE)) return false
  for (const o of blds) if (Math.hypot(o.cx - f.cx, o.cz - f.cz) < 3.2 && rectsOverlap(o, f, 0.16)) return false
  for (const o of objs) if (o.type !== 'edificio' && o.solid && pointRectDist([o.x, o.z], f) < (o.core || o.r)) return false
  return true
}
function addBuilding(f, kind, r, front = 0) {
  let { w, d } = f
  let h, roofType, roof, mirador = false
  switch (kind) {
    case 'pereda': h = 3.0 + r() * 0.6; roofType = 'mansard'; roof = pick(r, ROOF.slate); mirador = true; break
    case 'ensanche': h = 1.9 + r() * 1.8; roofType = r() < 0.5 ? 'flat' : 'hip'; roof = roofType === 'flat' ? pick(r, ROOF.flat) : pick(r, ROOF.tile); mirador = r() < 0.6; break
    case 'tower': h = r() < 0.55 ? 4.6 + r() * 2.6 : 2.4 + r(); roofType = 'flat'; roof = pick(r, ROOF.flat); break
    case 'villa': h = 1.0 + r() * 0.8; roofType = 'hip'; roof = r() < 0.6 ? pick(r, ROOF.slate) : pick(r, ROOF.tile); break
    case 'warehouse': h = 0.9 + r() * 0.5; roofType = 'gable'; roof = pick(r, ['#8c939c', '#a0522d', '#6f7a86']); break
    case 'modern': h = 2.8 + r() * 1.6; roofType = 'flat'; roof = pick(r, ROOF.flat); break
    default: h = 0.7 + r() * 0.5; roofType = 'hip'; roof = pick(r, ROOF.tile)
  }
  blds.push(f)
  objs.push({ type: 'edificio', kind, x: f.cx, z: f.cz, w, d, h, rot: f.rot, rect: f, r: Math.hypot(w, d) / 2, core: Math.min(w, d) / 2, solid: true,
    c: pick(r, FACADE[kind] || FACADE.house), roof, roofType, mirador, front })
}
const SIZES = {
  pereda: [[2.3, 2.0], [1.9, 1.9], [1.5, 1.8]], ensanche: [[2.4, 2.0], [2.0, 1.9], [1.7, 1.6], [1.35, 1.3]], tower: [[1.8, 1.8], [1.5, 1.5]],
  villa: [[1.7, 1.5], [1.4, 1.2], [1.1, 1.0]], warehouse: [[2.4, 1.7], [1.9, 1.4]], house: [[1.3, 1.1], [1.05, 0.95], [0.85, 0.8]], modern: [[2.2, 1.9], [1.9, 1.7]],
}
function zoneOf([x, z]) {
  if (x < -27 && z > 2) return 'warehouse'
  if (x > 36.5 && z > 2) return null // Magdalena: parque
  if (x > 20 && x < 33 && z < -23) return null // Mataleñas: parque
  if (x > 17.5) return 'villa'
  if (x < -15 && z < -6) return 'tower'
  if (URBAN.some((u) => inPoly([x, z], u)) && z > -12.5) return 'ensanche'
  return 'house'
}

// ---------------------------------------------------------------- 1. Fachadas alineadas a las vías (manzanas)
function frontage() {
  const r = rng(91)
  const fronts = ROADS.filter((R) => R.kind !== 'walk')
  for (const R of fronts) for (const side of [1, -1]) {
    const isRing = R.name === 'bici:Anillo de la bahía'
    if (isRing) continue // al anillo ya le da fachada la avenida
    const n = R.pts.length
    let acc = 99
    for (let i = 1; i < n - 1; i++) {
      const a = R.pts[i - 1], b = R.pts[(i + 1) % n], p = R.pts[i]
      acc += Math.hypot(p[0] - a[0], p[1] - a[1]) / 2
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz); dx /= l; dz /= l
      const probe = [p[0] - dz * side * (R.hw + 1.2), p[1] + dx * side * (R.hw + 1.2)]
      const kind0 = zoneOf(probe)
      if (!kind0) continue
      const bay = R.name === 'avenida' && probe[1] > 2.5 && probe[0] > -27 && probe[0] < 25
      const kind = bay ? 'pereda' : kind0 === 'ensanche' && r() < 0.07 && p[0] > 0 ? 'modern' : kind0
      const sizes = SIZES[kind]
      const [w0] = sizes[0]
      if (acc < Math.min(w0, 1.6) + 0.2) continue
      for (const [w, d] of sizes) {
        const off = R.hw + d / 2 + 0.18
        const f = { cx: p[0] - dz * side * off, cz: p[1] + dx * side * off, w, d, rot: Math.atan2(-dz, dx) }
        if (fits(f)) { addBuilding(f, kind, r, -side); acc = 0; break }
      }
    }
  }
}

// ---------------------------------------------------------------- 2. Relleno del interior de las manzanas
function grid() {
  const r = rng(42), step = 0.9
  const dens = { ensanche: 1, warehouse: 0.85, tower: 0.45, villa: 0.85, house: 0.6, modern: 1 }
  for (let x = -44; x <= 41; x += step) for (let z = -31; z <= 15; z += step) {
    const p = [x + (r() - 0.5) * 0.3, z + (r() - 0.5) * 0.3]
    const kind = zoneOf(p)
    if (!kind || r() > dens[kind] || !inPoly(p, LAND)) continue
    const rot = (r() - 0.5) * 0.1
    for (const [w, d] of SIZES[kind]) {
      const f = { cx: p[0], cz: p[1], w, d, rot }
      if (fits(f)) { addBuilding(f, kind, r); break }
    }
  }
}

// ---------------------------------------------------------------- 3. Árboles: parques, jardines y huecos
function trees() {
  const r = rng(5)
  const add = (cx, cz, rad, n, s = 1, skipFp = []) => {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, dd = Math.sqrt(r()) * rad
      const p = [cx + Math.cos(a) * dd, cz + Math.sin(a) * dd]
      const sc = s * (0.7 + r() * 0.5), tr = 0.5 * sc
      if (!coastClear(p, tr * 0.6) || !roadClear(p, tr, 0.1) || !fpClear(p, tr, 0.15, skipFp) || !objClear(p, tr * 0.7)) continue
      objs.push({ type: 'árbol', x: p[0], z: p[1], s: sc, k: r(), r: tr, core: tr * 0.6, solid: true })
    }
  }
  add(45, 10.5, 6.5, 600, 1.05) // península de la Magdalena
  add(27, -27, 4.5, 90) // Mataleñas
  const pe = FOOTPRINTS.pereda
  for (let i = 0; i < 16; i++) { const p = [pe.cx + (r() - 0.5) * (pe.w - 0.8), pe.cz + (r() - 0.5) * (pe.d - 0.6)]; if (Math.hypot(p[0] - pe.cx, p[1] - pe.cz) > 0.9 && objClear(p, 0.3)) objs.push({ type: 'árbol', x: p[0], z: p[1], s: 0.65, k: r(), r: 0.33, core: 0.25, solid: true, allow: ['pereda'] }) }
  add(38.4, -7.6, 1.2, 10, 0.6) // Piquío
  add(-24, -14, 13, 420) // jardines de las lomas
  add(2, -20, 10, 260)
  add(26, -10, 8, 160, 0.8)
  add(-10, -4, 9, 120, 0.75)
  add(-38, -6, 4, 30)
  // filas de tamarindos en el borde del paseo marítimo (lado mar)
  const edge = offsetPath(RING_BIKE, -(X.promOffset + X.promWidth / 2 + 0.35) * INWARD)
  let last = null
  edge.forEach((p) => {
    if (!(p[1] > 6 || p[0] > 33)) return
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 2.4) return
    if (!coastClear(p, 0.05) || !roadClear(p, 0.2, 0.05) || !fpClear(p, 0.3) || !objClear(p, 0.25)) return
    last = p
    objs.push({ type: 'árbol', x: p[0], z: p[1], s: 0.55, k: r(), r: 0.28, core: 0.2, solid: true })
  })
}

// ---------------------------------------------------------------- 4. Mobiliario: estaciones, farolas, bancos
function furniture() {
  // estaciones de bici: en el paseo (lado mar) del anillo y junto a los otros bucles
  const ring = RING_BIKE
  const stationAt = (pts, i, off, allow, loopIdx) => {
    const n = pts.length, a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n], p = pts[i]
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz); dx /= l; dz /= l
    const q = [p[0] - dz * off, p[1] + dx * off]
    if (!coastClear(q, 0.3) || !fpClear(q, 0.9) || !objClear(q, 0.85)) return false
    if (!roadClear(q, 0.85, 0.02, allow)) return false
    objs.push({ type: 'estación', x: q[0], z: q[1], ang: Math.atan2(dx, dz), r: 0.85, core: 0.8, solid: true, allow, loop: loopIdx, year2011: objs.filter((o) => o.type === 'estación').length % 2 === 0 })
    return true
  }
  for (let k = 0; k < 14; k++) { for (let t = 0; t < 6; t++) if (stationAt(ring, (Math.floor((k / 14) * ring.length) + t * 3) % ring.length, -1.75 * INWARD, ['paseo', 'bici:Anillo de la bahía'], 0)) break }
  LOOPS.slice(1).forEach((l, li) => {
    const pts = curveFrom(l.pts).getSpacedPoints(120).slice(0, -1).map((v) => [v.x, v.z])
    for (let k = 0; k < 3; k++) for (let t = 0; t < 8; t++) {
      const i = (Math.floor(((k + 0.3) / 3) * pts.length) + t * 4) % pts.length
      if (stationAt(pts, i, 1.75, ['bici:' + l.name], li + 1) || stationAt(pts, i, -1.75, ['bici:' + l.name], li + 1)) break
    }
  })
  // farolas: franja verde entre carril bici y avenida, y aceras de las calles
  const lamp = offsetPath(ring, X.lightOffset * INWARD)
  for (let i = 0; i < lamp.length; i += 4) {
    const p = lamp[i]
    if (objClear(p, 0.1) && fpClear(p, 0.1) && roadClear(p, 0.1, 0, ['avenida', 'bici:Anillo de la bahía'])) objs.push({ type: 'farola', x: p[0], z: p[1], r: 0.1, solid: true, allow: ['avenida', 'bici:Anillo de la bahía'] })
  }
  STREET_PTS.forEach((sp, si) => {
    ;[1.15, -1.15].forEach((o, k) => {
      const side = offsetPath(sp, o, false)
      for (let i = 4 + k * 4; i < side.length - 4; i += 9) {
        const p = side[i]
        if (objClear(p, 0.1) && fpClear(p, 0.1) && roadClear(p, 0.1, 0, [ 'calle:' + ['Calle Burgos', 'Calle San Fernando', 'Calle Cádiz', 'Calle Joaquín Costa'][si] ]))
          objs.push({ type: 'farola', x: p[0], z: p[1], r: 0.1, solid: true, allow: ['calle:' + ['Calle Burgos', 'Calle San Fernando', 'Calle Cádiz', 'Calle Joaquín Costa'][si]] })
      }
    })
  })
  // bancos mirando al mar en el paseo
  const bench = offsetPath(ring, -(X.promOffset + X.promWidth / 2 + 0.25) * INWARD)
  let last = null
  bench.forEach((p, i) => {
    if (!(p[1] > 6 || p[0] > 33)) return
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 3.1) return
    const a = bench[(i - 1 + bench.length) % bench.length], b = bench[(i + 1) % bench.length]
    if (!coastClear(p, 0.05) || !objClear(p, 0.3) || !fpClear(p, 0.3) || !roadClear(p, 0.1, 0.0, ['paseo'])) return
    last = p
    objs.push({ type: 'banco', x: p[0], z: p[1], ang: Math.atan2(-(b[1] - a[1]), b[0] - a[0]), r: 0.3, solid: true, allow: ['paseo'] })
  })
}

furniture()
frontage()
grid()
trees()

export const ALL_OBJECTS = objs
export const BUILDINGS = objs.filter((o) => o.type === 'edificio')
export const TREES = objs.filter((o) => o.type === 'árbol')
export const STATIONS = objs.filter((o) => o.type === 'estación')
export const LAMPS = objs.filter((o) => o.type === 'farola')
export const BENCHES = objs.filter((o) => o.type === 'banco')
export { LANDMARKS }
