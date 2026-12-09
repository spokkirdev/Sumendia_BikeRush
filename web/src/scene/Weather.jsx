import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rng } from './geo'

const MAXC = 18
export function Clouds({ weathersit, night }) {
  const geo = useMemo(() => {
    const r = rng(4), parts = []
    for (let i = 0; i < 6; i++) {
      const g = new THREE.IcosahedronGeometry(1.2 + r() * 1.3, 1)
      g.translate((r() - 0.5) * 5, (r() - 0.3) * 1.1, (r() - 0.5) * 2.4)
      parts.push(g)
    }
    return mergeGeometries(parts)
  }, [])
  // las primeras nubes (las de buen tiempo) quedan en la periferia para no tapar la ciudad
  const st = useMemo(() => { const r = rng(8); return Array.from({ length: MAXC }, (_, i) => { if (i < 4) { const a = (i / 4) * Math.PI * 2 + 0.6; return { x: Math.cos(a) * 62, z: Math.sin(a) * 50, y: 22 + r() * 6, s: 0.8 + r() * 0.5, v: 0, peri: true } } return { x: (r() - 0.5) * 110, z: (r() - 0.5) * 90, y: 24 + r() * 8, s: 0.8 + r() * 0.9, v: 0.6 + r() * 0.8 } }) }, [])
  const refs = useRef([])
  const mat = useRef()
  const count = [0, 4, 12, 15, 18][weathersit]
  const color = useMemo(() => new THREE.Color(['#fff', '#ffffff', '#c9ced6', '#8f97a3', '#5d6470'][weathersit]).multiplyScalar(1 - night * 0.55), [weathersit, night])
  useFrame((_, dt) => {
    if (mat.current) mat.current.color.lerp(color, 0.05)
    st.forEach((c, i) => {
      const g = refs.current[i]; if (!g) return
      c.x += c.v * dt * (weathersit >= 3 ? 1.8 : 1)
      if (c.x > 62) c.x = -62
      if (c.peri) { c.ang = (c.ang ?? Math.atan2(c.z, c.x)) + dt * 0.01; c.x = Math.cos(c.ang) * 62; c.z = Math.sin(c.ang) * 50 }
      const tgt = i < count ? c.s * (weathersit >= 3 ? 1.1 : 1) : 0
      const k = g.scale.x + (tgt - g.scale.x) * Math.min(1, dt * 1.5)
      g.scale.set(k, k * 0.7, k)
      g.visible = k > 0.02
      g.position.set(c.x, c.y - (weathersit >= 3 ? 2 : 0), c.z)
    })
  })
  return (
    <group>
      {st.map((_, i) => (
        <mesh key={i} ref={(el) => (refs.current[i] = el)} geometry={geo} scale={0} castShadow>
          <meshStandardMaterial ref={i === 0 ? mat : undefined} color={color} flatShading roughness={1} transparent opacity={0.88} />
        </mesh>
      ))}
    </group>
  )
}

const MAXR = 5000
export function Precipitation({ weathersit, tempC, max = MAXR }) {
  const snow = tempC < 3
  const count = Math.min(max, weathersit === 3 ? Math.round(max * 0.36) : weathersit === 4 ? max : 0)
  const cur = useRef(0) // la lluvia entra y se retira de forma gradual
  const { geo, data } = useMemo(() => {
    const r = rng(2), pos = new Float32Array(MAXR * 6), data = []
    for (let i = 0; i < MAXR; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 60
      data.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: r() * 26, v: 0.8 + r() * 0.4 })
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setDrawRange(0, 0)
    return { geo: g, data }
  }, [])
  useFrame(({ clock }, dt) => {
    dt = Math.min(dt, 0.05)
    cur.current += (count - cur.current) * Math.min(1, dt * 0.9)
    if (Math.abs(count - cur.current) < 4) cur.current = count
    const n = Math.floor(cur.current)
    if (!n) { geo.setDrawRange(0, 0); return }
    const p = geo.attributes.position.array
    const speed = snow ? 3 : weathersit === 4 ? 34 : 24
    const len = snow ? 0.12 : 0.7
    const wind = weathersit === 4 ? 0.35 : 0.12
    const t = clock.elapsedTime
    for (let i = 0; i < n; i++) {
      const d = data[i]
      d.y -= speed * d.v * dt
      if (d.y < -0.4) d.y = 24 + Math.random() * 3
      const sx = snow ? Math.sin(t + i) * 0.4 : 0
      const k = i * 6
      p[k] = d.x + sx; p[k + 1] = d.y; p[k + 2] = d.z
      p[k + 3] = d.x + sx + wind * len; p[k + 4] = d.y + len; p[k + 5] = d.z
    }
    geo.attributes.position.needsUpdate = true
    geo.setDrawRange(0, n * 2)
  })
  return (
    <lineSegments geometry={geo} frustumCulled={false}>
      <lineBasicMaterial color={snow ? '#ffffff' : '#bcd6f0'} transparent opacity={snow ? 0.95 : 0.5} />
    </lineSegments>
  )
}

