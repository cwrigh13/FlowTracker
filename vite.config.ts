import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The production build is served from https://cwrigh13.github.io/FlowTracker/
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/FlowTracker/' : '/',
  plugins: [react()],
  server: {
    port: 3000,
    open: true
  },
  build: {
    outDir: 'dist',
    sourcemap: true
  }
}))
