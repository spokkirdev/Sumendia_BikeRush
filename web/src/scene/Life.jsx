import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { LOOPS, RING_ROAD, LAND, curveFrom, rng, clamp, inPoly } from './geo'
import { makePath, sample } from './Traffic'
import { BEACH, BEACH_W, beachY, LAND_S } from './Diorama'
import { BUILDINGS } from './layout'

export const MAX_RIDERS = 320
/** Ciclistas visibles en función de la estimación (1 ciclista ≈ 3 alquileres/hora) */
export const ridersFor = (pred) => (pred <= 0 ? 0 : clamp(Math.round(pred / 3), 2, MAX_RIDERS))

function sampleLoops() {
  return LOOPS.map((l) => {
    const c = curveFrom(l.pts, 0.06)
    const len = c.getLength()
    const N = Math.round(len * 2)
    const pts = c.getSpacedPoints(N)
    const tg = pts.map((p, i) => new THREE.Vector3().subVectors(pts[(i + 1) % N], p).normalize())
    return { len, N, pts, tg }
  })
}
function at(loop, u, out, dir) {
  const f = (((u % 1) + 1) % 1) * loop.N
  const i = Math.floor(f), k = f - i
  out.copy(loop.pts[i]).lerp(loop.pts[(i + 1) % loop.N], k)
  dir.copy(loop.tg[i])
  return out
}

// ---------------------------------------------------------------- ciclistas
function bikeGeo() {
  const w1 = new THREE.TorusGeometry(0.2, 0.035, 4, 10); w1.translate(0.3, 0.2, 0)
  const w2 = new THREE.TorusGeometry(0.2, 0.035, 4, 10); w2.translate(-0.3, 0.2, 0)
  const f1 = new THREE.BoxGeometry(0.62, 0.05, 0.05); f1.translate(0, 0.36, 0)
  const f2 = new THREE.BoxGeometry(0.05, 0.3, 0.05); f2.rotateZ(0.35); f2.translate(-0.1, 0.27, 0)
  const h = new THREE.BoxGeometry(0.05, 0.05, 0.3); h.translate(0.28, 0.5, 0)
  const fk = new THREE.BoxGeometry(0.04, 0.32, 0.04); fk.rotateZ(-0.25); fk.translate(0.27, 0.36, 0)
  return mergeGeometries([w1, w2, f1, f2, h, fk].map((g) => g.toNonIndexed()))
}
function riderGeo() {
  const torso = new THREE.CapsuleGeometry(0.1, 0.28, 2, 6); torso.rotateZ(-0.7); torso.translate(0.02, 0.62, 0)
  const leg1 = new THREE.CapsuleGeometry(0.05, 0.25, 1, 5); leg1.rotateZ(0.5); leg1.translate(-0.06, 0.38, 0.08)
  const leg2 = leg1.clone(); leg2.translate(0, 0, -0.16)
  const arm = new THREE.CapsuleGeometry(0.035, 0.22, 1, 4); arm.rotateZ(-1.1); arm.translate(0.18, 0.62, 0.1)
  const arm2 = arm.clone(); arm2.translate(0, 0, -0.2)
  return mergeGeometries([torso, leg1, leg2, arm, arm2].map((g) => g.toNonIndexed()))
}
/** Figura a pie corriendo (misma cabeza que el ciclista, en 0.16, 0.88) */
function runnerGeo() {
  const torso = new THREE.CapsuleGeometry(0.1, 0.26, 2, 6); torso.rotateZ(-0.3); torso.translate(0.09, 0.6, 0)
  const legF = new THREE.CapsuleGeometry(0.05, 0.3, 1, 5); legF.rotateZ(-0.55); legF.translate(0.12, 0.22, -0.06)
  const legB = new THREE.CapsuleGeometry(0.05, 0.3, 1, 5); legB.rotateZ(0.6); legB.translate(-0.06, 0.22, 0.06)
  const armF = new THREE.CapsuleGeometry(0.035, 0.22, 1, 4); armF.rotateZ(-1.0); armF.translate(0.2, 0.62, 0.12)
  const armB = new THREE.CapsuleGeometry(0.035, 0.22, 1, 4); armB.rotateZ(0.9); armB.translate(-0.03, 0.6, -0.12)
  return mergeGeometries([torso, legF, legB, armF, armB].map((g) => g.toNonIndexed()))
}
const JERSEY = ['#ff5a5f', '#ffb400', '#00a699', '#3b9cf0', '#f6f6f6', '#8e6cff', '#ff7a2f', '#22c55e', '#e11d74', '#14b8d4']