/** Rayo quebrado con ramas, de la nube al suelo */
function boltGeometry() {
  const parts = []
  const x0 = -22 + Math.random() * 48, z0 = -16 + Math.random() * 26
  const seg = (pts, r) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = a.distanceTo(b)
      const g = new THREE.CylinderGeometry(r, r, len, 4, 1, true)
      g.translate(0, len / 2, 0)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()))
      g.translate(a.x, a.y, a.z)
      parts.push(g)
    }
  }
  const main = [new THREE.Vector3(x0, 27, z0)]
  let p = main[0].clone()
  while (p.y > 0.3) { p = p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.4, -1.6 - Math.random() * 1.4, (Math.random() - 0.5) * 2.4)); p.y = Math.max(0, p.y); main.push(p) }
  seg(main, 0.11)
  for (let b = 0; b < 3; b++) {
    const s = main[2 + Math.floor(Math.random() * (main.length - 5))].clone(), br = [s]
    let q = s
    for (let k = 0; k < 4; k++) { q = q.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, -1.2 - Math.random(), (Math.random() - 0.5) * 3)); br.push(q) }
    seg(br, 0.05)
  }
  return { geo: mergeGeometries(parts), x: x0, z: z0 }
}

/** Relámpagos durante la tormenta. `strike` (contador) fuerza un rayo inmediato; `rate` acelera la cadencia. */
export function Lightning({ active, strike = 0, rate = 1 }) {
  const light = useRef(), mesh = useRef()
  const next = useRef(2), life = useRef(0), pending = useRef(false)
  useEffect(() => { if (strike) pending.current = true }, [strike])
  const fire = (t) => {
    const b = boltGeometry()
    if (mesh.current) { mesh.current.geometry.dispose(); mesh.current.geometry = b.geo }
    light.current.position.set(b.x, 22, b.z)
    light.current.intensity = 14
    life.current = 0.55
    next.current = t + (2.5 + Math.random() * 5) / rate
  }
  useFrame(({ clock }, dt) => {
    if (!light.current) return
    const t = clock.elapsedTime
    if (pending.current) { pending.current = false; fire(t) } else if (active && t > next.current) fire(t)
    light.current.intensity = Math.max(0, light.current.intensity - dt * 30 * (Math.random() < 0.5 ? 1 : 0.2))
    life.current = import.meta.env.DEV && window.__boltHold && life.current > 0 ? life.current : Math.max(0, life.current - dt) // depuración: mantener el rayo
    if (mesh.current) {
      mesh.current.visible = life.current > 0
      mesh.current.material.opacity = life.current > 0 ? (Math.random() < 0.25 ? 0.25 : 1) * Math.min(1, life.current * 4) : 0
    }
  })
  return (
    <>
      <pointLight ref={light} position={[10, 30, -10]} intensity={0} distance={200} decay={0.5} color="#dfe8ff" />
      <mesh ref={mesh} visible={false} renderOrder={15}>
        <bufferGeometry />
        <meshBasicMaterial color="#eef4ff" transparent opacity={0} toneMapped={false} depthWrite={false} />
      </mesh>
    </>
  )
}
