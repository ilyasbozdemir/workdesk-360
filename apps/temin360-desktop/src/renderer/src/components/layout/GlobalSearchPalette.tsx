import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Building2, FileText, Package, Search, User, X } from 'lucide-react'
import { useEntitySearch } from '../../hooks/useEntitySearch'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { APP_ROUTES } from '../../constants/routeConstants'
import type { SearchEntityType, SearchResultItemDto } from '../../../../shared/types/search'

type FlatResult = SearchResultItemDto & { entityLabel: string }

const ENTITY_META: Record<SearchEntityType, { label: string; icon: React.ElementType }> = {
  dosya: { label: 'Dosya', icon: FileText },
  firma: { label: 'Firma', icon: Building2 },
  malzeme: { label: 'Malzeme', icon: Package },
  personel: { label: 'Personel', icon: User }
}

/**
 * Ctrl+K Global Search paleti.
 * Mevcut `useEntitySearch` hook'u ve `search:query` IPC sözleşmesini kullanır;
 * doğrudan SQL çalıştırmaz. Ctrl+F (FindInPage) bu bileşenden bağımsızdır.
 */
export function GlobalSearchPalette(): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const setActiveDosyaId = useWorkspaceStore((s) => s.setActiveDosyaId)

  // Her entity için mevcut hook'u kullan (sabit sıra, koşulsuz çağrı).
  const dosya = useEntitySearch({ entity: 'dosya', initialQuery: '' })
  const firma = useEntitySearch({ entity: 'firma', initialQuery: '' })
  const malzeme = useEntitySearch({ entity: 'malzeme', initialQuery: '' })
  const personel = useEntitySearch({ entity: 'personel', initialQuery: '' })

  // Tek bir arama kutusundan tüm hook'lara aynı debounce'lu sorguyu ver
  useEffect(() => {
    dosya.setQuery(query)
    firma.setQuery(query)
    malzeme.setQuery(query)
    personel.setQuery(query)
  }, [query])

  const isLoading = dosya.isLoading || firma.isLoading || malzeme.isLoading || personel.isLoading

  const grouped = useMemo(() => {
    const map: Record<SearchEntityType, FlatResult[]> = {
      dosya: [], firma: [], malzeme: [], personel: []
    }
    if (!query.trim()) return map
    const add = (entity: SearchEntityType, items: SearchResultItemDto[]) => {
      map[entity] = items.map((it) => ({ ...it, entityLabel: ENTITY_META[entity].label }))
    }
    add('dosya', dosya.results)
    add('firma', firma.results)
    add('malzeme', malzeme.results)
    add('personel', personel.results)
    return map
  }, [query, dosya.results, firma.results, malzeme.results, personel.results])

  const flat = useMemo(
    () => [...grouped.dosya, ...grouped.firma, ...grouped.malzeme, ...grouped.personel],
    [grouped]
  )

  useEffect(() => { setActiveIndex(0) }, [query])

  // Ctrl+K aç/kapat, Escape kapat (FindInPage'in Ctrl+F'inden bağımsız)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const modifier = e.ctrlKey || e.metaKey
      if (modifier && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((prev) => !prev)
      } else if (e.key === 'Escape' && open) {
        e.preventDefault()
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open])

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 30)
    else setQuery('')
  }, [open])

  const openResult = (r: FlatResult): void => {
    switch (r.entity) {
      case 'dosya':
        setActiveDosyaId(r.id)
        navigate({ to: APP_ROUTES.DOSYA_DETAY })
        break
      case 'firma':
        navigate({ to: APP_ROUTES.FIRMALAR })
        break
      case 'malzeme':
        navigate({ to: APP_ROUTES.MALZEMELER })
        break
      case 'personel':
        navigate({ to: APP_ROUTES.PERSONEL })
        break
    }
    setOpen(false)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(i + 1, flat.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && flat[activeIndex]) {
      e.preventDefault()
      openResult(flat[activeIndex])
    }
  }

  if (!open) return null

  let runningIndex = -1

  return (
    <div className="fixed inset-0 z-[400] bg-slate-950/40 backdrop-blur-[2px]"
      onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false) }}>
      <div className="mx-auto mt-16 w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-700">
          <Search className="h-5 w-5 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Dosya, firma, malzeme veya personel ara..."
            className="flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100"
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          />
          {isLoading && <span className="text-[10px] text-slate-400">arıyor...</span>}
          <button type="button" onClick={() => setOpen(false)} title="Kapat (Esc)"
            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {!query.trim() ? (
            <p className="px-3 py-6 text-center text-xs text-slate-400">
              Aramak için yazmaya başlayın. sonuçlar dosya / firma / malzeme / personel olarak gruplanır.
            </p>
          ) : flat.length === 0 && !isLoading ? (
            <p className="px-3 py-6 text-center text-xs text-slate-400">
              “{query}” için eşleşen kayıt bulunamadı.
            </p>
          ) : (
            (Object.keys(grouped) as SearchEntityType[]).map((entity) => {
              const items = grouped[entity]
              if (items.length === 0) return null
              const Icon = ENTITY_META[entity].icon
              return (
                <div key={entity} className="mb-1">
                  <div className="flex items-center gap-1.5 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Icon className="h-3 w-3" /> {ENTITY_META[entity].label} ({items.length})
                  </div>
                  {items.map((item) => {
                    runningIndex += 1
                    const idx = runningIndex
                    return (
                      <button key={`${item.entity}-${item.id}`} type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => openResult(item)}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs ${
                          idx === activeIndex ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-200' : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}>
                        <span className="min-w-0 truncate font-semibold">{item.title}</span>
                        <span className="shrink-0 font-mono text-[10px] text-slate-400">{item.code || item.subtitle || ''}</span>
                      </button>
                    )
                  })}
                </div>
              )
            })
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-slate-100 px-4 py-2 text-[10px] text-slate-400 dark:border-slate-800">
          <span>↑↓ gezin</span><span>Enter aç</span><span>Esc kapat</span>
        </div>
      </div>
    </div>
  )
}
