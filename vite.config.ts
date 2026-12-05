import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { veloraApi } from './server/vite-api.ts'

export default defineConfig({
  plugins: [react(), veloraApi()],
  base: './',
  build: { target: 'es2022', cssCodeSplit: true },
  // Reachable from the Android emulator (10.0.2.2) and phones on the same network while testing.
  server: { host: true },
})
