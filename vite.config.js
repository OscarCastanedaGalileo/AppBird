import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/xeno': {
        target: 'https://xeno-canto.org/api/3',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/xeno/, '')
      }
    }
  }
})