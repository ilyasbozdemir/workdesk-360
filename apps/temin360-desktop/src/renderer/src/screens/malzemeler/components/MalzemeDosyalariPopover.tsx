import React, { useCallback, useMemo, useState } from 'react'
import { formatMoney } from '@renderer/utils/formatters'
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  FolderOpen,
  Layers,
  Package,
  Search,
  TrendingUp,
  Trophy,
  X
} from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '../../../components/ui/Popover'
import { useNavigate } from '@tanstack/react-router'
import { useWorkspaceStore } from '../../../store/workspaceStore'
import { useQuery } from '@tanstack/react-query'
import { cn } from '../../../utils/cn'
import { APP_ROUTES } from '../../../constants/routeConstants'

export interface MalzemeDosyalariPopoverProps {
  malzeme: {
    id?: number
    kalem_adi?: string | null
    malzeme_adi?: string | null
    tasinir_kodu?: string | null
    poz_no?: string | null
    barkod_id?: string | null
    tipi?: string | null
    birim?: string | null
  }
  currentDosyaId?: number | null
  trigger?: React.ReactNode
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'right' | 'bottom' | 'left'
}

export interface KalemDosyaUsage {
  dosya_id: number
  temin_no?: string
  konu?: string
  harcama_birimi?: string
  birim_adi?: string
  temin_tarihi?: string
  dosya_acilis_tarihi?: string
  tur?: string
  status?: string
  ihale_sekli?: string
  kazanan_firma_id?: number
  kazanan_firma_unvan?: string
  temin_kalem_id?: number
  dosya_kalem_adi?: string
  miktar?: number
  birim?: string
  kdv_orani?: number
  aciklama?: string
  birim_fiyat?: number
}

export interface DossierCompanionItem {
  dosya_id: number
  temin_kalem_id: number
  kalem_adi: string
  aciklama?: string | null
  miktar?: number | null
  birim?: string | null
  tasinir_kodu?: string | null
  poz_no?: string | null
  tipi?: string | null
  birim_fiyat?: number | null
}

interface CoOccurringSummary {
  key: string
  kalem_adi: string
  birim: string
  tasinir_kodu?: string | null
  poz_no?: string | null
  count: number
  avgPrice: number
  dosyalar: Array<{ dosya_id: number; temin_no: string; konu: string }>
}

const normalizeKey = (val?: string | null): string =>
  (val || '').toLocaleLowerCase('tr-TR').trim().replace(/\s+/g, ' ')

