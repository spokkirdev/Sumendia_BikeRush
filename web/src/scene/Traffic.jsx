import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RING_ROAD, STREET_PTS, LOOPS, LAND, PROMENADE, INWARD, X, offsetPath, curveFrom, rng, clamp } from './geo'
import { ribbon } from './ribbon'

// ---------- muestreo de recorridos (cerrados o abiertos)
export function makePath(pts, closed) {
  const V = pts.map(([x, z]) => new THREE.Vector3(x, 0, z))
  const c = new THREE.CatmullRomCurve3(V, closed, 'centripetal')
  const len = c.getLength()
  const N = Math.max(8, Math.round(len * 2))
  const P = c.getSpacedPoints(N)
  if (closed) P.pop()
  const n = P.length
  const T = P.map((p, i) => {
    const a = closed ? P[(i - 1 + n) % n] : P[Math.max(0, i - 1)]
    const b = closed ? P[(i + 1) % n] : P[Math.min(n - 1, i + 1)]
    return new THREE.Vector3().subVectors(b, a).normalize()
  })
  return { P, T, n, len, closed }
}
export function sample(path, u, out, dir) {
  const { P, T, n, closed } = path
  let f
  if (closed) f = (((u % 1) + 1) % 1) * n
  else f = clamp(u, 0, 0.9999) * (n - 1)
  const i = Math.floor(f), k = f - i
  const j = closed ? (i + 1) % n : Math.min(n - 1, i + 1)
  out.copy(P[i]).lerp(P[j], k)
  dir.copy(T[i])
}

// ---------- asfalto con línea discontinua
function dashTexture() {
  const c = document.createElement('canvas'); c.width = 8; c.height = 64
  const g = c.getContext('2d'); g.clearRect(0, 0, 8, 64)
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 8, 34)
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 0.55)
  return t
}
export const CarRoads = memo(function CarRoads() {
  const dash = useMemo(dashTexture, [])
  const geos = useMemo(() => {
    const out = [{ base: ribbon(RING_ROAD, X.ringAsphalt, 0.025, true), line: ribbon(RING_ROAD, 0.07, 0.04, true), curb: ribbon(RING_ROAD, X.ringCurb, 0.018, true) }]
    STREET_PTS.forEach((p) => out.push({ base: ribbon(p, X.streetAsphalt, 0.026, false), line: ribbon(p, 0.07, 0.041, false), curb: ribbon(p, X.streetCurb, 0.019, false) }))
    return out
  }, [])
  return (
    <group>
      {geos.map((g, i) => (
        <group key={i}>
          <mesh geometry={g.curb} receiveShadow><meshStandardMaterial color="#d8d3c8" roughness={0.95} polygonOffset polygonOffsetFactor={-1} /></mesh>
          <mesh geometry={g.base} receiveShadow><meshStandardMaterial color="#454b56" roughness={0.9} polygonOffset polygonOffsetFactor={-2} /></mesh>
          <mesh geometry={g.line}><meshBasicMaterial map={dash} alphaTest={0.5} color="#f1f1e6" polygonOffset polygonOffsetFactor={-3} /></mesh>
        </group>
      ))}
    </group>
  )
})

