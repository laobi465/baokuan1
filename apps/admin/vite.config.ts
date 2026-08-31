import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': resolve(__dirname, 'src') } },
  server: { port: 3001, proxy: { '/api': 'http://localhost:4000' } },
  build: { outDir: 'dist' },
})
