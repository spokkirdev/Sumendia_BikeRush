// Barreras de error: un fallo en la escena 3D (WebGL no disponible, contexto perdido, error de un componente)
// no debe dejar la pantalla en blanco. La interfaz y las cifras siguen funcionando sin la isla.
import { Component } from 'react'

export class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) {
    // punto único para enviar el error a un servicio de monitorización si algún día se añade
    console.error('[Bike Rush]', error, info?.componentStack)
  }
  render() {
    if (!this.state.error) return this.props.children
    const { fallback } = this.props
    return typeof fallback === 'function' ? fallback(this.state.error, () => this.setState({ error: null })) : fallback ?? null
  }
}

/** Sustituto de la isla 3D cuando el navegador no puede dibujarla */
export function SceneFallback() {
  return (
    <div className="scene-fallback" role="status">
      <b>No se ha podido mostrar la isla en 3D</b>
      <span>Tu navegador o tu equipo no permiten WebGL (o lo tienen desactivado). Las cifras, los gráficos y los informes siguen funcionando.</span>
    </div>
  )
}

/** Pantalla de último recurso si falla la aplicación entera */
export function AppFallback() {
  return (
    <div className="app-fallback" role="alert">
      <h1>BIKE<span>RUSH</span></h1>
      <p>Algo ha fallado al cargar la sala de mando.</p>
      <button className="btn primary" onClick={() => location.reload()}>Volver a cargar</button>
    </div>
  )
}