// ---------- coches
const CAR_COLORS = ['#e63946', '#f1faee', '#1d3557', '#457b9d', '#ffb703', '#2a9d8f', '#8d99ae', '#222831', '#e76f51', '#c0c5ce', '#6a4c93']
export const MAX_CARS = 70
export function Cars({ count, night, shadows = true }) {
  const paths = useMemo(() => [makePath(RING_ROAD, true), ...STREET_PTS.map((p) => makePath(p, false))], [])
  const body = useRef(), cabin = useRef(), head = useRef(), tail = useRef()
  const geos = useMemo(() => {
    const b = new THREE.BoxGeometry(0.95, 0.26, 0.46); b.translate(0, 0.2, 0)
    const w = []
    for (const x of [-0.3, 0.3]) for (const z of [-0.22, 0.22]) { const g = new THREE.CylinderGeometry(0.09, 0.09, 0.06, 8); g.rotateX(Math.PI / 2); g.translate(x, 0.09, z); w.push(g.toNonIndexed()) }
    const c = new THREE.BoxGeometry(0.5, 0.2, 0.42); c.translate(-0.05, 0.42, 0)
    const h1 = new THREE.BoxGeometry(0.04, 0.06, 0.1); h1.translate(0.48, 0.22, 0.14)
    const h2 = h1.clone(); h2.translate(0, 0, -0.28)
    const t1 = new THREE.BoxGeometry(0.04, 0.06, 0.1); t1.translate(-0.48, 0.22, 0.14)
    const t2 = t1.clone(); t2.translate(0, 0, -0.28)
    return { body: mergeGeometries([b.toNonIndexed(), ...w]), cabin: c, head: mergeGeometries([h1, h2]), tail: mergeGeometries([t1, t2]) }
  }, [])
  const st = useMemo(() => {
    const r = rng(55)
    return Array.from({ length: MAX_CARS }, (_, i) => {
      const pi = i % 3 === 0 ? 0 : 1 + Math.floor(r() * (paths.length - 1))
      return { pi, u: r(), dir: r() < 0.5 ? 1 : -1, v: 2.6 + r() * 1.6, s: 0 }
    })
  }, [paths])
  useLayoutEffect(() => {
    const c = new THREE.Color(), r = rng(8)
    for (let i = 0; i < MAX_CARS; i++) body.current.setColorAt(i, c.set(CAR_COLORS[Math.floor(r() * CAR_COLORS.length)]))
    body.current.instanceColor.needsUpdate = true
  }, [])
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), d: new THREE.Vector3(), s: new THREE.Vector3(), e: new THREE.Euler(), z: new THREE.Matrix4().makeScale(0, 0, 0) }), [])
  useFrame((_, dt) => {
    dt = Math.min(dt, 0.05)
    const meshes = [body.current, cabin.current, head.current, tail.current]
    let hi = 0 // solo se dibujan las instancias hasta la última visible (las ocultas no pasan por la GPU)
    for (let i = 0; i < MAX_CARS; i++) {
      const c = st[i]
      c.s += ((i < count ? 1 : 0) - c.s) * Math.min(1, dt * 2)
      if (c.s < 0.02) { meshes.forEach((m) => m.setMatrixAt(i, tmp.z)); continue }
      hi = i + 1
      const P = paths[c.pi]
      c.u += (c.dir * c.v * dt) / P.len
      if (!P.closed && (c.u > 1 || c.u < 0)) { c.dir *= -1; c.u = clamp(c.u, 0, 1) }
      sample(P, c.u, tmp.p, tmp.d)
      if (c.dir < 0) tmp.d.negate()
      // circular por la derecha
      tmp.p.x += -tmp.d.z * 0.4; tmp.p.z += tmp.d.x * 0.4
      tmp.p.y = 0.03
      tmp.e.set(0, Math.atan2(-tmp.d.z, tmp.d.x), 0); tmp.q.setFromEuler(tmp.e)
      tmp.s.setScalar(c.s)
      tmp.m.compose(tmp.p, tmp.q, tmp.s)
      meshes.forEach((m) => m.setMatrixAt(i, tmp.m))
    }
    meshes.forEach((m) => { m.count = hi; m.instanceMatrix.needsUpdate = true })
  })
  return (
    <group>
      <instancedMesh ref={body} args={[geos.body, undefined, MAX_CARS]} castShadow={shadows} frustumCulled={false}><meshStandardMaterial roughness={0.35} metalness={0.3} /></instancedMesh>
      <instancedMesh ref={cabin} args={[geos.cabin, undefined, MAX_CARS]} frustumCulled={false}><meshStandardMaterial color="#1c2a3a" roughness={0.2} metalness={0.5} emissive="#ffe6a8" emissiveIntensity={night * 0.25} /></instancedMesh>
      <instancedMesh ref={head} args={[geos.head, undefined, MAX_CARS]} frustumCulled={false}><meshStandardMaterial color="#fff8e1" emissive="#fff3c4" emissiveIntensity={0.2 + night * 5} toneMapped={false} /></instancedMesh>
      <instancedMesh ref={tail} args={[geos.tail, undefined, MAX_CARS]} frustumCulled={false}><meshStandardMaterial color="#ff2d2d" emissive="#ff1a1a" emissiveIntensity={0.3 + night * 4} toneMapped={false} /></instancedMesh>
    </group>
  )
}

