import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CameraControls, Html, Stars, PerformanceMonitor } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import Merged from './Merged'
import { PRESETS, lower } from '../lib/quality'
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
import { simById } from '../sim/index'
import { HeatFx, Swimmers } from './Heat'
import Icon from '../ui/Icon'

const SUN = new THREE.Vector3()
function Lights({ env, q }) {
  const sun = useRef(), amb = useRef(), hemi = useRef()
  const gl = useThree((s) => s.gl)
  const frame = useRef(0)
  // tamaño del mapa de sombras según la calidad (hay que rehacer el mapa al cambiarlo)
  useEffect(() => {
    const l = sun.current
    if (!l) return
    l.castShadow = q.shadows > 0
    if (q.shadows) { l.shadow.mapSize.set(q.shadows, q.shadows); l.shadow.map?.dispose(); l.shadow.map = null }
    gl.shadowMap.autoUpdate = !q.staticShadows
    gl.shadowMap.needsUpdate = true
  }, [q.shadows, q.staticShadows, gl])
  useFrame(() => {
    if (!sun.current) return
    SUN.set(...env.sunPos)
    // calidad media: el mapa de sombras se recalcula si el sol se mueve y, si no, unas 15 veces por segundo
    if (q.staticShadows && q.shadows && (sun.current.position.distanceToSquared(SUN) > 1e-4 || ++frame.current % 4 === 0)) gl.shadowMap.needsUpdate = true
    sun.current.position.lerp(SUN, 0.1)
    sun.current.intensity = THREE.MathUtils.lerp(sun.current.intensity, env.sun + 0.15, 0.1)
    sun.current.color.lerp(env.sunColor, 0.1)
    amb.current.intensity = THREE.MathUtils.lerp(amb.current.intensity, env.ambient * 0.55, 0.1)
    hemi.current.intensity = THREE.MathUtils.lerp(hemi.current.intensity, env.ambient * 0.9, 0.1)
  })
  return (
    <>
      <ambientLight ref={amb} intensity={0.4} color="#b9c6ff" />
      <hemisphereLight ref={hemi} args={['#cfe3ff', '#40513a', 0.6]} />
      <directionalLight ref={sun} castShadow={q.shadows > 0} position={env.sunPos} intensity={2} shadow-mapSize={[q.shadows || 512, q.shadows || 512]} shadow-bias={-0.0004} shadow-normalBias={0.04}>
        <orthographicCamera attach="shadow-camera" args={[-75, 75, 75, -75, 1, 260]} />
      </directionalLight>
    </>
  )
}

const FOG_GREY = new THREE.Color('#8b97a8'), HAZE = new THREE.Color('#e6c79a'), FOG_T = new THREE.Color()
function Fog({ env }) {
  const { scene } = useThree()
  useEffect(() => {
    if (!scene.fog) scene.fog = new THREE.FogExp2('#8a95a5', 0)
  }, [scene])
  useFrame(() => {
    if (!scene.fog) return
    scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, env.fog, 0.05)
    FOG_T.set(env.skyTop).lerp(FOG_GREY, 0.35).lerp(HAZE, env.heat * 0.7) // con calor, calima dorada
    scene.fog.color.lerp(FOG_T, 0.05)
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
    const wake = () => { lastTouch.current = performance.now() }
    c.addEventListener('controlstart', touch)
    c.addEventListener('wake', wake)
    return () => { c.removeEventListener('controlstart', touch); c.removeEventListener('wake', wake) }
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
  const simId = useStore((s) => s.sim?.id)
  useEffect(() => {
    const c = controls.current
    if (!c || simStep < 0) return
    const S = simById(simId)
    const shot = S.SHOTS[S.STEPS[simStep].shot]
    if (!shot) return
    let timer
    const go = () => { c.smoothTime = shot.smooth; c.setLookAt(...shot.pos, ...shot.target, true) }
    if (shot.from) { c.setLookAt(...shot.from.pos, ...shot.from.target, false); timer = setTimeout(go, 350) }
    else if (shot.delay) timer = setTimeout(go, shot.delay)
    else go()
    return () => clearTimeout(timer)
  }, [simStep, simId, controls])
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
  const labels = useStore((s) => s.labels && PRESETS[s.quality].labels)
  const menu = useStore((s) => s.menuOpen)
  const phase = useStore((s) => s.phase)
  if (!labels || menu || phase !== 'island') return null
  if (useStore.getState().clean) return null
  return Object.entries(LANDMARKS).map(([k, l]) => <Label key={k} k={k} l={l} />)
}

/** Temblor de cámara: sacude toda la escena unos instantes (equivale a mover la cámara).
 *  Se anula si el sistema pide reducir el movimiento (mareo, sensibilidad vestibular). */
const REDUCED_MOTION = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
function Shake({ children }) {
  const g = useRef()
  useFrame(() => {
    if (!g.current || REDUCED_MOTION) return
    const k = Math.max(0, 1 - (performance.now() - useStore.getState().shake) / 1300)
    const a = k * k * 0.9
    g.current.position.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a * 0.6, (Math.random() - 0.5) * a)
  })
  return <group ref={g}>{children}</group>
}

