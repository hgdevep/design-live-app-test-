import { useEffect, useRef, useState } from 'react'

type UseFetchOptions = {
  enabled?: boolean
  cacheKey: string
  /** Optional silent refresh. Does not invalidate data or show loading states. */
  refreshIntervalMs?: number
}

type UseFetchResult<T> = {
  data: T | null
  error: Error | null
  isLoading: boolean
  refetch: () => void
  setData: (data: T | null) => void
}

/**
 * Executes a use case only when the owning screen enables it.
 * The cache key keeps data alive while navigating between screens and
 * invalidates it when the authenticated user changes.
 */
export function useFetch<T>(fetcher: () => Promise<T>, { enabled = true, cacheKey, refreshIntervalMs = 0 }: UseFetchOptions): UseFetchResult<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const fetcherRef = useRef(fetcher)
  useEffect(() => { fetcherRef.current = fetcher }, [fetcher])

  useEffect(() => {
    if (!enabled || loadedKey === cacheKey) return

    let isMounted = true
    setError(null)
    const load = fetcherRef.current
    void Promise.resolve().then(load)
      .then((result) => {
        if (!isMounted) return
        setData(result)
        setLoadedKey(cacheKey)
      })
      .catch((fetchError: unknown) => {
        if (!isMounted) return
        setData(null)
        setError(fetchError instanceof Error ? fetchError : new Error('No se pudieron cargar los datos'))
        setLoadedKey(cacheKey)
      })

    return () => {
      isMounted = false
    }
  }, [cacheKey, enabled, loadedKey])

  useEffect(() => {
    if (!enabled || loadedKey !== cacheKey || !Number.isFinite(refreshIntervalMs) || refreshIntervalMs <= 0) return
    let active = true
    let pending = false
    const refresh = async () => {
      if (!active || pending || document.visibilityState === 'hidden') return
      pending = true
      try {
        const result = await fetcherRef.current()
        if (active) { setData(result); setError(null) }
      } catch {
        // Keep the last successful snapshot (including an empty list).
        // An initial-load error remains visible until a request succeeds.
      } finally { pending = false }
    }
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh() }
    const timer = window.setInterval(() => { void refresh() }, refreshIntervalMs)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [cacheKey, enabled, loadedKey, refreshIntervalMs])

  const updateData = (value: T | null) => {
    setData(value)
    setError(null)
    setLoadedKey(cacheKey)
  }

  return {
    // Do not expose a previous design/business while the key is changing or
    // being refreshed. Disabled requests must not keep a screen loading.
    data: loadedKey === cacheKey ? data : null,
    error: loadedKey === cacheKey ? error : null,
    isLoading: enabled && loadedKey !== cacheKey,
    refetch: () => {
      setLoadedKey(null)
    },
    setData: updateData,
  }
}
