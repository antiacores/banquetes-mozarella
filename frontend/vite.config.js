import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// La demo lleva su propio título e ícono de pestaña (ver src/lib/marca.js)
const paginaDemo = {
  name: 'pagina-demo',
  transformIndexHtml: html => html
    .replace(/<title>.*<\/title>/, '<title>Banquetes Demo</title>')
    .replace(/<link rel="icon".*\/>/, '<link rel="icon" type="image/png" sizes="192x192" href="/icono.png" />'),
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const esDemo = loadEnv(mode, import.meta.dirname).VITE_MODO_DEMO === 'true'
  return {
    plugins: [react(), esDemo && paginaDemo],
    publicDir: esDemo ? 'src/demo/public' : 'public',
  }
})