/** Simulación: la medida elegida aparece sobre las estaciones de bici cercanas */
const tagSpots = (at) => STATIONS.map((s) => ({ s, d: Math.hypot(s.x - at[0], s.z - at[1]) })).filter((o) => o.d < 17).sort((a, b) => a.d - b.d).slice(0, 7).map((o) => o.s)
function StationTags({ choice, at = [-2, -2] }) {
  const spots = useMemo(() => tagSpots(at), [at[0], at[1]]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!choice) return null
  const free = choice.kind === 'free'
  return spots.map((s, i) => (
    <Html key={i} position={[s.x, 2.1, s.z]} center zIndexRange={[25, 10]} style={{ pointerEvents: 'none' }}>
      <div className={`sim-tag ${free ? 'free' : 'discount'}`} style={{ animationDelay: `${i * 0.12}s` }}>
        <Icon name={free ? 'clock' : 'tag'} size={13} /> {free ? `${choice.x} min gratis` : `−${choice.x} %`}
      </div>
    </Html>
  ))
}

/** En pantallas verticales (móvil) se abre el campo de visión para que la isla no quede recortada a los lados */
function ResponsiveFov() {
  const camera = useThree((s) => s.camera)
  const { width, height } = useThree((s) => s.size)
  useEffect(() => {
    const aspect = width / height
    const base = 38, ref = 1.25 // por encima de este formato basta con el campo de visión original
    const deg = THREE.MathUtils.degToRad, tan = Math.tan
    let fov = aspect >= ref ? base : Math.min(62, (2 * Math.atan(tan(deg(base / 2)) * ref / aspect) * 180) / Math.PI)
    // en vertical, el panel inferior ocupa más que la barra superior: se sube el encuadre un 9 % de la altura
    const lift = aspect < 0.8 ? 0.09 : 0
    if (lift) {
      const full = height * (1 + 2 * lift)
      fov = (2 * Math.atan(tan(deg(fov / 2)) * (1 + 2 * lift)) * 180) / Math.PI
      camera.setViewOffset(width, full, 0, 2 * lift * height, width, height)
      camera.aspect = width / full // con ventana desplazada, el formato es el de la imagen completa
    } else { camera.clearViewOffset(); camera.aspect = aspect }
    camera.manual = true // R3F ya no toca el formato: lo lleva este componente
    camera.fov = fov
    camera.updateProjectionMatrix()
  }, [camera, width, height])
  return null
}

/** Calidad automática: si los FPS se hunden de forma sostenida, baja un nivel (nunca sube solo, para evitar vaivenes) */
function AutoQuality() {
  const mode = useStore((s) => s.qualityMode)
  const phase = useStore((s) => s.phase)
  if (mode !== 'auto' || (phase !== 'island' && phase !== 'sim')) return null
  return (
    <PerformanceMonitor ms={400} iterations={8} threshold={0.75} bounds={(r) => (r > 90 ? [50, 200] : [32, 200])} flipflops={Infinity}
      onDecline={() => { const s = useStore.getState(); if (s.quality !== 'low') s.degrade(lower(s.quality)) }} />
  )
}

