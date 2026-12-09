import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import './styles.css'
import App from './App'

ReactDOM.createRoot(document.getElementById('root')).render(<App />)

// acceso de depuración desde la consola: window.bikeRush.getState()
import { useStore } from './store'
window.bikeRush = useStore
