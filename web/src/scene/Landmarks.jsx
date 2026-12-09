import { memo, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { LANDMARKS, rng } from './geo'

const S = { castShadow: true, receiveShadow: true }
const B = ({ p, s, c, r = 0, m = {} }) => (
  <mesh position={p} rotation-y={r} {...S}><boxGeometry args={s} /><meshStandardMaterial color={c} roughness={0.8} {...m} /></mesh>
)
const Cyl = ({ p, r1, r2 = r1, h, c, seg = 16, m = {} }) => (
  <mesh position={p} {...S}><cylinderGeometry args={[r1, r2, h, seg]} /><meshStandardMaterial color={c} roughness={0.8} {...m} /></mesh>
)
const Pyr = ({ p, w, h, c, seg = 4, rot = Math.PI / 4 }) => (
  <mesh position={p} rotation-y={rot} {...S}><coneGeometry args={[w, h, seg]} /><meshStandardMaterial color={c} flatShading roughness={0.7} /></mesh>
)
function Gable({ p, w, d, h, c, r = 0 }) {
  const geo = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g
  }, [w, d, h])
  return <mesh geometry={geo} position={p} rotation-y={r} {...S}><meshStandardMaterial color={c} flatShading roughness={0.7} /></mesh>
}
const at = (k) => LANDMARKS[k].pos

// ---------------------------------------------------------------- Palacio de la Magdalena
function Magdalena({ night }) {
  const [x, z] = at('magdalena')
  const wall = '#f4e9cf', stone = '#d9c39a', slate = '#5d6b7d'
  const win = { emissive: '#ffcf7a', emissiveIntensity: night * 2.2, toneMapped: false }
  return (
    <group position={[x, 0, z]} rotation-y={-0.35} scale={0.75}>
      <Cyl p={[0, 0.3, 0]} r1={3.4} r2={4.0} h={0.6} c="#6f9d4f" seg={28} />
      <group position-y={0.6}>
        <B p={[0, 1.15, 0]} s={[5.6, 2.3, 2.2]} c={wall} />
        <Gable p={[0, 2.3, 0]} w={2.3} d={5.6} h={1.5} c={slate} r={Math.PI / 2} />
        {/* alas */}
        <B p={[-2.4, 0.95, 1.5]} s={[1.6, 1.9, 1.4]} c={wall} />
        <Pyr p={[-2.4, 2.4, 1.5]} w={1.25} h={1.1} c={slate} />
        <B p={[2.4, 0.95, 1.5]} s={[1.6, 1.9, 1.4]} c={wall} />
        <Pyr p={[2.4, 2.4, 1.5]} w={1.25} h={1.1} c={slate} />
        {/* torre central */}
        <B p={[0.3, 1.9, 1.25]} s={[1.3, 3.8, 1.2]} c={stone} />
        <Pyr p={[0.3, 4.4, 1.25]} w={1.05} h={1.4} c={slate} />
        <B p={[0.3, 2.6, 1.86]} s={[0.5, 0.7, 0.04]} c="#2f3540" m={win} />
        {/* torreones */}
        {[[-2.9, -0.9], [2.9, -0.9]].map(([tx, tz], i) => (
          <group key={i}>
            <Cyl p={[tx, 1.4, tz]} r1={0.45} h={2.8} c={stone} seg={10} />
            <Pyr p={[tx, 3.2, tz]} w={0.55} h={0.9} c={slate} seg={10} rot={0} />
          </group>
        ))}
        {/* chimeneas */}
        {[-1.6, -0.6, 1.4].map((cx) => <B key={cx} p={[cx, 3.2, -0.2]} s={[0.22, 0.9, 0.22]} c="#a8553e" />)}
        {/* ventanas */}
        {[-2.2, -1.4, -0.6, 1.2, 2.0].map((wx) => [0.8, 1.7].map((wy) => (
          <B key={`${wx}${wy}`} p={[wx, wy, 1.11]} s={[0.36, 0.5, 0.03]} c="#2f3540" m={win} />
        )))}
      </group>
    </group>
  )
}