// ---------- peatones
const SHIRTS = ['#f94144', '#f3722c', '#f9c74f', '#90be6d', '#43aa8b', '#577590', '#ffffff', '#b5179e', '#4cc9f0', '#264653', '#e9c46a']
const SKIN = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac']
export const MAX_PEDS = 180
export function Pedestrians({ count, shadows = true }) {
  const paths = useMemo(() => {
    const out = []
    STREET_PTS.forEach((p) => { out.push(makePath(offsetPath(p, 1.05, false), false)); out.push(makePath(offsetPath(p, -1.05, false), false)) })
    out.push(makePath(PROMENADE, true), makePath(offsetPath(PROMENADE, 0.25 * INWARD), true))
    out.push(makePath(offsetPath(RING_ROAD, 1.05 * INWARD), true))
    LOOPS.slice(1).forEach((l) => {
      const q = curveFrom(l.pts).getSpacedPoints(100).slice(0, -1).map((v) => [v.x, v.z])
      out.push(makePath(offsetPath(q, 0.9), true), makePath(offsetPath(q, -0.9), true))
    })
    return out
  }, [])
  const weights = useMemo(() => paths.map((p, i) => p.len * (i === 8 || i === 9 ? 2.5 : 1)), [paths])
  const body = useRef(), head = useRef()
  const geos = useMemo(() => {
    const b = new THREE.CapsuleGeometry(0.075, 0.2, 2, 6); b.translate(0, 0.25, 0)
    const legs = new THREE.BoxGeometry(0.08, 0.16, 0.12); legs.translate(0, 0.08, 0)
    const h = new THREE.SphereGeometry(0.065, 8, 6); h.translate(0, 0.47, 0)
    return { body: mergeGeometries([b.toNonIndexed(), legs.toNonIndexed()]), head: h }
  }, [])
  const st = useMemo(() => {
    const r = rng(101), tot = weights.reduce((a, b) => a + b, 0)
    return Array.from({ length: MAX_PEDS }, () => {
      let x = r() * tot, pi = 0
      while (x > weights[pi] && pi < weights.length - 1) { x -= weights[pi]; pi++ }
      const jog = r() < 0.12; return { pi, u: r(), dir: r() < 0.5 ? 1 : -1, v: jog ? 1.6 + r() * 0.5 : 0.55 + r() * 0.45, lane: (r() - 0.5) * 0.22, s: 0, ph: r() * 9, pause: 0, jog }
    })
  }, [weights])
  useLayoutEffect(() => {
    const c = new THREE.Color(), r = rng(12)
    for (let i = 0; i < MAX_PEDS; i++) {
      body.current.setColorAt(i, c.set(SHIRTS[Math.floor(r() * SHIRTS.length)]))
      head.current.setColorAt(i, c.set(SKIN[Math.floor(r() * SKIN.length)]))
    }
    body.current.instanceColor.needsUpdate = true; head.current.instanceColor.needsUpdate = true
  }, [])
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), d: new THREE.Vector3(), s: new THREE.Vector3(), e: new THREE.Euler(), z: new THREE.Matrix4().makeScale(0, 0, 0) }), [])
  useFrame(({ clock }, dt) => {
    dt = Math.min(dt, 0.05)
    const t = clock.elapsedTime
    let hi = 0
    for (let i = 0; i < MAX_PEDS; i++) {
      const c = st[i]
      c.s += ((i < count ? 1 : 0) - c.s) * Math.min(1, dt * 1.5)
      if (c.s < 0.02) { body.current.setMatrixAt(i, tmp.z); head.current.setMatrixAt(i, tmp.z); continue }
      hi = i + 1
      const P = paths[c.pi]
      // de vez en cuando se paran (a mirar escaparates o el mar)
      if (c.pause > 0) c.pause -= dt
      else {
        c.u += (c.dir * c.v * dt) / P.len
        if (!c.jog && Math.random() < dt * 0.04) c.pause = 1 + Math.random() * 3
      }
      if (!P.closed && (c.u > 1 || c.u < 0)) { c.dir *= -1; c.u = clamp(c.u, 0, 1) }
      sample(P, c.u, tmp.p, tmp.d)
      if (c.dir < 0) tmp.d.negate()
      tmp.p.x += -tmp.d.z * c.lane; tmp.p.z += tmp.d.x * c.lane
      tmp.p.y = 0.03 + (c.pause > 0 ? 0 : Math.abs(Math.sin(t * 6 + c.ph)) * 0.03)
      tmp.e.set(0, Math.atan2(-tmp.d.z, tmp.d.x), c.pause > 0 ? 0 : Math.sin(t * 6 + c.ph) * 0.06); tmp.q.setFromEuler(tmp.e)
      tmp.s.setScalar(c.s * 1.05)
      tmp.m.compose(tmp.p, tmp.q, tmp.s)
      body.current.setMatrixAt(i, tmp.m); head.current.setMatrixAt(i, tmp.m)
    }
    body.current.count = hi; head.current.count = hi
    body.current.instanceMatrix.needsUpdate = true; head.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <instancedMesh ref={body} args={[geos.body, undefined, MAX_PEDS]} castShadow={shadows} frustumCulled={false}><meshStandardMaterial roughness={0.7} /></instancedMesh>
      <instancedMesh ref={head} args={[geos.head, undefined, MAX_PEDS]} frustumCulled={false}><meshStandardMaterial roughness={0.6} /></instancedMesh>
    </group>
  )
}

