import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

/** True when the person has asked their system for less motion. */
export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Quick start, long soft landing: the feel of iOS transitions.
const easeOut = (t: number) => 1 - (1 - t) ** 4

/**
 * Animates a list of numbers towards `target` whenever it changes.
 * An interrupted tween continues from wherever it had got to, so nothing jumps.
 * `initial` sets where the first tween starts from (for a count-up on load).
 */
export function useTween(target: number[], ms = 650, initial?: number[]): number[] {
  const start = initial && initial.length === target.length ? initial : target
  const [value, setValue] = useState(start)
  const current = useRef(start)
  const key = target.join(',')

  useEffect(() => {
    const from = current.current
    if (reducedMotion() || from.length !== target.length) {
      current.current = target
      setValue(target)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms)
      const e = easeOut(k)
      const v = target.map((x, i) => from[i] + (x - from[i]) * e)
      current.current = v
      setValue(v)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
    // `key` stands in for the array's contents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ms])

  return value
}

/**
 * Places a sliding pill behind the active button of a group, like an iOS segmented control.
 * The group's CSS draws the pill from the --ix, --iy, --iw and --ih variables set here.
 * Pass `watch` when the buttons can appear or change without `active` changing.
 */
export function useIndicator<T extends HTMLElement>(active: number, watch?: unknown) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const place = () => {
      const b = el.querySelectorAll<HTMLElement>(':scope > button')[active]
      el.style.setProperty('--iw', b ? `${b.offsetWidth}px` : '0px')
      if (!b) return
      el.style.setProperty('--ix', `${b.offsetLeft}px`)
      el.style.setProperty('--iy', `${b.offsetTop}px`)
      el.style.setProperty('--ih', `${b.offsetHeight}px`)
    }
    place()
    // Only animate after the first placement, so the pill doesn't fly in from the corner.
    const raf = requestAnimationFrame(() => el.setAttribute('data-ready', ''))
    const observer = new ResizeObserver(place)
    observer.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
    }
  }, [active, watch])
  return ref
}

/**
 * Places a block on a full-width bar using transform and clip-path only,
 * so a change of day or stage slides it without relayout.
 */
export function span(start: number, end: number, round = 0): CSSProperties {
  const w = ((end - start) / 1440) * 100
  const r = round ? ` round ${round}px` : ''
  // --w lets a label inside stop at the visible edge.
  return { transform: `translateX(${(start / 1440) * 100}%)`, clipPath: `inset(0 ${(100 - w).toFixed(3)}% 0 0${r})`, '--w': `${w.toFixed(3)}%` } as CSSProperties
}
