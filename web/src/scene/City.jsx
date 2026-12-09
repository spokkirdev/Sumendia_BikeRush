import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { rng } from './geo'
import Merged from './Merged'
import { BUILDINGS, TREES, STATIONS, LAMPS, BENCHES } from './layout'

// ---------- texturas de fachada (ventanas) generadas en canvas
function facadeTextures(seed, style = 'res') {
  const W = 64, H = 128
  const make = (lit) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H
    const g = c.getContext('2d'), r = rng(seed)
    g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, W, H)
    if (style === 'glass') {
      for (let y = 4; y < H - 2; y += 10) for (let x = 2; x < W - 2; x += 8) {
        g.fillStyle = lit ? (r() < 0.6 ? '#cfe8ff' : '#000') : '#6f8fa8'
        g.fillRect(x, y, 7, 8)
      }
    } else {
      if (!lit) { g.fillStyle = '#d8d0c2'; g.fillRect(0, H - 16, W, 16) } // planta baja / comercios
      for (let y = 6; y < H - 18; y += 14) for (let x = 5; x < W - 4; x += 12) {
        if (lit) { const on = r() < 0.55; g.fillStyle = on ? (r() < 0.8 ? '#ffd38a' : '#bfe6ff') : '#000' } else g.fillStyle = '#7d8fa3'
        g.fillRect(x, y, 7, 9)
        if (!lit) { g.fillStyle = '#f7f3ea'; g.fillRect(x - 1, y + 9, 9, 2) } // alféizar
      }
      if (lit) { g.fillStyle = '#ffcf7a'; for (let x = 4; x < W; x += 16) g.fillRect(x, H - 13, 10, 10) }
      else { g.fillStyle = '#5b6470'; for (let x = 4; x < W; x += 16) g.fillRect(x, H - 13, 10, 10) }
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    return t
  }
  return { map: make(false), emissive: make(true) }
}

function useInstances(ref, items, fn, deps = []) {
  useLayoutEffect(() => {
    if (!ref.current) return
    const m = new THREE.Object3D(), c = new THREE.Color(1, 1, 1)
    items.forEach((b, i) => { m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); c.setRGB(1, 1, 1); fn(m, c, b, i); m.updateMatrix(); ref.current.setMatrixAt(i, m.matrix); ref.current.setColorAt(i, c) })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [items, ...deps]) // eslint-disable-line
}

function BoxSet({ items, tex, night, repeat = 1 }) {
  const ref = useRef()
  const geo = useMemo(() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g }, [])
  const mats = useMemo(() => {
    tex.map.repeat.set(1, repeat); tex.emissive.repeat.set(1, repeat)
    const f = new THREE.MeshStandardMaterial({ map: tex.map, emissiveMap: tex.emissive, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0, roughness: 0.82 })
    const top = new THREE.MeshStandardMaterial({ color: '#d6d0c4', roughness: 0.9 })
    return [f, f, top, top, f, f]
  }, [tex, repeat])
  useInstances(ref, items, (m, c, b) => { m.position.set(b.x, 0, b.z); m.rotation.set(0, b.rot, 0); m.scale.set(b.w, b.h, b.d); c.set(b.c) })
  useFrame(() => { mats[0].emissiveIntensity = THREE.MathUtils.lerp(mats[0].emissiveIntensity, night * 1.5, 0.08) })
  if (!items.length) return null
  return <instancedMesh ref={ref} args={[geo, mats, items.length]} castShadow receiveShadow />
}

