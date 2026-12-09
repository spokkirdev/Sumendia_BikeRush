import { useEffect, useState } from 'react'

/** Igual que la media query de styles.css para el diseño compacto (móvil en vertical u horizontal, y tableta en vertical) */
export const COMPACT_Q = '(max-width: 640px), (max-height: 500px), (orientation: portrait) and (max-width: 1100px)'

export function useMedia(query) {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}

export const useCompact = () => useMedia(COMPACT_Q)
