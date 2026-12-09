import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { LOOPS, RING_ROAD, curveFrom, rng, clamp } from './geo'
import { makePath, sample } from './Traffic'
import { BEACH, BEACH_W, beachY } from './Diorama'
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
  const w1 = new THREE.TorusGeometry(0.2, 0.035, 5, 12); w1.translate(0.3, 0.2, 0)
  const w2 = new THREE.TorusGeometry(0.2, 0.035, 5, 12); w2.translate(-0.3, 0.2, 0)
  const f1 = new THREE.BoxGeometry(0.62, 0.05, 0.05); f1.translate(0, 0.36, 0)
  const f2 = new THREE.BoxGeometry(0.05, 0.3, 0.05); f2.rotateZ(0.35); f2.translate(-0.1, 0.27, 0)
  const h = new THREE.BoxGeometry(0.05, 0.05, 0.3); h.translate(0.28, 0.5, 0)
  const fk = new THREE.BoxGeometry(0.04, 0.32, 0.04); fk.rotateZ(-0.25); fk.translate(0.27, 0.36, 0)
  return mergeGeometries([w1, w2, f1, f2, h, fk].map((g) => g.toNonIndexed()))
}
function riderGeo() {
  const torso = new THREE.CapsuleGeometry(0.1, 0.28, 3, 8); torso.rotateZ(-0.7); torso.translate(0.02, 0.62, 0)
  const leg1 = new THREE.CapsuleGeometry(0.05, 0.25, 2, 6); leg1.rotateZ(0.5); leg1.translate(-0.06, 0.38, 0.08)
  const leg2 = leg1.clone(); leg2.translate(0, 0, -0.16)
  const arm = new THREE.CapsuleGeometry(0.035, 0.22, 2, 6); arm.rotateZ(-1.1); arm.translate(0.18, 0.62, 0.1)
  const arm2 = arm.clone(); arm2.translate(0, 0, -0.2)
  return mergeGeometries([torso, leg1, leg2, arm, arm2].map((g) => g.toNonIndexed()))
}
/** Figura a pie corriendo (misma cabeza que el ciclista, en 0.16, 0.88) */
function runnerGeo() {
  const torso = new THREE.CapsuleGeometry(0.1, 0.26, 3, 8); torso.rotateZ(-0.3); torso.translate(0.09, 0.6, 0)
  const legF = new THREE.CapsuleGeometry(0.05, 0.3, 2, 6); legF.rotateZ(-0.55); legF.translate(0.12, 0.22, -0.06)
  const legB = new THREE.CapsuleGeometry(0.05, 0.3, 2, 6); legB.rotateZ(0.6); legB.translate(-0.06, 0.22, 0.06)
  const armF = new THREE.CapsuleGeometry(0.035, 0.22, 2, 6); armF.rotateZ(-1.0); armF.translate(0.2, 0.62, 0.12)
  const armB = new THREE.CapsuleGeometry(0.035, 0.22, 2, 6); armB.rotateZ(0.9); armB.translate(-0.03, 0.6, -0.12)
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
 * Ciclistas. Su número sigue a la estimación.
 * Con `dismount` (simulación): los que sobran no desaparecen, sino que aparcan la bici en el carril
 * y corren al edificio más cercano; si la demanda se recupera, vuelven a montar en su bici.
 * Modos: ride (pedalea) · wait (aún pedalea, a punto de bajarse) · run (corre a refugio) · parked (refugiado) · fade (se desvanece)
 */
export function Cyclists({ count, night, dismount = false, haloColor = '#7fd3ff' }) {
  const loops = useMemo(sampleLoops, [])
  const bikes = useRef(), riders = useRef(), heads = useRef(), lamps = useRef(), halos = useRef(), runners = useRef()
  const geos = useMemo(() => {
    const head = new THREE.SphereGeometry(0.1, 8, 6); head.translate(0.16, 0.88, 0)
    const lamp = new THREE.SphereGeometry(0.05, 6, 4); lamp.translate(0.36, 0.46, 0)
    const halo = new THREE.CircleGeometry(0.55, 20); halo.rotateX(-Math.PI / 2); halo.scale(1.3, 1, 0.8); halo.translate(0, 0.07, 0)
    return { bike: bikeGeo(), rider: riderGeo(), runner: runnerGeo(), head, lamp, halo }
  }, [])
  const state = useMemo(() => {
    const r = rng(77)
    const total = loops.reduce((a, l) => a + l.len, 0)
    return Array.from({ length: MAX_RIDERS }, (_, i) => {
      // reparto proporcional a la longitud de cada recorrido
      let x = r() * total, li = 0
      while (x > loops[li].len && li < loops.length - 1) { x -= loops[li].len; li++ }
      const dir = r() < 0.5 ? 1 : -1
      return { li, u: r(), dir, speed: 2.2 + r() * 1.6, lane: dir * (0.2 + r() * 0.16), s: 0, rs: 1, hs: 1, ph: r() * 10,
        mode: 'fade', delay: 0, rx: 0, rz: 0, tx: 0, tz: 0, run: 0, bx: 0, bz: 0 }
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
          const door = nearestShelter(tmp.p.x, tmp.p.z)
          st.mode = 'run'; st.run = 0
          st.rx = tmp.p.x; st.rz = tmp.p.z
          if (door) { st.tx = door[0]; st.tz = door[1] } else { const a = Math.random() * 6.28; st.tx = st.rx + Math.cos(a) * 1.5; st.tz = st.rz + Math.sin(a) * 1.5 }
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
        if (dist <= step || st.run > 7) { st.rx = st.tx; st.rz = st.tz; st.mode = 'parked' } else { st.rx += (dx / dist) * step; st.rz += (dz / dist) * step }
        st.ra = Math.atan2(-dz, dx)
      }
      tmp.p.set(st.rx, 0.02 + Math.abs(Math.sin(t * 14 + st.ph)) * 0.07, st.rz)
      tmp.e.set(0, st.ra || 0, 0); tmp.q.setFromEuler(tmp.e)
      // zancada: las piernas se alternan invirtiendo la figura sobre su eje
      tmp.s.set(1.15 * st.rs, 1.15 * st.rs, 1.15 * st.rs * (Math.sin(t * 14 + st.ph) > 0 ? 1 : -1))
      tmp.m.compose(tmp.p, tmp.q, tmp.s)
      RN.setMatrixAt(i, tmp.m); H.setMatrixAt(i, tmp.m); R.setMatrixAt(i, tmp.z)
    }
    B.instanceMatrix.needsUpdate = true; R.instanceMatrix.needsUpdate = true
    H.instanceMatrix.needsUpdate = true; LP.instanceMatrix.needsUpdate = true
    HL.instanceMatrix.needsUpdate = true; RN.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <instancedMesh ref={bikes} args={[geos.bike, undefined, MAX_RIDERS]} castShadow frustumCulled={false}>
        <meshStandardMaterial color="#1f2937" metalness={0.4} roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={riders} args={[geos.rider, undefined, MAX_RIDERS]} castShadow frustumCulled={false}>
        <meshStandardMaterial roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={runners} args={[geos.runner, undefined, MAX_RIDERS]} castShadow frustumCulled={false}>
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
export function Buses({ count, night }) {
  const loop = useMemo(() => makePath(RING_ROAD, true), [])
  const refs = useRef([])
  const st = useMemo(() => Array.from({ length: 8 }, (_, i) => ({ u: i / 8, s: 0 })), [])
  const p = useMemo(() => new THREE.Vector3(), []), d = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    st.forEach((b, i) => {
      const g = refs.current[i]; if (!g) return
      b.s += ((i < count ? 1 : 0) - b.s) * Math.min(1, dt * 2)
      g.visible = b.s > 0.02
      if (!g.visible) return
      b.u += (1.6 * dt) / loop.len
      sample(loop, b.u, p, d)
      g.position.set(p.x - d.z * 0.4, 0.04, p.z + d.x * 0.4)
      g.rotation.y = Math.atan2(-d.z, d.x)
      g.scale.setScalar(b.s)
    })
  })
  return st.map((_, i) => (
    <group key={i} ref={(el) => (refs.current[i] = el)}>
      <mesh position-y={0.42} castShadow><boxGeometry args={[1.5, 0.6, 0.5]} /><meshStandardMaterial color="#d7262e" roughness={0.5} /></mesh>
      <mesh position-y={0.52}><boxGeometry args={[1.38, 0.2, 0.52]} /><meshStandardMaterial color="#1b2430" emissive="#ffe3a3" emissiveIntensity={night * 1.5} toneMapped={false} /></mesh>
      <mesh position-y={0.74}><boxGeometry args={[1.45, 0.05, 0.45]} /><meshStandardMaterial color="#f1f1f1" /></mesh>
      {[-0.45, 0.45].map((x) => [-0.26, 0.26].map((z) => <mesh key={`${x}${z}`} position={[x, 0.13, z]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.12, 0.12, 0.06, 8]} /><meshStandardMaterial color="#111" /></mesh>))}
    </group>
  ))
}

// ---------------------------------------------------------------- veleros y lancha de Somo
export function Boats({ sails, night }) {
  const refs = useRef([])
  const st = useMemo(() => { const r = rng(9); return Array.from({ length: 12 }, () => ({ cx: -26 + r() * 52, cz: 19 + r() * 7, rx: 3 + r() * 6, rz: 1 + r() * 2, w: 0.04 + r() * 0.05, ph: r() * 6, s: 0 })) }, [])
  const ferry = useRef()
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    st.forEach((b, i) => {
      const g = refs.current[i]; if (!g) return
      b.s += ((i < sails ? 1 : 0) - b.s) * Math.min(1, dt * 1.5)
      g.visible = b.s > 0.02
      const a = t * b.w + b.ph
      g.position.set(b.cx + Math.cos(a) * b.rx, -0.42 + Math.sin(t * 1.3 + b.ph) * 0.05, b.cz + Math.sin(a) * b.rz)
      g.rotation.y = -a + Math.PI
      g.rotation.z = Math.sin(t + b.ph) * 0.06
      g.scale.setScalar(b.s)
    })
    if (ferry.current) {
      // ida y vuelta Centro Botín (Embarcadero) ↔ Somo
      const k = (Math.sin(t * 0.08) + 1) / 2
      ferry.current.position.set(THREE.MathUtils.lerp(9, 27, k), -0.4, THREE.MathUtils.lerp(17.5, 27.5, k))
      ferry.current.rotation.y = Math.cos(t * 0.08) > 0 ? -0.5 : Math.PI - 0.5
    }
  })
  return (
    <group>
      {st.map((_, i) => (
        <group key={i} ref={(el) => (refs.current[i] = el)}>
          <mesh position-y={0.12} scale={[1, 0.5, 0.42]} castShadow><sphereGeometry args={[0.6, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color="#f5f5f2" side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.02, 0.02, 1.6, 4]} /><meshStandardMaterial color="#ddd" /></mesh>
          <mesh position={[-0.25, 0.85, 0]} castShadow>
            <coneGeometry args={[0.38, 1.3, 3, 1]} />
            <meshStandardMaterial color={i % 3 === 0 ? '#ff7a59' : '#ffffff'} flatShading side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      <group ref={ferry}>
        <mesh position-y={0.15} castShadow><boxGeometry args={[1.6, 0.35, 0.6]} /><meshStandardMaterial color="#f2f2f2" /></mesh>
        <mesh position={[-0.1, 0.45, 0]}><boxGeometry args={[0.9, 0.3, 0.5]} /><meshStandardMaterial color="#1f5fa8" emissive="#ffe3a3" emissiveIntensity={night} /></mesh>
      </group>
    </group>
  )
}

// ---------------------------------------------------------------- vida de playa (El Sardinero)
const UMB = ['#ff5a5f', '#ffb400', '#00a699', '#3b9cf0', '#ffffff', '#ff7a2f']
export function BeachLife({ crowd }) {
  const spots = useMemo(() => {
    const r = rng(31), out = []
    for (let i = 0; i < 60; i++) {
      const s = BEACH[Math.floor(r() * (BEACH.length - 1))]
      const t = 0.18 + r() * 0.55
      out.push({ x: s[0] - 0.9 + t * (BEACH_W + 0.9), y: beachY(t), z: s[1] + (r() - 0.5) * 0.8, c: UMB[Math.floor(r() * UMB.length)], k: r(), kind: i % 4 })
    }
    return out
  }, [])
  const n = Math.round(crowd * spots.length)
  return (
    <group>
      {spots.map((s, i) => (
        <group key={i} position={[s.x, s.y, s.z]} scale={i < n ? 1 : 0.0001}>
          {s.kind < 2 ? (
            <>
              <mesh position-y={0.35}><cylinderGeometry args={[0.02, 0.02, 0.7, 4]} /><meshStandardMaterial color="#eee" /></mesh>
              <mesh position-y={0.68} castShadow><coneGeometry args={[0.38, 0.18, 8]} /><meshStandardMaterial color={s.c} flatShading /></mesh>
              <mesh position={[0.15, 0.03, 0.15]} rotation-y={s.k * 3}><boxGeometry args={[0.5, 0.02, 0.22]} /><meshStandardMaterial color={UMB[(i + 2) % UMB.length]} /></mesh>
            </>
          ) : s.kind === 2 ? (
            <mesh position={[0.1, 0.03, 0]} rotation-y={s.k * 3}><boxGeometry args={[0.5, 0.02, 0.22]} /><meshStandardMaterial color={s.c} /></mesh>
          ) : (
            <mesh position={[0, 0.06, 0]} rotation-z={Math.PI / 2}><capsuleGeometry args={[0.06, 0.16, 2, 6]} /><meshStandardMaterial color={s.k > 0.5 ? '#e0a37c' : '#b07a55'} /></mesh>
          )}
          {s.kind !== 3 && <mesh position={[0.28, 0.14, 0.22]} castShadow><capsuleGeometry args={[0.06, 0.14, 2, 6]} /><meshStandardMaterial color={s.k > 0.5 ? '#e0a37c' : '#b07a55'} /></mesh>}
        </group>
      ))}
    </group>
  )
}
