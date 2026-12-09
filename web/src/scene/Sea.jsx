// Vida alrededor de la isla: surfistas, gaviotas, delfines, barcos con estela, boyas, kayaks y una avioneta
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { rng, SOUTH, inPoly, distToPath, LANDMARKS } from './geo'
import { BEACH, BEACH_W } from './Diorama'

const WY = -0.45

// ---------------------------------------------------------------- surfistas (El Sardinero y Somo)
export function Surfers({ count }) {
  const st = useMemo(() => {
    const r = rng(44), out = []
    for (let i = 0; i < 16; i++) {
      const somo = i >= 10
      if (somo) out.push({ x0: 14 + r() * 22, z0: 30.5 + r() * 0.5, dirx: 0, dirz: -1, ph: r() * 10, c: ['#ff5a5f', '#ffd166', '#06d6a0', '#118ab2'][i % 4] })
      else { const b = BEACH[Math.floor(r() * BEACH.length)]; out.push({ x0: b[0] + BEACH_W + 2.2 + r() * 2.5, z0: b[1], dirx: -1, dirz: 0, ph: r() * 10, c: ['#ff5a5f', '#ffd166', '#06d6a0', '#118ab2', '#ffffff'][i % 5] }) }
    }
    return out
  }, [])
  const refs = useRef([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    st.forEach((s, i) => {
      const g = refs.current[i]; if (!g) return
      g.visible = i < count
      // ciclo: esperan la ola, la cogen hacia la orilla y vuelven a remar
      const k = ((t * 0.12 + s.ph) % 1)
      const ride = k > 0.55 ? (k - 0.55) / 0.45 : 0
      const dist = ride * 2.2
      g.position.set(s.x0 + s.dirx * dist, WY + 0.05 + Math.sin(t * 2 + s.ph) * 0.05 + ride * 0.08, s.z0 + s.dirz * dist)
      g.rotation.y = Math.atan2(-s.dirz, s.dirx) + (ride ? 0 : Math.sin(t + s.ph) * 0.4)
      g.children[1].position.y = ride ? 0.22 : 0.1 // de pie al surfear
      g.children[1].scale.y = ride ? 1 : 0.6
    })
  })
  return st.map((s, i) => (
    <group key={i} ref={(el) => (refs.current[i] = el)}>
      <mesh scale={[1, 0.12, 0.3]}><sphereGeometry args={[0.35, 10, 6]} /><meshStandardMaterial color={s.c} /></mesh>
      <mesh position-y={0.1}><capsuleGeometry args={[0.06, 0.2, 2, 6]} /><meshStandardMaterial color="#1f2937" /></mesh>
    </group>
  ))
}

// espuma de las olas rompiendo en la playa
export function Waves() {
  const refs = useRef([])
  const geo = useMemo(() => {
    const pts = BEACH.map(([x, z]) => new THREE.Vector3(x + BEACH_W + 0.4, 0, z))
    const pos = []
    pts.forEach((p) => { pos.push(p.x - 0.08, 0, p.z, p.x + 0.08, 0, p.z) })
    const idx = []
    for (let i = 0; i < pts.length - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    return g
  }, [])
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (!m) return
      const k = ((clock.elapsedTime * 0.35 + i / 3) % 1)
      m.position.set(1.6 * (1 - k), WY + 0.06, 0)
      m.material.opacity = Math.sin(k * Math.PI) * 0.5
    })
  })
  return [0, 1, 2].map((i) => (
    <mesh key={i} ref={(el) => (refs.current[i] = el)} geometry={geo}>
      <meshBasicMaterial color="#ffffff" transparent depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  ))
}

// ---------------------------------------------------------------- gaviotas
export function Gulls({ count }) {
  const MAX = 30
  const ref = useRef()
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const v = [0, 0, 0, -0.18, 0.02, 0.4, 0.06, 0, 0, 0, 0, 0, 0.06, 0, 0, -0.18, 0.02, -0.4]
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g
  }, [])
  const st = useMemo(() => { const r = rng(61); return Array.from({ length: MAX }, () => ({ cx: -40 + r() * 95, cz: -35 + r() * 75, rad: 3 + r() * 9, y: 4 + r() * 8, w: (0.2 + r() * 0.3) * (r() < 0.5 ? 1 : -1), ph: r() * 6 })) }, [])
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3() }), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    st.forEach((b, i) => {
      const a = t * b.w + b.ph
      tmp.p.set(b.cx + Math.cos(a) * b.rad, b.y + Math.sin(t * 0.7 + b.ph) * 0.6, b.cz + Math.sin(a) * b.rad)
      tmp.e.set(Math.sin(t * 9 + b.ph) * 0.5, -a + (b.w > 0 ? 0 : Math.PI), 0)
      tmp.q.setFromEuler(tmp.e)
      tmp.s.setScalar(i < count ? 1.3 : 0)
      tmp.m.compose(tmp.p, tmp.q, tmp.s)
      ref.current.setMatrixAt(i, tmp.m)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[geo, undefined, MAX]} frustumCulled={false}><meshStandardMaterial color="#f8fafc" side={THREE.DoubleSide} /></instancedMesh>
}

