import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CameraControls, Html, Stars } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import Diorama from './Diorama'
import City from './City'
import Landmarks from './Landmarks'
import { Cyclists, Buses, Boats, BeachLife, Pops, ridersFor } from './Life'
import { Clouds, Precipitation, Lightning } from './Weather'
import { CarRoads, Cars, Pedestrians, StreetFurniture, carsFor } from './Traffic'
import { trends } from '../lib/model'
import { Surfers, Waves, Gulls, Dolphins, Ships, Buoys, Paddlers, Plane, SouthShore } from './Sea'
import { VIEWS, LANDMARKS, clamp } from './geo'
import Markers from './Markers'
import Counter from './Counter'
import { useStore } from '../store'
import { STATIONS } from './layout'
import { SHOTS, STEPS } from '../sim/storm'
import Icon from '../ui/Icon'

function Lights({ env }) {
  const sun = useRef(), amb = useRef(), hemi = useRef()
  useFrame(() => {
    if (!sun.current) return
    sun.current.position.lerp(new THREE.Vector3(...env.sunPos), 0.1)
    sun.current.intensity = THREE.MathUtils.lerp(sun.current.intensity, env.sun + 0.15, 0.1)
    sun.current.color.lerp(env.sunColor, 0.1)
    amb.current.intensity = THREE.MathUtils.lerp(amb.current.intensity, env.ambient * 0.55, 0.1)
    hemi.current.intensity = THREE.MathUtils.lerp(hemi.current.intensity, env.ambient * 0.9, 0.1)
  })
  return (
    <>
      <ambientLight ref={amb} intensity={0.4} color="#b9c6ff" />
      <hemisphereLight ref={hemi} args={['#cfe3ff', '#40513a', 0.6]} />
      <directionalLight ref={sun} castShadow position={env.sunPos} intensity={2} shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.04}>
        <orthographicCamera attach="shadow-camera" args={[-75, 75, 75, -75, 1, 260]} />
      </directionalLight>
    </>
  )
}

function Fog({ env }) {
  const { scene } = useThree()
  useEffect(() => {
    if (!scene.fog) scene.fog = new THREE.FogExp2('#8a95a5', 0)
  }, [scene])
  useFrame(() => {
    if (!scene.fog) return
    scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, env.fog, 0.05)
    scene.fog.color.lerp(new THREE.Color(env.skyTop).lerp(new THREE.Color('#8b97a8'), 0.35), 0.05)
  })
  return null
}

/** Cámara: transiciones suaves (camera-controls), vuelo a zonas y giro lento cuando no se toca */
function CameraRig({ controls }) {
  const focus = useStore((s) => s.focus)
  const phase = useStore((s) => s.phase)
  const lastTouch = useRef(performance.now())
  useEffect(() => {
    const c = controls.current
    if (!c) return
    c.setBoundary(new THREE.Box3(new THREE.Vector3(-52, -2, -42), new THREE.Vector3(62, 12, 52)))
    c.boundaryFriction = 0.2
    const touch = () => { lastTouch.current = performance.now(); c.smoothTime = 0.28 }
    c.addEventListener('controlstart', touch)
    c.addEventListener('wake', () => (lastTouch.current = performance.now()))
    return () => c.removeEventListener('controlstart', touch)
  }, [controls])
  useEffect(() => {
    const c = controls.current, v = VIEWS[focus]
    if (!c || !v) return
    c.smoothTime = 0.75 // vuelo más largo y suave que el arrastre manual
    c.setLookAt(...v.pos, ...v.target, true)
    lastTouch.current = performance.now()
  }, [focus, controls])
  // al entrar en la isla tras las cartas, volver a encuadrar la vista general
  useEffect(() => {
    const c = controls.current
    if (!c || phase !== 'island') return
    const v = VIEWS.overview
    c.smoothTime = 0.9
    c.setLookAt(...v.pos, ...v.target, true)
    useStore.setState({ focus: 'overview' })
  }, [phase, controls])
  // simulación: cada paso tiene su plano; el jugador no mueve la cámara hasta terminar
  const simStep = useStore((s) => (s.phase === 'sim' && s.sim ? s.sim.step : -1))
  useEffect(() => {
    const c = controls.current
    if (!c || simStep < 0) return
    const shot = SHOTS[STEPS[simStep].shot]
    if (!shot) return
    let timer
    const go = () => { c.smoothTime = shot.smooth; c.setLookAt(...shot.pos, ...shot.target, true) }
    if (shot.from) { c.setLookAt(...shot.from.pos, ...shot.from.target, false); timer = setTimeout(go, 350) }
    else if (shot.delay) timer = setTimeout(go, shot.delay)
    else go()
    return () => clearTimeout(timer)
  }, [simStep, controls])
  useFrame((_, dt) => {
    const c = controls.current
    if (!c) return
    const st = useStore.getState()
    const idle = (performance.now() - lastTouch.current) / 1000
    const calm = !st.menuOpen && !st.chartsOpen && !st.activeMarker
    if (phase === 'intro' || phase === 'cards' || phase === 'simpick') c.rotate(dt * 0.09, 0, true)
    else if (phase === 'island' && idle > 25 && calm) c.rotate(dt * 0.035 * Math.min(1, (idle - 25) / 4), 0, true)
  })
  return null
}

