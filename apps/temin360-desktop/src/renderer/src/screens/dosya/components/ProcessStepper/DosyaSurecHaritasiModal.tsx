import React, { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { resolveTemplateKey } from '@temin360/document-templates'
import {
  ArrowRight,
  Briefcase,
  Building2,
  Calculator,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  FileCheck2,
  FileSignature,
  FileText,
  Lock,
  Package,
  RefreshCw,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  Unlock,
  Wrench,
  X,
  Zap
} from 'lucide-react'
import { cn } from '../../../../utils/cn'
import { APP_ROUTES } from '../../../../constants/routeConstants'
import { useWorkspaceStore } from '../../../../store/workspaceStore'
import { useGlobalDocumentPreviewStore } from '../../../../store/globalDocumentPreviewStore'
import { useStepGuards } from './useStepGuards'

interface DosyaSurecHaritasiViewProps {
  activeDosyaId: number | null
  activeDosya?: any
  currentStepId?: number
  onClose?: () => void
  embedded?: boolean
}

interface DosyaSurecHaritasiModalProps {
  isOpen: boolean
  onClose: () => void
  activeDosyaId: number | null
  activeDosya?: any
  currentStepId?: number
}

type AlimTuruKey = 'mal' | 'hizmet' | 'yapim' | 'danismanlik'

interface SnapshotRecord {
  sablon_kodu?: string | null
  sablon_adi?: string | null
  sablon_dosya_adi?: string | null
  created_at?: string | null
  updated_at?: string | null
}

interface PhaseDocSpec {
  key: string
  aliases?: string[]
  label: string
  required?: boolean
}

interface PhaseCheckItem {
  id: string
  label: string
  passed: boolean
  isMandatory: boolean
}

interface LifecyclePhase {
  id: number
  stepId: number
  code: string
  title: string
  shortTitle: string
  description: string
  mevzuatNote?: string
  route: string
  actionLabel: string
  icon: React.ElementType
  accentText: string
  accentBg: string
  accentBorder: string
  selectedBg: string
  btnClass: string
  docs: PhaseDocSpec[]
}

const ALIM_TURU_META: Record<
  AlimTuruKey,
  {
    label: string
    badgeClass: string
    icon: React.ElementType
    summaryRule: string
  }
> = {
  mal: {
    label: 'Mal Alımı (4734/22)',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/40',
    icon: Package,
    summaryRule:
      'Mal alımlarında fiziki teslimat için Teslim Tesellüm Belgesi (Ambar/Taşınır Yetkilisi) ve Muayene Kabul Tutanağı + TİF düzenlenir.'
  },
  hizmet: {
    label: 'Hizmet Alımı (4734/22)',
    badgeClass:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-400/40',
    icon: Briefcase,
    summaryRule:
      'Hizmet alımlarında Teslim-Tesellüm Belgesi düzenlenmez; Puantaj Cetveli ve Hizmet İşleri Kabul Tutanağı esastır (Tebliğ 40666).'
  },
  yapim: {
    label: 'Yapım İşi (4734/22)',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/40',
    icon: Wrench,
    summaryRule:
      'Yapım işlerinde Poz/Metraj listesi, Yer Teslimi, Hakediş ve KİK048–KİK051 Geçici/Kesin Kabul Tutanakları esastır.'
  },
  danismanlik: {
    label: 'Danışmanlık Hizmeti (4734/22)',
    badgeClass:
      'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-400/40',
    icon: Shield,
    summaryRule:
      'Danışmanlık alımlarında görev tanımı, sözleşme ve rapor teslim/kabul tutanağı üzerinden ödeme yapılır.'
  }
}

function detectDosyaAlimTuru(dosya?: any): AlimTuruKey {
  const raw = String(dosya?.tur || dosya?.alim_turu || dosya?.ihale_tipi || '')
    .toLocaleLowerCase('tr-TR')
    .trim()
  if (
    raw.includes('yapim') ||
    raw.includes('yapım') ||
    raw.includes('hakediş') ||
    raw.includes('hakedis')
  ) {
    return 'yapim'
  }
  if (raw.includes('danisman') || raw.includes('danışman')) {
    return 'danismanlik'
  }
  if (raw.includes('hizmet')) {
    return 'hizmet'
  }
  return 'mal'
}

function buildLifecyclePhases(alimTuru: AlimTuruKey): LifecyclePhase[] {
  const isMal = alimTuru === 'mal'
  const isHizmet = alimTuru === 'hizmet'
  const isYapim = alimTuru === 'yapim'

  return [
    {
      id: 1,
      stepId: 1,
      code: 'FAZ 01',
      title: isYapim
        ? 'İhtiyaç Doğdu · Keşif & Poz Listesi'
        : isHizmet
          ? 'İhtiyaç Doğdu · Hizmet Kapsamı'
          : 'İhtiyaç Doğdu · Malzeme Listesi',
      shortTitle: 'İhtiyaç Doğdu',
      description: isYapim
        ? 'İmalat / ÇŞB poz kalemleri, metrajlar ve lüzum gerekçesi sisteme girilir.'
        : isHizmet
          ? 'Alınacak hizmet kalemleri, kapsamı ve lüzum müzekkeresi hazırlanır.'
          : 'Talep edilen malzeme kalemleri, miktarlar ve taşınır kodları girilir.',
      route: APP_ROUTES.HAZIRLIK_VE_IHTIYAC,
      actionLabel: 'İhtiyaç Listesini Aç',
      icon: Package,
      accentText: 'text-sky-600 dark:text-cyan-300',
      accentBg: 'bg-sky-50 dark:bg-cyan-500/15',
      accentBorder: 'border-sky-300 dark:border-cyan-400/50',
      selectedBg: 'bg-sky-50/70 dark:bg-cyan-950/30',
      btnClass: 'bg-sky-600 hover:bg-sky-700 text-white',
      docs: [
        {
          key: 'ihtiyac-listesi',
          label: isYapim ? 'İmalat / Poz İhtiyaç Listesi' : 'İhtiyaç Listesi',
          required: true
        },
        { key: 'ihtiyac-talep-formu', label: 'İhtiyaç Talep Formu' },
        { key: 'luzum-muzekkeresi', label: 'Lüzum Müzekkeresi' }
      ]
    },
    {
      id: 2,
      stepId: 2,
      code: 'FAZ 02',
      title: 'Fiyatlar Dağıtılacak · İstekli & Teklif Mektubu',
      shortTitle: 'Fiyatlar Dağıtılacak',
      description:
        'Piyasa fiyat araştırması için istekli firmalar seçilir; fiyat isteme mektupları ve teklif cetvelleri firmalara dağıtılır.',
      route: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI,
      actionLabel: 'Firmaları Seç & Teklif Dağıt',
      icon: Send,
      accentText: 'text-indigo-600 dark:text-indigo-300',
      accentBg: 'bg-indigo-50 dark:bg-indigo-500/15',
      accentBorder: 'border-indigo-300 dark:border-indigo-400/50',
      selectedBg: 'bg-indigo-50/70 dark:bg-indigo-950/30',
      btnClass: 'bg-indigo-600 hover:bg-indigo-700 text-white',
      docs: [
        {
          key: 'piyasa-fiyat-arastirma-gorevlendirmesi',
          label: 'Piyasa Araştırma Görevlendirmesi'
        },
        {
          key: 'arastirma-mektubu',
          aliases: ['fiyat-arastirma-mektubu', 'teklif-isteme-mektubu'],
          label: 'Teklif İsteme / Araştırma Mektubu',
          required: true
        },
        { key: 'birim-fiyat-teklif-mektubu', label: 'Birim Fiyat Teklif Mektubu' },
        {
          key: 'teklif-mektubu-dagitim-cizelgesi',
          aliases: ['dagitim-cizelgesi-karma', 'fiyat-arastirma-mektubu'],
          label: 'Teklif Mektubu Dağıtım Çizelgesi'
        }
      ]
    },
    {
      id: 3,
      stepId: 2,
      code: 'FAZ 03',
      title: 'Teklifler Toplandı · Maliyet & Piyasa Tutanağı',
      shortTitle: 'Teklifler Toplandı',
      description:
        'Firmalardan gelen birim fiyatlar matrise girilir; Yaklaşık Maliyet Hesap Cetveli ve Piyasa Fiyat Araştırma Tutanağı kesinleştirilip kilitlenir.',
      route: APP_ROUTES.PIYASA_FIYAT_ARASTIRMASI,
      actionLabel: 'Fiyat Matrisini Aç',
      icon: Calculator,
      accentText: 'text-blue-600 dark:text-blue-300',
      accentBg: 'bg-blue-50 dark:bg-blue-500/15',
      accentBorder: 'border-blue-300 dark:border-blue-400/50',
      selectedBg: 'bg-blue-50/70 dark:bg-blue-950/30',
      btnClass: 'bg-blue-600 hover:bg-blue-700 text-white',
      docs: [
        {
          key: 'yaklasik-maliyet-cetveli',
          aliases: ['yaklasik-maliyet-hesap-cetveli'],
          label: 'Yaklaşık Maliyet Hesap Cetveli',
          required: true
        },
        {
          key: 'piyasa-fiyat-arastirma-tutanagi',
          aliases: ['piyasa-arastirma-tutanagi'],
          label: 'Piyasa Fiyat Araştırma Tutanağı',
          required: true
        },
        { key: 'son-alim-fiyat-cetveli', label: 'Son Alım Fiyat Cetveli' }
      ]
    },
    {
      id: 4,
      stepId: 1,
      code: 'FAZ 04',
      title: 'Onaya Çıkış · Harcama Talimatı & Onay Belgesi',
      shortTitle: 'Onaya Çıkış',
      description:
        'Yaklaşık maliyet ve piyasa araştırması sonrası Harcama Yetkilisinin oluruna sunulur; Doğrudan Temin Onay Belgesi ve Harcama Talimatı imzalanır.',
      route: APP_ROUTES.HAZIRLIK_VE_IHTIYAC,
      actionLabel: 'Onay Belgelerini Aç',
      icon: ShieldCheck,
      accentText: 'text-violet-600 dark:text-violet-300',
      accentBg: 'bg-violet-50 dark:bg-violet-500/15',
      accentBorder: 'border-violet-300 dark:border-violet-400/50',
      selectedBg: 'bg-violet-50/70 dark:bg-violet-950/30',
      btnClass: 'bg-violet-600 hover:bg-violet-700 text-white',
      docs: [
        {
          key: 'dogrudan-temin-onay-belgesi',
          aliases: ['onay-belgesi'],
          label: 'Doğrudan Temin Onay Belgesi',
          required: true
        },
        { key: 'harcama-talimati', label: 'Harcama Talimatı', required: true },
        { key: 'komisyon-gorevlendirme-onayi', label: 'Komisyon Görevlendirme Onayı' }
      ]
    },
    {
      id: 5,
      stepId: 3,
      code: 'FAZ 05',
      title: isYapim
        ? 'Onay Sonrası · Yer Teslimi & Yapım Sözleşmesi'
        : isHizmet
          ? 'Onay Sonrası · Yüklenici & Hizmet Sözleşmesi'
          : 'Onay Sonrası · Sipariş, Sözleşme & Teslimat',
      shortTitle: isYapim ? 'Yer Teslimi & Sözleşme' : 'Sipariş & Sözleşme',
      description: isYapim
        ? 'Kazanan yüklenici ile yapım sözleşmesi imzalanır ve yer teslimi yapılarak işe başlanır.'
        : isHizmet
          ? 'Kazanan yükleniciye işin verildiği bildirilir ve hizmet sözleşmesi/sipariş düzenlenir.'
          : 'Kazanan yükleniciye sipariş verilir; fiziki mal teslimatında Ambar/Taşınır Yetkilisi tarafından Teslim Tesellüm düzenlenir.',
      mevzuatNote: isMal
        ? 'Teslim Tesellüm Belgesi yalnızca fiziki mal tesliminde ve ambardaki tek görevli (Taşınır Kayıt Yetkilisi) tarafından imzalanır.'
        : isHizmet
          ? 'Hizmet alımlarında Teslim-Tesellüm Belgesi yoktur; süreç Hizmet Kabul Tutanağı & Puantaj ile tamamlanır.'
          : undefined,
      route: APP_ROUTES.SIPARIS_VE_SOZLESME,
      actionLabel: 'Yüklenici & Sözleşmeyi Aç',
      icon: FileSignature,
      accentText: 'text-amber-600 dark:text-amber-300',
      accentBg: 'bg-amber-50 dark:bg-amber-500/15',
      accentBorder: 'border-amber-300 dark:border-amber-400/50',
      selectedBg: 'bg-amber-50/70 dark:bg-amber-950/25',
      btnClass: 'bg-amber-600 hover:bg-amber-700 text-white',
      docs: isMal
        ? [
            { key: 'kabul-edilen-teklif', label: 'Kabul Edilen Teklif / Sipariş', required: true },
            {
              key: 'dogrudan-temin-sozlesmesi',
              aliases: ['standart-sozlesme'],
              label: 'Doğrudan Temin Sözleşmesi'
            },
            {
              key: 'luzum-muzekkeresi-teslim-tesellum',
              aliases: ['teslim-tesellum-belgesi', 'teslim-tesellum'],
              label: 'Teslim Tesellüm Belgesi (Ambar)'
            }
          ]
        : [
            { key: 'kabul-edilen-teklif', label: 'Kabul Edilen Teklif / İş Emri', required: true },
            {
              key: 'dogrudan-temin-sozlesmesi',
              aliases: ['standart-sozlesme'],
              label: isYapim ? 'Yapım İşi Sözleşmesi' : 'Hizmet Sözleşmesi'
            }
          ]
    },
    {
      id: 6,
      stepId: 4,
      code: 'FAZ 06 · KAPANIŞ',
      title: isYapim
        ? 'Hakediş, Geçici/Kesin Kabul (KİK048-051) & Ödeme'
        : isHizmet
          ? 'Puantaj, Hizmet İşleri Kabul & Ödeme'
          : 'Muayene, Kabul, Taşınır (TİF) & Ödeme',
      shortTitle: isYapim
        ? 'KİK Kabul & Hakediş'
        : isHizmet
          ? 'Hizmet Kabul & Ödeme'
          : 'Muayene, TİF & Ödeme',
      description: isYapim
        ? 'İmalat tamamlandığında KİK048–KİK051 geçici/kesin kabul tutanakları ve hakediş ödeme emri düzenlenerek dosya kapatılır.'
        : isHizmet
          ? 'Hizmetin eksiksiz ifası Puantaj Cetveli ve Hizmet İşleri Kabul Tutanağı ile tespit edilip ödeme emri kesilir.'
          : 'Muayene Kabul Komisyonu tutanağı, Taşınır İşlem Fişi (TİF) ve Ödeme Emri Belgesi ile dosya kapatılır.',
      route: APP_ROUTES.KABUL_VE_ODEME,
      actionLabel: 'Kabul & Ödemeyi Aç',
      icon: ClipboardCheck,
      accentText: 'text-emerald-600 dark:text-emerald-300',
      accentBg: 'bg-emerald-50 dark:bg-emerald-500/15',
      accentBorder: 'border-emerald-300 dark:border-emerald-400/50',
      selectedBg: 'bg-emerald-50/70 dark:bg-emerald-950/25',
      btnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
      docs: isYapim
        ? [
            {
              key: 'kik048-gecici-kabul-teklif',
              aliases: ['kik048'],
              label: 'KİK048 Geçici Kabul Teklif Belgesi',
              required: true
            },
            {
              key: 'kik049-gecici-kabul-tutanagi',
              aliases: ['kik049'],
              label: 'KİK049 Geçici Kabul Tutanağı',
              required: true
            },
            {
              key: 'fatura-ve-odeme-belgesi',
              aliases: ['odeme-emri-belgesi'],
              label: 'Hakediş & Ödeme Emri Belgesi',
              required: true
            }
          ]
        : isHizmet
          ? [
              {
                key: 'hizmet-isleri-kabul-tutanagi',
                aliases: ['hizmet-kabul-tutanagi'],
                label: 'Hizmet İşleri Kabul Tutanağı',
                required: true
              },
              { key: 'muayene-kabul-komisyonu', label: 'Muayene & Kabul Komisyonu' },
              {
                key: 'fatura-ve-odeme-belgesi',
                aliases: ['odeme-emri-belgesi'],
                label: 'Fatura & Ödeme Emri Belgesi',
                required: true
              }
            ]
          : [
              {
                key: 'muayene-kabul-tutanagi',
                aliases: ['muayene-kabul-belgesi'],
                label: 'Muayene ve Kabul Tutanağı',
                required: true
              },
              { key: 'tasinir-islem-fisi', label: 'Taşınır İşlem Fişi (TİF)' },
              {
                key: 'fatura-ve-odeme-belgesi',
                aliases: ['odeme-emri-belgesi'],
                label: 'Fatura & Ödeme Emri Belgesi',
                required: true
              }
            ]
    }
  ]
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

function normalizeDocToken(raw?: string | null): string {
  if (!raw) return ''
  const cleaned = String(raw)
    .toLowerCase()
    .replace(/\.html$/i, '')
    .replace(/_/g, '-')
    .trim()
  try {
    const resolved = resolveTemplateKey(cleaned)
    if (resolved) return String(resolved).toLowerCase().trim()
  } catch {
    // fallback
  }
  return cleaned
}

export function DosyaSurecHaritasiView({
  activeDosyaId,
  activeDosya,
  currentStepId = 1,
  onClose,
  embedded = true
}: DosyaSurecHaritasiViewProps): React.JSX.Element {
  const navigate = useNavigate()
  const {
    loading,
    context,
    isStepUnlocked,
    bypassGuards,
    toggleBypassGuards,
    refreshGuards
  } = useStepGuards(activeDosyaId)

  const [selectedPhaseId, setSelectedPhaseId] = useState<number>(() =>
    currentStepId === 1 ? 1 : currentStepId === 2 ? 3 : currentStepId === 3 ? 5 : 6
  )
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false)

  // Gerçek snapshot kayıtlarını TANIM_Sablon ile birleştirerek çek (sablon_id & sablon_kodu tam eşleşsin)
  const { data: snapshotRecords = [], refetch: refetchSnapshots } = useQuery<SnapshotRecord[]>({
    queryKey: ['surec_haritasi_snapshots_v2', activeDosyaId],
    queryFn: async () => {
      if (!activeDosyaId || !window.electron?.ipcRenderer) return []
      const res = await window.electron.ipcRenderer.invoke(
        'db:query',
        `SELECT s.sablon_kodu, s.created_at, s.updated_at, t.ad AS sablon_adi, t.dosya_adi AS sablon_dosya_adi
         FROM DATA_TeminBelgeSnapshot s
         LEFT JOIN TANIM_Sablon t ON s.sablon_id = t.id
         WHERE s.dosya_id = ? AND (s.is_deleted = 0 OR s.is_deleted IS NULL)
         ORDER BY s.updated_at DESC, s.id DESC`,
        [activeDosyaId]
      )
      return res?.success && Array.isArray(res.data) ? res.data : []
    },
    enabled: Boolean(activeDosyaId),
    staleTime: 10000
  })

  const dosya = context?.dosya || activeDosya
  const alimTuru = useMemo(() => detectDosyaAlimTuru(dosya), [dosya])
  const alimMeta = ALIM_TURU_META[alimTuru]
  const AlimIcon = alimMeta.icon
  const phases = useMemo(() => buildLifecyclePhases(alimTuru), [alimTuru])

  const itemsCount = context?.kalemler?.length ?? 0
  const firmsCount = context?.firmalar?.length ?? 0
  const bidsCount = context?.teklifler ? Object.keys(context.teklifler).length : 0
  const isStep2Approved = dosya?.piyasa_fiyat_onay_durumu === 'onaylandi'
  const hasWinner = Boolean(context?.kazananFirmaId || dosya?.firma_id)

  // Tüm snapshot anahtarlarını normalize edip tarihleriyle eşle
  const snapshotDateByKey = useMemo(() => {
    const map = new Map<string, string>()
    for (const rec of snapshotRecords) {
      const dt = formatDateTR(rec.updated_at || rec.created_at) || 'Kayıtlı'
      const candidates = [
        rec.sablon_kodu,
        rec.sablon_dosya_adi,
        rec.sablon_adi
      ]
      for (const c of candidates) {
        const norm = normalizeDocToken(c)
        if (norm && !map.has(norm)) {
          map.set(norm, dt)
        }
      }
    }
    return map
  }, [snapshotRecords])

  const getDocSnapshotDate = (doc: PhaseDocSpec): string | null => {
    const keys = [doc.key, ...(doc.aliases || [])]
    for (const k of keys) {
      const norm = normalizeDocToken(k)
      if (snapshotDateByKey.has(norm)) return snapshotDateByKey.get(norm) || null
      for (const [snapKey, dt] of snapshotDateByKey.entries()) {
        if (snapKey.includes(norm) || norm.includes(snapKey)) return dt
      }
    }
    return null
  }

  const hasDocSnapshot = (keyOrDoc: string | PhaseDocSpec): boolean => {
    const doc: PhaseDocSpec =
      typeof keyOrDoc === 'string' ? { key: keyOrDoc, label: keyOrDoc } : keyOrDoc
    return Boolean(getDocSnapshotDate(doc))
  }

  // Her faz için gerçek canlı durum, tarih ve kontrol listesi
  const phaseStates = useMemo(() => {
    const map: Record<
      number,
      {
        status: 'done' | 'active' | 'pending'
        dateText: string | null
        summary: string
        checks: PhaseCheckItem[]
        unlocked: boolean
      }
    > = {}

    const phase1Date =
      formatDateTR(dosya?.dosya_acilis_tarihi || dosya?.dosya_tarihi || dosya?.created_at) ||
      getDocSnapshotDate({ key: 'ihtiyac-listesi', label: '' })
    const phase2Date =
      getDocSnapshotDate({
        key: 'arastirma-mektubu',
        aliases: ['fiyat-arastirma-mektubu', 'birim-fiyat-teklif-mektubu'],
        label: ''
      })
    const phase3Date =
      formatDateTR(dosya?.piyasa_fiyat_onay_tarihi || dosya?.maliyet_cetveli_tarihi) ||
      getDocSnapshotDate({
        key: 'piyasa-fiyat-arastirma-tutanagi',
        aliases: ['yaklasik-maliyet-cetveli', 'yaklasik-maliyet-hesap-cetveli'],
        label: ''
      })
    const phase4Date =
      formatDateTR(dosya?.onay_tarihi || dosya?.temin_tarihi) ||
      getDocSnapshotDate({
        key: 'dogrudan-temin-onay-belgesi',
        aliases: ['harcama-talimati'],
        label: ''
      })
    const phase5Date =
      formatDateTR(dosya?.sozlesme_tarihi || dosya?.siparis_tarihi) ||
      getDocSnapshotDate({
        key: 'dogrudan-temin-sozlesmesi',
        aliases: ['kabul-edilen-teklif'],
        label: ''
      })
    const phase6Date =
      formatDateTR(dosya?.muayene_tarihi || dosya?.fatura_tarihi || dosya?.odeme_tarihi) ||
      getDocSnapshotDate({
        key: 'muayene-kabul-tutanagi',
        aliases: ['hizmet-isleri-kabul-tutanagi', 'fatura-ve-odeme-belgesi'],
        label: ''
      })

    const hasOnayDoc =
      hasDocSnapshot('dogrudan-temin-onay-belgesi') || hasDocSnapshot('harcama-talimati')
    const hasSozlesmeDoc =
      hasDocSnapshot('dogrudan-temin-sozlesmesi') || hasDocSnapshot('kabul-edilen-teklif')
    const hasKabulDoc =
      hasDocSnapshot('muayene-kabul-tutanagi') ||
      hasDocSnapshot('hizmet-isleri-kabul-tutanagi') ||
      hasDocSnapshot('kik049-gecici-kabul-tutanagi') ||
      hasDocSnapshot('fatura-ve-odeme-belgesi')

    const doneFlags: Record<number, boolean> = {
      1: itemsCount > 0,
      2: firmsCount > 0 && (bidsCount > 0 || Boolean(phase2Date)),
      3: isStep2Approved,
      4: hasOnayDoc || Boolean(dosya?.onay_tarihi),
      5: hasSozlesmeDoc || Boolean(phase5Date),
      6: hasKabulDoc || Boolean(phase6Date)
    }

    // Yalnızca tamamlanmamış İLK faz "active" (SIRA BURADA) olur!
    const firstIncompleteId = [1, 2, 3, 4, 5, 6].find((id) => !doneFlags[id]) ?? 0

    const resolveStatus = (id: number): 'done' | 'active' | 'pending' => {
      if (doneFlags[id]) return 'done'
      if (id === firstIncompleteId) return 'active'
      return 'pending'
    }

    map[1] = {
      status: resolveStatus(1),
      dateText: phase1Date,
      summary: itemsCount > 0 ? `${itemsCount} kalem tanımlı` : 'Kalem girişi bekleniyor',
      unlocked: true,
      checks: [
        {
          id: 'p1_dosya',
          label: 'Dosya künyesi ve alım türü tanımlı',
          passed: Boolean(activeDosyaId),
          isMandatory: true
        },
        {
          id: 'p1_items',
          label: `İhtiyaç kalemleri girildi (${itemsCount} kalem)`,
          passed: itemsCount > 0,
          isMandatory: true
        },
        {
          id: 'p1_doc',
          label: 'İhtiyaç Listesi / Lüzum belgesi oluşturuldu',
          passed: hasDocSnapshot('ihtiyac-listesi') || hasDocSnapshot('luzum-muzekkeresi'),
          isMandatory: false
        }
      ]
    }

    map[2] = {
      status: resolveStatus(2),
      dateText: phase2Date,
      summary: firmsCount > 0 ? `${firmsCount} istekli firma seçildi` : 'İstekli firma bekleniyor',
      unlocked: isStepUnlocked(2),
      checks: [
        {
          id: 'p2_firms',
          label: `İstekli firmalar eklendi (${firmsCount} firma)`,
          passed: firmsCount > 0,
          isMandatory: true
        },
        {
          id: 'p2_min3',
          label: 'Mevzuat gereği en az 3 firmadan teklif istenmesi',
          passed: firmsCount >= 3,
          isMandatory: false
        },
        {
          id: 'p2_letter',
          label: 'Teklif İsteme Mektubu / Dağıtım hazırlandı',
          passed: Boolean(phase2Date),
          isMandatory: false
        }
      ]
    }

    map[3] = {
      status: resolveStatus(3),
      dateText: phase3Date,
      summary: isStep2Approved
        ? 'Onaylı & Kilitli'
        : bidsCount > 0
          ? `${bidsCount} fiyat girildi (Taslak)`
          : 'Teklif fiyatları bekleniyor',
      unlocked: isStepUnlocked(2),
      checks: [
        {
          id: 'p3_bids',
          label: `Firma birim fiyatları matrise girildi (${bidsCount} teklif)`,
          passed: bidsCount > 0,
          isMandatory: true
        },
        {
          id: 'p3_winner',
          label: 'En uygun / kazanan firma belirlendi',
          passed: hasWinner,
          isMandatory: true
        },
        {
          id: 'p3_lock',
          label: 'Piyasa Araştırması Onaylandı & Kilitlendi',
          passed: isStep2Approved,
          isMandatory: false
        }
      ]
    }

    map[4] = {
      status: resolveStatus(4),
      dateText: phase4Date,
      summary: hasOnayDoc || dosya?.onay_tarihi ? 'Onay / Talimat hazır' : 'Harcama onayı bekleniyor',
      unlocked: isStepUnlocked(2),
      checks: [
        {
          id: 'p4_onay',
          label: 'Doğrudan Temin Onay Belgesi oluşturuldu',
          passed: hasDocSnapshot('dogrudan-temin-onay-belgesi'),
          isMandatory: true
        },
        {
          id: 'p4_talimat',
          label: 'Harcama Talimatı oluşturuldu',
          passed: hasDocSnapshot('harcama-talimati'),
          isMandatory: false
        }
      ]
    }

    map[5] = {
      status: resolveStatus(5),
      dateText: phase5Date,
      summary:
        hasSozlesmeDoc || phase5Date
          ? 'Sipariş / Sözleşme hazır'
          : hasWinner
            ? 'Yüklenici hazır'
            : 'Yüklenici bekleniyor',
      unlocked: isStepUnlocked(3),
      checks: [
        {
          id: 'p5_winner',
          label: 'Kazanan yüklenici atandı',
          passed: hasWinner,
          isMandatory: true
        },
        {
          id: 'p5_contract',
          label: 'Kabul Edilen Teklif / Sözleşme oluşturuldu',
          passed: hasSozlesmeDoc,
          isMandatory: false
        }
      ]
    }

    map[6] = {
      status: resolveStatus(6),
      dateText: phase6Date,
      summary: hasKabulDoc || phase6Date ? 'Kabul / Ödeme kaydı var' : 'Kabul & ödeme bekleniyor',
      unlocked: isStepUnlocked(4),
      checks: [
        {
          id: 'p6_kabul',
          label:
            alimTuru === 'yapim'
              ? 'KİK048–KİK051 Geçici/Kesin Kabul Tutanağı'
              : alimTuru === 'hizmet'
                ? 'Hizmet İşleri Kabul Tutanağı & Puantaj'
                : 'Muayene ve Kabul Tutanağı & TİF',
          passed: hasKabulDoc,
          isMandatory: true
        },
        {
          id: 'p6_odeme',
          label: 'Fatura & Ödeme Emri Belgesi',
          passed: hasDocSnapshot('fatura-ve-odeme-belgesi'),
          isMandatory: false
        }
      ]
    }

    return map
  }, [
    activeDosyaId,
    alimTuru,
    bidsCount,
    dosya,
    firmsCount,
    hasWinner,
    isStep2Approved,
    isStepUnlocked,
    itemsCount,
    snapshotDateByKey
  ])

  const completedPhasesCount = phases.filter((p) => phaseStates[p.id]?.status === 'done').length
  const overallPercent = Math.round((completedPhasesCount / phases.length) * 100)
  const selectedPhase = phases.find((p) => p.id === selectedPhaseId) || phases[0]
  const selectedState = phaseStates[selectedPhase.id]
  const readyDocsCount = selectedPhase.docs.filter((d) => hasDocSnapshot(d)).length

  const handleOpenDocument = (doc: PhaseDocSpec): void => {
    if (onClose) onClose()
    useGlobalDocumentPreviewStore.getState().openDocument({
      documentId: doc.key,
      documentTitle: doc.label,
      dosyaId: activeDosyaId || undefined,
      invitedFirms: context?.firmalar || []
    })
  }

  const handleNavigate = (route: string): void => {
    navigate({ to: route as any })
    if (onClose) onClose()
  }

  const handleRefresh = async (): Promise<void> => {
    setIsRefreshing(true)
    try {
      await Promise.all([refreshGuards(), refetchSnapshots()])
    } finally {
      setTimeout(() => setIsRefreshing(false), 300)
    }
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return
      }
      if (e.key === 'Escape' && onClose) {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedPhaseId((prev) => (prev < phases.length ? prev + 1 : 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedPhaseId((prev) => (prev > 1 ? prev - 1 : phases.length))
      } else if (['1', '2', '3', '4', '5', '6'].includes(e.key)) {
        e.preventDefault()
        setSelectedPhaseId(Number(e.key))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phases.length, onClose])

  return (
    <div
      className={cn(
        'flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 select-none overflow-hidden',
        embedded
          ? 'h-[calc(100vh-116px)] min-h-[560px] w-full rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs'
          : 'fixed inset-0 z-[100] h-screen w-screen'
      )}
    >
      {/* 1. SABİT ÜST BAR */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <AlimIcon className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={cn(
                  'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border',
                  alimMeta.badgeClass
                )}
              >
                <span>{alimMeta.label}</span>
              </span>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {completedPhasesCount}/{phases.length} Faz Tamamlandı
              </span>
            </div>
            <h2 className="text-sm font-black text-slate-900 dark:text-white truncate mt-0.5">
              {dosya?.ad || dosya?.is_adi || dosya?.dosya_adi || `Aktif Dosya #${activeDosyaId ?? '-'}`}
            </h2>
          </div>
        </div>

        {/* Orta: Kompakt İlerleme Barı */}
        <div className="hidden md:flex items-center gap-3">
          <div className="w-44 lg:w-52">
            <div className="flex items-center justify-between text-[10px] font-bold mb-1">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Zap className="w-3 h-3 text-amber-500" />
                <span>Süreç İlerlemesi</span>
              </span>
              <span className="font-mono font-black text-blue-600 dark:text-cyan-300">
                %{overallPercent}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 transition-all duration-500"
                style={{ width: `${Math.max(4, overallPercent)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Sağ: Kilit Koruması + Yenile (+ Modal ise Kapat) */}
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

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-3 py-1.5 h-8.5 rounded-xl bg-slate-900 hover:bg-rose-600 dark:bg-slate-800 dark:hover:bg-rose-600 text-white text-xs font-bold transition-colors cursor-pointer border-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>Kapat</span>
            </button>
          )}
        </div>
      </header>

      {/* 2. EKRANA TAM SIĞAN 2 SÜTUNLU ANA ALAN */}
      <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* SOL SÜTUN: TEK KRONOLOJİK YAŞAM DÖNGÜSÜ ZAMAN ÇİZELGESİ (1 → 6) */}
        <aside className="lg:col-span-5 xl:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/50 flex flex-col min-h-0 overflow-hidden">
          <div className="shrink-0 px-4 py-2.5 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400" />
              <span>İhtiyaçtan Ödemeye Akış</span>
            </span>
            <span className="text-[10px] font-bold text-slate-400">1 → 6</span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3.5">
            <div className="relative pl-6 space-y-2.5">
              <div className="absolute left-[11px] top-3 bottom-3 w-0.5 bg-slate-200 dark:bg-slate-800 rounded-full" />

              {phases.map((phase) => {
                const PhaseIcon = phase.icon
                const st = phaseStates[phase.id]
                const isSelected = selectedPhaseId === phase.id
                const readyCount = phase.docs.filter((d) => hasDocSnapshot(d)).length

                return (
                  <div key={phase.id} className="relative">
                    <div
                      className={cn(
                        'absolute -left-6 top-3.5 w-6 h-6 rounded-full border-2 flex items-center justify-center z-10 transition-all',
                        st.status === 'done'
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : st.status === 'active'
                            ? 'bg-blue-600 border-blue-600 text-white shadow-xs shadow-blue-500/30'
                            : !st.unlocked
                              ? 'bg-amber-50 dark:bg-amber-950 border-amber-400 text-amber-600 dark:text-amber-400'
                              : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-500'
                      )}
                    >
                      {st.status === 'done' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : !st.unlocked ? (
                        <Lock className="w-3 h-3" />
                      ) : (
                        <span className="text-[10px] font-black">{phase.id}</span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedPhaseId(phase.id)}
                      onDoubleClick={() => handleNavigate(phase.route)}
                      className={cn(
                        'w-full text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer flex flex-col gap-1.5',
                        isSelected
                          ? cn(phase.selectedBg, phase.accentBorder, 'shadow-xs')
                          : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <PhaseIcon className={cn('w-3.5 h-3.5 shrink-0', phase.accentText)} />
                          <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                            {phase.shortTitle}
                          </span>
                          {st.status === 'active' && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-black bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300 shrink-0">
                              <Sparkles className="w-2.5 h-2.5" />
                              SIRA BURADA
                            </span>
                          )}
                        </div>

                        <span
                          className={cn(
                            'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold shrink-0',
                            st.dateText
                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                              : 'text-slate-400 dark:text-slate-500'
                          )}
                        >
                          <Calendar className="w-2.5 h-2.5" />
                          <span>{st.dateText || 'Bekliyor'}</span>
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400 truncate">
                          {st.summary}
                        </span>
                        <span
                          className={cn(
                            'font-bold shrink-0',
                            readyCount > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          )}
                        >
                          {readyCount}/{phase.docs.length} Evrak
                        </span>
                      </div>
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </aside>

        {/* SAĞ SÜTUN: SEÇİLİ FAZ DETAYI, MEVZUAT NOTU & TIKLANABİLİR BELGELER */}
        <section className="lg:col-span-7 xl:col-span-8 flex flex-col min-h-0 overflow-hidden bg-slate-50/60 dark:bg-slate-950/40">
          <div className="shrink-0 px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'text-[10px] font-black tracking-widest uppercase',
                    selectedPhase.accentText
                  )}
                >
                  {selectedPhase.code}
                </span>
                {selectedState.dateText && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    <Calendar className="w-2.5 h-2.5" />
                    <span>{selectedState.dateText}</span>
                  </span>
                )}
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white truncate mt-0.5">
                {selectedPhase.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {selectedPhase.description}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleNavigate(selectedPhase.route)}
              className={cn(
                'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs shadow-xs transition-all cursor-pointer active:scale-98 border-0 shrink-0',
                selectedPhase.btnClass
              )}
            >
              <span>{selectedPhase.actionLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-5 flex flex-col gap-4">
            <div className="px-3.5 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
              <Building2 className={cn('w-4 h-4 shrink-0 mt-0.5', selectedPhase.accentText)} />
              <span>
                <strong className="text-slate-800 dark:text-slate-100">{alimMeta.label}:</strong>{' '}
                {selectedPhase.mevzuatNote || alimMeta.summaryRule}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Durum Kontrol Listesi */}
              <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-3 shadow-2xs">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Shield className={cn('w-4 h-4', selectedPhase.accentText)} />
                    <span>Aşama Durum Kontrolü</span>
                  </h4>
                  <span className="text-[11px] font-mono font-bold text-slate-500">
                    {selectedState.checks.filter((c) => c.passed).length}/
                    {selectedState.checks.length}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {selectedState.checks.map((chk) => (
                    <div
                      key={chk.id}
                      className={cn(
                        'p-3 rounded-xl border flex items-center justify-between gap-2',
                        chk.passed
                          ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/30'
                          : chk.isMandatory
                            ? 'bg-amber-50/70 dark:bg-amber-500/10 border-amber-200/90 dark:border-amber-500/35'
                            : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700/70'
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {chk.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        )}
                        <span
                          className={cn(
                            'text-xs font-bold',
                            chk.passed
                              ? 'text-emerald-900 dark:text-emerald-200'
                              : 'text-slate-800 dark:text-slate-100'
                          )}
                        >
                          {chk.label}
                        </span>
                      </div>
                      <span
                        className={cn(
                          'px-1.5 py-0.5 rounded text-[9px] font-black uppercase shrink-0',
                          chk.passed
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                            : chk.isMandatory
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                              : 'bg-slate-200/80 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                        )}
                      >
                        {chk.passed ? 'TAMAM' : chk.isMandatory ? 'ZORUNLU' : 'ÖNERİLEN'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Aşama Resmî Belgeleri (Tek Tıkla Doğrudan Belgeyi Üret / Önizle) */}
              <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-3 shadow-2xs">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <FileText className={cn('w-4 h-4', selectedPhase.accentText)} />
                    <span>Aşama Resmî Belgeleri</span>
                  </h4>
                  <span className="text-[11px] font-bold text-slate-500">
                    {readyDocsCount}/{selectedPhase.docs.length} Hazır
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {selectedPhase.docs.map((doc) => {
                    const snapDate = getDocSnapshotDate(doc)
                    const ready = Boolean(snapDate)
                    return (
                      <button
                        key={doc.key}
                        type="button"
                        onClick={() => handleOpenDocument(doc)}
                        className={cn(
                          'w-full text-left px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all cursor-pointer group',
                          ready
                            ? 'bg-emerald-50/70 hover:bg-emerald-100/70 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 border-emerald-200/80 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                            : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/40 dark:hover:bg-slate-800 border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                        )}
                        title="Belgeyi doğrudan aç / üret"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {ready ? (
                            <FileCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          ) : (
                            <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{doc.label}</div>
                            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                              {snapDate ? `Kayıt: ${snapDate}` : 'Tıkla ve oluştur'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-full text-[9px] font-black uppercase',
                              ready
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                                : 'bg-slate-200/80 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                            )}
                          >
                            {ready ? 'HAZIR ✓' : 'EKSİK'}
                          </span>
                          <Eye className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-cyan-400 transition-colors" />
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 3. SABİT ALT BAR */}
      <footer className="shrink-0 px-4 sm:px-5 py-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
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
            {snapshotRecords.length} Kayıtlı Evrak
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-3 text-[10px]">
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">
              ↑ ↓
            </kbd>{' '}
            Faz Seç
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">
              1-6
            </kbd>{' '}
            Hızlı Geçiş
          </span>
        </div>
      </footer>
    </div>
  )
}

export function DosyaSurecHaritasiScreen(): React.JSX.Element {
  const activeDosyaId = useWorkspaceStore((s) => s.activeDosyaId)
  return (
    <div className="w-full animate-in fade-in duration-150">
      <DosyaSurecHaritasiView activeDosyaId={activeDosyaId} embedded={true} />
    </div>
  )
}

export function DosyaSurecHaritasiModal({
  isOpen,
  onClose,
  activeDosyaId,
  activeDosya,
  currentStepId = 1
}: DosyaSurecHaritasiModalProps): React.JSX.Element | null {
  if (!isOpen) return null
  const content = (
    <DosyaSurecHaritasiView
      activeDosyaId={activeDosyaId}
      activeDosya={activeDosya}
      currentStepId={currentStepId}
      onClose={onClose}
      embedded={false}
    />
  )
  return typeof document !== 'undefined' ? createPortal(content, document.body) : content
}

export default DosyaSurecHaritasiScreen