// ---------------------------------------------------------------- delfines saltando en la bocana
export function Dolphins() {
  const refs = useRef([])
  const st = useMemo(() => [{ x: 54, z: 12, a: 0.6, ph: 0 }, { x: 55.5, z: 13, a: 0.6, ph: 0.4 }, { x: -50, z: -20, a: 2.2, ph: 2.1 }], [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    st.forEach((d, i) => {
      const g = refs.current[i]; if (!g) return
      const k = ((t * 0.25 + d.ph) % 3) // salta 1 de cada 3 ciclos
      const j = k < 1 ? k : -1
      g.visible = j >= 0
      if (j < 0) return
      const dx = Math.cos(d.a), dz = Math.sin(d.a)
      g.position.set(d.x + dx * (j - 0.5) * 3, WY + Math.sin(j * Math.PI) * 1.4 - 0.2, d.z + dz * (j - 0.5) * 3)
      g.rotation.set(0, -d.a, -(j - 0.5) * 2.4)
    })
  })
  return st.map((d, i) => (
    <group key={i} ref={(el) => (refs.current[i] = el)}>
      <mesh rotation-z={Math.PI / 2} scale={[0.35, 1, 0.35]}><capsuleGeometry args={[0.35, 1.1, 4, 8]} /><meshStandardMaterial color="#5b7083" roughness={0.4} /></mesh>
      <mesh position={[0, 0.32, 0]}><coneGeometry args={[0.14, 0.35, 4]} /><meshStandardMaterial color="#4a5d6f" /></mesh>
    </group>
  ))
}