// cubiertas: a cuatro aguas, mansarda (Pereda) y a dos aguas (naves)
function Roofs({ items }) {
  const hip = useMemo(() => items.filter((b) => b.roofType === 'hip'), [items])
  const man = useMemo(() => items.filter((b) => b.roofType === 'mansard'), [items])
  const gab = useMemo(() => items.filter((b) => b.roofType === 'gable'), [items])
  const flat = useMemo(() => items.filter((b) => b.roofType === 'flat'), [items])
  const hipRef = useRef(), manRef = useRef(), gabRef = useRef(), tankRef = useRef(), acRef = useRef(), dormRef = useRef()
  const geos = useMemo(() => {
    const h = new THREE.CylinderGeometry(0, 0.72, 0.5, 4, 1); h.rotateY(Math.PI / 4); h.translate(0, 0.25, 0)
    const m = new THREE.CylinderGeometry(0.42, 0.72, 0.55, 4, 1); m.rotateY(Math.PI / 4); m.translate(0, 0.275, 0)
    const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 0.35); s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); g.rotateY(Math.PI / 2)
    const t = new THREE.CylinderGeometry(0.13, 0.13, 0.26, 8); t.translate(0, 0.13, 0)
    const a = new THREE.BoxGeometry(0.3, 0.14, 0.22); a.translate(0, 0.07, 0)
    const d = new THREE.BoxGeometry(0.22, 0.2, 0.12); d.translate(0, 0.1, 0)
    return { h, m, g, t, a, d }
  }, [])
  useInstances(hipRef, hip, (m, c, b) => { m.position.set(b.x, b.h, b.z); m.rotation.set(0, b.rot, 0); m.scale.set(b.w * 0.98, Math.min(1.3, 0.6 + b.w * 0.4), b.d * 0.98); c.set(b.roof) })
  useInstances(manRef, man, (m, c, b) => { m.position.set(b.x, b.h, b.z); m.rotation.set(0, b.rot, 0); m.scale.set(b.w * 0.99, 1, b.d * 0.99); c.set(b.roof) })
  useInstances(gabRef, gab, (m, c, b) => { m.position.set(b.x, b.h, b.z); m.rotation.set(0, b.rot, 0); m.scale.set(b.w, 1, b.d); c.set(b.roof) })
  const tanks = useMemo(() => flat.flatMap((b, i) => (i % 2 ? [{ b, ox: 0.22, oz: -0.2 }] : [])), [flat])
  const acs = useMemo(() => flat.flatMap((b, i) => [{ b, ox: -0.25, oz: 0.25 }, ...(i % 3 === 0 ? [{ b, ox: 0.3, oz: 0.3 }] : [])]), [flat])
  const off = (m, x) => { const { b, ox, oz } = x; const c = Math.cos(b.rot), s = Math.sin(b.rot); m.position.set(b.x + (ox * b.w) * c + (oz * b.d) * s, b.h, b.z - (ox * b.w) * s + (oz * b.d) * c); m.rotation.set(0, b.rot, 0) }
  useInstances(tankRef, tanks, (m, c, x) => { off(m, x); m.scale.setScalar(1); c.set('#d9dde2') })
  useInstances(acRef, acs, (m, c, x) => { off(m, x); m.scale.setScalar(1); c.set('#9aa3ad') })
  // buhardillas de las mansardas
  const dorms = useMemo(() => man.flatMap((b) => [-0.25, 0.25].flatMap((ox) => [-1, 1].map((sz) => ({ b, ox, oz: sz * 0.36 })))), [man])
  useInstances(dormRef, dorms, (m, c, x) => { off(m, x); m.position.y += 0.12; c.set('#eef1f4') })
  return (
    <group>
      {hip.length > 0 && <instancedMesh ref={hipRef} args={[geos.h, undefined, hip.length]} castShadow><meshStandardMaterial flatShading roughness={0.8} /></instancedMesh>}
      {man.length > 0 && <instancedMesh ref={manRef} args={[geos.m, undefined, man.length]} castShadow><meshStandardMaterial flatShading roughness={0.6} metalness={0.15} /></instancedMesh>}
      {gab.length > 0 && <instancedMesh ref={gabRef} args={[geos.g, undefined, gab.length]} castShadow><meshStandardMaterial flatShading roughness={0.8} /></instancedMesh>}
      {tanks.length > 0 && <instancedMesh ref={tankRef} args={[geos.t, undefined, tanks.length]} castShadow><meshStandardMaterial roughness={0.6} /></instancedMesh>}
      {acs.length > 0 && <instancedMesh ref={acRef} args={[geos.a, undefined, acs.length]}><meshStandardMaterial roughness={0.7} /></instancedMesh>}
      {dorms.length > 0 && <instancedMesh ref={dormRef} args={[geos.d, undefined, dorms.length]}><meshStandardMaterial roughness={0.5} /></instancedMesh>}
    </group>
  )
}