// ---------------------------------------------------------------- Centro Botín
function Botin({ night }) {
  const [x, z] = at('botin')
  const pearl = { metalness: 0.35, roughness: 0.22, emissive: '#9fd9ff', emissiveIntensity: night * 0.25 }
  const pillars = useMemo(() => { const r = rng(3); return Array.from({ length: 14 }, () => [(r() - 0.5) * 6, (r() - 0.2) * 2]) }, [])
  return (
    <group position={[x, 0, z]}>
      {/* muelle y plataforma */}
      <B p={[0, -0.15, -0.9]} s={[8.5, 0.3, 1.6]} c="#cfc8b8" />
      {pillars.map(([px, pz], i) => <Cyl key={i} p={[px, 0.35, pz]} r1={0.07} h={1.6} c="#e8e8e6" seg={6} />)}
      <group position={[-1.7, 1.6, 0.4]} rotation-y={0.05}>
        <mesh {...S}><boxGeometry args={[3.4, 1.3, 2]} /><meshPhysicalMaterial color="#e8edf0" clearcoat={1} iridescence={0.8} {...pearl} /></mesh>
        <B p={[0, 0, 1.01]} s={[3.2, 0.35, 0.02]} c="#1d2a38" m={{ emissive: '#ffd59a', emissiveIntensity: night * 1.8, toneMapped: false }} />
      </group>
      <group position={[2.2, 1.85, 0.2]} rotation-y={-0.12}>
        <mesh {...S}><boxGeometry args={[2.8, 1.6, 2.1]} /><meshPhysicalMaterial color="#eef1f3" clearcoat={1} iridescence={0.8} {...pearl} /></mesh>
        <B p={[0, -0.3, 1.06]} s={[2.6, 0.3, 0.02]} c="#1d2a38" m={{ emissive: '#ffd59a', emissiveIntensity: night * 1.8, toneMapped: false }} />
      </group>
      {/* pasarelas */}
      <B p={[0.2, 1.4, -0.4]} s={[1.6, 0.08, 0.5]} c="#dfe3e6" />
      <B p={[0.2, 1.8, 1.3]} s={[0.6, 0.08, 2.2]} c="#dfe3e6" r={0.6} />
      {/* escaleras exteriores */}
      <B p={[3.9, 1.2, -0.4]} s={[0.4, 0.08, 1.6]} c="#d0d4d7" r={0.3} />
    </group>
  )
}

// ---------------------------------------------------------------- Catedral
function Catedral({ night }) {
  const [x, z] = at('catedral')
  const st = '#cdb994', roof = '#7a6a58'
  return (
    <group position={[x, 0, z]} rotation-y={0.1}>
      <B p={[0, 0.2, 0]} s={[5.2, 0.4, 2.7]} c="#bfae8c" />
      <B p={[0.4, 1.3, 0]} s={[3.8, 1.9, 1.5]} c={st} />
      <Gable p={[0.4, 2.25, 0]} w={1.5} d={3.8} h={0.9} c={roof} r={Math.PI / 2} />
      <B p={[0.6, 1.0, 0]} s={[1.2, 1.5, 2.6]} c={st} />
      <Gable p={[0.6, 1.75, 0]} w={2.6} d={1.2} h={0.7} c={roof} />
      <Cyl p={[2.4, 1.0, 0]} r1={0.75} h={1.5} c={st} seg={8} />
      <Pyr p={[2.4, 2.05, 0]} w={0.8} h={0.6} c={roof} seg={8} rot={0} />
      {/* torre */}
      <B p={[-2, 2.2, 0]} s={[1.3, 4.0, 1.3]} c="#c6b28c" />
      <B p={[-2, 4.35, 0]} s={[1.45, 0.3, 1.45]} c="#b7a37e" />
      <Pyr p={[-2, 5.2, 0]} w={0.85} h={1.5} c="#8c7a64" />
      {[[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]].map(([a, b], i) => <Pyr key={i} p={[-2 + a, 4.75, b]} w={0.12} h={0.6} c="#b7a37e" seg={4} />)}
      <B p={[-2, 3.4, 0.66]} s={[0.35, 0.7, 0.02]} c="#2c2a26" m={{ emissive: '#ffb860', emissiveIntensity: night * 2, toneMapped: false }} />
      <B p={[0.4, 1.4, 0.76]} s={[0.5, 0.8, 0.02]} c="#2c2a26" m={{ emissive: '#ffb860', emissiveIntensity: night * 1.6, toneMapped: false }} />
      {/* claustro */}
      <B p={[0.4, 0.6, -1.25]} s={[2.8, 0.5, 0.25]} c={st} />
    </group>
  )
}

