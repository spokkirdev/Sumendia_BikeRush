import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { useStore, currentMission } from '../store'
import { WEATHER, fmtHour } from '../lib/model'
import Icon from '../ui/Icon'
import { CONTROLS } from '../ui/Controls'

const MARKERS = [
  { key: 'hr', pos: [-7, 0, 4.6], h: 10.5, label: 'Hora', color: '#7cc4ff' },
  { key: 'weathersit', pos: [33, 0, -14], h: 9, label: 'Clima', color: '#c7d2fe' },
  { key: 'tempC', pos: [46.3, 0, 10.8], h: 9, label: 'Temperatura', color: '#ffb36b' },
  { key: 'workingday', pos: [-31, 0, 9], h: 8.5, label: 'Jornada', color: '#7ee0c3' },
  { key: 'yr', pos: [-22, 0, -14], h: 8, label: 'Año', color: '#a7f3d0' },
]

function display(key, p) {
  switch (key) {
    case 'hr': return { icon: 'clock', value: fmtHour(p.hr) }
    case 'weathersit': return { icon: WEATHER[p.weathersit - 1].icon, value: WEATHER[p.weathersit - 1].short }
    case 'tempC': return { icon: 'thermo', value: `${p.tempC} °C` }
    case 'workingday': return { icon: p.workingday ? 'briefcase' : 'beach', value: p.workingday ? 'Laborable' : 'Festivo' }
    case 'yr': return { icon: 'growth', value: p.yr ? '2012' : '2011' }
    default: return {}
  }
}

function Stem({ pos, h, color }) {
  const ring = useRef()
  useFrame(({ clock }) => {
    if (!ring.current) return
    const k = (clock.elapsedTime * 0.8) % 1
    ring.current.scale.setScalar(0.6 + k * 2.2)
    ring.current.material.opacity = 0.7 * (1 - k)
  })
  return (
    <group position={pos}>
      <mesh position-y={h / 2}><cylinderGeometry args={[0.035, 0.035, h, 6]} /><meshBasicMaterial color={color} transparent opacity={0.65} /></mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.12}><ringGeometry args={[0.55, 0.75, 32]} /><meshBasicMaterial color={color} transparent depthWrite={false} toneMapped={false} /></mesh>
    </group>
  )
}

export default function Markers({ params }) {
  const phase = useStore((s) => s.phase)
  const menu = useStore((s) => s.menuOpen)
  const active = useStore((s) => s.activeMarker)
  const setActive = useStore((s) => s.setActiveMarker)
  const done = useStore((s) => s.done)
  const guided = currentMission(done)?.marker
  if (phase !== 'island' || menu) return null
  if (useStore.getState().clean) return null
  return MARKERS.map((m) => {
    const d = display(m.key, params)
    const Ctl = CONTROLS[m.key]
    const open = active === m.key
    return (
      <group key={m.key}>
        <Stem pos={m.pos} h={m.h - 1} color={m.color} />
        <Html position={[m.pos[0], m.pos[1] + m.h, m.pos[2]]} center zIndexRange={open ? [60, 50] : [40, 20]}>
          <div className={`marker ${open ? 'open' : ''} ${guided === m.key && !open ? 'guided' : ''}`} style={{ '--mc': m.color }}>
            <button className="marker-btn" onClick={() => setActive(open ? null : m.key)} aria-label={`Cambiar ${m.label}`}>
              <span className="mi"><Icon name={d.icon} size={20} /></span>
              <span className="mt"><small>{m.label}</small><b>{d.value}</b></span>
              {guided === m.key && !open && <span className="mbadge">Misión</span>}
            </button>
            {open && (
              <div className="marker-pop" onPointerDown={(e) => e.stopPropagation()}>
                <Ctl compact />
                <button className="close" onClick={() => setActive(null)}><Icon name="x" size={14} /></button>
              </div>
            )}
          </div>
        </Html>
      </group>
    )
  })
}