/** Punto más cercano (justo fuera) de la fachada de un edificio: [x, z, distancia] */
function doorOf(b, x, z) {
  const c = Math.cos(b.rot), s = Math.sin(b.rot)
  const dx = x - b.x, dz = z - b.z
  const lx = clamp(dx * c - dz * s, -b.w / 2 - 0.12, b.w / 2 + 0.12)
  const lz = clamp(dx * s + dz * c, -b.d / 2 - 0.12, b.d / 2 + 0.12)
  const px = b.x + lx * c + lz * s, pz = b.z - lx * s + lz * c
  return [px, pz, Math.hypot(px - x, pz - z)]
}
function nearestShelter(x, z) {
  let best = null
  for (const b of BUILDINGS) {
    if (Math.abs(b.x - x) > 14 || Math.abs(b.z - z) > 14) continue
    const d = doorOf(b, x, z)
    if (!best || d[2] < best[2]) best = d
  }
  return best && best[2] < 12 ? best : null
}

/**
 * Puntos de la orilla (ola de calor): arena del Sardinero o borde de la costa, un poco hacia dentro.
 * w < 1 hace que la playa "tire" más que el resto de la costa.
 */
const COAST = (() => {
  const out = [], n = LAND_S.length
  for (let i = 0; i < n; i += 2) {
    const [x, z] = LAND_S[i]
    if (x > 34 && z > -17.5 && z < -0.5) { const t = 0.5; out.push({ x: x - 0.9 + t * (BEACH_W + 0.9), z, y: beachY(t) + 0.02, w: 0.55 }); continue }
    const a = LAND_S[(i - 1 + n) % n], b = LAND_S[(i + 1) % n]
    let nx = -(b[1] - a[1]), nz = b[0] - a[0]
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l
    if (!inPoly([x + nx * 0.8, z + nz * 0.8], LAND)) { nx = -nx; nz = -nz }
    out.push({ x: x + nx * 0.8, z: z + nz * 0.8, y: 0.02, w: 1 })
  }
  return out
})()
function nearestCoast(x, z) {
  let best = null, bc = Infinity
  for (const c of COAST) { const k = Math.hypot(c.x - x, c.z - z) * c.w; if (k < bc) { bc = k; best = c } }
  return best
}

/**
 * Ciclistas. Su número sigue a la estimación.
 * Con `dismount` (simulación): los que sobran no desaparecen, sino que aparcan la bici en el carril
 * y corren al edificio más cercano (refuge 'shelter', tormenta) o a la orilla (refuge 'coast', ola de calor);
 * si la demanda se recupera, vuelven a montar en su bici.
 * Modos: ride (pedalea) · wait (aún pedalea, a punto de bajarse) · run (corre a refugio) · parked (refugiado) · fade (se desvanece)
 */
