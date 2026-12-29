import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Building2, Check, ChevronDown, Search, User, UserPlus, X } from 'lucide-react'

export interface PersonelOption {
  id: number
  ad_soyad: string
  unvan?: string | null
  birim?: string | null
  birim_id?: number | string | null
}

interface PersonelComboboxProps {
  personeller: PersonelOption[]
  selectedId: number | null
  onChange: (personelId: number | null) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  compact?: boolean
}

interface DropdownCoords {
  left: number
  width: number
  top?: number
  bottom?: number
}

export function PersonelCombobox({
  personeller,
  selectedId,
  onChange,
  placeholder = 'Personel Seçiniz...',
  disabled = false,
  className = '',
  compact = false
}: PersonelComboboxProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedBirimFilter, setSelectedBirimFilter] = useState<string>('ALL')
  const [coords, setCoords] = useState<DropdownCoords | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const selectedPerson = useMemo(() => {
    return personeller.find((p) => p.id === selectedId) || null
  }, [personeller, selectedId])

  const distinctUnits = useMemo(() => {
    const unitSet = new Set<string>()
    for (const p of personeller) {
      const b = (p.birim || '').trim()
      if (b) unitSet.add(b)
    }
    return Array.from(unitSet).sort((a, b) => a.localeCompare(b, 'tr-TR'))
  }, [personeller])

  const cleanUnvan = (unvan?: string | null) => {
    if (!unvan) return ''
    return unvan.replace(/^\(+|\)+$/g, '').trim()
  }

  const filteredList = useMemo(() => {
    let base = personeller
    if (selectedBirimFilter !== 'ALL') {
      base = base.filter(
        (p) => (p.birim || '').trim().toLowerCase() === selectedBirimFilter.toLowerCase()
      )
    }
    if (!searchTerm.trim()) return base
    const query = searchTerm.toLowerCase().trim()
    return base.filter((p) => {
      const name = (p.ad_soyad || '').toLowerCase()
      const title = (p.unvan || '').toLowerCase()
      const unit = (p.birim || '').toLowerCase()
      return name.includes(query) || title.includes(query) || unit.includes(query)
    })
  }, [personeller, searchTerm, selectedBirimFilter])

  const updatePosition = (): void => {
    const el = containerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const openUpward = spaceBelow < 300 && rect.top > spaceBelow
    if (openUpward) {
      setCoords({
        left: rect.left,
        width: rect.width,
        bottom: window.innerHeight - rect.top + 4
      })
    } else {
      setCoords({
        left: rect.left,
        width: rect.width,
        top: rect.bottom + 4
      })
    }
  }

  useEffect(() => {
    if (!isOpen) return
    updatePosition()
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus()
    }, 30)

    const handleScrollOrResize = (): void => updatePosition()
    window.addEventListener('resize', handleScrollOrResize)
    window.addEventListener('scroll', handleScrollOrResize, true)

    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('resize', handleScrollOrResize)
      window.removeEventListener('scroll', handleScrollOrResize, true)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const handleMouseDown = (e: MouseEvent): void => {
      const target = e.target as Node
      if (containerRef.current?.contains(target)) return
      if (dropdownRef.current?.contains(target)) return
      setIsOpen(false)
      setSearchTerm('')
    }
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setIsOpen(false)
        setSearchTerm('')
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  return (
    <div
      ref={containerRef}
      className={`relative w-full ${isOpen ? 'z-50' : 'z-auto'} ${className}`}
    >
      {/* Trigger Button */}
      <div
        onClick={() => {
          if (!disabled) {
            if (!isOpen) {
              updatePosition()
            }
            setIsOpen(!isOpen)
            setSearchTerm('')
          }
        }}
        className={`flex items-center justify-between ${compact ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-xs'} bg-white dark:bg-slate-800/95 border rounded-lg font-medium cursor-pointer transition-all ${
          disabled
            ? 'opacity-50 cursor-not-allowed bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800'
            : isOpen
              ? 'border-blue-500 ring-2 ring-blue-500/20 shadow-xs'
              : selectedPerson
                ? 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-800 dark:text-slate-100'
                : 'border-dashed border-slate-300 dark:border-slate-700 text-slate-400 hover:border-blue-400 dark:hover:border-blue-500'
        }`}
      >
        <div className="flex items-center gap-2 truncate flex-1 min-w-0 pr-1">
          {selectedPerson ? (
            <>
              <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 flex items-center justify-center text-[10px] font-bold shrink-0">
                {selectedPerson.ad_soyad ? (
                  selectedPerson.ad_soyad.substring(0, 2).toLocaleUpperCase('tr-TR')
                ) : (
                  <User className="w-3 h-3" />
                )}
              </div>
              <div className="truncate flex items-center gap-1.5">
                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {selectedPerson.ad_soyad}
                </span>
                {selectedPerson.unvan && (
                  <span className="text-slate-400 dark:text-slate-400 text-[11px] truncate">
                    ({cleanUnvan(selectedPerson.unvan)})
                  </span>
                )}
              </div>
            </>
          ) : (
            <span className="flex items-center gap-1.5 text-slate-400 italic text-[11px]">
              <UserPlus className="w-3.5 h-3.5" />
              {placeholder}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 ml-1">
          {selectedPerson && !disabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onChange(null)
              }}
              title="Seçimi Kaldır"
              className="p-0.5 text-slate-400 hover:text-rose-500 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-blue-500' : ''
            }`}
          />
        </div>
      </div>

      {/* Portal Dropdown Menu — tablo/kart overflow sınırları tarafından kırpılmaz */}
      {isOpen &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: 'fixed',
              left: coords.left,
              width: Math.max(coords.width, 280),
              ...(coords.top !== undefined ? { top: coords.top } : {}),
              ...(coords.bottom !== undefined ? { bottom: coords.bottom } : {})
            }}
            className="z-[9999] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-1.5 max-h-72 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100"
          >
            {/* Birim Filtresi ve Arama Input */}
            {distinctUnits.length > 0 && (
              <div className="flex items-center gap-1.5 mb-1.5 px-1">
                <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  data-testid="personel-combobox-birim-filter"
                  value={selectedBirimFilter}
                  onChange={(e) => setSelectedBirimFilter(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full px-2 py-1 text-[11px] font-semibold bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg outline-none focus:border-blue-500 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <option value="ALL">Tüm Birimler ({personeller.length})</option>
                  {distinctUnits.map((unitName) => (
                    <option key={unitName} value={unitName}>
                      {unitName}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="relative mb-1.5">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="İsim, unvan veya birim ile ara..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
            </div>

            {/* Personel Listesi */}
            <div className="overflow-y-auto max-h-48 custom-scrollbar space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onChange(null)
                  setIsOpen(false)
                  setSearchTerm('')
                }}
                className="w-full text-left px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors flex items-center justify-between font-medium cursor-pointer"
              >
                <span>-- Boş Bırak / Seçimi Kaldır --</span>
                <X className="w-3 h-3" />
              </button>

              {filteredList.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400">
                  Eşleşen personel bulunamadı
                </div>
              ) : (
                filteredList.map((p) => {
                  const isSelected = p.id === selectedId
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onChange(p.id)
                        setIsOpen(false)
                        setSearchTerm('')
                      }}
                      className={`w-full text-left px-2.5 py-1.5 text-xs rounded-lg transition-colors flex items-center justify-between cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-bold'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 pr-2">
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                            isSelected
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {p.ad_soyad ? (
                            p.ad_soyad.substring(0, 2).toLocaleUpperCase('tr-TR')
                          ) : (
                            <User className="w-3 h-3" />
                          )}
                        </div>
                        <div className="truncate">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {p.ad_soyad}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {cleanUnvan(p.unvan)}
                            {p.birim ? `${p.unvan ? ' • ' : ''}${p.birim}` : ''}
                          </div>
                        </div>
                      </div>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                      )}
                    </button>
                  )
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
