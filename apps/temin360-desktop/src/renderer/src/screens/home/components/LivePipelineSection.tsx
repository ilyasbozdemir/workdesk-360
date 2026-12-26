import React, { useMemo, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  ArrowUpDown,
  FileText,
  FolderOpen,
  Kanban,
  KeyRound,
  LayoutGrid,
  List,
  Plus,
  ScrollText,
  Search,
  Sparkles
} from 'lucide-react'
import { formatDosyaNo } from '../../../utils/formatDosyaNo'
import { cn } from '../../../utils/cn'
import { APP_ROUTES } from '../../../constants/routeConstants'
import { useWorkspaceStore } from '../../../store/workspaceStore'
import { useTabStore } from '../../../store/tabStore'

interface LivePipelineSectionProps {
  filteredDosyalar: any[]
  searchTerm: string
  setSearchTerm: (term: string) => void
  harcamaBirimAdi?: string
  getAsamaDetails: (asamaSira: number) => { name: string; color: string }
  getDtFileColor: (type?: string | null) => string
  getDtFileText: (type?: string | null) => string
  formatCurrency: (value: number) => string
  isAiConfigured: boolean
  onOpenDosya: (id: string | number, dosya?: any) => void
  onAiConsult: (dosya: any) => void
}

type StageFilterId = 'all' | '1' | '2' | '3' | '4' | 'done' | '2886'
type SortKey = 'date' | 'amount' | 'stage'

function is2886Record(dosya: any): boolean {
  return Boolean(dosya?.ihaleKayitNo || dosya?.islemTuru || dosya?.tasinmaz)
}

function getRecordAmount(dosya: any): number {
  if (is2886Record(dosya)) {
    return (
      Number(
        dosya.muhammenBedel?.hesaplananBedel ||
          dosya.muhammenBedel?.takdirEdilenMuhammenBedel ||
          (typeof dosya.muhammenBedel === 'number' ? dosya.muhammenBedel : 0)
      ) || 0
    )
  }
  return Number(dosya?.yaklasik_maliyet) || 0
}

function getRecordDate(dosya: any): string {
  const raw = dosya?.ihaleTarihi || dosya?.dosya_acilis_tarihi || ''
  return raw ? String(raw).substring(0, 10) : ''
}

function formatDateShort(raw: string): string {
  if (!raw) return '—'
  const parts = raw.split('-')
  if (parts.length === 3) return `${parts[2]}.${parts[1]}.${parts[0]}`
  return raw
}