const LH = { magdalena: 6.5, botin: 4, catedral: 7, banco: 5, ayto: 5.5, mercado: 3.8, porticada: 3.2, casino: 4.5, hotel: 4.5, faro: 6, estadio: 3.5, grua: 3, embarcadero: 2.5, puertochico: 2, puerto: 4.5, piquio: 2, mouro: 3.5, cabarga: 17, somo: 1.5, sardinero: 1.5, pereda: 2.5 }
function Label({ k, l }) {
  const el = useRef()
  const pos = useMemo(() => new THREE.Vector3(l.pos[0], LH[k] || 3, l.pos[1]), [k, l])
  useFrame(({ camera }) => {
    if (!el.current) return
    const d = camera.position.distanceTo(pos)
    // visibles al acercarse; se desvanecen en la vista lejana
    el.current.style.opacity = String(Math.max(0, Math.min(1, (95 - d) / 25)))
  })
  return (
    <Html position={pos} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
      <div ref={el} className="lm-label">{l.name}</div>
    </Html>
  )
}

function Labels() {
  const labels = useStore((s) => s.labels)
  const menu = useStore((s) => s.menuOpen)
  const phase = useStore((s) => s.phase)
  if (!labels || menu || phase !== 'island') return null
  if (useStore.getState().clean) return null
  return Object.entries(LANDMARKS).map(([k, l]) => <Label key={k} k={k} l={l} />)
}

/** Temblor de cámara: sacude toda la escena unos instantes (equivale a mover la cámara) */
function Shake({ children }) {
  const g = useRef()
  useFrame(() => {
    if (!g.current) return
    const k = Math.max(0, 1 - (performance.now() - useStore.getState().shake) / 1300)
    const a = k * k * 0.9
    g.current.position.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a * 0.6, (Math.random() - 0.5) * a)
  })
  return <group ref={g}>{children}</group>
}

/** Simulación: la medida elegida aparece sobre las estaciones de bici cercanas */
const TAG_SPOTS = STATIONS.filter((s) => Math.hypot(s.x + 2, s.z + 2) < 17).slice(0, 7)
function StationTags({ choice }) {
  if (!choice) return null
  const free = choice.kind === 'free'
  return TAG_SPOTS.map((s, i) => (
    <Html key={i} position={[s.x, 2.1, s.z]} center zIndexRange={[25, 10]} style={{ pointerEvents: 'none' }}>
      <div className={`sim-tag ${free ? 'free' : 'discount'}`} style={{ animationDelay: `${i * 0.12}s` }}>
        <Icon name={free ? 'clock' : 'tag'} size={13} /> {free ? `${choice.x} min gratis` : `−${choice.x} %`}
      </div>
    </Html>
  ))
}

