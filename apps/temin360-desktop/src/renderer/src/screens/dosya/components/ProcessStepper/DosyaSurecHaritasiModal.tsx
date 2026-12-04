import React, { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  FileCheck2,
  FileText,
  Gamepad2,
  Lock,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  Unlock,
  X,
  Zap
} from 'lucide-react'
import { cn } from '../../../../utils/cn'
import { STEPS } from './steps.config'
import { useStepGuards } from './useStepGuards'
import { StepConfig } from './types'

interface DosyaSurecHaritasiModalProps {
  isOpen: boolean
  onClose: () => void
  activeDosyaId: number | null
  activeDosya?: any
  currentStepId?: number
}

interface StageMissionItem {
  id: string
  label: string
  description: string
  passed: boolean
  isMandatory: boolean
}

interface SnapshotRecord {
  sablon_kodu: string
  created_at?: string | null
  updated_at?: string | null
}

const DOC_TEMPLATE_LABELS: Record<string, string> = {
  'ihtiyac-listesi': 'İhtiyaç Listesi',
  'dogrudan-temin-onay-belgesi': 'Doğrudan Temin Onay Belgesi',
  'komisyon-gorevlendirme-onayi': 'Komisyon Görevlendirme Onayı',
  'luzum-muzekkeresi': 'Lüzum Müzekkeresi',
  'piyasa-fiyat-arastirma-tutanagi': 'Piyasa Fiyat Araştırma Tutanağı',
  'yaklasik-maliyet-hesap-cetveli': 'Yaklaşık Maliyet Hesap Cetveli',
  'yaklasik-maliyet-cetveli': 'Yaklaşık Maliyet Cetveli',
  'teklif-mektubu-dagitim-cizelgesi': 'Teklif Mektubu Dağıtım Çizelgesi',
  'fiyat-arastirma-mektubu': 'Fiyat Araştırma Mektubu',
  'kabul-edilen-teklif': 'Kabul Edilen Teklif',
  'dogrudan-temin-sozlesmesi': 'Doğrudan Temin Sözleşmesi',
  'harcama-talimati': 'Harcama Talimatı',
  'muayene-kabul-tutanagi': 'Muayene ve Kabul Tutanağı',
  'muayene-kabul-komisyonu': 'Muayene Kabul Komisyonu',
  'fatura-ve-odeme-belgesi': 'Fatura & Ödeme Emri Belgesi'
}

const STAGE_THEMES: Record<
  number,
  {
    code: string
    subtitle: string
    accentText: string
    accentBg: string
    accentBorder: string
    selectedBg: string
    barGradient: string
    btnClass: string
  }
> = {
  1: {
    code: 'ADIM 01',
    subtitle: 'İhtiyaç Kalemleri, Maliyet & Başlangıç Onayı',
    accentText: 'text-sky-600 dark:text-cyan-300',
    accentBg: 'bg-sky-50 dark:bg-cyan-500/15',
    accentBorder: 'border-sky-300 dark:border-cyan-400/50',
    selectedBg: 'bg-sky-50/70 dark:bg-cyan-950/30',
    barGradient: 'from-sky-500 to-blue-600',
    btnClass: 'bg-sky-600 hover:bg-sky-700 text-white'
  },
  2: {
    code: 'ADIM 02',
    subtitle: 'İstekli Firmalar, Teklif Matrisi & Piyasa Araştırması',
    accentText: 'text-indigo-600 dark:text-indigo-300',
    accentBg: 'bg-indigo-50 dark:bg-indigo-500/15',
    accentBorder: 'border-indigo-300 dark:border-indigo-400/50',
    selectedBg: 'bg-indigo-50/70 dark:bg-indigo-950/30',
    barGradient: 'from-indigo-500 to-violet-600',
    btnClass: 'bg-indigo-600 hover:bg-indigo-700 text-white'
  },
  3: {
    code: 'ADIM 03',
    subtitle: 'Yüklenici Atama, Sipariş & Sözleşme Süreci',
    accentText: 'text-amber-600 dark:text-amber-300',
    accentBg: 'bg-amber-50 dark:bg-amber-500/15',
    accentBorder: 'border-amber-300 dark:border-amber-400/50',
    selectedBg: 'bg-amber-50/70 dark:bg-amber-950/25',
    barGradient: 'from-amber-500 to-orange-500',
    btnClass: 'bg-amber-600 hover:bg-amber-700 text-white'
  },
  4: {
    code: 'ADIM 04 · FİNAL',
    subtitle: 'Muayene, Kabul, Taşınır & Ödeme Kapanışı',
    accentText: 'text-emerald-600 dark:text-emerald-300',
    accentBg: 'bg-emerald-50 dark:bg-emerald-500/15',
    accentBorder: 'border-emerald-300 dark:border-emerald-400/50',
    selectedBg: 'bg-emerald-50/70 dark:bg-emerald-950/25',
    barGradient: 'from-emerald-500 to-teal-500',
    btnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white'
  }
}

