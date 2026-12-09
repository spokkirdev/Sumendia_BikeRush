import { useEffect, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import { useStore } from '../store'
import { predict } from '../lib/model'
import Icon from '../ui/Icon'
import { useCompact } from '../ui/useMedia'

export function useCountUp(value, ms = 650) {
  const [v, setV] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = performance.now(), a = from.current
    let raf
    const tick = (t) => {
      const k = Math.min(1, (t - start) / ms), e = 1 - Math.pow(1 - k, 3)
      const cur = Math.round(a + (value - a) * e)
      setV(cur); from.current = cur
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, ms])
  return v
}

export default function Counter({ pred, riders }) {
  const phase = useStore((s) => s.phase)
  const reference = useStore((s) => s.reference)
  const compact = useCompact() // en el móvil la cifra ya está en el panel inferior: la isla queda despejada
  const ref = predict(reference)
  const v = useCountUp(pred.value)
  const delta = pred.value - ref.value
  const pct = ref.value ? Math.round((delta / ref.value) * 100) : 0
  if (phase !== 'island' || compact) return null
  if (useStore.getState().clean) return null
  const up = delta > 0, same = delta === 0
  return (
    <Html position={[4, 24, -6]} center zIndexRange={[30, 10]}>
      <div className="counter">
        <div className="c-label"><Icon name="bike" size={15} /> Alquileres estimados / hora</div>
        <div className="c-value">{v.toLocaleString('es-ES')}</div>
        <div className={`c-delta ${same ? 'eq' : up ? 'up' : 'down'}`}>
          {same ? '= igual que la referencia' : <>{up ? '▲' : '▼'} {up ? '+' : ''}{delta} ({up ? '+' : ''}{pct} %) vs. referencia</>}
        </div>
        <div className="c-sub">{riders} ciclistas en la isla · rango probable {pred.lo}–{pred.hi}</div>
      </div>
    </Html>
  )
}
