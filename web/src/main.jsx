import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import './styles.css'
import App from './App'
import { ErrorBoundary, AppFallback } from './ui/ErrorBoundary'
import { useStore } from './store'

ReactDOM.createRoot(document.getElementById('root')).render(
  <ErrorBoundary fallback={<AppFallback />}><App /></ErrorBoundary>,
)

// acceso de depuración desde la consola (window.bikeRush.getState()): solo en desarrollo o con ?debug,
// para que en producción nadie pueda alterar el estado (puntuación, escenario) desde fuera
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) window.bikeRush = useStore
