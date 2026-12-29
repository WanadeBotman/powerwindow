import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' lets the build run from any path, at a domain root or in a sub-folder
export default defineConfig({
  base: './',
  plugins: [react()],
})
