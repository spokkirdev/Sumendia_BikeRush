import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { LAND, SOUTH, PUNTAL, URBAN, LOOPS, SEA_R, X, RING_BIKE, PROMENADE, shapeFrom, curveFrom, rng, inPoly } from './geo'
import { ribbon, smoothPoly } from './ribbon'

export const WATER_Y = -0.45
const LAND_S = smoothPoly(LAND, 5)
const SOUTH_S = smoothPoly(SOUTH, 5)
const PUNTAL_S = smoothPoly(PUNTAL, 6)
export { LAND_S }

function Water({ env }) {
  const mat = useRef()
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const onBefore = (shader) => {
    shader.uniforms.uTime = uniforms.uTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying float vWave;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float w = sin(position.x*0.35+uTime*1.1)*0.09 + sin(position.y*0.42-uTime*0.9)*0.08 + sin((position.x+position.y)*0.9+uTime*2.0)*0.03;
        transformed.z += w; vWave = w;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWave;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb += vec3(0.10,0.16,0.2) * smoothstep(0.08,0.18,vWave);')
  }
  useFrame((_, dt) => { uniforms.uTime.value += dt })
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={WATER_Y} receiveShadow>
      <circleGeometry args={[SEA_R, 160]} />
      <meshStandardMaterial ref={mat} color={env.water} roughness={0.18} metalness={0.15} transparent opacity={0.93} onBeforeCompile={onBefore} />
    </mesh>
  )
}

function SeaBody({ env }) {
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(SEA_R, SEA_R * 0.985, 5, 160, 6, true)
    const col = []
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + 2.5) / 5
      const c = new THREE.Color('#06213a').lerp(new THREE.Color('#2aa3c9'), t * t)
      col.push(c.r, c.g, c.b)
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    return g
  }, [])
  return (
    <mesh geometry={geo} position-y={WATER_Y - 2.5}>
      <meshBasicMaterial vertexColors transparent opacity={0.88} side={THREE.DoubleSide} />
    </mesh>
  )
}

function Underside() {
  const geo = useMemo(() => {
    const g = new THREE.ConeGeometry(SEA_R * 0.985, 34, 48, 8, true)
    g.rotateX(Math.PI)
    const p = g.attributes.position, r = rng(7)
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      if (y > 16.5) continue
      const k = 1 + (r() - 0.5) * 0.22
      p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y + (r() - 0.5) * 2.5)
    }
    g.computeVertexNormals()
    const col = []
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + 17) / 34
      const c = new THREE.Color('#2b1d16').lerp(new THREE.Color('#6b4a33'), t).lerp(new THREE.Color('#4e5a3a'), t > 0.93 ? 0.6 : 0)
      col.push(c.r, c.g, c.b)
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    return g.toNonIndexed()
  }, [])
  return (
    <group position-y={WATER_Y - 5 - 17}>
      <mesh geometry={geo}>
        <meshStandardMaterial vertexColors flatShading roughness={1} />
      </mesh>
      {[[-50, -6, 30, 3.2], [58, -10, -20, 2.4], [20, -14, 64, 2.8], [-40, -3, -55, 2]].map(([x, y, z, s], i) => (
        <mesh key={i} position={[x, y, z]} scale={s}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#5a3f2c" flatShading roughness={1} />
        </mesh>
      ))}
    </group>
  )
}

function Landmass({ poly, height = 3.2, top = '#7fae5a', side = '#8b7b63', y = 0 }) {
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(shapeFrom(poly), { depth: height, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.5, bevelSegments: 2, curveSegments: 1 })
    g.rotateX(-Math.PI / 2)
    g.translate(0, y - height - 0.35, 0)
    return g
  }, [poly, height, y])
  return (
    <mesh geometry={geo} receiveShadow castShadow>
      <meshStandardMaterial attach="material-0" color={top} roughness={0.95} />
      <meshStandardMaterial attach="material-1" color={side} roughness={1} flatShading />
    </mesh>
  )
}

function Flat({ poly, color, y = 0.012, opacity = 1 }) {
  const geo = useMemo(() => { const g = new THREE.ShapeGeometry(shapeFrom(poly)); g.rotateX(-Math.PI / 2); return g }, [poly])
  return (
    <mesh geometry={geo} position-y={y} receiveShadow>
      <meshStandardMaterial color={color} roughness={0.95} transparent={opacity < 1} opacity={opacity} polygonOffset polygonOffsetFactor={-1} />
    </mesh>
  )
}

function Foam({ poly }) {
  const geo = useMemo(() => ribbon(poly, 1.3, WATER_Y + 0.08), [poly])
  const ref = useRef()
  useFrame(({ clock }) => { if (ref.current) ref.current.opacity = 0.35 + Math.sin(clock.elapsedTime * 1.5) * 0.12 })
  return (
    <mesh geometry={geo}>
      <meshBasicMaterial ref={ref} color="#e9fbff" transparent opacity={0.4} depthWrite={false} />
    </mesh>
  )
}