// ---------------------------------------------------------------- mercante y pesqueros en mar abierto, con estela
function Wake({ len = 4, width = 0.6 }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[-len / 2 - 0.4, 0.04, 0]}>
      <planeGeometry args={[len, width]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.45} depthWrite={false} />
    </mesh>
  )
}
export function Ships({ night }) {
  const cargo = useRef(), fish = useRef([])
  const fst = useMemo(() => { const r = rng(71); return Array.from({ length: 4 }, (_, i) => ({ r: 50 + r() * 14, a0: r() * 6, w: 0.01 + r() * 0.012, c: ['#c0392b', '#2c3e50', '#16a085', '#f39c12'][i] })) }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (cargo.current) {
      const a = -t * 0.008 + 2.2
      cargo.current.position.set(Math.cos(a) * 64, WY, Math.sin(a) * 64)
      cargo.current.rotation.y = -a - Math.PI / 2 + Math.PI
    }
    fst.forEach((f, i) => {
      const g = fish.current[i]; if (!g) return
      const a = t * f.w + f.a0
      // sólo por el norte (mar abierto) y el oeste
      const aa = Math.PI + Math.sin(a) * 1.3
      g.position.set(Math.cos(aa) * f.r * 0.9, WY + Math.sin(t * 1.5 + i) * 0.05, Math.sin(aa) * f.r * 0.7 - 12)
      g.rotation.y = -aa + (Math.cos(a) > 0 ? -Math.PI / 2 : Math.PI / 2)
      g.rotation.z = Math.sin(t * 1.3 + i) * 0.05
    })
  })
  return (
    <group>
      <group ref={cargo}>
        <mesh position-y={0.5} castShadow><boxGeometry args={[11, 1.3, 2]} /><meshStandardMaterial color="#7a1f1f" /></mesh>
        <mesh position-y={1.25}><boxGeometry args={[10.6, 0.25, 1.9]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
        {[-3.5, -2, -0.5, 1, 2.5].map((x, i) => <mesh key={x} position={[x, 1.75, 0]} castShadow><boxGeometry args={[1.35, 0.75, 1.7]} /><meshStandardMaterial color={['#2563eb', '#f59e0b', '#10b981', '#ef4444', '#64748b'][i]} /></mesh>)}
        <mesh position={[4.4, 2.2, 0]} castShadow><boxGeometry args={[1.4, 1.7, 1.8]} /><meshStandardMaterial color="#f8fafc" emissive="#ffe3a3" emissiveIntensity={night} /></mesh>
        <mesh position={[4.6, 3.3, 0]}><cylinderGeometry args={[0.2, 0.25, 0.7, 8]} /><meshStandardMaterial color="#111827" /></mesh>
        <Wake len={9} width={1.8} />
      </group>
      {fst.map((f, i) => (
        <group key={i} ref={(el) => (fish.current[i] = el)}>
          <mesh position-y={0.15} castShadow><boxGeometry args={[1.6, 0.35, 0.6]} /><meshStandardMaterial color={f.c} /></mesh>
          <mesh position={[-0.2, 0.5, 0]}><boxGeometry args={[0.6, 0.4, 0.5]} /><meshStandardMaterial color="#f1f5f9" emissive="#ffe3a3" emissiveIntensity={night} /></mesh>
          <mesh position={[0.35, 0.8, 0]}><cylinderGeometry args={[0.02, 0.02, 1, 4]} /><meshStandardMaterial color="#ddd" /></mesh>
          <Wake len={2.6} width={0.5} />
        </group>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------- boyas del canal de la bahía
export function Buoys({ night }) {
  const list = useMemo(() => [[-8, 19, 'r'], [2, 20, 'g'], [12, 20.5, 'r'], [22, 21, 'g'], [32, 20.5, 'r'], [42, 19, 'g'], [-20, 19.5, 'g']], [])
  const refs = useRef([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    refs.current.forEach((g, i) => { if (!g) return; g.position.y = WY + Math.sin(t * 1.4 + i) * 0.06; g.rotation.z = Math.sin(t + i) * 0.1; const l = g.children[2]; if (l) l.material.emissiveIntensity = (Math.sin(t * 3 + i) > 0.6 ? 6 : 0.3) * (0.3 + night) })
  })
  return list.map(([x, z, c], i) => (
    <group key={i} position={[x, WY, z]} ref={(el) => (refs.current[i] = el)}>
      <mesh position-y={0.15}><cylinderGeometry args={[0.2, 0.28, 0.4, 10]} /><meshStandardMaterial color={c === 'r' ? '#dc2626' : '#16a34a'} /></mesh>
      <mesh position-y={0.55}><coneGeometry args={[0.14, 0.45, 8]} /><meshStandardMaterial color={c === 'r' ? '#dc2626' : '#16a34a'} /></mesh>
      <mesh position-y={0.85}><sphereGeometry args={[0.06, 6, 4]} /><meshStandardMaterial color="#fff" emissive={c === 'r' ? '#ff3b3b' : '#3bff7a'} emissiveIntensity={1} toneMapped={false} /></mesh>
    </group>
  ))
}

// ---------------------------------------------------------------- kayaks y paddle surf junto a Puertochico
export function Paddlers({ count }) {
  const refs = useRef([])
  const st = useMemo(() => { const r = rng(83); return Array.from({ length: 6 }, (_, i) => ({ cx: 16 + r() * 18, cz: 17 + r() * 3, rad: 1 + r() * 2.5, w: 0.08 + r() * 0.1, ph: r() * 6, sup: i % 2, c: ['#f97316', '#eab308', '#22d3ee'][i % 3] })) }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    st.forEach((p, i) => {
      const g = refs.current[i]; if (!g) return
      g.visible = i < count
      const a = t * p.w + p.ph
      g.position.set(p.cx + Math.cos(a) * p.rad, WY + 0.03 + Math.sin(t * 2 + i) * 0.03, p.cz + Math.sin(a) * p.rad * 0.5)
      g.rotation.y = -a
    })
  })
  return st.map((p, i) => (
    <group key={i} ref={(el) => (refs.current[i] = el)}>
      <mesh scale={[1, 0.15, 0.25]}><sphereGeometry args={[0.45, 10, 6]} /><meshStandardMaterial color={p.c} /></mesh>
      <mesh position-y={p.sup ? 0.25 : 0.1}><capsuleGeometry args={[0.06, p.sup ? 0.28 : 0.12, 2, 6]} /><meshStandardMaterial color="#334155" /></mesh>
    </group>
  ))
}

// ---------------------------------------------------------------- avioneta con pancarta
export function Plane({ visible }) {
  const g = useRef()
  useFrame(({ clock }) => {
    if (!g.current) return
    const a = clock.elapsedTime * 0.05
    g.current.position.set(Math.cos(a) * 58, 26, Math.sin(a) * 48)
    g.current.rotation.set(0, -a - Math.PI / 2 + Math.PI, 0.18)
  })
  return (
    <group ref={g} visible={visible}>
      <mesh rotation-z={Math.PI / 2}><capsuleGeometry args={[0.25, 1.4, 4, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
      <mesh position={[0.2, 0.1, 0]}><boxGeometry args={[0.5, 0.06, 3.2]} /><meshStandardMaterial color="#ef4444" /></mesh>
      <mesh position={[-0.9, 0.25, 0]}><boxGeometry args={[0.35, 0.4, 0.06]} /><meshStandardMaterial color="#ef4444" /></mesh>
      <mesh position={[-3.6, 0, 0]}><boxGeometry args={[4, 0.8, 0.03]} /><meshStandardMaterial color="#facc15" side={THREE.DoubleSide} /></mesh>
      <mesh position={[-1.4, 0, 0]}><boxGeometry args={[0.8, 0.01, 0.01]} /><meshBasicMaterial color="#334155" /></mesh>
    </group>
  )
}

// ---------------------------------------------------------------- Somo y Pedreña: casas, pinares y una playa con sombrillas
export function SouthShore() {
  const { houses, pines } = useMemo(() => {
    const r = rng(97), houses = [], pines = []
    const cab = LANDMARKS.cabarga.pos
    for (let i = 0; i < 400; i++) {
      const p = [-52 + r() * 92, 32 + r() * 24]
      if (!inPoly(p, SOUTH) || distToPath(p, SOUTH) < 1.5) continue
      if (Math.hypot((p[0] - cab[0]) / 1.3, (p[1] - cab[1]) / 0.8) < 15) continue
      if (Math.hypot(p[0] - 33, p[1] - 33) < 4) continue
      if (r() < 0.45 && houses.every((h) => Math.hypot(h[0] - p[0], h[1] - p[1]) > 1.8) && p[1] < 41) houses.push([p[0], p[1], r()])
      else if (pines.every((h) => Math.hypot(h[0] - p[0], h[1] - p[1]) > 1.1)) pines.push([p[0], p[1], r()])
    }
    return { houses, pines }
  }, [])
  const hRef = useRef(), roofRef = useRef(), pRef = useRef()
  const geos = useMemo(() => {
    const b = new THREE.BoxGeometry(1, 0.8, 0.9); b.translate(0, 0.3, 0)
    const rf = new THREE.CylinderGeometry(0, 0.75, 0.45, 4); rf.rotateY(Math.PI / 4); rf.translate(0, 0.92, 0)
    const pn = new THREE.ConeGeometry(0.5, 1.5, 6); pn.translate(0, 0.7, 0)
    return { b, rf, pn }
  }, [])
  useLayoutEffect(() => {
    const m = new THREE.Object3D(), c = new THREE.Color()
    houses.forEach(([x, z, k], i) => { m.position.set(x, -0.1, z); m.rotation.set(0, k * 2, 0); m.scale.setScalar(0.9 + k * 0.3); m.updateMatrix(); hRef.current.setMatrixAt(i, m.matrix); roofRef.current.setMatrixAt(i, m.matrix); hRef.current.setColorAt(i, c.set(['#f8f4ec', '#f1e4cc', '#efe9df'][Math.floor(k * 3)])); roofRef.current.setColorAt(i, c.set(k > 0.5 ? '#a8513b' : '#b65f45')) })
    pines.forEach(([x, z, k], i) => { m.position.set(x, -0.1, z); m.rotation.set(0, k * 6, 0); m.scale.setScalar(0.8 + k * 0.6); m.updateMatrix(); pRef.current.setMatrixAt(i, m.matrix); pRef.current.setColorAt(i, c.set(k > 0.5 ? '#2f6b3a' : '#3b7a40')) })
    ;[hRef, roofRef, pRef].forEach((r) => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true })
  }, [houses, pines])
  return (
    <group>
      <instancedMesh ref={hRef} args={[geos.b, undefined, houses.length]} castShadow><meshStandardMaterial roughness={0.8} /></instancedMesh>
      <instancedMesh ref={roofRef} args={[geos.rf, undefined, houses.length]} castShadow><meshStandardMaterial flatShading roughness={0.8} /></instancedMesh>
      <instancedMesh ref={pRef} args={[geos.pn, undefined, pines.length]} castShadow><meshStandardMaterial flatShading roughness={0.9} /></instancedMesh>
    </group>
  )
}