// miradores acristalados blancos, tan típicos de Santander
function Miradores({ items, night }) {
  const list = useMemo(() => items.filter((b) => b.mirador && b.h > 1.6).flatMap((b, i) => (b.w > 1.7 ? [-0.26, 0.26] : [0]).map((ox) => ({ b, ox, front: b.front || (i % 2 ? 1 : -1) }))), [items])
  const ref = useRef()
  const geo = useMemo(() => { const g = new THREE.BoxGeometry(0.5, 1, 0.16); g.translate(0, 0.5, 0); return g }, [])
  useInstances(ref, list, (m, c, x) => {
    const { b, ox, front } = x
    const cs = Math.cos(b.rot), sn = Math.sin(b.rot)
    // cara delantera: eje z local hacia la vía
    const fz = -front * (b.d / 2 + 0.07)
    const lx = ox * b.w
    m.position.set(b.x + lx * cs + fz * sn, b.h * 0.22, b.z - lx * sn + fz * cs)
    m.rotation.set(0, b.rot, 0)
    m.scale.set(1, b.h * 0.7, 1)
    c.set('#ffffff')
  })
  if (!list.length) return null
  return (
    <instancedMesh ref={ref} args={[geo, undefined, list.length]} castShadow>
      <meshStandardMaterial color="#eaf3f8" roughness={0.15} metalness={0.3} emissive="#ffe2a6" emissiveIntensity={night * 0.9} />
    </instancedMesh>
  )
}

function Buildings({ night }) {
  const groups = useMemo(() => {
    const res = BUILDINGS.filter((b) => b.kind !== 'modern' && b.kind !== 'warehouse')
    return { tall: res.filter((b) => b.h > 2.4), low: res.filter((b) => b.h <= 2.4), glass: BUILDINGS.filter((b) => b.kind === 'modern'), ware: BUILDINGS.filter((b) => b.kind === 'warehouse') }
  }, [])
  const texT = useMemo(() => facadeTextures(3), []), texL = useMemo(() => facadeTextures(9), [])
  const texG = useMemo(() => facadeTextures(5, 'glass'), []), texW = useMemo(() => facadeTextures(11), [])
  return (
    <group>
      <BoxSet items={groups.tall} tex={texT} night={night} repeat={1.5} />
      <BoxSet items={groups.low} tex={texL} night={night} repeat={0.75} />
      <BoxSet items={groups.glass} tex={texG} night={night} repeat={1.6} />
      <BoxSet items={groups.ware} tex={texW} night={night * 0.3} repeat={0.4} />
      <Roofs items={BUILDINGS} />
      <Miradores items={BUILDINGS} night={night} />
    </group>
  )
}

// ---------- árboles (frondosos, coníferas y tamarindos del paseo)
function Trees({ cold }) {
  const round = useMemo(() => TREES.filter((t) => t.k > 0.22), [])
  const cone = useMemo(() => TREES.filter((t) => t.k <= 0.22), [])
  const crown = useRef(), trunk = useRef(), con = useRef(), trunk2 = useRef()
  const g = useMemo(() => {
    const cr = new THREE.IcosahedronGeometry(0.55, 0); cr.translate(0, 1.0, 0)
    const tr = new THREE.CylinderGeometry(0.07, 0.1, 0.6, 5); tr.translate(0, 0.3, 0)
    const co = new THREE.ConeGeometry(0.45, 1.3, 6); co.translate(0, 1.05, 0)
    return { cr, tr, co }
  }, [])
  const G = ['#4f8a3c', '#5d9a45', '#3f7a3a', '#6aa24c', '#7aa64a']
  const snow = new THREE.Color('#e9eef2')
  useInstances(crown, round, (m, c, t) => { m.position.set(t.x, 0, t.z); m.rotation.set(0, t.k * 6, 0); m.scale.setScalar(t.s); c.set(G[Math.floor(t.k * G.length)]).lerp(snow, cold * 0.55) }, [cold])
  useInstances(trunk, round, (m, c, t) => { m.position.set(t.x, 0, t.z); m.scale.setScalar(t.s); c.set('#6b4b32') })
  useInstances(con, cone, (m, c, t) => { m.position.set(t.x, 0, t.z); m.rotation.set(0, t.k * 6, 0); m.scale.setScalar(t.s); c.set('#2f6b3a').lerp(snow, cold * 0.6) }, [cold])
  useInstances(trunk2, cone, (m, c, t) => { m.position.set(t.x, 0, t.z); m.scale.setScalar(t.s); c.set('#5a3f2a') })
  return (
    <group>
      <instancedMesh ref={crown} args={[g.cr, undefined, round.length]} castShadow receiveShadow><meshStandardMaterial flatShading roughness={0.9} /></instancedMesh>
      <instancedMesh ref={trunk} args={[g.tr, undefined, round.length]} castShadow><meshStandardMaterial roughness={1} /></instancedMesh>
      <instancedMesh ref={con} args={[g.co, undefined, cone.length]} castShadow receiveShadow><meshStandardMaterial flatShading roughness={0.9} /></instancedMesh>
      <instancedMesh ref={trunk2} args={[g.tr, undefined, cone.length]} castShadow><meshStandardMaterial roughness={1} /></instancedMesh>
    </group>
  )
}

