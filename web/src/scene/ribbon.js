import * as THREE from 'three'

/** Cinta plana (carreteras, espuma de costa) a partir de puntos [x,z] o Vector3 */
export function ribbon(points, width, y = 0, closed = true) {
  const P = points.map((p) => (p.isVector3 ? new THREE.Vector2(p.x, p.z) : new THREE.Vector2(p[0], p[1])))
  const n = P.length
  const pos = [], uv = [], idx = []
  let acc = 0
  for (let i = 0; i < n; i++) {
    const prev = P[(i - 1 + n) % n], next = P[(i + 1) % n], cur = P[i]
    const a = closed || i > 0 ? prev : cur, b = closed || i < n - 1 ? next : cur
    const d = new THREE.Vector2().subVectors(b, a).normalize()
    const nx = -d.y, nz = d.x
    pos.push(cur.x + nx * width / 2, y, cur.y + nz * width / 2, cur.x - nx * width / 2, y, cur.y - nz * width / 2)
    if (i > 0) acc += cur.distanceTo(P[i - 1])
    uv.push(0, acc, 1, acc)
  }
  const m = closed ? n : n - 1
  for (let i = 0; i < m; i++) {
    const a = i * 2, b = ((i + 1) % n) * 2
    idx.push(a, b, a + 1, a + 1, b, b + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n * 2 }, () => [0, 1, 0]).flat(), 3)) // cinta plana: normales hacia arriba
  g.setIndex(idx)
  return g
}

/** Polígono suavizado (Catmull-Rom) para costas más orgánicas */
export function smoothPoly(poly, samples = 6) {
  const c = new THREE.CatmullRomCurve3(poly.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal')
  return c.getSpacedPoints(poly.length * samples).slice(0, -1).map((v) => [v.x, v.z])
}
