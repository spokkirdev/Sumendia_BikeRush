/**
 * Calidad gráfica adaptativa.
 * - Al arrancar se estima el nivel según el dispositivo (núcleos, memoria, pantalla táctil, GPU).
 * - En modo automático, World baja un nivel si los FPS se hunden (PerformanceMonitor).
 * - El usuario puede fijarlo en el menú (se guarda en localStorage) o con ?q=alta|media|baja en la URL.
 * Nada de esto toca los datos: el número de ciclistas sigue siendo la estimación del modelo.
 */
export const TIERS = ['low', 'medium', 'high']
export const TIER_LABEL = { auto: 'Automática', high: 'Alta', medium: 'Media', low: 'Baja' }

export const PRESETS = {
  high: {
    dpr: [1, 1.75], shadows: 2048, figureShadows: true, staticShadows: false,
    bloom: true, msaa: 4, stars: 2500, rain: 5000, vapor: 900, peds: 1, cars: 1, gulls: 1, labels: true, glass: true,
  },
  medium: {
    dpr: [1, 1.25], shadows: 1024, figureShadows: false, staticShadows: true,
    bloom: true, msaa: 0, stars: 1400, rain: 2600, vapor: 500, peds: 0.7, cars: 0.8, gulls: 0.6, labels: true, glass: false,
  },
  low: {
    dpr: [0.75, 1], shadows: 0, figureShadows: false, staticShadows: true,
    bloom: false, msaa: 0, stars: 600, rain: 1200, vapor: 240, peds: 0.4, cars: 0.55, gulls: 0.35, labels: true, glass: false,
  },
}

function gpuName() {
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2') || c.getContext('webgl')
    if (!gl) return null
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return String(name || '')
  } catch { return null }
}

/** Nivel inicial estimado para este dispositivo */
export function detectTier() {
  if (typeof window === 'undefined') return 'high'
  const gpu = gpuName()
  if (gpu === null) return 'low'
  const g = gpu.toLowerCase()
  const cores = navigator.hardwareConcurrency || 4
  const mem = navigator.deviceMemory || 8 // solo Chrome; en otros se asume suficiente
  const touch = matchMedia('(pointer: coarse)').matches
  const small = Math.min(screen.width, screen.height) < 820
  const software = /swiftshader|llvmpipe|software|basic render/.test(g)
  const weakGpu = /mali-[gt]?[0-7]\d\b|mali-4|adreno \(tm\) [2-5]\d\d|powervr|sgx|intel.*(hd|uhd) graphics( [2-6]\d\d)?\b|gma/.test(g)
  if (software || mem <= 2 || cores <= 2) return 'low'
  if (touch && small) return weakGpu || mem <= 4 || cores <= 4 ? 'low' : 'medium'
  if (weakGpu || mem <= 4 || cores <= 4) return 'medium'
  return 'high'
}

const URL_Q = { alta: 'high', media: 'medium', baja: 'low', high: 'high', medium: 'medium', low: 'low', auto: 'auto' }

/** Preferencia guardada o pedida en la URL: 'auto' | 'high' | 'medium' | 'low' */
export function initialMode() {
  if (typeof window === 'undefined') return 'auto'
  const q = new URLSearchParams(location.search).get('q')
  if (q && URL_Q[q.toLowerCase()]) return URL_Q[q.toLowerCase()]
  try { const s = localStorage.getItem('bikeRush.quality'); if (s && (s === 'auto' || TIERS.includes(s))) return s } catch {}
  return 'auto'
}
export function saveMode(mode) { try { localStorage.setItem('bikeRush.quality', mode) } catch {} }

export const lower = (tier) => TIERS[Math.max(0, TIERS.indexOf(tier) - 1)]