export const LivePipelineSection: React.FC<LivePipelineSectionProps> = ({
  filteredDosyalar,
  searchTerm,
  setSearchTerm,
  harcamaBirimAdi,
  getAsamaDetails,
  getDtFileColor,
  getDtFileText,
  formatCurrency,
  isAiConfigured,
  onOpenDosya,
  onAiConsult
}) => {
  const navigate = useNavigate()
  const setActiveDosyaId = useWorkspaceStore((s) => s.setActiveDosyaId)
  const addTab = useTabStore((s) => s.addTab)

  const [stageFilter, setStageFilter] = useState<StageFilterId>('all')
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table')
  const [sortKey, setSortKey] = useState<SortKey>('date')
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc')
  const [showAll, setShowAll] = useState(false)

  const counts = useMemo(() => {
    const c = { all: filteredDosyalar.length, s1: 0, s2: 0, s3: 0, s4: 0, done: 0, i2886: 0 }
    for (const d of filteredDosyalar) {
      if (is2886Record(d)) {
        c.i2886++
        continue
      }
      const st = Number(d?.durum_asama_id || 1)
      if (st >= 5 || d?.status === 'tamamlandi') c.done++
      else if (st === 4) c.s4++
      else if (st === 3) c.s3++
      else if (st === 2) c.s2++
      else c.s1++
    }
    return c
  }, [filteredDosyalar])

  const visibleRows = useMemo(() => {
    const byStage = filteredDosyalar.filter((d) => {
      if (stageFilter === 'all') return true
      if (stageFilter === '2886') return is2886Record(d)
      if (is2886Record(d)) return false
      const st = Number(d?.durum_asama_id || 1)
      const isDone = st >= 5 || d?.status === 'tamamlandi'
      if (stageFilter === 'done') return isDone
      if (isDone) return false
      return String(st) === stageFilter
    })

    const sorted = [...byStage].sort((a, b) => {
      let cmp = 0
      if (sortKey === 'amount') {
        cmp = getRecordAmount(a) - getRecordAmount(b)
      } else if (sortKey === 'stage') {
        cmp = Number(a?.durum_asama_id || 1) - Number(b?.durum_asama_id || 1)
      } else {
        cmp = getRecordDate(a).localeCompare(getRecordDate(b))
      }
      return sortDir === 'desc' ? -cmp : cmp
    })

    return sorted
  }, [filteredDosyalar, stageFilter, sortKey, sortDir])

  const totalMatching = visibleRows.length
  const displayedRows = showAll ? visibleRows : visibleRows.slice(0, 10)
  const totalAmount = useMemo(
    () => visibleRows.reduce((acc, d) => acc + getRecordAmount(d), 0),
    [visibleRows]
  )

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  const openQuickRoute = (e: React.MouseEvent, dosya: any, route: string) => {
    e.stopPropagation()
    if (is2886Record(dosya)) {
      onOpenDosya(dosya.id, dosya)
      return
    }
    setActiveDosyaId(dosya.id)
    addTab(route)
    void navigate({ to: route as any })
  }

  const filterPills: Array<{ id: StageFilterId; label: string; count: number }> = [
    { id: 'all', label: 'Tümü', count: counts.all },
    { id: '1', label: 'Hazırlık', count: counts.s1 },
    { id: '2', label: 'Piyasa Arş.', count: counts.s2 },
    { id: '3', label: 'Sipariş / Sözl.', count: counts.s3 },
    { id: '4', label: 'Kabul & Ödeme', count: counts.s4 },
    { id: 'done', label: 'Tamamlandı', count: counts.done },
    ...(counts.i2886 > 0 ? [{ id: '2886' as const, label: '2886 İhale', count: counts.i2886 }] : [])
  ]

  return (
    <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
      {/* Üst Başlık ve Arama / Aksiyon Çubuğu */}
      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 flex items-center justify-center shrink-0">
              <FolderOpen className="w-4.5 h-4.5 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                  Dosya Yönetimi
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {totalMatching} dosya
                </span>
                {totalAmount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60">
                    {formatCurrency(totalAmount)}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Aşama bazlı filtrele, sırala ve doğrudan işlem veya evrak akışına geç
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="No, konu veya birim ara..."
                className="w-44 sm:w-52 pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                title="Tablo görünümü"
                className={cn(
                  'p-1.5 rounded-lg transition-colors cursor-pointer',
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                )}
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                title="Kart görünümü"
                className={cn(
                  'p-1.5 rounded-lg transition-colors cursor-pointer',
                  viewMode === 'cards'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                )}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
            </div>

            <Link to="/dosyalar/yeni">
              <button
                type="button"
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-1.5 px-3 rounded-xl cursor-pointer flex items-center gap-1 shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Yeni Alım</span>
              </button>
            </Link>

            <Link to="/dosya">
              <button
                type="button"
                className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold py-1.5 px-2.5 rounded-xl cursor-pointer flex items-center gap-1 border border-slate-200 dark:border-slate-700"
                title="Süreç Takip Panosu"
              >
                <Kanban className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span className="hidden sm:inline">Pano</span>
              </button>
            </Link>
          </div>
        </div>

        {/* Aşama Filtre Hapları */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {filterPills.map((pill) => {
            const active = stageFilter === pill.id
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => {
                  setStageFilter(pill.id)
                  setShowAll(false)
                }}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer',
                  active
                    ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700'
                )}
              >
                <span>{pill.label}</span>
                <span
                  className={cn(
                    'px-1.5 py-0.2 rounded-full text-[10px] font-extrabold',
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  )}
                >
                  {pill.count}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* İçerik Alanı */}
      {displayedRows.length === 0 ? (
        <div className="text-center py-12 px-4 m-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700">
          <FileText className="w-9 h-9 text-slate-400 mx-auto mb-2 opacity-60" />
          <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">
            {filteredDosyalar.length === 0
              ? 'Henüz Kayıtlı Dosya Bulunmuyor'
              : 'Bu filtrede eşleşen dosya yok'}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1 mb-4">
            {filteredDosyalar.length === 0
              ? 'Yeni bir doğrudan temin dosyası başlatarak süreçlerinizi yönetmeye başlayın.'
              : 'Arama metnini veya aşama filtresini temizleyip tüm dosyaları görebilirsiniz.'}
          </p>
          <div className="flex items-center justify-center gap-2.5">
            {stageFilter !== 'all' ? (
              <button
                type="button"
                onClick={() => setStageFilter('all')}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2 px-4 rounded-xl cursor-pointer shadow-xs"
              >
                Tüm Dosyaları Göster
              </button>
            ) : (
              <Link to="/dosyalar/yeni">
                <button
                  type="button"
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2 px-4 rounded-xl cursor-pointer shadow-xs"
                >
                  Yeni Doğrudan Temin
                </button>
              </Link>
            )}
          </div>
        </div>
      ) : viewMode === 'table' ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pl-5 pr-3">Dosya</th>
                <th className="py-2.5 px-3">Konu &amp; Birim</th>
                <th className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('stage')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Aşama
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 hidden md:table-cell">
                  <button
                    type="button"
                    onClick={() => toggleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Tarih
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('amount')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Tutar
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 pl-3 pr-5 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {displayedRows.map((dosya) => {
                const is2886 = is2886Record(dosya)
                const stageNo = Number(dosya?.durum_asama_id || 1)
                const isDone = stageNo >= 5 || dosya?.status === 'tamamlandi'
                const progressPct = is2886 ? 50 : isDone ? 100 : Math.min(100, Math.max(15, stageNo * 25))
                const asamaInfo = getAsamaDetails(stageNo)
                const bedel = getRecordAmount(dosya)
                const tarih = getRecordDate(dosya)
                const birim =
                  dosya.harcama_birimi ||
                  harcamaBirimAdi ||
                  (is2886 ? 'Emlak ve İstimlak Md.' : 'Genel Birim')

                return (
                  <tr
                    key={dosya.id}
                    onClick={() => onOpenDosya(dosya.id, dosya)}
                    className="group hover:bg-blue-50/40 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 pl-5 pr-3 align-middle whitespace-nowrap">
                      <div className="flex flex-col gap-1">
                        <span
                          className={cn(
                            'inline-flex w-fit text-[11px] font-mono font-black px-2 py-0.5 rounded-md border',
                            is2886
                              ? 'text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/70 border-indigo-200 dark:border-indigo-800'
                              : 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/70 border-blue-200 dark:border-blue-800'
                          )}
                        >
                          {is2886 ? dosya.ihaleKayitNo : formatDosyaNo(dosya)}
                        </span>
                        <span
                          className={cn(
                            'inline-flex w-fit text-[10px] font-bold px-1.5 py-0.2 rounded border',
                            is2886
                              ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                              : getDtFileColor(dosya.tur)
                          )}
                        >
                          {is2886
                            ? dosya.islemTuru === 'satis'
                              ? 'Satış'
                              : dosya.islemTuru === 'kiralama'
                                ? 'Kiralama'
                                : 'İrtifak'
                            : getDtFileText(dosya.tur)}
                        </span>
                      </div>
                    </td>

                    <td className="py-2.5 px-3 align-middle max-w-[260px]">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {dosya.ihaleAdi || dosya.konu || 'Konu belirtilmemiş'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {birim}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 align-middle whitespace-nowrap">
                      <div className="flex flex-col gap-1 min-w-[110px]">
                        <span
                          className={cn(
                            'inline-flex w-fit text-[10px] font-bold px-2 py-0.5 rounded-md border',
                            is2886
                              ? 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                              : asamaInfo.color
                          )}
                        >
                          {is2886 ? '2886 İhale' : asamaInfo.name}
                        </span>
                        <div className="h-1 w-24 rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              is2886
                                ? 'bg-indigo-500'
                                : isDone
                                  ? 'bg-emerald-500'
                                  : 'bg-blue-500'
                            )}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="py-2.5 px-3 align-middle whitespace-nowrap hidden md:table-cell text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {formatDateShort(tarih)}
                    </td>

                    <td className="py-2.5 px-3 align-middle whitespace-nowrap text-right">
                      {!is2886 && bedel <= 0 ? (
                        <button
                          type="button"
                          onClick={(e) =>
                            openQuickRoute(e, dosya, APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI)
                          }
                          title="Yaklaşık maliyet henüz belirlenmedi — Piyasa Araştırmasına git"
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300/90 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25 cursor-pointer"
                        >
                          <span>Piyasa Arş.</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      ) : (
                        <span className="text-xs font-black font-mono text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(bedel)}
                        </span>
                      )}
                    </td>

                    <td className="py-2.5 pl-3 pr-5 align-middle whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        {!is2886 && (
                          <button
                            type="button"
                            onClick={(e) => openQuickRoute(e, dosya, APP_ROUTES.DOSYA_EVRAK_AKISI)}
                            title="Evrak Akışı"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-blue-600 hover:border-blue-300 dark:hover:text-blue-400 cursor-pointer transition-colors"
                          >
                            <ScrollText className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onAiConsult(dosya)
                          }}
                          title={
                            isAiConfigured
                              ? 'AI Süreç Tavsiyesi'
                              : 'AI (API Anahtarı Gerekli)'
                          }
                          className={cn(
                            'p-1.5 rounded-lg border cursor-pointer transition-colors',
                            isAiConfigured
                              ? 'border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-300 hover:bg-purple-100'
                              : 'border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-amber-600'
                          )}
                        >
                          {isAiConfigured ? (
                            <Sparkles className="w-3.5 h-3.5" />
                          ) : (
                            <KeyRound className="w-3.5 h-3.5 text-amber-500/80" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onOpenDosya(dosya.id, dosya)
                          }}
                          className={cn(
                            'text-[11px] font-bold py-1.5 px-2.5 rounded-lg border cursor-pointer inline-flex items-center gap-1 transition-colors',
                            is2886
                              ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-blue-600 hover:text-white hover:border-blue-600'
                          )}
                        >
                          <span>Aç</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          {displayedRows.map((dosya) => {
            const is2886 = is2886Record(dosya)
            const stageNo = Number(dosya?.durum_asama_id || 1)
            const asamaInfo = getAsamaDetails(stageNo)
            const bedel = getRecordAmount(dosya)
            const birim =
              dosya.harcama_birimi ||
              harcamaBirimAdi ||
              (is2886 ? 'Emlak ve İstimlak Md.' : 'Genel Birim')

            return (
              <div
                key={dosya.id}
                onClick={() => onOpenDosya(dosya.id, dosya)}
                className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 hover:border-blue-400 transition-all cursor-pointer flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-black text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-md">
                      {is2886 ? dosya.ihaleKayitNo : formatDosyaNo(dosya)}
                    </span>
                    <span
                      className={cn(
                        'text-[10px] font-bold px-2 py-0.5 rounded-md border',
                        is2886
                          ? 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                          : asamaInfo.color
                      )}
                    >
                      {is2886 ? '2886 İhale' : asamaInfo.name}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                    {dosya.ihaleAdi || dosya.konu || 'Konu belirtilmemiş'}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {birim} • {formatDateShort(getRecordDate(dosya))}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                  {!is2886 && bedel <= 0 ? (
                    <button
                      type="button"
                      onClick={(e) =>
                        openQuickRoute(e, dosya, APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI)
                      }
                      title="Yaklaşık maliyet henüz belirlenmedi — Piyasa Araştırmasına git"
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300/90 bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25 cursor-pointer"
                    >
                      <span>Piyasa Arş.</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  ) : (
                    <span className="text-xs font-black font-mono text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(bedel)}
                    </span>
                  )}
                  <div className="flex items-center gap-1">
                    {!is2886 && (
                      <button
                        type="button"
                        onClick={(e) => openQuickRoute(e, dosya, APP_ROUTES.DOSYA_DETAY)}
                        className="text-[10px] font-bold px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-blue-600 cursor-pointer"
                      >
                        Detay
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpenDosya(dosya.id, dosya)
                      }}
                      className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                    >
                      Aç
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Alt Footer */}
      {totalMatching > 0 && (
        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {displayedRows.length} / {totalMatching} dosya gösteriliyor
          </span>
          <div className="flex items-center gap-2">
            {totalMatching > 10 && (
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="text-[11px] font-bold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                {showAll ? 'Daha Az Göster' : `Tümünü Göster (${totalMatching})`}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate({ to: '/dosyalar' })}
              className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Tüm Dosyalar Havuzu</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