export function MalzemeDosyalariPopover({
  malzeme,
  currentDosyaId = null,
  trigger,
  align = 'end',
  side = 'bottom'
}: MalzemeDosyalariPopoverProps): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'dosyalar' | 'birlikte' | 'istatistik'>('dosyalar')
  const [searchFilter, setSearchFilter] = useState('')
  const [expandedDosyaIds, setExpandedDosyaIds] = useState<Set<number>>(new Set())

  const { setActiveDosyaId } = useWorkspaceStore()
  const navigate = useNavigate()

  const kalemAdi = (malzeme.kalem_adi || malzeme.malzeme_adi || '').trim()
  const tasinirKodu = (malzeme.tasinir_kodu || '').trim()
  const pozNo = (malzeme.poz_no || '').trim()
  const normalizedTargetName = normalizeKey(kalemAdi)

  // 1. Malzemenin geçtiği tüm Doğrudan Temin Dosyalarını çek
  const { data: dosyalar = [], isLoading } = useQuery<KalemDosyaUsage[]>({
    queryKey: ['malzeme_dosya_kullanimlari', kalemAdi, tasinirKodu, pozNo],
    queryFn: async () => {
      if (!window.electron || (!kalemAdi && !tasinirKodu && !pozNo)) return []
      try {
        const res = await window.electron.ipcRenderer.invoke(
          'db:query',
          `SELECT 
             d.id as dosya_id,
             d.temin_no,
             d.konu,
             COALESCE(NULLIF(d.harcama_birimi, ''), NULLIF(b.ad, ''), 'Harcama Birimi') as harcama_birimi,
             d.temin_tarihi,
             d.dosya_acilis_tarihi,
             d.tur,
             d.status,
             d.ihale_sekli,
             d.firma_id as kazanan_firma_id,
             tk.id as temin_kalem_id,
             tk.kalem_adi as dosya_kalem_adi,
             tk.miktar,
             tk.birim,
             tk.kdv_orani,
             tk.aciklama,
             COALESCE(NULLIF(f.unvan, ''), NULLIF(df.unvan, '')) as kazanan_firma_unvan,
             (
               SELECT tkt.birim_fiyat 
               FROM DATA_TeminKalemTeklif tkt
               WHERE tkt.temin_kalem_id = tk.id AND tkt.birim_fiyat > 0
               ORDER BY tkt.birim_fiyat ASC
               LIMIT 1
             ) as birim_fiyat
           FROM DATA_TeminKalem tk
           INNER JOIN DATA_TeminDosyasi d ON (tk.temin_dosya_id = d.id OR tk.dosya_id = d.id)
           LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
           LEFT JOIN TANIM_Firma f ON d.firma_id = f.id
           LEFT JOIN DATA_TeminFirma df ON (df.temin_dosya_id = d.id AND (df.firma_id = d.firma_id OR df.id = d.firma_id))
           WHERE (
             (NULLIF(?, '') IS NOT NULL AND LOWER(TRIM(tk.kalem_adi)) = LOWER(TRIM(?)))
             OR (NULLIF(?, '') IS NOT NULL AND tk.tasinir_kodu = ?)
             OR (NULLIF(?, '') IS NOT NULL AND tk.poz_no = ?)
           )
           ORDER BY COALESCE(d.temin_tarihi, d.dosya_acilis_tarihi, d.created_at) DESC`,
          [kalemAdi, kalemAdi, tasinirKodu, tasinirKodu, pozNo, pozNo]
        )

        if (res?.success && Array.isArray(res.data)) {
          const seen = new Set<number>()
          return res.data.filter((item: KalemDosyaUsage) => {
            if (seen.has(item.dosya_id)) return false
            seen.add(item.dosya_id)
            return true
          })
        }
        return []
      } catch (err) {
        console.error('Malzeme dosyaları sorgu hatası:', err)
        return []
      }
    },
    enabled: open && Boolean(kalemAdi || tasinirKodu || pozNo),
    staleTime: 30000
  })

  const dosyaIds = useMemo(() => dosyalar.map((d) => d.dosya_id), [dosyalar])
  const dosyaIdsKey = dosyaIds.join(',')

  // 2. Eşleşen tüm dosyalardaki bütün kalemleri (birlikte alınan kalemler) tek sorguda çek
  const { data: allDossierItems = [], isLoading: isLoadingCompanions } = useQuery<
    DossierCompanionItem[]
  >({
    queryKey: ['malzeme_dosya_birlikte_kalemler', dosyaIdsKey],
    queryFn: async () => {
      if (!window.electron || dosyaIds.length === 0) return []
      try {
        const placeholders = dosyaIds.map(() => '?').join(', ')
        const res = await window.electron.ipcRenderer.invoke(
          'db:query',
          `SELECT
             COALESCE(tk.temin_dosya_id, tk.dosya_id) as dosya_id,
             tk.id as temin_kalem_id,
             tk.kalem_adi,
             tk.aciklama,
             tk.miktar,
             tk.birim,
             tk.tasinir_kodu,
             tk.poz_no,
             tk.tipi,
             (
               SELECT tkt.birim_fiyat
               FROM DATA_TeminKalemTeklif tkt
               WHERE tkt.temin_kalem_id = tk.id AND tkt.birim_fiyat > 0
               ORDER BY tkt.birim_fiyat ASC
               LIMIT 1
             ) as birim_fiyat
           FROM DATA_TeminKalem tk
           WHERE COALESCE(tk.temin_dosya_id, tk.dosya_id) IN (${placeholders})
           ORDER BY COALESCE(tk.sira_no, tk.id) ASC`,
          dosyaIds
        )
        if (res?.success && Array.isArray(res.data)) {
          return res.data
        }
        return []
      } catch (err) {
        console.error('Birlikte geçen kalemler sorgu hatası:', err)
        return []
      }
    },
    enabled: open && dosyaIds.length > 0,
    staleTime: 30000
  })

  const isTargetItem = useCallback(
    (item: DossierCompanionItem, matchedKalemId?: number): boolean => {
      if (matchedKalemId && item.temin_kalem_id === matchedKalemId) return true
      if (normalizedTargetName && normalizeKey(item.kalem_adi) === normalizedTargetName) return true
      if (tasinirKodu && item.tasinir_kodu && item.tasinir_kodu.trim() === tasinirKodu) return true
      if (pozNo && item.poz_no && item.poz_no.trim() === pozNo) return true
      return false
    },
    [normalizedTargetName, tasinirKodu, pozNo]
  )

  // Dosya bazlı kalem haritası
  const dosyaKalemMap = useMemo(() => {
    const map = new Map<number, DossierCompanionItem[]>()
    for (const item of allDossierItems) {
      const list = map.get(item.dosya_id) || []
      list.push(item)
      map.set(item.dosya_id, list)
    }
    return map
  }, [allDossierItems])

  // Dosyalar arası birlikte alınma sıklığı özeti
  const coOccurringSummary = useMemo<CoOccurringSummary[]>(() => {
    const dosyaById = new Map<number, KalemDosyaUsage>()
    for (const d of dosyalar) dosyaById.set(d.dosya_id, d)

    const grouped = new Map<
      string,
      {
        kalem_adi: string
        birim: string
        tasinir_kodu?: string | null
        poz_no?: string | null
        dosyaSet: Map<number, { dosya_id: number; temin_no: string; konu: string }>
        prices: number[]
      }
    >()

    for (const item of allDossierItems) {
      const parentDosya = dosyaById.get(item.dosya_id)
      if (!parentDosya) continue
      if (isTargetItem(item, parentDosya.temin_kalem_id)) continue

      const key = normalizeKey(item.kalem_adi)
      if (!key) continue

      let entry = grouped.get(key)
      if (!entry) {
        entry = {
          kalem_adi: item.kalem_adi,
          birim: item.birim || 'Adet',
          tasinir_kodu: item.tasinir_kodu,
          poz_no: item.poz_no,
          dosyaSet: new Map(),
          prices: []
        }
        grouped.set(key, entry)
      }

      if (!entry.dosyaSet.has(parentDosya.dosya_id)) {
        entry.dosyaSet.set(parentDosya.dosya_id, {
          dosya_id: parentDosya.dosya_id,
          temin_no: parentDosya.temin_no || `DT-${parentDosya.dosya_id}`,
          konu: parentDosya.konu || 'Doğrudan Temin Dosyası'
        })
      }

      const price = Number(item.birim_fiyat) || 0
      if (price > 0) entry.prices.push(price)
    }

    return Array.from(grouped.entries())
      .map(([key, g]) => ({
        key,
        kalem_adi: g.kalem_adi,
        birim: g.birim,
        tasinir_kodu: g.tasinir_kodu,
        poz_no: g.poz_no,
        count: g.dosyaSet.size,
        avgPrice: g.prices.length > 0 ? g.prices.reduce((a, b) => a + b, 0) / g.prices.length : 0,
        dosyalar: Array.from(g.dosyaSet.values())
      }))
      .sort((a, b) => b.count - a.count || a.kalem_adi.localeCompare(b.kalem_adi, 'tr-TR'))
  }, [allDossierItems, dosyalar, isTargetItem])

  const handleOpenDosya = (e: React.MouseEvent, dosyaId: number): void => {
    e.stopPropagation()
    setOpen(false)
    setActiveDosyaId(dosyaId)
    navigate({ to: APP_ROUTES.TAKIP })
  }

  const toggleDosyaExpand = (e: React.MouseEvent, dosyaId: number): void => {
    e.stopPropagation()
    setExpandedDosyaIds((prev) => {
      const next = new Set(prev)
      if (next.has(dosyaId)) next.delete(dosyaId)
      else next.add(dosyaId)
      return next
    })
  }

  // İstatistik hesaplamaları
  const totalMiktar = dosyalar.reduce((acc, d) => acc + (Number(d.miktar) || 0), 0)
  const validPrices = dosyalar.map((d) => Number(d.birim_fiyat) || 0).filter((p) => p > 0)
  const avgPrice =
    validPrices.length > 0 ? validPrices.reduce((a, b) => a + b, 0) / validPrices.length : 0
  const minPrice = validPrices.length > 0 ? Math.min(...validPrices) : 0
  const maxPrice = validPrices.length > 0 ? Math.max(...validPrices) : 0
  const lastDosya = dosyalar[0]

  // Arama filtresi (dosya bilgileri + birlikte geçen kalem adları)
  const filteredDosyalar = dosyalar.filter((d) => {
    if (!searchFilter.trim()) return true
    const term = searchFilter.toLocaleLowerCase('tr-TR')
    const companionItems = dosyaKalemMap.get(d.dosya_id) || []
    return (
      (d.temin_no && d.temin_no.toLocaleLowerCase('tr-TR').includes(term)) ||
      (d.konu && d.konu.toLocaleLowerCase('tr-TR').includes(term)) ||
      (d.harcama_birimi && d.harcama_birimi.toLocaleLowerCase('tr-TR').includes(term)) ||
      (d.kazanan_firma_unvan && d.kazanan_firma_unvan.toLocaleLowerCase('tr-TR').includes(term)) ||
      companionItems.some((c) => c.kalem_adi.toLocaleLowerCase('tr-TR').includes(term))
    )
  })

  const filteredCoOccurring = coOccurringSummary.filter((c) => {
    if (!searchFilter.trim()) return true
    const term = searchFilter.toLocaleLowerCase('tr-TR')
    return (
      c.kalem_adi.toLocaleLowerCase('tr-TR').includes(term) ||
      (c.tasinir_kodu && c.tasinir_kodu.toLocaleLowerCase('tr-TR').includes(term)) ||
      c.dosyalar.some(
        (d) =>
          d.temin_no.toLocaleLowerCase('tr-TR').includes(term) ||
          d.konu.toLocaleLowerCase('tr-TR').includes(term)
      )
    )
  })

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <div onClick={(e) => e.stopPropagation()} className="inline-flex">
          {trigger || (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-650 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-300 dark:hover:border-blue-800 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-all cursor-pointer shadow-2xs group"
              title="Bu malzemenin kullanıldığı Doğrudan Temin dosyalarını ve birlikte alındığı kalemleri göster"
            >
              <FolderOpen
                size={13}
                className="text-blue-500 group-hover:scale-110 transition-transform"
              />
              <span>Temin Dosyaları</span>
            </button>
          )}
        </div>
      </PopoverTrigger>

      <PopoverContent
        align={align}
        side={side}
        sideOffset={6}
        className="w-[500px] max-w-[95vw] p-0 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-2xl z-[100] overflow-hidden text-slate-800 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-3.5 bg-slate-50 dark:bg-slate-950/90 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-1 flex-wrap">
              <span className="text-[10px] font-mono font-bold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 px-1.5 py-0.5 rounded border border-blue-200 dark:border-blue-800 flex items-center gap-1">
                <Package size={11} />
                <span>Dosya Geçmişi &amp; Birlikte Alınanlar</span>
              </span>
              {tasinirKodu && (
                <span className="text-[10px] font-mono font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-200/50">
                  T: {tasinirKodu}
                </span>
              )}
              {pozNo && (
                <span className="text-[10px] font-mono font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded border border-amber-200/50">
                  Poz: {pozNo}
                </span>
              )}
            </div>
            <h4
              className="text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug"
              title={kalemAdi}
            >
              {kalemAdi || 'İhtiyaç Kalemi'}
            </h4>
          </div>

          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-md hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X size={14} />
          </button>
        </div>

        {/* Tab Butonları */}
        <div className="flex border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 px-3 pt-2 gap-3 text-xs overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('dosyalar')}
            className={cn(
              'pb-2 px-1 font-bold flex items-center gap-1.5 transition-all relative cursor-pointer text-xs whitespace-nowrap',
              activeTab === 'dosyalar'
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
            )}
          >
            <FolderOpen size={13} />
            <span>Dosyalar</span>
            <span
              className={cn(
                'text-[10px] px-1.5 py-0.2 rounded-full font-extrabold',
                dosyalar.length > 0
                  ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              )}
            >
              {dosyalar.length}
            </span>
            {activeTab === 'dosyalar' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 dark:bg-blue-400 rounded-t-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('birlikte')}
            className={cn(
              'pb-2 px-1 font-bold flex items-center gap-1.5 transition-all relative cursor-pointer text-xs whitespace-nowrap',
              activeTab === 'birlikte'
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
            )}
          >
            <Layers size={13} />
            <span>Birlikte Alınanlar</span>
            <span
              className={cn(
                'text-[10px] px-1.5 py-0.2 rounded-full font-extrabold',
                coOccurringSummary.length > 0
                  ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              )}
            >
              {coOccurringSummary.length}
            </span>
            {activeTab === 'birlikte' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 dark:bg-indigo-400 rounded-t-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('istatistik')}
            className={cn(
              'pb-2 px-1 font-bold flex items-center gap-1.5 transition-all relative cursor-pointer text-xs whitespace-nowrap',
              activeTab === 'istatistik'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
            )}
          >
            <TrendingUp size={13} />
            <span>Fiyat Özeti</span>
            {activeTab === 'istatistik' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-t-full" />
            )}
          </button>
        </div>

        {/* Hızlı Arama */}
        {(activeTab === 'dosyalar' || activeTab === 'birlikte') && dosyalar.length > 0 && (
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={
                  activeTab === 'dosyalar'
                    ? 'Dosya no, konu, birim veya birlikte geçen kalem ara...'
                    : 'Birlikte alınan kalem veya dosya ara...'
                }
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full pl-8 pr-3 py-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>
        )}

        {/* İçerik Alanı */}
        <div className="max-h-[380px] overflow-y-auto custom-scrollbar p-3 space-y-2.5">
          {isLoading ? (
            <div className="py-10 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-2">
              <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <span>Doğrudan temin dosyaları ve kalem ilişkileri taranıyor...</span>
            </div>
          ) : activeTab === 'dosyalar' ? (
            dosyalar.length === 0 ? (
              <div className="p-5 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-center">
                <FolderOpen
                  size={28}
                  className="mx-auto text-slate-300 dark:text-slate-600 mb-1.5"
                />
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Bu malzeme henüz hiçbir doğrudan temin dosyasında kullanılmamış.
                </p>
                <p className="text-[10px] text-slate-400 mt-1">
                  Yeni bir satın alma dosyası açtığınızda bu kalemi kütüphaneden seçerek doğrudan
                  ekleyebilirsiniz.
                </p>
              </div>
            ) : filteredDosyalar.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400">
                Aramanızla eşleşen doğrudan temin dosyası bulunamadı.
              </div>
            ) : (
              filteredDosyalar.map((d) => {
                const dossierItems = dosyaKalemMap.get(d.dosya_id) || []
                const companionCount = dossierItems.filter(
                  (it) => !isTargetItem(it, d.temin_kalem_id)
                ).length
                const isExpanded = expandedDosyaIds.has(d.dosya_id)
                const isCurrent = currentDosyaId != null && d.dosya_id === currentDosyaId

                return (
                  <div
                    key={d.dosya_id}
                    className={cn(
                      'p-3 bg-white dark:bg-slate-950/40 border rounded-xl transition-all',
                      isCurrent
                        ? 'border-blue-300 dark:border-blue-700 bg-blue-50/20 dark:bg-blue-950/15'
                        : 'border-slate-200/80 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono font-bold text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800">
                          {d.temin_no || `DT-${d.dosya_id}`}
                        </span>
                        {isCurrent && (
                          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            Aktif Dosya
                          </span>
                        )}
                        {d.tur && (
                          <span className="text-[9px] uppercase font-bold text-slate-500 dark:text-slate-400 px-1 py-0.2 rounded border border-slate-200 dark:border-slate-800">
                            {d.tur}
                          </span>
                        )}
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                          {d.harcama_birimi}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleOpenDosya(e, d.dosya_id)}
                        className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 px-2 py-0.5 rounded-md border border-blue-200/70 dark:border-blue-800/70 flex items-center gap-0.5 cursor-pointer shrink-0 transition-colors"
                        title="Bu doğrudan temin dosyasını aç"
                      >
                        <span>Dosyayı Aç</span>
                        <ChevronRight size={11} />
                      </button>
                    </div>

                    <h5
                      onClick={(e) => toggleDosyaExpand(e, d.dosya_id)}
                      className="text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-2 hover:text-blue-600 dark:hover:text-blue-400 transition-colors mb-2 cursor-pointer"
                    >
                      {d.konu}
                    </h5>

                    <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 dark:bg-slate-900/60 p-2 rounded-lg border border-slate-100 dark:border-slate-800/60">
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          Talep Edilen Miktar
                        </span>
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          {d.miktar} {d.birim || 'Adet'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Birim Fiyat</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {d.birim_fiyat ? `₺${formatMoney(d.birim_fiyat)}` : 'Belirlenmedi'}
                        </span>
                      </div>
                    </div>

                    {d.kazanan_firma_unvan && (
                      <div className="mt-2 flex items-center gap-1.5 text-[10px] text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-1 rounded-md border border-amber-200/50">
                        <Trophy size={11} className="text-amber-600 shrink-0" />
                        <span className="truncate font-semibold">
                          Yüklenici: {d.kazanan_firma_unvan}
                        </span>
                      </div>
                    )}

                    {/* Dosyadaki Tüm Kalemler (Birlikte Alınanlar) Açılır Detay Çubuğu */}
                    <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <button
                        type="button"
                        onClick={(e) => toggleDosyaExpand(e, d.dosya_id)}
                        className="w-full flex items-center justify-between text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50/60 dark:hover:bg-indigo-950/30 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <Layers size={12} />
                          <span>
                            {isLoadingCompanions
                              ? 'Dosya kalemleri yükleniyor...'
                              : companionCount > 0
                                ? `Bu dosyada birlikte alınan ${companionCount} kalem daha var (Toplam ${dossierItems.length})`
                                : `Bu dosyadaki kalem detayı (${dossierItems.length || 1} kalem)`}
                          </span>
                        </span>
                        {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>

                      {isExpanded && (
                        <div className="mt-2 space-y-1.5 pl-1">
                          {dossierItems.length === 0 ? (
                            <div className="text-[10px] text-slate-400 italic px-2 py-1">
                              Bu dosya için ek kalem kaydı bulunamadı.
                            </div>
                          ) : (
                            dossierItems.map((cItem, idx) => {
                              const isCurrentMaterial = isTargetItem(cItem, d.temin_kalem_id)
                              return (
                                <div
                                  key={`${d.dosya_id}_${cItem.temin_kalem_id}_${idx}`}
                                  className={cn(
                                    'px-2.5 py-1.5 rounded-lg border text-[11px] flex items-start justify-between gap-2',
                                    isCurrentMaterial
                                      ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800'
                                      : 'bg-slate-50/80 dark:bg-slate-900/60 border-slate-150 dark:border-slate-800'
                                  )}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-[10px] font-mono text-slate-400 font-bold">
                                        {idx + 1}.
                                      </span>
                                      <span
                                        className={cn(
                                          'font-bold truncate',
                                          isCurrentMaterial
                                            ? 'text-blue-700 dark:text-blue-300'
                                            : 'text-slate-700 dark:text-slate-200'
                                        )}
                                        title={cItem.kalem_adi}
                                      >
                                        {cItem.kalem_adi}
                                      </span>
                                      {isCurrentMaterial && (
                                        <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-blue-600 text-white">
                                          Bu Kalem
                                        </span>
                                      )}
                                    </div>
                                    {cItem.aciklama && (
                                      <div className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5 pl-4">
                                        {cItem.aciklama}
                                      </div>
                                    )}
                                  </div>

                                  <div className="text-right shrink-0">
                                    <div className="text-[10px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                      {cItem.miktar} {cItem.birim || 'Adet'}
                                    </div>
                                    {Number(cItem.birim_fiyat) > 0 && (
                                      <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                                        ₺{formatMoney(cItem.birim_fiyat)}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )
                            })
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })
            )
          ) : activeTab === 'birlikte' ? (
            /* Birlikte Alınan Kalemler Özeti Sekmesi */
            isLoadingCompanions ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Birlikte alınan kalemler analiz ediliyor...
              </div>
            ) : coOccurringSummary.length === 0 ? (
              <div className="p-5 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-center">
                <Layers size={26} className="mx-auto text-slate-300 dark:text-slate-600 mb-1.5" />
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Bu kalemle aynı dosyada yer alan başka bir kalem bulunamadı.
                </p>
                <p className="text-[10px] text-slate-400 mt-1">
                  Bu malzeme yalnızca tek kalemli dosyalarda yer almış veya henüz dosyalara
                  eklenmemiş.
                </p>
              </div>
            ) : filteredCoOccurring.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400">
                Aramanızla eşleşen birlikte alınan kalem bulunamadı.
              </div>
            ) : (
              filteredCoOccurring.map((item) => (
                <div
                  key={item.key}
                  className="p-2.5 bg-white dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-snug">
                        {item.kalem_adi}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                        <span>Birim: {item.birim}</span>
                        {item.tasinir_kodu && (
                          <span className="font-mono text-emerald-600 dark:text-emerald-400">
                            T: {item.tasinir_kodu}
                          </span>
                        )}
                        {item.avgPrice > 0 && (
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            Ort. ₺{formatMoney(item.avgPrice)}
                          </span>
                        )}
                      </div>
                    </div>

                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800 shrink-0">
                      {item.count} dosyada birlikte
                    </span>
                  </div>

                  {/* Ortak Dosya Kısayol Çipleri */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {item.dosyalar.map((dos) => (
                      <button
                        key={dos.dosya_id}
                        type="button"
                        onClick={(e) => handleOpenDosya(e, dos.dosya_id)}
                        title={`${dos.temin_no} — ${dos.konu} (Açmak için tıklayın)`}
                        className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/60 dark:hover:text-blue-300 border border-slate-200/70 dark:border-slate-700 transition-colors cursor-pointer"
                      >
                        <FolderOpen size={10} />
                        <span>{dos.temin_no}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )
          ) : (
            /* İstatistik Sekmesi */
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40 rounded-xl">
                  <span className="text-[10px] text-blue-700 dark:text-blue-300 font-bold uppercase tracking-wider block mb-1">
                    Toplam Dosya
                  </span>
                  <span className="text-lg font-black text-blue-900 dark:text-blue-100">
                    {dosyalar.length} Adet
                  </span>
                </div>

                <div className="p-3 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 rounded-xl">
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold uppercase tracking-wider block mb-1">
                    Toplam Alınan Miktar
                  </span>
                  <span className="text-lg font-black text-emerald-900 dark:text-emerald-100">
                    {totalMiktar} {malzeme.birim || 'Birim'}
                  </span>
                </div>
              </div>

              {validPrices.length > 0 && (
                <div className="p-3 bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-2">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block border-b border-slate-100 dark:border-slate-800 pb-1">
                    Fiyat Dalgalanması &amp; İstatistik
                  </span>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block">En Düşük</span>
                      <span className="font-bold text-emerald-600">₺{formatMoney(minPrice)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Ortalama</span>
                      <span className="font-bold text-blue-600">₺{formatMoney(avgPrice)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">En Yüksek</span>
                      <span className="font-bold text-amber-600">₺{formatMoney(maxPrice)}</span>
                    </div>
                  </div>
                </div>
              )}

              {lastDosya && (
                <div className="p-3 bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 rounded-xl">
                  <span className="text-[10px] text-indigo-700 dark:text-indigo-300 font-bold uppercase tracking-wider block mb-1">
                    Son Satın Alma Dosyası
                  </span>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {lastDosya.temin_no} - {lastDosya.konu}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5 flex items-center justify-between">
                    <span>{lastDosya.harcama_birimi}</span>
                    <span>{lastDosya.temin_tarihi || lastDosya.dosya_acilis_tarihi || '-'}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-2.5 bg-slate-50 dark:bg-slate-950/90 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span>
            {dosyalar.length} dosya · {coOccurringSummary.length} birlikte alınan kalem
          </span>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              navigate({ to: APP_ROUTES.DOSYALAR })
            }}
            className="text-blue-600 dark:text-blue-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
          >
            <span>Tüm Dosyalar Ekranı</span>
            <ExternalLink size={11} />
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
