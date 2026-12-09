// Auditoría geométrica del trazado: vías, monumentos, edificios, árboles y mobiliario
import * as G from '../src/scene/geo.js'
const { ROADS, LAND, FOOTPRINTS, distToPath, inPoly, rectDist, pointRectDist } = G
let L = null
try { L = await import('../src/scene/layout.js') } catch (e) { if (!String(e).includes('Cannot find')) throw e }
const issues = []
const dir = (pts, i, closed) => { const n = pts.length; const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l] }
const nearIdx = (pts, p) => { let b = 0, bd = 1e9; pts.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; b = i } }); return b }
const nearEnd = (R, p) => !R.closed && (Math.hypot(p[0] - R.pts[0][0], p[1] - R.pts[0][1]) < 3 || Math.hypot(p[0] - R.pts.at(-1)[0], p[1] - R.pts.at(-1)[1]) < 3)
// 1. vías que corren solapadas en paralelo (los cruces y los finales en T se permiten)
for (let a = 0; a < ROADS.length; a++) for (let b = a + 1; b < ROADS.length; b++) {
  const A = ROADS[a], B = ROADS[b]
  let n = 0, ex
  A.pts.forEach((p, i) => {
    if (nearEnd(A, p)) return
    const d = distToPath(p, B.pts, B.closed)
    if (d < A.hw + B.hw - 0.02) {
      const j = nearIdx(B.pts, p); if (nearEnd(B, B.pts[j])) return
      const da = dir(A.pts, i, A.closed), db = dir(B.pts, j, B.closed)
      if (Math.abs(da[0] * db[0] + da[1] * db[1]) > 0.5) { n++; ex = ex || `(${p.map((v) => v.toFixed(1))}) d=${d.toFixed(2)}` }
    }
  })
  if (n > 1) issues.push(`VÍAS SOLAPADAS ${A.name} / ${B.name}: ${n} muestras ${ex}`)
}
// 2. vías demasiado cerca de la costa
for (const R of ROADS) { const bad = R.pts.filter((p) => !inPoly(p, LAND) || distToPath(p, LAND) < R.hw + (R.kind === 'walk' ? 0.02 : 0.25)); if (bad.length) issues.push(`COSTA ${R.name}: ${bad.length} muestras (${bad[0].map((v) => v.toFixed(1))}) d=${distToPath(bad[0], LAND).toFixed(2)}`) }
// 3. monumentos sobre vías / entre sí / fuera de tierra
const F = Object.entries(FOOTPRINTS)
for (const [k, f] of F) {
  for (const R of ROADS) { const d = rectDist(f, R.pts, R.closed); if (d < R.hw + 0.15) issues.push(`MONUMENTO ${k} pisa ${R.name} (d=${d.toFixed(2)} < ${R.hw})`) }
  const cs = f.circle ? [[f.cx, f.cz]] : G.rectCorners(f)
  cs.forEach((c) => { if (!f.water && (!inPoly(c, LAND) || distToPath(c, LAND) < 0.4 + (f.circle || 0))) issues.push(`MONUMENTO ${k} en la costa (${c.map((v) => v.toFixed(1))})`) })
}
for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
  const A = F[i][1], B = F[j][1]
  const pa = A.circle ? [[A.cx, A.cz]] : G.rectCorners(A)
  if (pa.some((p) => pointRectDist(p, B) < (A.circle || 0) + 0.2) || (B.circle ? false : G.rectCorners(B).some((p) => pointRectDist(p, A) < 0.2))) issues.push(`MONUMENTOS ${F[i][0]} y ${F[j][0]} se tocan`)
}
// 4. objetos generados (edificios, árboles, estaciones, farolas)
if (L) {
  const objs = L.ALL_OBJECTS
  for (const o of objs) {
    for (const R of ROADS) {
      if (o.allow && o.allow.includes(R.name)) continue
      const d = o.rect ? rectDist(o.rect, R.pts, R.closed) : distToPath([o.x, o.z], R.pts, R.closed)
      if (d < R.hw + (o.rect ? 0 : o.r) - 0.02) { issues.push(`${o.type} en (${o.x.toFixed(1)},${o.z.toFixed(1)}) pisa ${R.name} (d=${d.toFixed(2)})`); break }
    }
    for (const [k, f] of F) if ((o.rect ? (f.circle ? Math.hypot(f.cx - o.x, f.cz - o.z) < f.circle + o.r : G.rectsOverlap(f, o.rect)) : pointRectDist([o.x, o.z], f) < o.r - 0.02) && !(o.allow || []).includes(k)) issues.push(`${o.type} en (${o.x.toFixed(1)},${o.z.toFixed(1)}) dentro de ${k}`)
    if (!o.water && (o.rect ? G.rectCoast(o.rect) < 0.3 : (!inPoly([o.x, o.z], LAND) || distToPath([o.x, o.z], LAND) < o.r * 0.6))) issues.push(`${o.type} en (${o.x.toFixed(1)},${o.z.toFixed(1)}) en la costa`)
  }
  // solapes entre objetos sólidos
  const solid = objs.filter((o) => o.solid)
  for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) {
    const a = solid[i], b = solid[j]
    const hit = a.rect && b.rect ? G.rectsOverlap(a.rect, b.rect) : a.rect ? pointRectDist([b.x, b.z], a.rect) < (b.core || b.r) - 0.03 : b.rect ? pointRectDist([a.x, a.z], b.rect) < (a.core || a.r) - 0.03 : Math.hypot(a.x - b.x, a.z - b.z) < (a.core || a.r) + (b.core || b.r) - 0.05
    if (hit) issues.push(`${a.type} y ${b.type} se solapan en (${a.x.toFixed(1)},${a.z.toFixed(1)})`)
  }
  console.log(`Objetos: ${objs.length} (${Object.entries(objs.reduce((m, o) => ((m[o.type] = (m[o.type] || 0) + 1), m), {})).map(([k, v]) => k + ' ' + v).join(', ')})`)
}
issues.slice(0, 60).forEach((s) => console.log(s))
console.log(issues.length ? `${issues.length} problemas` : 'OK: sin solapes')
if (issues.length) process.exitCode = 1 // para que la Action falle si hay solapes
