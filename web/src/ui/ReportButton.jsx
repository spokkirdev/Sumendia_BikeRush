// Botón «Descargar informe PDF». El generador (src/report) y jsPDF se cargan solo al pulsarlo, para no pesar en la carga inicial.
import { useState } from 'react'
import Icon from './Icon'

/** kind: 'cards' | 'sim' | 'island'; args(): datos del momento en que se pulsa */
export default function ReportButton({ kind, args, className = 'btn ghost sm', label = 'Descargar informe PDF', short, size = 15 }) {
  const [busy, setBusy] = useState(false)
  const go = async () => {
    if (busy) return
    setBusy(true)
    try {
      const { download } = await import('../report/reports')
      download(kind, args())
    } catch (e) {
      console.error(e)
      alert('No se ha podido generar el informe. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <button className={`${className} report-btn`} onClick={go} disabled={busy} aria-label={label} title="Resumen ejecutivo en PDF con las cifras de esta pantalla">
      <Icon name={busy ? 'refresh' : 'doc'} size={size} className={busy ? 'spin' : ''} />
      <span className="lbl">{busy ? 'Generando…' : label}</span>
      {short && <span className="lbl-s">{busy ? '…' : short}</span>}
    </button>
  )
}
