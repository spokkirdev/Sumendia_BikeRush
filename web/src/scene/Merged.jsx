import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * Fusiona las mallas estáticas de su contenido que comparten aspecto en una sola malla por material.
 * Cientos de piezas sueltas (ventanas, columnas, rocas…) pasan a ser unas pocas llamadas de dibujo,
 * sin tocar cómo están escritos los componentes.
 *
 * Reglas:
 * - Solo mallas simples (no instanciadas), visibles, con un único material opaco sin shader propio.
 * - `userData.noMerge` en un objeto lo excluye a él y a su subárbol (p. ej. el haz giratorio del faro).
 * - Piezas lisas (sin brillo propio ni textura): el color pasa a la geometría y se agrupan aunque difieran de color.
 * - Piezas con brillo o textura: se agrupan solo las idénticas y usan el material de la primera, así que si el
 *   componente cambia sus props (luz de las ventanas por la noche…), el cambio se sigue viendo.
 * - Red de seguridad: cada ~0,75 s se comprueba que las piezas originales no se han movido ni cambiado
 *   de color; si alguna lo hace, su grupo se deshace y vuelve a dibujarse pieza a pieza.
 */
const KEYS = ['type', 'side', 'flatShading', 'roughness', 'metalness', 'toneMapped', 'fog', 'wireframe', 'polygonOffset', 'polygonOffsetFactor', 'depthWrite', 'depthTest', 'clearcoat', 'iridescence', 'alphaTest']
const hex = (c) => (c ? c.getHexString() : '-')
function look(m) {
  // aspecto "estable": lo que no debe cambiar entre piezas de un mismo grupo
  let s = KEYS.map((k) => (typeof m[k] === 'number' ? m[k].toFixed(3) : String(m[k]))).join('|')
  s += `|${hex(m.color)}|${hex(m.emissive)}|${m.map?.uuid || ''}|${m.emissiveMap?.uuid || ''}`
  return s
}
// Piezas sin brillo propio ni textura: el color viaja en la geometría (color por vértice) y se agrupan
// todas las que comparten el resto del material, aunque tengan colores distintos.
const tinted = (m) => !m.map && !m.emissiveMap && (!m.emissive || m.emissive.getHex() === 0) && /Standard|Physical|Lambert|Basic/.test(m.type)
const r1 = (v) => (typeof v === 'number' ? (Math.round(v * 10) / 10).toFixed(1) : String(v))
function groupKey(o) {
  const m = o.material, tail = `|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|r${o.renderOrder}`
  if (tinted(m)) return `vc|${m.type}|${m.side}|${m.flatShading}|${r1(m.roughness)}|${r1(m.metalness)}|${m.toneMapped}|${m.polygonOffset}|${m.polygonOffsetFactor}|${m.clearcoat}|${m.iridescence}|${m.depthWrite}|${m.alphaTest}` + tail
  return `${look(m)}|e${(m.emissiveIntensity ?? 0).toFixed(2)}` + tail
}

function mergeable(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible) return false
  const m = o.material
  if (!m || Array.isArray(m) || m.transparent || m.vertexColors || Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile')) return false
  if (!o.geometry?.attributes?.position) return false
  return true
}

function prepare(geo, matrix, color) {
  const g = geo.clone()
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
  if (!g.attributes.normal) g.computeVertexNormals()
  const n = g.attributes.position.count
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2))
  if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i))
  g.morphAttributes = {}
  if (color) {
    const a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { a[i * 3] = color.r; a[i * 3 + 1] = color.g; a[i * 3 + 2] = color.b }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  }
  g.applyMatrix4(matrix)
  return g
}

/** Deshace un grupo: vuelven a verse las piezas originales y se libera la malla fusionada */
function release(g) {
  g.members.forEach((m) => (m.o.visible = true))
  g.mesh.geometry.dispose()
  if (g.mesh.material.userData.ownedByMerge) g.mesh.material.dispose()
}

// ?nomerge en la URL desactiva la fusión (para comparar o depurar)
const DISABLED = typeof location !== 'undefined' && new URLSearchParams(location.search).has('nomerge')

export default function Merged({ children, enabled: on = true }) {
  const enabled = on && !DISABLED
  const src = useRef()
  const [groups, setGroups] = useState([]) // [{ mesh, members: [{ o, matrix, look }] }]
  const frame = useRef(0)
  const tmp = useRef({ inv: new THREE.Matrix4(), rel: new THREE.Matrix4() }).current

  useEffect(() => {
    if (!enabled) return
    let raf1, raf2, built = []
    const build = () => {
      const root = src.current
      if (!root) return
      root.updateWorldMatrix(true, true)
      const inv = new THREE.Matrix4().copy(root.matrixWorld).invert()
      const buckets = new Map()
      const walk = (o) => {
        if (o.userData?.noMerge || !o.visible) return
        if (o !== root && mergeable(o)) {
          const k = groupKey(o)
          if (!buckets.has(k)) buckets.set(k, [])
          buckets.get(k).push(o)
        }
        o.children.forEach(walk)
      }
      walk(root)
      const out = []
      for (const list of buckets.values()) {
        if (list.length < 2) continue
        const first = list[0], vc = tinted(first.material)
        const geos = list.map((o) => prepare(o.geometry, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), vc ? o.material.color : null))
        const geo = mergeGeometries(geos, false)
        geos.forEach((g) => g.dispose())
        if (!geo) continue
        let material = first.material
        if (vc) { material = first.material.clone(); material.vertexColors = true; material.color.set(0xffffff); material.userData.ownedByMerge = true }
        const mesh = new THREE.Mesh(geo, material)
        mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.renderOrder = first.renderOrder
        mesh.userData.noMerge = true
        list.forEach((o) => (o.visible = false))
        // matriz relativa al contenedor: el temblor de cámara mueve todo el conjunto y no debe contar como cambio
        out.push({ mesh, members: list.map((o) => ({ o, matrix: new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), look: look(o.material) })) })
      }
      built = out
      setGroups(out)
    }
    // esperar a que todo el contenido esté montado y con sus matrices calculadas
    raf1 = requestAnimationFrame(() => (raf2 = requestAnimationFrame(build)))
    return () => {
      cancelAnimationFrame(raf1); cancelAnimationFrame(raf2)
      built.forEach(release)
      setGroups([])
    }
  }, [enabled])

  // red de seguridad: si una pieza se mueve o cambia de aspecto, se deshace su grupo
  useFrame(() => {
    if (!groups.length || ++frame.current % 45 || !src.current) return
    tmp.inv.copy(src.current.matrixWorld).invert()
    let changed = false
    const same = (m) => { tmp.rel.multiplyMatrices(tmp.inv, m.o.matrixWorld); return tmp.rel.elements.every((v, i) => Math.abs(v - m.matrix.elements[i]) < 1e-4) }
    const keep = groups.filter((g) => {
      const ok = g.members.every((m) => same(m) && look(m.o.material) === m.look)
      if (!ok) { g.members.forEach((m) => (m.o.userData.noMerge = true)); release(g); changed = true }
      return ok
    })
    if (changed) setGroups(keep)
  })

  return (
    <>
      <group ref={src}>{children}</group>
      {groups.map((g) => <primitive key={g.mesh.uuid} object={g.mesh} />)}
    </>
  )
}