export function Cyclists({ count, night, dismount = false, refuge = 'shelter', haloColor = '#7fd3ff', shadows = true }) {
  const loops = useMemo(sampleLoops, [])
  const bikes = useRef(), riders = useRef(), heads = useRef(), lamps = useRef(), halos = useRef(), runners = useRef()
  const geos = useMemo(() => {
    const head = new THREE.SphereGeometry(0.1, 7, 5); head.translate(0.16, 0.88, 0)
    const lamp = new THREE.SphereGeometry(0.05, 6, 4); lamp.translate(0.36, 0.46, 0)
    const halo = new THREE.CircleGeometry(0.55, 20); halo.rotateX(-Math.PI / 2); halo.scale(1.3, 1, 0.8); halo.translate(0, 0.07, 0)
    return { bike: bikeGeo(), rider: riderGeo(), runner: runnerGeo(), head, lamp, halo }
  }, [])
  const state = useMemo(() => {
    const r = rng(77)
    const total = loops.reduce((a, l) => a + l.len, 0)
    return Array.from({ length: MAX_RIDERS }, () => {
      // reparto proporcional a la longitud de cada recorrido
      let x = r() * total, li = 0
      while (x > loops[li].len && li < loops.length - 1) { x -= loops[li].len; li++ }
      const dir = r() < 0.5 ? 1 : -1
      return { li, u: r(), dir, speed: 2.2 + r() * 1.6, lane: dir * (0.2 + r() * 0.16), s: 0, rs: 1, hs: 1, ph: r() * 10,
        mode: 'fade', delay: 0, rx: 0, rz: 0, ry: 0.02, tx: 0, tz: 0, ty: 0.02, d0: 1, run: 0, bx: 0, bz: 0 }
    })
  }, [loops])
  useLayoutEffect(() => {
    const c = new THREE.Color(), r = rng(3)
    for (let i = 0; i < MAX_RIDERS; i++) {
      riders.current.setColorAt(i, c.set(JERSEY[Math.floor(r() * JERSEY.length)]))
      runners.current.setColorAt(i, c)
      heads.current.setColorAt(i, c.set(r() < 0.6 ? '#f2f2f2' : JERSEY[Math.floor(r() * JERSEY.length)]))
    }
    riders.current.instanceColor.needsUpdate = true; heads.current.instanceColor.needsUpdate = true; runners.current.instanceColor.needsUpdate = true
  }, [])
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), d: new THREE.Vector3(), s: new THREE.Vector3(), e: new THREE.Euler(), z: new THREE.Matrix4().makeScale(0, 0, 0) }), [])
  useFrame(({ clock }, dt) => {
    dt = Math.min(dt, 0.05)
    const t = clock.elapsedTime
    const B = bikes.current, R = riders.current, H = heads.current, LP = lamps.current, HL = halos.current, RN = runners.current
    let hi = 0 // última instancia visible: el resto no se envía a la GPU
    for (let i = 0; i < MAX_RIDERS; i++) {
      const st = state[i]
      const want = i < count
      // transiciones de modo
      if (want && st.mode !== 'ride') {
        if ((st.mode === 'run' || st.mode === 'parked') && dismount) popQueue.push({ x: st.bx, z: st.bz, kind: 'up' })
        if (st.mode === 'run' || st.mode === 'parked') st.rs = 0 // vuelve a montar: reaparece sobre su bici
        st.mode = 'ride'
      } else if (!want && st.mode === 'ride') {
        if (dismount && st.s > 0.5) { st.mode = 'wait'; st.delay = Math.random() * 3.5 } else st.mode = 'fade'
      } else if (!want && !dismount && st.mode !== 'fade') st.mode = 'fade'

      const moving = st.mode === 'ride' || st.mode === 'wait' || st.mode === 'fade'
      const sT = st.mode === 'fade' ? 0 : 1
      st.s += (sT - st.s) * Math.min(1, dt * (sT ? 2.5 : 4))
      const rT = st.mode === 'parked' ? 0 : 1
      st.rs += (rT - st.rs) * Math.min(1, dt * (rT ? 3 : 5))
      const hT = moving ? 1 : 0
      st.hs += (hT - st.hs) * Math.min(1, dt * 4)
      if (st.s < 0.01) {
        B.setMatrixAt(i, tmp.z); R.setMatrixAt(i, tmp.z); H.setMatrixAt(i, tmp.z); LP.setMatrixAt(i, tmp.z); HL.setMatrixAt(i, tmp.z); RN.setMatrixAt(i, tmp.z)
        continue
      }
      hi = i + 1
      const L = loops[st.li]
      if (moving) st.u += (st.dir * st.speed * dt) / L.len
      at(L, st.u, tmp.p, tmp.d)
      if (st.dir < 0) tmp.d.negate()
      tmp.p.x += -tmp.d.z * st.lane; tmp.p.z += tmp.d.x * st.lane
      st.bx = tmp.p.x; st.bz = tmp.p.z
      // a punto de bajarse: cuenta atrás y elección de refugio
      if (st.mode === 'wait') {
        st.delay -= dt
        if (st.delay <= 0) {
          st.mode = 'run'; st.run = 0
          st.rx = tmp.p.x; st.rz = tmp.p.z; st.ry = 0.02; st.ty = 0.02
          if (refuge === 'coast') { const c = nearestCoast(tmp.p.x, tmp.p.z); st.tx = c.x; st.tz = c.z; st.ty = c.y }
          else {
            const door = nearestShelter(tmp.p.x, tmp.p.z)
            if (door) { st.tx = door[0]; st.tz = door[1] } else { const a = Math.random() * 6.28; st.tx = st.rx + Math.cos(a) * 1.5; st.tz = st.rz + Math.sin(a) * 1.5 }
          }
          st.d0 = Math.max(0.01, Math.hypot(st.tx - st.rx, st.tz - st.rz))
          popQueue.push({ x: st.rx, z: st.rz, kind: 'down' })
        }
      }
      // bici: pedaleando o aparcada en el carril
      tmp.p.y = moving ? 0.06 + Math.abs(Math.sin(t * 7 + st.ph)) * 0.025 : 0.06
      tmp.e.set(0, Math.atan2(-tmp.d.z, tmp.d.x), moving ? 0 : 0.12)
      tmp.q.setFromEuler(tmp.e)
      tmp.s.setScalar(1.2 * st.s)
      tmp.m.compose(tmp.p, tmp.q, tmp.s)
      B.setMatrixAt(i, tmp.m)
      tmp.s.setScalar(1.2 * st.s * st.hs); tmp.m.compose(tmp.p, tmp.q, tmp.s); LP.setMatrixAt(i, tmp.m)
      tmp.p.y = 0.0; tmp.m.compose(tmp.p, tmp.q, tmp.s); HL.setMatrixAt(i, tmp.m)
      if (moving) {
        tmp.p.y = 0.06 + Math.abs(Math.sin(t * 7 + st.ph)) * 0.025
        tmp.s.setScalar(1.2 * st.s * st.rs); tmp.m.compose(tmp.p, tmp.q, tmp.s)
        R.setMatrixAt(i, tmp.m); H.setMatrixAt(i, tmp.m); RN.setMatrixAt(i, tmp.z)
        continue
      }
      // a pie: corre hacia la puerta, erguido y con zancada
      if (st.mode === 'run') {
        st.run += dt
        const dx = st.tx - st.rx, dz = st.tz - st.rz, dist = Math.hypot(dx, dz)
        const step = 2.4 * dt
        if (dist <= step || st.run > (refuge === 'coast' ? 11 : 7)) { st.rx = st.tx; st.rz = st.tz; st.mode = 'parked' } else { st.rx += (dx / dist) * step; st.rz += (dz / dist) * step }
        st.ra = Math.atan2(-dz, dx)
        st.ry = 0.02 + (st.ty - 0.02) * clamp(1 - dist / st.d0) // baja por la arena hacia el agua
      }
      tmp.p.set(st.rx, st.ry + Math.abs(Math.sin(t * 14 + st.ph)) * 0.07, st.rz)
      tmp.e.set(0, st.ra || 0, 0); tmp.q.setFromEuler(tmp.e)
      // zancada: las piernas se alternan invirtiendo la figura sobre su eje
      tmp.s.set(1.15 * st.rs, 1.15 * st.rs, 1.15 * st.rs * (Math.sin(t * 14 + st.ph) > 0 ? 1 : -1))
      tmp.m.compose(tmp.p, tmp.q, tmp.s)
      RN.setMatrixAt(i, tmp.m); H.setMatrixAt(i, tmp.m); R.setMatrixAt(i, tmp.z)
    }
    for (const m of [B, R, H, LP, HL, RN]) m.count = hi
    B.instanceMatrix.needsUpdate = true; R.instanceMatrix.needsUpdate = true
    H.instanceMatrix.needsUpdate = true; LP.instanceMatrix.needsUpdate = true
    HL.instanceMatrix.needsUpdate = true; RN.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <instancedMesh ref={bikes} args={[geos.bike, undefined, MAX_RIDERS]} castShadow={shadows} frustumCulled={false}>
        <meshStandardMaterial color="#1f2937" metalness={0.4} roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={riders} args={[geos.rider, undefined, MAX_RIDERS]} castShadow={shadows} frustumCulled={false}>
        <meshStandardMaterial roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={runners} args={[geos.runner, undefined, MAX_RIDERS]} castShadow={shadows} frustumCulled={false}>
        <meshStandardMaterial roughness={0.6} side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={heads} args={[geos.head, undefined, MAX_RIDERS]} frustumCulled={false}>
        <meshStandardMaterial roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={halos} args={[geos.halo, undefined, MAX_RIDERS]} frustumCulled={false} renderOrder={2}>
        <meshBasicMaterial color={haloColor} transparent opacity={0.28 + night * 0.25} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={lamps} args={[geos.lamp, undefined, MAX_RIDERS]} frustumCulled={false}>
        <meshStandardMaterial color="#fff7d6" emissive="#fff1b8" emissiveIntensity={night * 6} toneMapped={false} />
      </instancedMesh>
    </group>
  )
}