function Roads({ night }) {
  const geos = useMemo(() => {
    const out = LOOPS.map((l, i) => {
      const pts = i === 0 ? RING_BIKE : curveFrom(l.pts).getSpacedPoints(Math.round(curveFrom(l.pts).getLength() / 0.6)).slice(0, -1)
      return { base: ribbon(pts, i === 0 ? X.bikeBase : X.loopWalk, 0.03), lane: ribbon(pts, X.bikeLane, 0.045), line: ribbon(pts, 0.07, 0.055), walk: i !== 0 }
    })
    return { loops: out, prom: ribbon(PROMENADE, X.promWidth, 0.028) }
  }, [])
  return (
    <group>
      <mesh geometry={geos.prom} receiveShadow><meshStandardMaterial color="#e6dcc8" roughness={0.95} polygonOffset polygonOffsetFactor={-2} /></mesh>
      {geos.loops.map((g, i) => (
        <group key={i}>
          <mesh geometry={g.base} receiveShadow><meshStandardMaterial color={g.walk ? '#ddd5c6' : '#8a8f98'} roughness={0.9} polygonOffset polygonOffsetFactor={-2} /></mesh>
          <mesh geometry={g.lane} receiveShadow><meshStandardMaterial color="#c4483b" emissive="#c4483b" emissiveIntensity={0.08 + night * 0.15} roughness={0.85} polygonOffset polygonOffsetFactor={-3} /></mesh>
          <mesh geometry={g.line}><meshStandardMaterial color="#f4f1e6" emissive="#f4f1e6" emissiveIntensity={night * 0.25} polygonOffset polygonOffsetFactor={-4} /></mesh>
        </group>
      ))}
    </group>
  )
}

function CoastRocks() {
  const data = useMemo(() => {
    const r = rng(11), out = []
    // acantilados del norte y oeste
    LAND_S.forEach(([x, z], i) => {
      if (z < -14 || x < -36 || (x > 30 && z < -18)) {
        if (r() < 0.75) out.push([x + (r() - 0.5) * 1.2, WATER_Y + 0.2, z + (r() - 0.5) * 1.2, 0.6 + r() * 1.3, r() * 6])
      }
    })
    return out
  }, [])
  return (
    <group>
      {data.map(([x, y, z, s, rot], i) => (
        <mesh key={i} position={[x, y, z]} scale={[s, s * 0.8, s]} rotation-y={rot} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={i % 3 ? '#8a8172' : '#a39a88'} flatShading roughness={1} />
        </mesh>
      ))}
    </group>
  )
}

// Playas de El Sardinero: arena sobre el borde y una rampa que entra en el mar
export const BEACH = LAND_S.filter(([x, z]) => x > 34 && z > -17.5 && z < -0.5).sort((a, b) => a[1] - b[1])
export const BEACH_W = 3.0
export const beachY = (t) => 0.02 - t * t * 0.47 // t: 0 en el paseo, 1 en el agua
function Beach() {
  const geo = useMemo(() => {
    const pos = [], idx = []
    const S = 6
    BEACH.forEach(([x, z]) => { for (let k = 0; k <= S; k++) { const t = k / S; pos.push(x - 0.9 + t * (BEACH_W + 0.9), beachY(t), z) } })
    for (let i = 0; i < BEACH.length - 1; i++) for (let k = 0; k < S; k++) {
      const a = i * (S + 1) + k, b = (i + 1) * (S + 1) + k
      idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    return g
  }, [])
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial color="#efdcab" roughness={1} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-1} />
    </mesh>
  )
}

export default function Diorama({ env }) {
  const grass = useMemo(() => new THREE.Color('#79a957').lerp(new THREE.Color('#dfe8ee'), env.cold * 0.6).lerp(new THREE.Color('#a7a456'), env.hot * 0.35), [env.cold, env.hot])
  return (
    <group>
      <Water env={env} />
      <SeaBody env={env} />
      <Underside />
      <Landmass poly={LAND_S} top={`#${grass.getHexString()}`} />
      <Landmass poly={SOUTH_S} top={`#${grass.clone().multiplyScalar(0.92).getHexString()}`} height={3} y={-0.1} />
      <Landmass poly={PUNTAL_S} top="#e6d29f" side="#cdb984" height={2.8} y={-0.2} />
      {URBAN.map((u, i) => <Flat key={i} poly={smoothPoly(u, 4)} color="#c9c3b6" />)}
      <Beach />
      <Foam poly={LAND_S} />
      <Foam poly={SOUTH_S} />
      <Foam poly={PUNTAL_S} />
      <Roads night={env.night} />
      <CoastRocks />
    </group>
  )
}

export { inPoly }