// ---------- farolas y bancos
function StreetLights({ night }) {
  const pole = useRef(), bulb = useRef()
  const poleGeo = useMemo(() => { const g = new THREE.CylinderGeometry(0.035, 0.045, 1.3, 5); g.translate(0, 0.65, 0); return g }, [])
  const bulbGeo = useMemo(() => { const g = new THREE.SphereGeometry(0.12, 8, 6); g.translate(0, 1.35, 0); return g }, [])
  useInstances(pole, LAMPS, (m, c, p) => { m.position.set(p.x, 0, p.z) })
  useInstances(bulb, LAMPS, (m, c, p) => { m.position.set(p.x, 0, p.z) })
  return (
    <group>
      <instancedMesh ref={pole} args={[poleGeo, undefined, LAMPS.length]}><meshStandardMaterial color="#39404b" /></instancedMesh>
      <instancedMesh ref={bulb} args={[bulbGeo, undefined, LAMPS.length]}>
        <meshStandardMaterial color="#fff3d1" emissive="#ffc46b" emissiveIntensity={0.1 + night * 4} toneMapped={false} />
      </instancedMesh>
    </group>
  )
}
function Benches() {
  const ref = useRef()
  const geo = useMemo(() => {
    const seat = new THREE.BoxGeometry(0.6, 0.05, 0.2); seat.translate(0, 0.17, 0)
    const back = new THREE.BoxGeometry(0.6, 0.18, 0.04); back.translate(0, 0.3, -0.09)
    const parts = [seat, back].map((g) => g.toNonIndexed())
    const merged = new THREE.BufferGeometry()
    const pos = parts.flatMap((p) => Array.from(p.attributes.position.array)), nor = parts.flatMap((p) => Array.from(p.attributes.normal.array))
    merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); merged.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    return merged
  }, [])
  useInstances(ref, BENCHES, (m, c, b) => { m.position.set(b.x, 0, b.z); m.rotation.set(0, b.ang, 0) })
  return <instancedMesh ref={ref} args={[geo, undefined, BENCHES.length]} castShadow><meshStandardMaterial color="#5b3b28" roughness={0.8} /></instancedMesh>
}

// ---------- estaciones de bicis (en 2011 había la mitad)
function Stations({ yr }) {
  const shown = yr ? STATIONS : STATIONS.filter((s) => s.year2011)
  return (
    <group>
      {shown.map((s, i) => (
        <group key={i} position={[s.x, 0, s.z]} rotation-y={s.ang}>
          <mesh position-y={0.04} receiveShadow><boxGeometry args={[0.5, 0.08, 1.5]} /><meshStandardMaterial color="#d9dee6" /></mesh>
          <mesh position={[0, 0.5, -0.65]} castShadow><boxGeometry args={[0.18, 0.95, 0.18]} /><meshStandardMaterial color="#1d8fe1" emissive="#1d8fe1" emissiveIntensity={0.4} /></mesh>
          {[-0.35, 0.05, 0.45].map((o) => (
            <group key={o} position={[0, 0, o]}>
              <mesh position-y={0.24} rotation-y={Math.PI / 2}><torusGeometry args={[0.15, 0.025, 4, 10]} /><meshStandardMaterial color="#e74c3c" /></mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  )
}

export default function City({ env, params }) {
  return (
    <group>
      <Buildings night={env.night} />
      <Trees cold={env.cold} />
      <StreetLights night={env.night} />
      <Benches />
      <Merged key={params.yr}><Stations yr={params.yr} /></Merged>
    </group>
  )
}