export default function World({ env, params, pred, sim }) {
  const strike = useStore((s) => s.strike)
  const quality = useStore((s) => s.quality)
  const q = PRESETS[quality]
  // intro, cartas y selector: la isla queda desenfocada (u oscurecida) detrás; se dibuja a menos resolución
  const backdrop = useStore((s) => s.phase === 'intro' || s.phase === 'cards' || s.phase === 'simpick')
  const dpr = backdrop ? 0.6 : q.dpr
  // en calidad media y baja el fondo desenfocado se congela: un lienzo quieto apenas cuesta recomponerlo
  const frameloop = backdrop && quality !== 'high' ? 'demand' : 'always'
  const [glOpts] = useState(() => ({ antialias: quality !== 'low', alpha: true, powerPreference: 'high-performance' })) // fijo al crear el lienzo
  const nightQ = Math.round(env.night * 40) / 40 // los componentes estáticos solo se repintan si la noche cambia de verdad
  const controls = useRef()
  const night = env.night
  const riders = ridersFor(pred.value)
  const day = 1 - night
  const weatherF = [1, 1, 0.7, 0.15, 0][params.weathersit]
  const offday = params.workingday === 0
  const crowd = sim?.crowd ?? clamp(day * weatherF * (0.15 + 0.85 * clamp((params.tempC - 12) / 18)) * (offday ? 1 : 0.55))
  const sails = Math.round(day * weatherF * (2 + (offday ? 6 : 1) + env.hot * 4))
  const buses = sim ? sim.buses : params.hr >= 6 && params.hr <= 23 ? (params.workingday ? 7 : 3) : 1
  // tráfico y peatones: decorado basado en el perfil horario histórico (la cifra del estimador manda en los ciclistas)
  const cars = Math.round(carsFor(params.workingday ? trends.hourly.workday : trends.hourly.offday, params.hr, params.weathersit) * (sim ? sim.carBoost : 1) * q.cars)
  const peds = Math.round((8 + 160 * clamp(day * weatherF * (offday ? 1.15 : 0.9) * (0.45 + 0.55 * clamp(params.tempC / 26)))) * q.peds * (sim?.pedF ?? 1))

  return (
    <Canvas shadows dpr={dpr} frameloop={frameloop} camera={{ position: [-30, 80, 120], fov: 38, near: 0.5, far: 600 }} gl={glOpts} onCreated={({ gl, scene }) => { if (import.meta.env.DEV) { window.__gl = gl; window.__scene = scene } }}>
      <Lights env={env} q={q} />
      <Fog env={env} />
      <ResponsiveFov />
      <AutoQuality />
      <Stars key={q.stars} radius={180} depth={60} count={q.stars} factor={5} fade speed={0.6} saturation={0} />
      <Shake>
        <Merged><Diorama env={env} /></Merged>
        <City env={env} params={params} />
        <Merged><Landmarks night={nightQ} /></Merged>
        <Merged><CarRoads /></Merged>
        <Merged><StreetFurniture night={nightQ} /></Merged>
        <Cars count={cars} night={night} shadows={q.figureShadows} />
        <Pedestrians count={peds} shadows={q.figureShadows} />
        <Cyclists count={riders} night={night} dismount={!!sim} refuge={sim?.refuge} haloColor={sim ? sim.halo : '#7fd3ff'} shadows={q.figureShadows} />
        <Pops active={!!sim} />
        <StationTags choice={sim ? sim.tags : null} at={sim?.tagsAt} />
        {sim?.heatFx && <HeatFx level={env.heat} max={q.vapor} />}
        {sim?.swimmers > 0 && <Swimmers count={sim.swimmers} />}
        <Buses count={buses} night={night} />
        <Boats sails={sails} night={night} />
        <BeachLife crowd={crowd} />
        <Waves />
        <Surfers count={Math.round(16 * clamp(day * (params.weathersit <= 2 ? 1 : 0.35) * (0.4 + 0.6 * clamp((params.tempC - 5) / 20))))} />
        <Gulls count={Math.round(30 * q.gulls * (params.weathersit >= 3 ? 0.3 : 1) * (0.25 + 0.75 * day))} />
        <Dolphins />
        <Ships night={night} />
        <Buoys night={night} />
        <Paddlers count={Math.round(6 * crowd + (day > 0.5 && params.weathersit === 1 ? 1 : 0))} />
        <Plane visible={day > 0.5 && params.weathersit <= 2} />
        <SouthShore />
        <Clouds weathersit={params.weathersit} night={night} />
        <Precipitation weathersit={params.weathersit} tempC={params.tempC} max={q.rain} />
        <Lightning active={params.weathersit === 4} strike={strike} rate={sim ? 1.8 : 1} />
        <Markers params={params} />
        <Counter pred={pred} riders={riders} />
        <Labels />
      </Shake>
      <CameraControls ref={controls} makeDefault smoothTime={0.75} draggingSmoothTime={0.14} minDistance={12} maxDistance={190}
        maxPolarAngle={1.3} minPolarAngle={0.2} dollyToCursor dollySpeed={0.6} azimuthRotateSpeed={0.55} polarRotateSpeed={0.5} truckSpeed={1.4}
        onStart={() => useStore.getState().focus !== 'custom' && useStore.setState({ focus: 'custom' })} />
      <CameraRig controls={controls} />
      {/* el viñeteado es CSS (.canvas-wrap::after): no cuesta una pasada de GPU */}
      {/* sin posprocesado tras la intro desenfocada; al volver se monta de nuevo, ya con la resolución buena */}
      {q.bloom && !backdrop && (
        <EffectComposer key={`${quality}-${dpr}`} multisampling={q.msaa}>
          <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.85} luminanceSmoothing={0.2} levels={quality === 'high' ? 8 : 5} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
