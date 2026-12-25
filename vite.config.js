import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const backend = process.env.BACKEND_URL || 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react()],
  server: {
    // Same origin in development too, so the session and CSRF cookies just work.
    proxy: { '/api': backend, '/media': backend, '/admin': backend, '/static': backend, '^/r/': backend },
  },
})