// ---------------------------------------------------------------- marcadores flotantes "−3" / "+3" (1 ciclista ≈ 3 alquileres/h)
export const popQueue = []
function popTexture(text, color) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64
  const g = c.getContext('2d')
  g.font = '800 44px "Space Grotesk Variable", system-ui, sans-serif'
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.lineWidth = 8; g.strokeStyle = 'rgba(6,10,22,0.85)'; g.strokeText(text, 64, 34)
  g.fillStyle = color; g.fillText(text, 64, 34)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
const POPS = 40
export function Pops({ active }) {
  const tex = useMemo(() => ({ down: popTexture('−3', '#ff6b7a'), up: popTexture('+3', '#4ade80') }), [])
  const refs = useRef([])
  const st = useMemo(() => Array.from({ length: POPS }, () => ({ life: 0, kind: 'down', x: 0, z: 0 })), [])
  const next = useRef(0)
  useFrame((_, dt) => {
    while (popQueue.length) {
      const e = popQueue.shift()
      if (!active) continue
      const p = st[next.current]; next.current = (next.current + 1) % POPS
      Object.assign(p, { life: 1.6, kind: e.kind, x: e.x, z: e.z })
      const sp = refs.current[st.indexOf(p)]
      if (sp) sp.material.map = tex[e.kind]
    }
    st.forEach((p, i) => {
      const sp = refs.current[i]; if (!sp) return
      p.life -= dt
      sp.visible = p.life > 0
      if (!sp.visible) return
      const k = 1 - p.life / 1.6
      sp.position.set(p.x, 1.2 + k * 2.2, p.z)
      sp.material.opacity = Math.min(1, p.life * 2) * Math.min(1, k * 8)
      const sc = 0.9 + Math.min(1, k * 6) * 0.5
      sp.scale.set(1.6 * sc, 0.8 * sc, 1)
    })
  })
  return st.map((_, i) => (
    <sprite key={i} ref={(el) => (refs.current[i] = el)} visible={false} renderOrder={20}>
      <spriteMaterial map={tex.down} transparent depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>
  ))
}

