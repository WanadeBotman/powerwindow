import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

declare global {
  interface Window {
    /** The tab icon's loading animation, set up inline in index.html. */
    pwIcon?: { start(): void; stop(): void }
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

/**
 * Hides the loading screen once the app has drawn its first frame. It stays up for at least
 * one cycle of the logo (about a second from the start of the visit), so it never flashes.
 * The page's entrance animation waits for it and plays as the screen fades away.
 */
function hideSplash() {
  const splash = document.getElementById('splash')
  if (!splash) return
  const wait = Math.max(0, 1000 - performance.now())
  setTimeout(() => {
    splash.classList.add('out')
    window.pwIcon?.stop()
    document.documentElement.classList.remove('loading')
    setTimeout(() => splash.remove(), 500)
  }, wait)
}
requestAnimationFrame(() => requestAnimationFrame(hideSplash))