function formatDateTR(raw?: string | null): string | null {
  if (!raw) return null
  const str = String(raw).trim()
  if (!str) return null
  if (/^\d{2}\.\d{2}\.\d{4}$/.test(str)) return str
  const parsed = new Date(str)
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  }
  return str.slice(0, 10)
}

function getRankInfo(percent: number): { level: string; title: string; badgeClass: string } {
  if (percent >= 100) {
    return {
      level: 'MAX LVL',
      title: 'Dosya Tamamlandı',
      badgeClass:
        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-400/50'
    }
  }
  if (percent >= 75) {
    return {
      level: 'LVL 4',
      title: 'Kabul & Kapanış',
      badgeClass:
        'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/20 dark:text-teal-300 dark:border-teal-400/50'
    }
  }
  if (percent >= 50) {
    return {
      level: 'LVL 3',
      title: 'Yüklenici & Sipariş',
      badgeClass:
        'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-400/50'
    }
  }
  if (percent >= 25) {
    return {
      level: 'LVL 2',
      title: 'Piyasa Araştırması',
      badgeClass:
        'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-400/50'
    }
  }
  return {
    level: 'LVL 1',
    title: 'Keşif & Hazırlık',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-cyan-500/20 dark:text-cyan-300 dark:border-cyan-400/50'
  }
}