// ---------- mobiliario urbano: semáforos y pasos de cebra en los cruces calle–carril bici
export const StreetFurniture = memo(function StreetFurniture({ night }) {
  const spots = useMemo(() => {
    // cruces aproximados: puntos de calle cercanos a carriles bici
    const loops = LOOPS.map((l) => curveFrom(l.pts).getSpacedPoints(160).map((v) => [v.x, v.z]))
    const out = []
    STREET_PTS.forEach((sp) => {
      for (let i = 2; i < sp.length - 2; i += 1) {
        const p = sp[i]
        const near = loops.some((l) => l.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.5))
        if (near && !out.some((o) => Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < 4)) {
          const a = sp[i - 1], b = sp[i + 1]
          out.push({ p, ang: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) })
        }
      }
    })
    return out
  }, [])
  const zebra = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 16; c.height = 64
    const g = c.getContext('2d')
    for (let y = 0; y < 64; y += 12) { g.fillStyle = '#ffffff'; g.fillRect(0, y, 16, 7) }
    const t = new THREE.CanvasTexture(c); return t
  }, [])
  return (
    <group>
      {spots.map((s, i) => (
        <group key={i} position={[s.p[0], 0, s.p[1]]} rotation-y={s.ang}>
          {[-1.6, 1.6].map((o) => (
            <mesh key={o} position={[o, 0.05, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.6, 1.5]} /><meshBasicMaterial map={zebra} alphaTest={0.5} polygonOffset polygonOffsetFactor={-5} /></mesh>
          ))}
          <mesh position={[1.9, 0.6, 0.95]}><cylinderGeometry args={[0.03, 0.03, 1.2, 5]} /><meshStandardMaterial color="#2b2f36" /></mesh>
          <mesh position={[1.9, 1.15, 0.95]}><boxGeometry args={[0.1, 0.26, 0.1]} /><meshStandardMaterial color="#1b1e23" /></mesh>
          <mesh position={[1.9, 1.2, 1.0]}><sphereGeometry args={[0.035, 6, 4]} /><meshStandardMaterial color="#22ff88" emissive="#22ff88" emissiveIntensity={1 + night * 3} toneMapped={false} /></mesh>
        </group>
      ))}
    </group>
  )
})

/** Tráfico rodado: sigue el perfil horario medio del histórico (no el estimador) */
export function carsFor(hourlyProfile, hr, weathersit) {
  const max = Math.max(...hourlyProfile)
  return Math.round(clamp(6 + (hourlyProfile[hr] / max) * 58 * (weathersit >= 3 ? 1.1 : 1), 4, MAX_CARS))
}
export { LAND }
