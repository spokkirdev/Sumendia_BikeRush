// Efectos de la ola de calor: vapor que sube del asfalto y de la arena, y bañistas en el agua.
// Todo en una o dos llamadas de dibujo: el vapor es una nube de puntos animada en la GPU (sin trabajo por fotograma en la CPU).
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { ROADS, LAND, rng, inPoly } from './geo'
import { BEACH, BEACH_W, beachY, LAND_S, WATER_Y } from './Diorama'

const MAX_VAPOR = 900

/** Puntos de salida del vapor: un 45 % en la arena y el paseo del Sardinero, el resto sobre calles y carriles */
function vaporSeeds() {
  const r = rng(404)
  const pos = new Float32Array(MAX_VAPOR * 3), seed = new Float32Array(MAX_VAPOR * 3)
  const paved = ROADS.filter((x) => x.kind === 'car' || x.kind === 'bike')
  for (let i = 0; i < MAX_VAPOR; i++) {
    let x, y, z
    if (r() < 0.45) {
      const sp = BEACH[Math.floor(r() * (BEACH.length - 1))]
      const t = r() * 0.8
      x = sp[0] - 0.9 + t * (BEACH_W + 0.9); y = beachY(t); z = sp[1] + (r() - 0.5) * 1.2
    } else {
      const road = paved[Math.floor(r() * paved.length)]
      const p = road.pts[Math.floor(r() * road.pts.length)]
      x = p[0] + (r() - 0.5) * road.hw * 1.6; y = 0.05; z = p[1] + (r() - 0.5) * road.hw * 1.6
    }
    pos.set([x, y, z], i * 3)
    seed.set([r(), 0.12 + r() * 0.16, r()], i * 3) // fase, velocidad, tamaño
  }
  // al ser aleatorios, con menos puntos (calidad baja) siguen repartidos por toda la isla
  return { pos, seed }
}

const vert = /* glsl */ `
  uniform float uTime, uLevel, uScale;
  attribute vec3 seed;
  varying float vA;
  void main() {
    float life = fract(uTime * seed.y + seed.x);
    vec3 p = position;
    p.y += life * (1.2 + seed.z * 1.8);
    p.x += sin(uTime * 1.7 + seed.x * 40.0) * 0.22 * life;
    p.z += cos(uTime * 1.3 + seed.x * 23.0) * 0.22 * life;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = min(80.0, (0.45 + life * 1.4) * (0.7 + seed.z) * uScale / -mv.z);
    // cerca de la cámara se desvanece: así no tapa el plano con manchas grandes
    vA = sin(life * 3.14159) * uLevel * smoothstep(4.0, 14.0, -mv.z);
  }`
const frag = /* glsl */ `
  varying float vA;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, r);
    gl_FragColor = vec4(1.0, 0.95, 0.86, a * a * vA * 0.3);
  }`

/** Vapor y aire que tiembla: su intensidad (level 0–1) sigue al termómetro */
export function HeatFx({ level, max = MAX_VAPOR }) {
  const geo = useMemo(() => {
    const { pos, seed } = vaporSeeds()
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 3))
    return g
  }, [])
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLevel: { value: 0 }, uScale: { value: 400 } },
    vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false,
  }), [])
  useLayoutEffect(() => { geo.setDrawRange(0, Math.min(max, MAX_VAPOR)) }, [geo, max])
  useFrame(({ clock, size, gl, camera }) => {
    const u = mat.uniforms
    u.uTime.value = clock.elapsedTime
    u.uLevel.value += (level - u.uLevel.value) * 0.05
    // tamaño en píxeles de una unidad a distancia 1 (depende del alto del lienzo y del campo de visión)
    u.uScale.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
  })
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={3} />
}

// ---------------------------------------------------------------- bañistas (la gente baja a la orilla)
const MAX_SWIM = 60
const FLOATS = ['#ff5a5f', '#ffb400', '#22c55e', '#3b9cf0', '#ff7a2f', '#e11d74']
function swimSpots() {
  const r = rng(808), out = []
  const bay = LAND_S.filter(([x, z]) => z > 10 && x > -30 && x < 32)
  for (let i = 0; i < MAX_SWIM; i++) {
    let x, z
    if (i % 10 < 7) { // Sardinero: justo después de la orilla
      const sp = BEACH[Math.floor(r() * (BEACH.length - 1))]
      x = sp[0] + BEACH_W + 0.4 + r() * 3.6; z = sp[1] + (r() - 0.5) * 1.5
    } else { // bahía: junto a la costa sur
      const p = bay[Math.floor(r() * bay.length)]
      x = p[0] + (r() - 0.5) * 2; z = p[1] + 1.2 + r() * 2.4
      if (inPoly([x, z], LAND)) z += 2
    }
    out.push({ x, z, ph: r() * 6.28, ring: r() < 0.35, c: FLOATS[Math.floor(r() * FLOATS.length)], s: 0 })
  }
  return out
}
export function Swimmers({ count }) {
  const spots = useMemo(swimSpots, [])
  const heads = useRef(), rings = useRef()
  const geos = useMemo(() => {
    const ring = new THREE.TorusGeometry(0.16, 0.05, 5, 12); ring.rotateX(Math.PI / 2)
    return { head: new THREE.SphereGeometry(0.1, 7, 5), ring }
  }, [])
  useLayoutEffect(() => {
    const c = new THREE.Color()
    spots.forEach((s, i) => {
      heads.current.setColorAt(i, c.set(i % 3 ? '#e0a37c' : '#b07a55'))
      rings.current.setColorAt(i, c.set(s.c))
    })
    heads.current.instanceColor.needsUpdate = true; rings.current.instanceColor.needsUpdate = true
  }, [spots])
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(), z: new THREE.Matrix4().makeScale(0, 0, 0) }), [])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, H = heads.current, R = rings.current
    if (!H) return
    let hi = 0
    spots.forEach((s, i) => {
      s.s += ((i < count ? 1 : 0) - s.s) * Math.min(1, dt * 0.8)
      if (s.s < 0.02) { H.setMatrixAt(i, tmp.z); R.setMatrixAt(i, tmp.z); return }
      hi = i + 1
      const y = WATER_Y + 0.05 + Math.sin(t * 1.6 + s.ph) * 0.035
      tmp.p.set(s.x + Math.sin(t * 0.3 + s.ph) * 0.3, y, s.z)
      tmp.s.setScalar(s.s); tmp.m.compose(tmp.p, tmp.q, tmp.s); H.setMatrixAt(i, tmp.m)
      if (s.ring) { tmp.p.y = WATER_Y + 0.01 + Math.sin(t * 1.6 + s.ph) * 0.035; tmp.m.compose(tmp.p, tmp.q, tmp.s); R.setMatrixAt(i, tmp.m) } else R.setMatrixAt(i, tmp.z)
    })
    H.count = hi; R.count = hi
    H.instanceMatrix.needsUpdate = true; R.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <instancedMesh ref={heads} args={[geos.head, undefined, MAX_SWIM]} frustumCulled={false}><meshStandardMaterial roughness={0.6} /></instancedMesh>
      <instancedMesh ref={rings} args={[geos.ring, undefined, MAX_SWIM]} frustumCulled={false}><meshStandardMaterial roughness={0.5} /></instancedMesh>
    </group>
  )
}