export default function World({ env, params, pred, sim }) {
  const strike = useStore((s) => s.strike)
  const controls = useRef()
  const night = env.night
  const riders = ridersFor(pred.value)
  const day = 1 - night
  const weatherF = [1, 1, 0.7, 0.15, 0][params.weathersit]
  const offday = params.workingday === 0
  const crowd = clamp(day * weatherF * (0.15 + 0.85 * clamp((params.tempC - 12) / 18)) * (offday ? 1 : 0.55))
  const sails = Math.round(day * weatherF * (2 + (offday ? 6 : 1) + env.hot * 4))
  const buses = sim ? sim.buses : params.hr >= 6 && params.hr <= 23 ? (params.workingday ? 7 : 3) : 1
  // tráfico y peatones: decorado basado en el perfil horario histórico (la cifra del estimador manda en los ciclistas)
  const cars = Math.round(carsFor(params.workingday ? trends.hourly.workday : trends.hourly.offday, params.hr, params.weathersit) * (sim ? sim.carBoost : 1))
  const peds = Math.round(8 + 160 * clamp(day * weatherF * (offday ? 1.15 : 0.9) * (0.45 + 0.55 * clamp(params.tempC / 26))))

  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ position: [-30, 80, 120], fov: 38, near: 0.5, far: 600 }} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}>
      <Lights env={env} />
      <Fog env={env} />
      <Stars radius={180} depth={60} count={2500} factor={5} fade speed={0.6} saturation={0} />
      <Shake>
        <Diorama env={env} />
        <City env={env} params={params} />
        <Landmarks env={env} />
        <CarRoads />
        <StreetFurniture night={night} />
        <Cars count={cars} night={night} />
        <Pedestrians count={peds} />
        <Cyclists count={riders} night={night} dismount={!!sim} haloColor={sim ? sim.halo : '#7fd3ff'} />
        <Pops active={!!sim} />
        <StationTags choice={sim ? sim.tags : null} />
        <Buses count={buses} night={night} />
        <Boats sails={sails} night={night} />
        <BeachLife crowd={crowd} />
        <Waves />
        <Surfers count={Math.round(16 * clamp(day * (params.weathersit <= 2 ? 1 : 0.35) * (0.4 + 0.6 * clamp((params.tempC - 5) / 20))))} />
        <Gulls count={Math.round(30 * (params.weathersit >= 3 ? 0.3 : 1) * (0.25 + 0.75 * day))} />
        <Dolphins />
        <Ships night={night} />
        <Buoys night={night} />
        <Paddlers count={Math.round(6 * crowd + (day > 0.5 && params.weathersit === 1 ? 1 : 0))} />
        <Plane visible={day > 0.5 && params.weathersit <= 2} />
        <SouthShore />
        <Clouds weathersit={params.weathersit} night={night} />
        <Precipitation weathersit={params.weathersit} tempC={params.tempC} />
        <Lightning active={params.weathersit === 4} strike={strike} rate={sim ? 1.8 : 1} />
        <Markers params={params} />
        <Counter pred={pred} riders={riders} />
        <Labels />
      </Shake>
      <CameraControls ref={controls} makeDefault smoothTime={0.75} draggingSmoothTime={0.14} minDistance={12} maxDistance={190}
        maxPolarAngle={1.3} minPolarAngle={0.2} dollyToCursor dollySpeed={0.6} azimuthRotateSpeed={0.55} polarRotateSpeed={0.5} truckSpeed={1.4}
        onStart={() => useStore.getState().focus !== 'custom' && useStore.setState({ focus: 'custom' })} />
      <CameraRig controls={controls} />
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.85} luminanceSmoothing={0.2} />
        <Vignette eskil={false} offset={0.25} darkness={0.55} />
      </EffectComposer>
    </Canvas>
  )
}
