import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// three y React cambian poco entre versiones de la app: en su propio chunk, el navegador los conserva en caché
// aunque se publique una versión nueva del código propio.
const VENDOR = [['three', /node_modules[\\/](three|postprocessing|three-stdlib|camera-controls)[\\/]/], ['react', /node_modules[\\/](react|react-dom|scheduler|@react-three|zustand)[\\/]/]]

// Política de seguridad de contenido, solo en el build (el servidor de desarrollo necesita scripts en línea).
// Todo se sirve desde el propio sitio: sin scripts de terceros, sin eval y sin envío de datos a otros dominios.
// 'unsafe-inline' en estilos: React y drei aplican estilos en línea. data:/blob: para el favicon, las texturas y el PDF.
const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
  "font-src 'self' data:", "connect-src 'self' data: blob:", "worker-src 'self' blob:", "object-src 'none'",
  "base-uri 'self'", "form-action 'none'",
].join('; ')
const csp = () => ({
  name: 'csp', apply: 'build',
  transformIndexHtml: (html) => html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />\n    <meta name="referrer" content="no-referrer" />`),
})

// base: './' para que el build funcione en GitHub Pages o abriendo dist/ desde cualquier ruta
export default defineConfig({
  base: './',
  plugins: [react(), csp()],
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: { manualChunks: (id) => VENDOR.find(([, re]) => re.test(id))?.[0] },
    },
  },
  test: { environment: 'node', include: ['test/**/*.test.js'] },
})