// ---------------------------------------------------------------- autobuses urbanos (más en laborable)
// Todo instanciado: 8 autobuses = 4 llamadas de dibujo (carrocería, ventanas, techo, ruedas)
const MAX_BUSES = 8
export function Buses({ count, night }) {
  const loop = useMemo(() => makePath(RING_ROAD, true), [])
  const body = useRef(), band = useRef(), roof = useRef(), wheels = useRef()
  const geos = useMemo(() => {
    const b = new THREE.BoxGeometry(1.5, 0.6, 0.5); b.translate(0, 0.42, 0)
    const w = new THREE.BoxGeometry(1.38, 0.2, 0.52); w.translate(0, 0.52, 0)
    const r = new THREE.BoxGeometry(1.45, 0.05, 0.45); r.translate(0, 0.74, 0)
    const wh = []
    for (const x of [-0.45, 0.45]) for (const z of [-0.26, 0.26]) { const g = new THREE.CylinderGeometry(0.12, 0.12, 0.06, 8); g.rotateX(Math.PI / 2); g.translate(x, 0.13, z); wh.push(g) }
    return { b, w, r, wh: mergeGeometries(wh) }
  }, [])
  const st = useMemo(() => Array.from({ length: MAX_BUSES }, (_, i) => ({ u: i / MAX_BUSES, s: 0 })), [])
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), d: new THREE.Vector3(), s: new THREE.Vector3(), e: new THREE.Euler(), z: new THREE.Matrix4().makeScale(0, 0, 0) }), [])
  useFrame((_, dt) => {
    const M = [body.current, band.current, roof.current, wheels.current]
    if (!M[0]) return
    let hi = 0
    st.forEach((b, i) => {
      b.s += ((i < count ? 1 : 0) - b.s) * Math.min(1, dt * 2)
      if (b.s <= 0.02) { M.forEach((m) => m.setMatrixAt(i, tmp.z)); return }
      hi = i + 1
      b.u += (1.6 * dt) / loop.len
      sample(loop, b.u, tmp.p, tmp.d)
      tmp.p.set(tmp.p.x - tmp.d.z * 0.4, 0.04, tmp.p.z + tmp.d.x * 0.4)
      tmp.e.set(0, Math.atan2(-tmp.d.z, tmp.d.x), 0); tmp.q.setFromEuler(tmp.e)
      tmp.s.setScalar(b.s); tmp.m.compose(tmp.p, tmp.q, tmp.s)
      M.forEach((m) => m.setMatrixAt(i, tmp.m))
    })
    M.forEach((m) => { m.count = hi; m.instanceMatrix.needsUpdate = true })
  })
  return (
    <group>
      <instancedMesh ref={body} args={[geos.b, undefined, MAX_BUSES]} castShadow frustumCulled={false}><meshStandardMaterial color="#d7262e" roughness={0.5} /></instancedMesh>
      <instancedMesh ref={band} args={[geos.w, undefined, MAX_BUSES]} frustumCulled={false}><meshStandardMaterial color="#1b2430" emissive="#ffe3a3" emissiveIntensity={night * 1.5} toneMapped={false} /></instancedMesh>
      <instancedMesh ref={roof} args={[geos.r, undefined, MAX_BUSES]} frustumCulled={false}><meshStandardMaterial color="#f1f1f1" /></instancedMesh>
      <instancedMesh ref={wheels} args={[geos.wh, undefined, MAX_BUSES]} frustumCulled={false}><meshStandardMaterial color="#111" /></instancedMesh>
    </group>
  )
}

