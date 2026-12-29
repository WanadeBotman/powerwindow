import type { CSSProperties } from 'react'
import { reducedMotion } from '../lib/motion'
import { DAY, fmt } from '../lib/time'
import type { Slot } from '../lib/types'

interface Props {
  mode: 'demo' | 'live'
  canSignIn: boolean
  dataSource?: string
  /** The outages of the day on screen. They go dark across the wordmark, like the day bar. */
  outages: Slot[] | null
  dayName: string | null
  sections: boolean
}

const EMAIL = 'botmanwanade11@gmail.com'
const GITHUB = 'https://github.com/WanadeBotman'
const REPO = 'https://github.com/WanadeBotman/powerwindow'

/** The wordmark's fill: yellow while the power is on, nearly black while it is off. */
function dayFill(outages: Slot[]): string {
  const on = '#ffd60a'
  const off = 'rgb(255 255 255 / 0.12)'
  const stops: string[] = []
  for (const o of outages) {
    const a = ((o.start / DAY) * 100).toFixed(2)
    const b = ((o.end / DAY) * 100).toFixed(2)
    stops.push(`${on} ${a}%`, `${off} ${a}%`, `${off} ${b}%`, `${on} ${b}%`)
  }
  return `linear-gradient(90deg, ${on} 0%, ${stops.join(', ')}${stops.length ? ', ' : ''}${on} 100%)`
}

export function Footer({ mode, canSignIn, dataSource, outages, dayName, sections }: Props) {
  const toTop = () => window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' })
  const off = outages?.length ? outages.map((o) => `${fmt(o.start)}–${fmt(o.end)}`).join(', ') : null

  return (
    <footer className="foot">
      <div className="foot-card">
        <div className="foot-grid">
          <div className="foot-brand">
            <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true">
              <rect width="64" height="64" rx="14" fill="#2c2c2e" />
              <path
                fill="#ffd60a"
                d="M12 19a7 7 0 0 1 7-7h26a7 7 0 0 1 7 7v7a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2zM12 34a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2h-9a7 7 0 0 1-7-7z"
              />
              <path fill="#48484a" d="M34 34a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v11a7 7 0 0 1-7 7h-9a2 2 0 0 1-2-2z" />
            </svg>
            <p>Know when the power goes off, whether your battery lasts, and when to run the rest</p>
          </div>

          {sections && (
            <nav className="foot-col" aria-label="On this page">
              <h2>Planner</h2>
              <a href="#today">Today's plan</a>
              <a href="#setup">Battery and appliances</a>
              <a href="#week">The week ahead</a>
            </nav>
          )}

          <div className="foot-col">
            <h2>Schedule data</h2>
            {mode === 'demo' ? (
              <p>
                A generated sample schedule, not an official Eskom or municipal one.
                {canSignIn ? ' Sign in for live schedules from EskomSePush.' : ''}
              </p>
            ) : (
              <p>
                From <a href="https://esp.info">EskomSePush</a>
                {dataSource ? ` (${dataSource})` : ''}. Always confirm with your municipality.
              </p>
            )}
          </div>

          <div className="foot-col">
            <h2>Contact</h2>
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            <div className="foot-icons">
              <a className="foot-icon" href={GITHUB} aria-label="Wanade Botman on GitHub">
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"
                  />
                </svg>
              </a>
              <a className="foot-icon" href={`mailto:${EMAIL}`} aria-label={`Email ${EMAIL}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <path d="m3.5 6.5 8.5 6.5 8.5-6.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        <div className="foot-bar">
          <span>© {new Date().getFullYear()} Wanade Botman</span>
          <a href={REPO}>Open source on GitHub</a>
          <span>Times in South African time</span>
          <button type="button" className="foot-top" onClick={toTop}>
            Back to top
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 13V3m-4 4 4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        {off && dayName && (
          <p className="foot-caption" aria-hidden="true">
            The dark letters are {dayName.toLowerCase() === 'today' ? "today's" : `${dayName}'s`} outages · {off}
          </p>
        )}
        {/* The wordmark doubles as the day bar: the letters go dark where the power is off. */}
        <div className="foot-word" style={{ '--fill': dayFill(outages ?? []) } as CSSProperties}>
          <span aria-hidden="true">
            <b>Power</b>Window
          </span>
          {off && dayName && <span className="sr-only">Power off {dayName}: {off}</span>}
        </div>
      </div>
    </footer>
  )
}
