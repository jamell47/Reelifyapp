import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    // HMR host can be set via VITE_HMR_HOST env var when needed (e.g., remote devices). Leave undefined by default
    hmr: {
      host: process.env.VITE_HMR_HOST || undefined
    }
  },
  define: {
    global: 'globalThis',
    'process.env': {}
  },
  optimizeDeps: {
    include: ['simple-peer', 'randombytes']
  }
})