// ---------------------------------------------------------------- veleros y lancha de Somo
// Veleros instanciados: casco, mástil y vela (con su color) = 3 llamadas de dibujo para 12 barcos
const MAX_SAILS = 12
export function Boats({ sails, night }) {
  const hull = useRef(), mast = useRef(), sail = useRef()
  const geos = useMemo(() => {
    const h = new THREE.SphereGeometry(0.6, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); h.scale(1, 0.5, 0.42); h.translate(0, 0.12, 0)
    const m = new THREE.CylinderGeometry(0.02, 0.02, 1.6, 4); m.translate(0, 0.9, 0)
    const sl = new THREE.ConeGeometry(0.38, 1.3, 3, 1); sl.translate(-0.25, 0.85, 0)
    return { h, m, sl }
  }, [])
  const st = useMemo(() => { const r = rng(9); return Array.from({ length: MAX_SAILS }, () => ({ cx: -26 + r() * 52, cz: 19 + r() * 7, rx: 3 + r() * 6, rz: 1 + r() * 2, w: 0.04 + r() * 0.05, ph: r() * 6, s: 0 })) }, [])
  useLayoutEffect(() => {
    const c = new THREE.Color()
    for (let i = 0; i < MAX_SAILS; i++) sail.current.setColorAt(i, c.set(i % 3 === 0 ? '#ff7a59' : '#ffffff'))
    sail.current.instanceColor.needsUpdate = true
  }, [])
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(), e: new THREE.Euler(), z: new THREE.Matrix4().makeScale(0, 0, 0) }), [])
  const ferry = useRef()
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const M = [hull.current, mast.current, sail.current]
    if (!M[0]) return
    let hi = 0
    st.forEach((b, i) => {
      b.s += ((i < sails ? 1 : 0) - b.s) * Math.min(1, dt * 1.5)
      if (b.s <= 0.02) { M.forEach((m) => m.setMatrixAt(i, tmp.z)); return }
      hi = i + 1
      const a = t * b.w + b.ph
      tmp.p.set(b.cx + Math.cos(a) * b.rx, -0.42 + Math.sin(t * 1.3 + b.ph) * 0.05, b.cz + Math.sin(a) * b.rz)
      tmp.e.set(0, -a + Math.PI, Math.sin(t + b.ph) * 0.06); tmp.q.setFromEuler(tmp.e)
      tmp.s.setScalar(b.s); tmp.m.compose(tmp.p, tmp.q, tmp.s)
      M.forEach((m) => m.setMatrixAt(i, tmp.m))
    })
    M.forEach((m) => { m.count = hi; m.instanceMatrix.needsUpdate = true })
    if (ferry.current) {
      // ida y vuelta Centro Botín (Embarcadero) ↔ Somo
      const k = (Math.sin(t * 0.08) + 1) / 2
      ferry.current.position.set(THREE.MathUtils.lerp(9, 27, k), -0.4, THREE.MathUtils.lerp(17.5, 27.5, k))
      ferry.current.rotation.y = Math.cos(t * 0.08) > 0 ? -0.5 : Math.PI - 0.5
    }
  })
  return (
    <group>
      <instancedMesh ref={hull} args={[geos.h, undefined, MAX_SAILS]} castShadow frustumCulled={false}><meshStandardMaterial color="#f5f5f2" side={THREE.DoubleSide} /></instancedMesh>
      <instancedMesh ref={mast} args={[geos.m, undefined, MAX_SAILS]} frustumCulled={false}><meshStandardMaterial color="#ddd" /></instancedMesh>
      <instancedMesh ref={sail} args={[geos.sl, undefined, MAX_SAILS]} castShadow frustumCulled={false}><meshStandardMaterial flatShading side={THREE.DoubleSide} /></instancedMesh>
      <group ref={ferry}>
        <mesh position-y={0.15} castShadow><boxGeometry args={[1.6, 0.35, 0.6]} /><meshStandardMaterial color="#f2f2f2" /></mesh>
        <mesh position={[-0.1, 0.45, 0]}><boxGeometry args={[0.9, 0.3, 0.5]} /><meshStandardMaterial color="#1f5fa8" emissive="#ffe3a3" emissiveIntensity={night} /></mesh>
      </group>
    </group>
  )
}

