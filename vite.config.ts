import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' lets the build run from any sub-path, e.g. https://<user>.github.io/powerwindow/
export default defineConfig({
  base: './',
  plugins: [react()],
})
