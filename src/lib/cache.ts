/** A small localStorage cache with expiry. Storage can be missing or full, so every call is guarded. */
export function cached<T>(key: string, ttlMin: number, load: () => Promise<T>): Promise<T> {
  const k = `powerwindow.cache.${key}`
  try {
    const hit = JSON.parse(localStorage.getItem(k) ?? 'null') as { at: number; value: T } | null
    if (hit && Date.now() - hit.at < ttlMin * 60_000) return Promise.resolve(hit.value)
  } catch {
    // Unreadable entry: load it fresh.
  }
  return load().then((value) => {
    try {
      localStorage.setItem(k, JSON.stringify({ at: Date.now(), value }))
    } catch {
      // Storage unavailable: carry on without caching.
    }
    return value
  })
}