// ---------------------------------------------------------------- Gran Casino
function Casino({ night }) {
  const [x, z] = at('casino')
  const w = '#f7f4ee', dome = '#7e95a6'
  return (
    <group position={[x, 0, z]} rotation-y={Math.PI / 2}>
      <B p={[0, 0.15, 0]} s={[5.6, 0.3, 3]} c="#d9d2c4" />
      <B p={[0, 1.1, 0]} s={[4.4, 1.7, 2.2]} c={w} />
      <B p={[0, 2.05, 0]} s={[4.6, 0.2, 2.4]} c="#e9e3d8" />
      {[-2.2, 2.2].map((tx) => (
        <group key={tx}>
          <Cyl p={[tx, 1.4, 1]} r1={0.62} h={2.4} c={w} seg={14} />
          <mesh position={[tx, 2.6, 1]} {...S}><sphereGeometry args={[0.62, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={dome} metalness={0.3} roughness={0.5} /></mesh>
        </group>
      ))}
      <Cyl p={[0, 2.4, 0]} r1={0.7} h={0.5} c={w} seg={14} />
      <mesh position={[0, 2.65, 0]} {...S}><sphereGeometry args={[0.7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={dome} metalness={0.3} roughness={0.5} /></mesh>
      {[-1.5, -0.9, -0.3, 0.3, 0.9, 1.5].map((cx) => <Cyl key={cx} p={[cx, 1.0, 1.25]} r1={0.08} h={1.5} c="#fff" seg={6} />)}
      <B p={[0, 1.1, 1.11]} s={[3.6, 1.0, 0.02]} c="#6d8296" m={{ emissive: '#ffd27a', emissiveIntensity: night * 2.2, toneMapped: false }} />
    </group>
  )
}

// ---------------------------------------------------------------- Faro de Cabo Mayor
function Faro({ night }) {
  const [x, z] = at('faro')
  const beam = useRef()
  useFrame((_, dt) => { if (beam.current) beam.current.rotation.y += dt * 0.9 })
  return (
    <group position={[x, 0, z]}>
      <B p={[0.9, 0.45, 0.3]} s={[1.6, 0.9, 1.2]} c="#f2efe8" />
      <Gable p={[0.9, 0.9, 0.3]} w={1.2} d={1.6} h={0.4} c="#a8553e" r={Math.PI / 2} />
      <Cyl p={[0, 1.9, 0]} r1={0.38} r2={0.5} h={3.8} c="#f7f6f2" seg={14} />
      <Cyl p={[0, 3.85, 0]} r1={0.55} h={0.12} c="#2b2f36" seg={14} />
      <Cyl p={[0, 4.15, 0]} r1={0.32} h={0.5} c="#fff6cf" seg={10} m={{ emissive: '#fff1b0', emissiveIntensity: 0.4 + night * 6, toneMapped: false, transparent: true, opacity: 0.95 }} />
      <Pyr p={[0, 4.6, 0]} w={0.38} h={0.4} c="#2b2f36" seg={10} rot={0} />
      <group ref={beam} position-y={4.15} visible={night > 0.15} userData={{ noMerge: true }}>
        <mesh rotation-z={Math.PI / 2} position-x={9}>
          <coneGeometry args={[1.6, 18, 20, 1, true]} />
          <meshBasicMaterial color="#fff4c2" transparent opacity={0.12 * night} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
        </mesh>
      </group>
    </group>
  )
}

// ---------------------------------------------------------------- Estadio El Sardinero
function Estadio({ night }) {
  const [x, z] = at('estadio')
  const pitch = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64
    const g = c.getContext('2d')
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#3f9a47' : '#47a650'; g.fillRect(i * 16, 0, 16, 64) }
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2
    g.strokeRect(4, 4, 120, 56); g.beginPath(); g.moveTo(64, 4); g.lineTo(64, 60); g.stroke()
    g.beginPath(); g.arc(64, 32, 9, 0, Math.PI * 2); g.stroke()
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
  }, [])
  return (
    <group position={[x, 0, z]} rotation-y={0.25}>
      <mesh position-y={0.05} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[5.4, 3.2]} /><meshStandardMaterial map={pitch} /></mesh>
      <mesh position-y={0.7} scale={[1, 1, 0.68]} {...S}>
        <cylinderGeometry args={[4.6, 3.6, 1.4, 40, 1, true]} />
        <meshStandardMaterial color="#e8ecef" side={THREE.DoubleSide} roughness={0.7} />
      </mesh>
      <mesh position-y={0.72} scale={[1, 1, 0.68]}>
        <cylinderGeometry args={[4.5, 3.65, 1.3, 40, 1, true]} />
        <meshStandardMaterial color="#1f7a3e" side={THREE.BackSide} roughness={0.8} />
      </mesh>
      <mesh position-y={1.45} scale={[1, 1, 0.68]} rotation-x={0}>
        <torusGeometry args={[4.4, 0.12, 4, 40]} />
        <meshStandardMaterial color="#d7dbe0" />
      </mesh>
      {[[-4, -2.4], [4, -2.4], [-4, 2.4], [4, 2.4]].map(([a, b], i) => (
        <group key={i} position={[a, 0, b]}>
          <Cyl p={[0, 1.4, 0]} r1={0.06} h={2.8} c="#9aa3ad" seg={5} />
          <B p={[0, 2.85, 0]} s={[0.5, 0.25, 0.1]} c="#fff" m={{ emissive: '#ffffff', emissiveIntensity: night * 5, toneMapped: false }} />
        </group>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------- Grúa de Piedra
function Grua() {
  const [x, z] = at('grua')
  const st = '#7f766a'
  return (
    <group position={[x, 0, z + 0.3]} rotation-y={0.6}>
      <Cyl p={[0, 0.35, 0]} r1={0.5} r2={0.6} h={0.7} c={st} seg={8} />
      <B p={[0, 1.0, 0]} s={[0.35, 0.8, 0.35]} c={st} />
      <mesh position={[0.9, 1.6, 0]} rotation-z={0.7} castShadow><boxGeometry args={[2.4, 0.18, 0.18]} /><meshStandardMaterial color="#5b544b" /></mesh>
      <B p={[1.7, 1.25, 0]} s={[0.04, 0.9, 0.04]} c="#222" />
    </group>
  )
}

// ---------------------------------------------------------------- Puerto
function Puerto({ night }) {
  const [x, z] = at('puerto')
  const boxes = useMemo(() => {
    const r = rng(12), C = ['#d94f3d', '#2f7fd1', '#f0b429', '#2fa37a', '#e7e1d6', '#8e44ad']
    return Array.from({ length: 22 }, (_, i) => [(i % 6) * 0.95 - 2.6, Math.floor(i / 6) * 0.5 + 0.25, (r() - 0.5) * 1.6, C[Math.floor(r() * C.length)]])
  }, [])
  return (
    <group position={[x, 0, z]}>
      {/* muelles */}
      <B p={[1, -0.1, 3.3]} s={[11, 0.45, 2.6]} c="#a9a49a" />
      <B p={[-4.3, -0.1, 5]} s={[2.2, 0.45, 6]} c="#a9a49a" />
      {boxes.map(([bx, by, bz, c], i) => <B key={i} p={[bx + 2.5, by + 0.1, bz + 3.3]} s={[0.85, 0.45, 0.4]} c={c} />)}
      {/* grúas portuarias */}
      {[-1.5, 1.6].map((cx, i) => (
        <group key={i} position={[cx, 0.1, 4.2]}>
          {[[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]].map(([a, b], k) => <B key={k} p={[a, 1.2, b]} s={[0.1, 2.4, 0.1]} c="#e2a33a" />)}
          <B p={[0, 2.5, 0.6]} s={[0.4, 0.3, 4]} c="#e2a33a" />
          <B p={[0, 2.85, -0.3]} s={[0.6, 0.5, 0.7]} c="#d14b3b" />
        </group>
      ))}
      {/* estación marítima */}
      <B p={[-2.2, 0.6, 1.2]} s={[3.2, 1.2, 1.5]} c="#e9eef2" />
      <B p={[-2.2, 0.75, 1.96]} s={[3, 0.5, 0.02]} c="#26303d" m={{ emissive: '#bfe6ff', emissiveIntensity: night * 1.5, toneMapped: false }} />
      {/* ferry atracado */}
      <group position={[2, -0.2, 6.4]}>
        <B p={[0, 0.4, 0]} s={[9, 0.9, 1.7]} c="#1e3f73" />
        <B p={[0, 1.05, 0]} s={[8.6, 0.4, 1.6]} c="#f4f6f8" />
        <B p={[-0.5, 1.55, 0]} s={[6.2, 0.6, 1.45]} c="#f4f6f8" />
        <B p={[-0.5, 1.55, 0.74]} s={[6, 0.18, 0.02]} c="#26303d" m={{ emissive: '#ffe1a0', emissiveIntensity: night * 2, toneMapped: false }} />
        <B p={[-1.2, 2.1, 0]} s={[3, 0.5, 1.2]} c="#f4f6f8" />
        <Cyl p={[-2.5, 2.7, 0]} r1={0.28} r2={0.34} h={0.8} c="#1e3f73" seg={10} />
      </group>
    </group>
  )
}

// ---------------------------------------------------------------- Jardines de Pereda (templete)
function Pereda() {
  const [x, z] = at('pereda')
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={0.02} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[4.6, 2.6]} /><meshStandardMaterial color="#86b465" /></mesh>
      <mesh position-y={0.03} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[4.6, 0.35]} /><meshStandardMaterial color="#e6dcc8" /></mesh>
      <group position={[0, 0, 0]}>
        <Cyl p={[0, 0.1, 0]} r1={0.6} h={0.2} c="#d6cfc0" seg={8} />
        {Array.from({ length: 6 }, (_, i) => <Cyl key={i} p={[Math.cos(i) * 0.45, 0.55, Math.sin(i) * 0.45]} r1={0.04} h={0.8} c="#2e4d3c" seg={4} />)}
        <Pyr p={[0, 1.15, 0]} w={0.7} h={0.45} c="#2e4d3c" seg={8} rot={0} />
      </group>
    </group>
  )
}

// ---------------------------------------------------------------- Banco Santander: dos edificios unidos por el Arco
function Banco({ night }) {
  const [x, z] = at('banco')
  const st = '#e9dcc0', win = { emissive: '#ffd59a', emissiveIntensity: night * 1.6, toneMapped: false }
  return (
    <group position={[x, 0, z]}>
      {[-2.9, 2.9].map((ox) => (
        <group key={ox} position-x={ox}>
          <B p={[0, 1.6, 0]} s={[2.8, 3.2, 2.2]} c={st} />
          <B p={[0, 3.3, 0]} s={[2.9, 0.2, 2.3]} c="#d8c8a6" />
          <Pyr p={[0, 3.75, 0]} w={1.75} h={0.7} c="#4d5866" />
          {[-0.9, -0.3, 0.3, 0.9].map((cx) => <Cyl key={cx} p={[cx, 1.3, 1.15]} r1={0.08} h={2.0} c="#fbf7ee" seg={8} />)}
          <B p={[0, 2.6, 1.11]} s={[2.2, 0.4, 0.02]} c="#3d4652" m={win} />
        </group>
      ))}
      {/* el Arco sobre la calle */}
      <B p={[0, 2.75, 0]} s={[3.2, 0.9, 1.6]} c={st} />
      <mesh position={[0, 2.3, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[1.25, 1.25, 1.62, 16, 1, true, -Math.PI / 2, Math.PI]} /><meshStandardMaterial color="#d5c39d" side={THREE.DoubleSide} /></mesh>
      <B p={[0, 3.3, 0]} s={[3.3, 0.2, 1.7]} c="#d8c8a6" />
    </group>
  )
}

// ---------------------------------------------------------------- Ayuntamiento
function Ayto({ night }) {
  const [x, z] = at('ayto')
  return (
    <group position={[x, 0, z]}>
      <B p={[0, 1.2, 0]} s={[3.6, 2.4, 2.4]} c="#d8c39c" />
      <B p={[0, 2.5, 0]} s={[3.7, 0.2, 2.5]} c="#c6ad82" />
      <B p={[0, 2.6, 0.4]} s={[1.0, 2.4, 1.0]} c="#d8c39c" />
      <Pyr p={[0, 4.15, 0.4]} w={0.75} h={0.8} c="#4d5866" />
      <Cyl p={[0, 3.3, 0.91]} r1={0.24} h={0.04} c="#f7f1e2" seg={16} />
      <B p={[0, 0.9, 1.21]} s={[3.0, 0.9, 0.02]} c="#3d4652" m={{ emissive: '#ffd59a', emissiveIntensity: night * 1.6, toneMapped: false }} />
      {/* plaza delante */}
      <mesh position={[0, 0.02, 1.9]} rotation-x={-Math.PI / 2}><planeGeometry args={[3.6, 1.2]} /><meshStandardMaterial color="#e3d6bd" /></mesh>
    </group>
  )
}

// ---------------------------------------------------------------- Mercado de la Esperanza (hierro y cristal)
function Mercado({ night }) {
  const [x, z] = at('mercado')
  return (
    <group position={[x, 0, z]}>
      <B p={[0, 0.8, 0]} s={[3.4, 1.6, 2.4]} c="#e7d9bf" />
      <mesh position={[0, 1.6, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[1.15, 1.15, 3.3, 16, 1, false, 0, Math.PI]} /><meshStandardMaterial color="#8fb3b0" metalness={0.4} roughness={0.35} emissive="#ffe3a8" emissiveIntensity={night * 0.5} /></mesh>
      {[-1.2, -0.4, 0.4, 1.2].map((cx) => <B key={cx} p={[cx, 0.8, 1.21]} s={[0.5, 1.1, 0.02]} c="#3f6f6a" m={{ emissive: '#ffd59a', emissiveIntensity: night * 1.4, toneMapped: false }} />)}
    </group>
  )
}

// ---------------------------------------------------------------- Plaza Porticada (soportales)
function Porticada({ night }) {
  const [x, z] = at('porticada')
  const st = '#d9c7a4'
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={0.02} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[3.0, 1.5]} /><meshStandardMaterial color="#efe6d3" /></mesh>
      {[[0, -1.1, 4.4, 0.6], [0, 1.1, 4.4, 0.6], [-1.9, 0, 0.6, 1.6], [1.9, 0, 0.6, 1.6]].map(([bx, bz, w, d], i) => (
        <group key={i}>
          <B p={[bx, 1.25, bz]} s={[w, 1.7, d]} c={st} />
          <B p={[bx, 0.2, bz]} s={[w * 0.92, 0.4, d * 0.7]} c="#6b5b45" m={{ emissive: '#ffcf8a', emissiveIntensity: night * 1.2 }} />
          <B p={[bx, 2.15, bz]} s={[w + 0.05, 0.12, d + 0.05]} c="#a8553e" />
        </group>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------- Hotel Real (blanco, sobre la Magdalena)
function HotelReal({ night }) {
  const [x, z] = at('hotel')
  return (
    <group position={[x, 0, z]}>
      <B p={[0, 1.3, 0]} s={[3.6, 2.6, 1.9]} c="#fbf9f4" />
      <B p={[0, 2.65, 0]} s={[3.7, 0.12, 2.0]} c="#e8e2d6" />
      <Gable p={[0, 2.7, 0]} w={1.9} d={3.6} h={0.55} c="#4d5866" r={Math.PI / 2} />
      {[-1.5, 1.5].map((tx) => <group key={tx}><B p={[tx, 1.55, 0]} s={[0.8, 3.1, 2.0]} c="#fbf9f4" /><Pyr p={[tx, 3.35, 0]} w={0.6} h={0.5} c="#4d5866" /></group>)}
      {[0.6, 1.3, 2.0].map((wy) => <B key={wy} p={[0, wy, 0.96]} s={[2.0, 0.28, 0.02]} c="#56708a" m={{ emissive: '#ffd59a', emissiveIntensity: night * 1.6, toneMapped: false }} />)}
    </group>
  )
}

// ---------------------------------------------------------------- Palacete del Embarcadero
function Embarcadero({ night }) {
  const [x, z] = at('embarcadero')
  return (
    <group position={[x, 0, z]}>
      <B p={[0, -0.15, 0]} s={[2.4, 0.3, 1.6]} c="#cfc8b8" />
      <B p={[0, 0.45, 0]} s={[1.6, 0.9, 1.0]} c="#efe6d6" />
      <Pyr p={[0, 1.15, 0]} w={1.05} h={0.5} c="#4d5866" />
      <B p={[0, 0.45, 0.51]} s={[1.2, 0.4, 0.02]} c="#3d4652" m={{ emissive: '#ffd59a', emissiveIntensity: night * 1.5, toneMapped: false }} />
    </group>
  )
}

// ---------------------------------------------------------------- Puertochico: pantalanes y barcos amarrados
function Puertochico() {
  const boats = useMemo(() => { const r = rng(17); return Array.from({ length: 18 }, (_, i) => ({ x: 18.5 + (i % 9) * 1.1, z: i < 9 ? 13.3 : 15.4, c: ['#ffffff', '#f1f5f9', '#1e3a5f', '#b91c1c'][Math.floor(r() * 4)], mast: r() < 0.6, k: r() })) }, [])
  return (
    <group>
      <B p={[23, -0.32, 14.35]} s={[11, 0.12, 0.35]} c="#a0896b" />
      {[18.5, 23, 27.4].map((px) => <B key={px} p={[px, -0.32, 13.6]} s={[0.3, 0.12, 2.6]} c="#a0896b" />)}
      {boats.map((b, i) => (
        <group key={i} position={[b.x, -0.42, b.z]} rotation-y={Math.PI / 2 + (b.k - 0.5) * 0.1}>
          <mesh position-y={0.1} scale={[1, 0.45, 0.4]} castShadow><sphereGeometry args={[0.45, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color={b.c} side={THREE.DoubleSide} /></mesh>
          {b.mast && <mesh position-y={0.75}><cylinderGeometry args={[0.015, 0.015, 1.3, 4]} /><meshStandardMaterial color="#ddd" /></mesh>}
        </group>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------- Peña Cabarga y Mouro
function Cabarga() {
  const [x, z] = at('cabarga')
  const geo = useMemo(() => {
    const g = new THREE.ConeGeometry(15, 10, 18, 5)
    const p = g.attributes.position, r = rng(21)
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 4.9 && y > -4.9) { const k = 1 + (r() - 0.5) * 0.25; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y + (r() - 0.5) * 0.8) } }
    g.computeVertexNormals(); return g.toNonIndexed()
  }, [])
  return (
    <group position={[x, 4.5, z]}>
      <mesh geometry={geo} scale={[1.3, 1, 0.8]} {...S}><meshStandardMaterial color="#5f8f45" flatShading roughness={1} /></mesh>
      <Cyl p={[0, 6, 0]} r1={0.25} r2={0.45} h={2.2} c="#e9e5dc" seg={8} />
    </group>
  )
}
function Mouro({ night }) {
  const [x, z] = at('mouro')
  return (
    <group position={[x, -0.45, z]}>
      <mesh scale={[2.4, 1.1, 1.8]} {...S}><dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#8c8475" flatShading /></mesh>
      <Cyl p={[0.2, 1.6, 0]} r1={0.22} r2={0.28} h={1.4} c="#f4f1ea" seg={8} />
      <Cyl p={[0.2, 2.4, 0]} r1={0.2} h={0.25} c="#fff2b8" seg={8} m={{ emissive: '#fff1b0', emissiveIntensity: 0.3 + night * 5, toneMapped: false }} />
    </group>
  )
}

function Landmarks({ night: n }) {
  return (
    <group>
      <Magdalena night={n} />
      <Botin night={n} />
      <Catedral night={n} />
      <Casino night={n} />
      <Faro night={n} />
      <Estadio night={n} />
      <Grua />
      <Puerto night={n} />
      <Pereda />
      <Banco night={n} />
      <Ayto night={n} />
      <Mercado night={n} />
      <Porticada night={n} />
      <HotelReal night={n} />
      <Embarcadero night={n} />
      <Puertochico />
      <Cabarga />
      <Mouro night={n} />
    </group>
  )
}

export default memo(Landmarks)
