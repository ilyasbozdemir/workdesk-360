import { useEffect, useState } from 'react'
import type {
  SearchEntityType,
  SearchResponseDto,
  SearchResultItemDto
} from '../../../shared/types/search'

export interface UseEntitySearchOptions {
  entity: SearchEntityType
  initialQuery?: string
  debounceMs?: number
  limit?: number
  activeOnly?: boolean
  enabled?: boolean
}

export interface UseEntitySearchResult {
  query: string
  setQuery: (next: string) => void
  results: SearchResultItemDto[]
  total: number
  isLoading: boolean
  error: string | null
}

/**
 * Ortak arama ViewModel hook'u (#105).
 * SQLite veya repository'ye doğrudan erişmez; yalnızca preload/IPC DTO sözleşmesini kullanır.
 */
export function useEntitySearch({
  entity,
  initialQuery = '',
  debounceMs = 200,
  limit = 50,
  activeOnly = true,
  enabled = true
}: UseEntitySearchOptions): UseEntitySearchResult {
  const [query, setQuery] = useState(initialQuery)
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery)
  const [results, setResults] = useState<SearchResultItemDto[]>([])
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query)
    }, debounceMs)
    return () => clearTimeout(timer)
  }, [query, debounceMs])

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    setIsLoading(true)
    setError(null)

    window.electron.ipcRenderer
      .invoke('search:query', {
        entity,
        query: debouncedQuery,
        limit,
        activeOnly
      })
      .then((res: SearchResponseDto) => {
        if (cancelled) return
        if (res?.success) {
          setResults(res.items || [])
          setTotal(res.total ?? res.items?.length ?? 0)
        } else {
          setResults([])
          setTotal(0)
          setError(res?.error || 'Arama gerçekleştirilemedi.')
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setResults([])
        setTotal(0)
        setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [entity, debouncedQuery, limit, activeOnly, enabled])

  return {
    query,
    setQuery,
    results,
    total,
    isLoading,
    error
  }
}