// ---------------------------------------------------------------- vida de playa (El Sardinero)
// Instanciada por tipo de pieza: sombrillas, toallas y bañistas. Solo cambia cuántas se dibujan.
const UMB = ['#ff5a5f', '#ffb400', '#00a699', '#3b9cf0', '#ffffff', '#ff7a2f']
function BeachSet({ items, n, geo, castShadow, mat }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const m = ref.current, c = new THREE.Color()
    items.forEach((it, k) => { m.setMatrixAt(k, it.m); m.setColorAt(k, c.set(it.c)) })
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [items])
  useLayoutEffect(() => { if (ref.current) ref.current.count = items.filter((it) => it.i < n).length }, [items, n])
  if (!items.length) return null
  return <instancedMesh ref={ref} args={[geo, undefined, items.length]} castShadow={castShadow}>{mat}</instancedMesh>
}
export function BeachLife({ crowd }) {
  const sets = useMemo(() => {
    const r = rng(31), o = new THREE.Object3D()
    const mk = (x, y, z, rx, ry, rz) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.updateMatrix(); return o.matrix.clone() }
    const out = { pole: [], cone: [], towel: [], lying: [], sitting: [] }
    for (let i = 0; i < 60; i++) {
      const sp = BEACH[Math.floor(r() * (BEACH.length - 1))]
      const t = 0.18 + r() * 0.55
      const s = { x: sp[0] - 0.9 + t * (BEACH_W + 0.9), y: beachY(t), z: sp[1] + (r() - 0.5) * 0.8, c: UMB[Math.floor(r() * UMB.length)], k: r(), kind: i % 4 }
      const skin = s.k > 0.5 ? '#e0a37c' : '#b07a55'
      // la toalla gira sobre su propio centro (como antes, dentro del grupo de cada sitio)
      const towel = (dx, dz, c) => { o.position.set(s.x + dx, s.y + 0.03, s.z + dz); o.rotation.set(0, s.k * 3, 0); o.updateMatrix(); out.towel.push({ i, m: o.matrix.clone(), c }) }
      if (s.kind < 2) {
        out.pole.push({ i, m: mk(s.x, s.y + 0.35, s.z, 0, 0, 0), c: '#eeeeee' })
        out.cone.push({ i, m: mk(s.x, s.y + 0.68, s.z, 0, 0, 0), c: s.c })
        towel(0.15, 0.15, UMB[(i + 2) % UMB.length])
      } else if (s.kind === 2) towel(0.1, 0, s.c)
      else out.lying.push({ i, m: mk(s.x, s.y + 0.06, s.z, 0, 0, Math.PI / 2), c: skin })
      if (s.kind !== 3) out.sitting.push({ i, m: mk(s.x + 0.28, s.y + 0.14, s.z + 0.22, 0, 0, 0), c: skin })
    }
    return out
  }, [])
  const geos = useMemo(() => ({
    pole: new THREE.CylinderGeometry(0.02, 0.02, 0.7, 4),
    cone: new THREE.ConeGeometry(0.38, 0.18, 8),
    towel: new THREE.BoxGeometry(0.5, 0.02, 0.22),
    body: new THREE.CapsuleGeometry(0.06, 0.15, 2, 6),
  }), [])
  const n = Math.round(crowd * 60)
  return (
    <group>
      <BeachSet items={sets.pole} n={n} geo={geos.pole} mat={<meshStandardMaterial />} />
      <BeachSet items={sets.cone} n={n} geo={geos.cone} castShadow mat={<meshStandardMaterial flatShading />} />
      <BeachSet items={sets.towel} n={n} geo={geos.towel} mat={<meshStandardMaterial />} />
      <BeachSet items={sets.lying} n={n} geo={geos.body} mat={<meshStandardMaterial />} />
      <BeachSet items={sets.sitting} n={n} geo={geos.body} castShadow mat={<meshStandardMaterial />} />
    </group>
  )
}
