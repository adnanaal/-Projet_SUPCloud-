import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Backend de développement : le site appelle /api et /auth sur sa propre adresse, Vite les transmet
const backend = process.env.BACKEND_URL || 'http://localhost:3000'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Écoute aussi sur le réseau local : le site est joignable depuis un autre appareil (http://<IP du PC>:5173)
    host: true,
    proxy: {
      '/api': backend,
      '/auth': backend,
    },
  },
})
