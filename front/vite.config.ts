import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// En local : back sur 8080. Dans Docker : API_URL=http://backend:8000.
const apiUrl = process.env.API_URL ?? 'http://localhost:8080'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': apiUrl,
      '/about.json': apiUrl,
    },
  },
})