export function DosyaSurecHaritasiModal({
  isOpen,
  onClose,
  activeDosyaId,
  activeDosya,
  currentStepId = 1
}: DosyaSurecHaritasiModalProps): React.JSX.Element | null {
  const navigate = useNavigate()
  const {
    loading,
    context,
    isStepUnlocked,
    getAllRulesStatus,
    bypassGuards,
    toggleBypassGuards,
    refreshGuards
  } = useStepGuards(activeDosyaId)

  const [selectedStepId, setSelectedStepId] = useState<number>(currentStepId)
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false)

  useEffect(() => {
    if (isOpen) {
      setSelectedStepId(currentStepId)
    }
  }, [isOpen, currentStepId])

  const { data: snapshotRecords = [], refetch: refetchSnapshots } = useQuery<SnapshotRecord[]>({
    queryKey: ['surec_haritasi_snapshots', activeDosyaId],
    queryFn: async () => {
      if (!activeDosyaId || !window.electron?.ipcRenderer) return []
      const res = await window.electron.ipcRenderer.invoke(
        'db:query',
        'SELECT sablon_kodu, created_at, updated_at FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)',
        [activeDosyaId]
      )
      return res?.success && Array.isArray(res.data) ? res.data : []
    },
    enabled: isOpen && Boolean(activeDosyaId),
    staleTime: 10000
  })

  const dosya = context?.dosya || activeDosya
  const itemsCount = context?.kalemler?.length ?? 0
  const firmsCount = context?.firmalar?.length ?? 0
  const bidsCount = context?.teklifler ? Object.keys(context.teklifler).length : 0
  const snapshots = context?.snapshots ?? []
  const isStep2Approved = dosya?.piyasa_fiyat_onay_durumu === 'onaylandi'
  const normalizedSnapshots = useMemo(
    () => snapshots.map((s) => s.toLowerCase().replace(/\.html$/i, '')),
    [snapshots]
  )

  const snapshotDateByKey = useMemo(() => {
    const map = new Map<string, string>()
    for (const rec of snapshotRecords) {
      const key = String(rec.sablon_kodu || '')
        .toLowerCase()
        .replace(/\.html$/i, '')
        .trim()
      const dt = formatDateTR(rec.updated_at || rec.created_at)
      if (key && dt) map.set(key, dt)
    }
    return map
  }, [snapshotRecords])

  const findSnapshotDate = (keys: string[]): string | null => {
    for (const k of keys) {
      const norm = k.toLowerCase().replace(/\.html$/i, '')
      if (snapshotDateByKey.has(norm)) return snapshotDateByKey.get(norm) || null
      for (const [snapKey, dt] of snapshotDateByKey.entries()) {
        if (snapKey.includes(norm) || norm.includes(snapKey)) return dt
      }
    }
    return null
  }

  // Her aşama için gerçek zaman çizelgesi tarihi ve kısa özet
  const stageTimelineMeta = useMemo<
    Record<number, { dateText: string | null; dateLabel: string; summary: string }>
  >(() => {
    const step1Date =
      formatDateTR(dosya?.onay_tarihi || dosya?.dosya_acilis_tarihi || dosya?.dosya_tarihi || dosya?.created_at) ||
      findSnapshotDate(['dogrudan-temin-onay-belgesi', 'ihtiyac-listesi'])
    const step2Date =
      formatDateTR(dosya?.piyasa_fiyat_onay_tarihi || dosya?.maliyet_cetveli_tarihi || dosya?.temin_tarihi) ||
      findSnapshotDate(['piyasa-fiyat-arastirma-tutanagi', 'yaklasik-maliyet-cetveli'])
    const step3Date =
      formatDateTR(dosya?.sozlesme_tarihi || dosya?.siparis_tarihi) ||
      findSnapshotDate(['dogrudan-temin-sozlesmesi', 'kabul-edilen-teklif', 'harcama-talimati'])
    const step4Date =
      formatDateTR(dosya?.muayene_tarihi || dosya?.fatura_tarihi || dosya?.odeme_tarihi) ||
      findSnapshotDate(['muayene-kabul-tutanagi', 'fatura-ve-odeme-belgesi'])

    return {
      1: {
        dateText: step1Date,
        dateLabel: dosya?.onay_tarihi ? 'Onay Tarihi' : 'Başlangıç',
        summary: itemsCount > 0 ? `${itemsCount} kalem kayıtlı` : 'İhtiyaç kalemi bekleniyor'
      },
      2: {
        dateText: step2Date,
        dateLabel: isStep2Approved ? 'Onay & Kilit' : 'Araştırma',
        summary: isStep2Approved
          ? `${firmsCount} firma · Onaylı & Kilitli`
          : firmsCount > 0
            ? `${firmsCount} firma · ${bidsCount} teklif`
            : 'Firma ve fiyat girişi bekleniyor'
      },
      3: {
        dateText: step3Date,
        dateLabel: 'Sipariş / Sözleşme',
        summary: context?.kazananFirmaId
          ? 'Yüklenici belirlendi'
          : 'Kazanan yüklenici bekleniyor'
      },
      4: {
        dateText: step4Date,
        dateLabel: 'Kabul / Ödeme',
        summary: step4Date ? 'Kabul / ödeme kaydı mevcut' : 'Muayene & kabul bekleniyor'
      }
    }
  }, [bidsCount, context?.kazananFirmaId, dosya, firmsCount, isStep2Approved, itemsCount, snapshotDateByKey])

  // Her aşama için gerçek görev/kilit kuralları
  const stageMissions = useMemo<Record<number, StageMissionItem[]>>(() => {
    const step1Missions: StageMissionItem[] = [
      {
        id: 'step1_dosya_info',
        label: 'Dosya Kimliği & Alım Türü Tanımlı',
        description: 'Doğrudan temin dosyasının adı ve alım türü belirlenmiş olmalıdır.',
        passed: Boolean(dosya?.ad || dosya?.is_adi || dosya?.dosya_adi || activeDosyaId),
        isMandatory: true
      },
      {
        id: 'step1_has_items',
        label: `İhtiyaç Kalemleri Girildi (${itemsCount} Kalem)`,
        description: 'Araştırma aşamasına geçmek için en az 1 ihtiyaç kalemi eklenmelidir.',
        passed: itemsCount > 0,
        isMandatory: true
      },
      {
        id: 'step1_has_snapshot',
        label: `Başlangıç Evrakı Hazır (${snapshots.length} Kayıtlı Evrak)`,
        description: 'İhtiyaç Listesi veya Onay Belgesi önizlenip kayıt altına alınabilir.',
        passed: snapshots.length > 0,
        isMandatory: false
      }
    ]

    const result: Record<number, StageMissionItem[]> = { 1: step1Missions }

    for (const step of STEPS) {
      if (step.id === 1) continue
      const rules = getAllRulesStatus(step.id)
      const mapped: StageMissionItem[] = rules.map(({ rule, passed }) => ({
        id: rule.id,
        label: rule.title,
        description: rule.description,
        passed,
        isMandatory: rule.isMandatory
      }))

      if (step.id === 2) {
        mapped.push({
          id: 'step2_approval_seal',
          label: isStep2Approved
            ? 'Piyasa Araştırması Onaylandı & Kilitlendi'
            : 'Piyasa Araştırması Onay Kilidi (Önerilen)',
          description: isStep2Approved
            ? 'Fiyatlar ve kazanan istekli kilit altında korunuyor.'
            : 'Fiyatlar kesinleştiğinde 2. adımdan Onayla & Kilitle ile mühürleyebilirsiniz.',
          passed: isStep2Approved,
          isMandatory: false
        })
      }

      result[step.id] = mapped
    }

    return result
  }, [activeDosyaId, dosya, getAllRulesStatus, isStep2Approved, itemsCount, snapshots.length])

  const progressStats = useMemo(() => {
    const allMissions = Object.values(stageMissions).flat()
    const total = allMissions.length
    const passed = allMissions.filter((m) => m.passed).length
    const percent = total > 0 ? Math.round((passed / total) * 100) : 0
    return { total, passed, percent }
  }, [stageMissions])

  const rank = getRankInfo(progressStats.percent)
  const selectedStep: StepConfig = STEPS.find((s) => s.id === selectedStepId) || STEPS[0]
  const selectedTheme = STAGE_THEMES[selectedStep.id] || STAGE_THEMES[1]
  const selectedMissions = stageMissions[selectedStep.id] || []
  const selectedMeta = stageTimelineMeta[selectedStep.id]
  const selectedUnlocked = isStepUnlocked(selectedStep.id)

  const handleNavigateToStep = (step: StepConfig): void => {
    navigate({ to: step.route as any })
    onClose()
  }

  const handleRefresh = async (): Promise<void> => {
    setIsRefreshing(true)
    try {
      await Promise.all([refreshGuards(), refetchSnapshots()])
    } finally {
      setTimeout(() => setIsRefreshing(false), 300)
    }
  }

  // Klavye kısayolları (↑ ↓ / ← →, 1-4, Enter, ESC)
  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault()
        setSelectedStepId((prev) => (prev < STEPS.length ? prev + 1 : 1))
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault()
        setSelectedStepId((prev) => (prev > 1 ? prev - 1 : STEPS.length))
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault()
        setSelectedStepId(Number(e.key))
      } else if (e.key === 'Enter') {
        const target = STEPS.find((s) => s.id === selectedStepId)
        if (target && (isStepUnlocked(target.id) || bypassGuards)) {
          e.preventDefault()
          handleNavigateToStep(target)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, selectedStepId, isStepUnlocked, bypassGuards, onClose])

  if (!isOpen) return null

  const selectedStageDocs = selectedStep.docTemplates || []
  const selectedReadyDocsCount = selectedStageDocs.filter((tpl) => {
    const normTpl = tpl.toLowerCase().replace(/\.html$/i, '')
    return normalizedSnapshots.some(
      (s) => s === normTpl || s.includes(normTpl) || normTpl.includes(s)
    )
  }).length

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] h-screen w-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 select-none overflow-hidden animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="4 Adım Süreç Zaman Çizelgesi"
    >
      {/* 1. SABİT ÜST HUD ÇUBUĞU */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 flex items-center justify-center shadow-sm text-white shrink-0">
            <Gamepad2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-[0.14em] text-blue-600 dark:text-cyan-400">
                SÜREÇ ZAMAN ÇİZELGESİ
              </span>
              <span
                className={cn(
                  'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border',
                  rank.badgeClass
                )}
              >
                <Trophy className="w-3 h-3" />
                <span>
                  {rank.level} · {rank.title}
                </span>
              </span>
            </div>
            <h2 className="text-sm font-black text-slate-900 dark:text-white truncate">
              {dosya?.ad || dosya?.is_adi || dosya?.dosya_adi || `Aktif Dosya #${activeDosyaId ?? '-'}`}
            </h2>
          </div>
        </div>

        {/* Orta: Kompakt XP Bar */}
        <div className="hidden md:flex items-center gap-3">
          <div className="w-44 lg:w-56">
            <div className="flex items-center justify-between text-[10px] font-bold mb-1">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Zap className="w-3 h-3 text-amber-500" />
                <span>İlerleme</span>
              </span>
              <span className="font-mono font-black text-blue-600 dark:text-cyan-300">
                %{progressStats.percent} ({progressStats.passed}/{progressStats.total})
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 transition-all duration-500"
                style={{ width: `${Math.max(4, progressStats.percent)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Sağ: Kilit Koruması + Yenile + Kapat */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleBypassGuards}
            className={cn(
              'inline-flex items-center gap-1.5 px-2.5 py-1.5 h-8.5 rounded-xl text-xs font-bold border transition-all cursor-pointer',
              bypassGuards
                ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-400/50'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/40'
            )}
            title="Adımlar arası kilit korumasını aç / kapat"
          >
            {bypassGuards ? (
              <>
                <Unlock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Serbest Geçiş</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Kilit: AKTİF</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center justify-center w-8.5 h-8.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            title="Yenile"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', (isRefreshing || loading) && 'animate-spin')} />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 h-8.5 rounded-xl bg-slate-900 hover:bg-rose-600 dark:bg-slate-800 dark:hover:bg-rose-600 text-white text-xs font-bold transition-colors cursor-pointer border-0"
            title="Kapat (ESC)"
          >
            <X className="w-3.5 h-3.5" />
            <span>Kapat</span>
          </button>
        </div>
      </header>

      {/* 2. EKRANA TAM SIĞAN 2 SÜTUNLU ANA ALAN (SOL: TEK TİMELİNE, SAĞ: SEÇİLİ AŞAMA DETAYI) */}
      <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* SOL SÜTUN: TEK BİRLEŞİK DİKEY ZAMAN ÇİZELGESİ (TIMELINE) */}
        <aside className="lg:col-span-5 xl:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 flex flex-col min-h-0 overflow-hidden">
          <div className="shrink-0 px-4 py-2.5 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400" />
              <span>4 Adım Kronolojik Akış</span>
            </span>
            <span className="text-[11px] font-bold text-slate-400">Seçmek için tıkla</span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4">
            <div className="relative pl-6 space-y-3">
              {/* Dikey Zaman Çizelgesi Omurgası */}
              <div className="absolute left-[11px] top-4 bottom-4 w-0.5 bg-slate-200 dark:bg-slate-800 rounded-full" />

              {STEPS.map((step) => {
                const StepIcon = step.icon
                const theme = STAGE_THEMES[step.id] || STAGE_THEMES[1]
                const meta = stageTimelineMeta[step.id]
                const unlocked = isStepUnlocked(step.id)
                const missions = stageMissions[step.id] || []
                const passedCount = missions.filter((m) => m.passed).length
                const totalCount = missions.length
                const stagePercent = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0
                const isSelected = selectedStepId === step.id
                const isCurrent = currentStepId === step.id
                const isFullyDone = totalCount > 0 && passedCount === totalCount
                const stageDocs = step.docTemplates || []
                const readyDocs = stageDocs.filter((tpl) => {
                  const normTpl = tpl.toLowerCase().replace(/\.html$/i, '')
                  return normalizedSnapshots.some(
                    (s) => s === normTpl || s.includes(normTpl) || normTpl.includes(s)
                  )
                }).length

                return (
                  <div key={step.id} className="relative">
                    {/* Zaman Çizelgesi Noktası */}
                    <div
                      className={cn(
                        'absolute -left-6 top-4 w-6 h-6 rounded-full border-2 flex items-center justify-center z-10 transition-all',
                        !unlocked
                          ? 'bg-amber-50 dark:bg-amber-950 border-amber-400 text-amber-600 dark:text-amber-400'
                          : isFullyDone
                            ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                            : isCurrent || isSelected
                              ? 'bg-blue-600 border-blue-600 text-white shadow-sm shadow-blue-500/30'
                              : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-500'
                      )}
                    >
                      {!unlocked ? (
                        <Lock className="w-3 h-3" />
                      ) : isFullyDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <span className="text-[10px] font-black">{step.id}</span>
                      )}
                    </div>

                    {/* Timeline Kartı */}
                    <button
                      type="button"
                      onClick={() => setSelectedStepId(step.id)}
                      onDoubleClick={() => {
                        if (unlocked || bypassGuards) handleNavigateToStep(step)
                      }}
                      className={cn(
                        'w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col gap-2',
                        isSelected
                          ? cn(theme.selectedBg, theme.accentBorder, 'shadow-sm')
                          : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <StepIcon className={cn('w-4 h-4 shrink-0', theme.accentText)} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className={cn('text-[10px] font-black tracking-wider', theme.accentText)}>
                                {theme.code}
                              </span>
                              {isCurrent && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-black bg-sky-100 text-sky-700 dark:bg-cyan-500/20 dark:text-cyan-300">
                                  <Sparkles className="w-2.5 h-2.5" />
                                  AKTİF
                                </span>
                              )}
                            </div>
                            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                              {step.shortLabel}
                            </h3>
                          </div>
                        </div>

                        {/* Tarih Rozeti */}
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold shrink-0 border',
                            meta.dateText
                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                              : 'bg-slate-50 dark:bg-slate-900 text-slate-400 border-slate-200/60 dark:border-slate-800'
                          )}
                          title={meta.dateLabel}
                        >
                          <Calendar className="w-2.5 h-2.5" />
                          <span>{meta.dateText || 'Bekliyor'}</span>
                        </span>
                      </div>

                      {/* Özet + Belge Sayısı + Kilit Mührü */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400 truncate">
                          {meta.summary}
                        </span>
                        <span className="font-bold text-slate-600 dark:text-slate-300 shrink-0">
                          {readyDocs}/{stageDocs.length} Evrak
                        </span>
                      </div>

                      {/* İnce İlerleme Barı */}
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full bg-gradient-to-r transition-all duration-500',
                              unlocked ? theme.barGradient : 'from-amber-400 to-orange-500'
                            )}
                            style={{ width: `${Math.max(4, stagePercent)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 w-8 text-right">
                          %{stagePercent}
                        </span>
                      </div>
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </aside>

        {/* SAĞ SÜTUN: SEÇİLİ AŞAMA SABİT BAŞLIK + GÖREVLER & BELGELER */}
        <section className="lg:col-span-7 xl:col-span-8 flex flex-col min-h-0 overflow-hidden bg-slate-50/60 dark:bg-slate-950/40">
          {/* Sabit Aşama Başlık & Aksiyon Çubuğu */}
          <div className="shrink-0 px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn('text-[10px] font-black tracking-widest uppercase', selectedTheme.accentText)}>
                  {selectedTheme.code}
                </span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border',
                    selectedUnlocked
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/40'
                      : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/40'
                  )}
                >
                  {selectedUnlocked ? (
                    <>
                      <Unlock className="w-2.5 h-2.5" />
                      <span>Erişime Açık</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-2.5 h-2.5" />
                      <span>Kilitli</span>
                    </>
                  )}
                </span>
                {selectedMeta?.dateText && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    <Calendar className="w-2.5 h-2.5" />
                    <span>
                      {selectedMeta.dateLabel}: {selectedMeta.dateText}
                    </span>
                  </span>
                )}
              </div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate mt-0.5">
                {selectedStep.label}
              </h3>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {selectedUnlocked ? (
                <button
                  type="button"
                  onClick={() => handleNavigateToStep(selectedStep)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs shadow-xs transition-all cursor-pointer active:scale-98 border-0',
                    selectedTheme.btnClass
                  )}
                >
                  <span>
                    {selectedStep.id === currentStepId ? 'Bu Aşamada Devam Et' : 'Aşamaya Geç'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNavigateToStep(selectedStep)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs text-amber-800 dark:text-amber-300 bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 border border-amber-300 dark:border-amber-500/40 transition-colors cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Kilidi Aş &amp; Git</span>
                </button>
              )}
            </div>
          </div>

          {/* Esnek, Kendi İçinde Kaydırılabilir 2 Sütunlu Detay İçeriği */}
          <div className="flex-1 min-h-0 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-4 content-start">
            {/* Kart 1: Görev & Kilit Şartları */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Shield className={cn('w-4 h-4', selectedTheme.accentText)} />
                  <span>Görev &amp; Kilit Şartları</span>
                </h4>
                <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400">
                  {selectedMissions.filter((m) => m.passed).length}/{selectedMissions.length}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {selectedMissions.map((mission) => (
                  <div
                    key={mission.id}
                    className={cn(
                      'p-3 rounded-xl border flex items-start gap-2.5',
                      mission.passed
                        ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/30'
                        : mission.isMandatory
                          ? 'bg-amber-50/70 dark:bg-amber-500/10 border-amber-200/90 dark:border-amber-500/35'
                          : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700/70'
                    )}
                  >
                    <div className="mt-0.5 shrink-0">
                      {mission.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : mission.isMandatory ? (
                        <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      ) : (
                        <Compass className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span
                          className={cn(
                            'text-xs font-bold',
                            mission.passed
                              ? 'text-emerald-900 dark:text-emerald-200'
                              : 'text-slate-800 dark:text-slate-100'
                          )}
                        >
                          {mission.label}
                        </span>
                        <span
                          className={cn(
                            'px-1.5 py-0.5 rounded text-[9px] font-black uppercase',
                            mission.passed
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                              : mission.isMandatory
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                          )}
                        >
                          {mission.passed ? 'TAMAM' : mission.isMandatory ? 'ZORUNLU' : 'ÖNERİLEN'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {mission.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Kart 2: Aşama Resmî Belgeleri (Eksiksiz Durum & Kayıt Tarihi) */}
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <FileText className={cn('w-4 h-4', selectedTheme.accentText)} />
                  <span>Aşama Resmî Belgeleri</span>
                </h4>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {selectedReadyDocsCount}/{selectedStageDocs.length} Hazır
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {selectedStageDocs.map((tpl) => {
                  const normTpl = tpl.toLowerCase().replace(/\.html$/i, '')
                  const hasSnap = normalizedSnapshots.some(
                    (s) => s === normTpl || s.includes(normTpl) || normTpl.includes(s)
                  )
                  const snapDate = findSnapshotDate([tpl])
                  return (
                    <div
                      key={tpl}
                      className={cn(
                        'px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2',
                        hasSnap
                          ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                          : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {hasSnap ? (
                          <FileCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">
                            {DOC_TEMPLATE_LABELS[tpl] || tpl}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            {snapDate ? `Kayıt: ${snapDate}` : 'Henüz oluşturulmadı'}
                          </div>
                        </div>
                      </div>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0',
                          hasSnap
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                            : 'bg-slate-200/80 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        )}
                      >
                        {hasSnap ? 'HAZIR ✓' : 'EKSİK'}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 3. SABİT ALT TELEMETRİ & KISAYOL ÇUBUĞU */}
      <footer className="shrink-0 px-4 sm:px-6 py-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-2 font-bold">
          <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
            {itemsCount} Kalem
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
            {firmsCount} Firma
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
            {bidsCount} Teklif
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
            {snapshots.length} Kayıtlı Evrak
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-3 text-[10px]">
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">
              ↑ ↓
            </kbd>{' '}
            Seç
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">
              1-4
            </kbd>{' '}
            Adım
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">
              Enter
            </kbd>{' '}
            Git
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">
              ESC
            </kbd>{' '}
            Kapat
          </span>
        </div>
      </footer>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
