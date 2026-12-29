import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { ScheduleSource } from '../lib/source'
import type { Area } from '../lib/types'

interface Props {
  area: Area | null
  source: ScheduleSource
  onPick: (a: Area) => void
}

const isCustom = (a: Area) => a.id.startsWith('demo-custom-')
// Hick's and Miller's laws: a short list is quicker to scan and choose from than a long one.
const SHOWN = 8

/** A search box with a suggestion list (ARIA combobox): arrow keys move, Enter picks, Escape closes. */
export function AreaPicker({ area, source, onPick }: Props) {
  const [open, setOpen] = useState(!area)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Area[]>([])
  const [more, setMore] = useState(0)
  const [status, setStatus] = useState<string | null>(null)
  const [active, setActive] = useState(0)
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    if (!open) return
    if (query.trim().length < source.minQuery) {
      setResults([])
      setStatus(`Type at least ${source.minQuery} letters of your suburb`)
      return
    }
    let live = true
    let slow = 0
    // Doherty threshold: the sample list is local, so it answers on every keystroke.
    // Live search waits for a pause in typing, and only says "Searching…" if the answer is slow.
    const t = setTimeout(
      () => {
        slow = window.setTimeout(() => live && setStatus('Searching…'), 300)
        source
          .search(query)
          .then((r) => {
            if (!live) return
            const listed = r.filter((a) => !isCustom(a))
            const shown = [...listed.slice(0, SHOWN), ...r.filter(isCustom)]
            setResults(shown)
            setMore(listed.length - Math.min(listed.length, SHOWN))
            setActive(0)
            setStatus(r.length ? null : 'No areas match. Try a nearby suburb')
          })
          .catch((e: Error) => live && setStatus(e.message))
          .finally(() => clearTimeout(slow))
      },
      source.mode === 'demo' ? 0 : 250,
    )
    return () => {
      live = false
      clearTimeout(t)
      clearTimeout(slow)
    }
  }, [query, open, source])

  // Keep the highlighted option in view while moving with the keyboard.
  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const pick = (a: Area) => {
    onPick(a)
    setOpen(false)
    setQuery('')
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!results.length) return
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((i) => (i + step + results.length) % results.length)
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault()
      pick(results[active])
    } else if (e.key === 'Escape' && area) {
      setOpen(false)
      setQuery('')
    }
  }

  if (!open && area) {
    return (
      <div className="area">
        <div>
          <span className="label">Area</span>
          <strong>{area.name}</strong>
          <span className="muted">{area.region}</span>
        </div>
        <button type="button" className="ghost" onClick={() => setOpen(true)}>
          Change area
        </button>
      </div>
    )
  }

  const optId = (i: number) => `${listId}-${i}`
  const hint =
    status ??
    (!query && source.mode === 'demo'
      ? 'Popular inner-city areas. Type to search all of Joburg'
      : more
        ? `${more} more match${more > 1 ? 'es' : ''}. Keep typing to narrow it down`
        : null)

  return (
    <div className="area open">
      <label className="label" htmlFor="area-search">
        Find your area
      </label>
      <div className="area-row">
        <div className="combo">
          <svg className="combo-icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            id="area-search"
            type="search"
            role="combobox"
            autoFocus
            autoComplete="off"
            spellCheck={false}
            placeholder={source.mode === 'demo' ? 'Any Joburg suburb or township' : 'Suburb or township'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKey}
            aria-expanded={results.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={results.length ? optId(active) : undefined}
          />
          {(results.length > 0 || hint) && (
            <div className="combo-pop">
              {hint && (
                <p className="combo-hint" role="status">
                  {hint}
                </p>
              )}
              <ul id={listId} ref={listRef} role="listbox" aria-label="Areas" className="combo-list">
                {results.map((r, i) => (
                  <li
                    key={r.id}
                    id={optId(i)}
                    role="option"
                    aria-selected={i === active}
                    className={isCustom(r) ? 'custom' : undefined}
                    onMouseEnter={() => setActive(i)}
                    // mousedown, not click, so the input keeps focus.
                    onMouseDown={(e) => {
                      e.preventDefault()
                      pick(r)
                    }}
                  >
                    {isCustom(r) ? (
                      <>
                        <strong>Use “{r.name}”</strong>
                        <span>Not in the list, so it gets a sample schedule</span>
                      </>
                    ) : (
                      <>
                        <strong>{r.name}</strong>
                        <span>{r.region}</span>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {area && (
          <button
            type="button"
            className="ghost"
            onClick={() => {
              setOpen(false)
              setQuery('')
            }}
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  )
}
