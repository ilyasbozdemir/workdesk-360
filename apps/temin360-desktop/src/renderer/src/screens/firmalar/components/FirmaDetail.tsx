import React, { useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Download,
  Edit2,
  ExternalLink,
  FileText,
  Info,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Power,
  PowerOff,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
  Trophy,
  User,
  Users
} from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { FirmaGecmisTeminler } from './FirmaGecmisTeminler'
import { FirmaFaturalariTab } from './FirmaFaturalariTab'
import { FirmaKisilerTab } from './FirmaKisilerTab'
import { FirmaBankaHesaplariTab } from './FirmaBankaHesaplariTab'
import { FirmaIletisimNotlariTab } from './FirmaIletisimNotlariTab'
import { FirmaMailModal } from './FirmaMailModal'
import { CopyButton, FirmaDetailOverview, ImzaSirkuleriBadge } from './FirmaDetailOverview'
import { exportService } from '../../../services/export/exportPlatform'
import { firmVCardMapper } from '../../../services/export/mappers/TeminExportMappers'
import {
  useFirmaIliskiOzeti,
  useFirmaKisileriHooks,
  type Firma,
  type FirmaIliskiOzeti
} from '../firmalar.hooks'
import {
  formatFirmaKonum,
  getFirmaKimlik,
  getImzaSirkuleriDurumu,
  normalizeSqliteTimestamp
} from '../firmalar.utils'
import { formatDate } from '../../../utils/formatters'
import { cn } from '../../../utils/cn'

export type FirmaDetailRecord = Firma & Record<string, any>

export type FirmaDetailTab = 'info' | 'kisiler' | 'banka' | 'notlar' | 'teminler' | 'faturalar'

interface FirmaDetailProps {
  firmaId: number
  /** react-query `firmalar` önbelleğinden türetilen GÜNCEL kayıt (snapshot değil). */
  firma: FirmaDetailRecord | null
  initialTab?: FirmaDetailTab
  isLoading: boolean
  isError: boolean
  errorMessage?: string | null
  onRetry: () => void
  onBack: () => void
  onEdit: (firma: FirmaDetailRecord) => void
  onDelete: (firma: FirmaDetailRecord) => void
  onToggleAktiflik: (firma: FirmaDetailRecord) => void
  isBusy?: boolean
}

type DetailTab = FirmaDetailTab

// ---------------------------------------------------------------------------
// Durum ekranları (loading / error / not-found)
// ---------------------------------------------------------------------------

const DetailSkeleton: React.FC = () => (
  <div className="space-y-4" aria-busy="true" aria-label="Firma yükleniyor">
    <div className="h-36 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex gap-4">
      <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
      <div className="flex-1 space-y-3">
        <div className="h-3 w-40 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
        <div className="h-5 w-2/3 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
        <div className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
      </div>
    </div>
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-16 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse" />
      ))}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {[0, 1].map((i) => (
        <div key={i} className="h-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 animate-pulse" />
      ))}
    </div>
  </div>
)

const StateMessage: React.FC<{
  icon: React.ElementType
  tone: 'error' | 'neutral'
  title: string
  description: string
  children?: React.ReactNode
}> = ({ icon: Icon, tone, title, description, children }) => (
  <div className="flex flex-col items-center justify-center text-center py-16 px-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
    <div
      className={cn(
        'w-12 h-12 rounded-2xl flex items-center justify-center mb-3',
        tone === 'error'
          ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400'
          : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
      )}
    >
      <Icon className="w-6 h-6" />
    </div>
    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">{title}</h3>
    <p className="text-xs text-slate-500 mt-1 max-w-md">{description}</p>
    {children && <div className="mt-4 flex gap-2">{children}</div>}
  </div>
)

// ---------------------------------------------------------------------------
// Ana bileşen
// ---------------------------------------------------------------------------

export const FirmaDetail: React.FC<FirmaDetailProps> = ({
  firmaId,
  firma,
  initialTab,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  onBack,
  onEdit,
  onDelete,
  onToggleAktiflik,
  isBusy
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>(initialTab ?? 'info')
  const [isMailModalOpen, setIsMailModalOpen] = useState(false)
  const [firmaLogo, setFirmaLogo] = useState<string | null>(null)

  React.useEffect(() => {
    if (!firmaId || !window.electron?.ipcRenderer) {
      setFirmaLogo(null)
      return
    }
    let cancelled = false
    const key = `firma_logo_${firmaId}`
    const loadLogo = (): void => {
      window.electron.ipcRenderer
        .invoke('db:get-settings')
        .then((res: { success?: boolean; data?: Record<string, string> }) => {
          if (cancelled || !res?.success || !res.data) return
          setFirmaLogo(res.data[key] || null)
        })
        .catch(() => {})
    }
    loadLogo()
    const onLogoChanged = (ev: Event): void => {
      const detail = (ev as CustomEvent<{ firmaId?: number }>).detail
      if (!detail?.firmaId || detail.firmaId === firmaId) loadLogo()
    }
    window.addEventListener('firma_logo_changed', onLogoChanged)
    return () => {
      cancelled = true
      window.removeEventListener('firma_logo_changed', onLogoChanged)
    }
  }, [firmaId])

  React.useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab)
    }
  }, [firmaId, initialTab])
  const { kisiler, isLoadingKisiler } = useFirmaKisileriHooks(firmaId, false)
  const { iliskiOzeti, isLoadingIliskiOzeti, isIliskiOzetiError, refetchIliskiOzeti } =
    useFirmaIliskiOzeti(firmaId)

  const isPasif = firma?.aktif_mi === 0
  const isGercek = firma?.firma_tipi === 'GERCEK'

  // ---- Üst araç çubuğu (tüm durumlarda geri dönüş mümkün) ----
  const toolbar = (
    <div className="sticky top-0 z-20 -mx-4 sm:-mx-6 -mt-4 sm:-mt-6 px-4 sm:px-6 py-2.5 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
      <nav className="flex items-center gap-1.5 min-w-0 text-xs" aria-label="Breadcrumb">
        <Button
          variant="ghost"
          onClick={onBack}
          className="h-8 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-2xs shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5 sm:mr-1.5" />
          <span className="hidden sm:inline">Firmalar</span>
        </Button>
        {firma && (
          <>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="font-semibold text-slate-700 dark:text-slate-200 truncate" title={firma.unvan}>
              {firma.unvan}
            </span>
          </>
        )}
      </nav>

      {firma && (
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="outline"
            onClick={() => onToggleAktiflik(firma)}
            disabled={isBusy}
            title={isPasif ? 'Firmayı yeniden aktifleştir' : 'Firmayı pasife al'}
            className={cn(
              'h-8 px-2.5 text-xs font-semibold rounded-xl gap-1.5',
              isPasif
                ? 'text-emerald-700 border-emerald-200 hover:bg-emerald-50 dark:text-emerald-300 dark:border-emerald-900 dark:hover:bg-emerald-950/40'
                : 'text-slate-700 border-slate-200 hover:bg-slate-100 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800'
            )}
          >
            {isPasif ? <Power className="w-3.5 h-3.5" /> : <PowerOff className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{isPasif ? 'Aktifleştir' : 'Pasife Al'}</span>
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const safeSlug = String(firma.unvan || `firma-${firma.id}`)
                .toLowerCase()
                .replace(/[^a-z0-9ğüşöçıİĞÜŞÖÇ]+/gi, '-')
                .replace(/^-+|-+$/g, '')
                .slice(0, 60)
              void exportService.export({
                format: 'vcard',
                data: [firmVCardMapper.map(firma as any)],
                options: {
                  version: '4.0',
                  fileNameBase: safeSlug || `firma-${firma.id}`,
                  sourceModule: 'temin360.firmalar.detail'
                }
              })
            }}
            disabled={isBusy}
            title="Bu firmanın rehber dosyasını (.vcf) indir"
            className="h-8 px-2.5 text-xs font-semibold rounded-xl gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Rehber (.vcf)</span>
          </Button>
          <Button
            variant="outline"
            onClick={() => onDelete(firma)}
            disabled={isBusy}
            title="Firmayı sil (ilişkili kayıtlar kontrol edilir)"
            className="h-8 px-2.5 text-xs font-semibold rounded-xl gap-1.5 text-rose-600 border-rose-200 hover:bg-rose-50 dark:text-rose-400 dark:border-rose-900/60 dark:hover:bg-rose-950/30"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Sil</span>
          </Button>
          <Button
            onClick={() => onEdit(firma)}
            disabled={isBusy}
            className="h-8 px-3 text-xs font-semibold rounded-xl gap-1.5 bg-blue-600 hover:bg-blue-700 text-white shadow-xs"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Düzenle</span>
          </Button>
        </div>
      )}
    </div>
  )

  const wrapper = (content: React.ReactNode) => (
    <div className="p-4 sm:p-6 flex flex-col gap-4 w-full h-full overflow-y-auto max-h-full animate-in fade-in duration-300">
      {toolbar}
      {content}
    </div>
  )

  // ---- Durumlar ----
  if (isLoading && !firma) return wrapper(<DetailSkeleton />)

  if (isError && !firma) {
    return wrapper(
      <StateMessage
        icon={AlertCircle}
        tone="error"
        title="Firma bilgileri yüklenemedi"
        description={errorMessage || 'Veritabanından firma bilgisi alınırken bir hata oluştu.'}
      >
        <Button variant="outline" onClick={onRetry} className="h-8 text-xs gap-1.5 rounded-xl">
          <RefreshCw className="w-3.5 h-3.5" /> Tekrar Dene
        </Button>
        <Button variant="ghost" onClick={onBack} className="h-8 text-xs rounded-xl">
          Listeye Dön
        </Button>
      </StateMessage>
    )
  }

  if (!firma) {
    return wrapper(
      <StateMessage
        icon={Building2}
        tone="neutral"
        title="Firma bulunamadı"
        description="Bu firma kaydı silinmiş veya artık mevcut değil. Güncel firma listesine dönebilirsiniz."
      >
        <Button onClick={onBack} className="h-8 text-xs rounded-xl gap-1.5">
          <ArrowLeft className="w-3.5 h-3.5" /> Firma Listesine Dön
        </Button>
      </StateMessage>
    )
  }

  // ---- Türetilmiş görünüm verileri ----
  const kimlik = getFirmaKimlik(firma)
  const konum = formatFirmaKonum(firma)
  const imza = getImzaSirkuleriDurumu(firma.imza_sirkuleri_bitis_tarihi)
  const ozet: FirmaIliskiOzeti | null = iliskiOzeti

  const metricValue = (v: number | undefined) =>
    isLoadingIliskiOzeti ? null : isIliskiOzetiError || v === undefined ? '—' : v

  const metrics: Array<{
    key: string
    label: string
    value: number | string | null
    icon: React.ElementType
    tab: DetailTab
    tone: string
  }> = [
    { key: 'temin', label: 'Temin Dosyası', value: metricValue(ozet?.teminTeklifSayisi), icon: ClipboardList, tab: 'teminler', tone: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50 dark:text-blue-400' },
    { key: 'kazanilan', label: 'Kazanılan Dosya', value: metricValue(ozet?.kazanilanDosyaSayisi), icon: Trophy, tab: 'teminler', tone: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-400' },
    { key: 'fatura', label: 'Fatura', value: metricValue(ozet?.faturaSayisi), icon: FileText, tab: 'faturalar', tone: 'text-violet-600 bg-violet-50 dark:bg-violet-950/50 dark:text-violet-400' },
    { key: 'kisi', label: 'Yetkili / Kişi', value: metricValue(ozet?.kisiSayisi), icon: Users, tab: 'kisiler', tone: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 dark:text-indigo-400' },
    { key: 'banka', label: 'Banka Hesabı', value: metricValue(ozet?.bankaHesabiSayisi), icon: Banknote, tab: 'banka', tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-400' },
    { key: 'not', label: 'İletişim Notu', value: metricValue(ozet?.iletisimNotuSayisi), icon: MessageSquare, tab: 'notlar', tone: 'text-sky-600 bg-sky-50 dark:bg-sky-950/50 dark:text-sky-400' }
  ]

  const countSuffix = (v: number | undefined) => (ozet && v !== undefined ? ` (${v})` : '')
  const tabs: Array<{ id: DetailTab; label: string; icon: React.ElementType }> = [
    { id: 'info', label: 'Genel Bakış', icon: Info },
    { id: 'kisiler', label: `Yetkililer${countSuffix(ozet?.kisiSayisi)}`, icon: Users },
    { id: 'banka', label: `Banka Hesapları${countSuffix(ozet?.bankaHesabiSayisi)}`, icon: CreditCard },
    { id: 'notlar', label: `İletişim Notları${countSuffix(ozet?.iletisimNotuSayisi)}`, icon: MessageSquare },
    { id: 'teminler', label: `Temin Geçmişi${countSuffix(ozet?.teminTeklifSayisi)}`, icon: ClipboardList },
    { id: 'faturalar', label: `Faturalar${countSuffix(ozet?.faturaSayisi)}`, icon: FileText }
  ]

  const phoneValue = firma.telefon || firma.birincil_kisi_telefon || null
  const emailValue = firma.email || firma.kep_adresi || null
  const fullAddress = [firma.adres, konum, firma.posta_kodu].filter(Boolean).join(', ') || null
  const cleanTelHref = phoneValue ? `tel:${phoneValue.replace(/[^\d+]/g, '')}` : null

  const openExternalLink = (href: string, label: string): void => {
    console.info(`[FirmaDetail] ${label} tetiklendi:`, href)
    const shellApi = (window as any).electron?.openExternal
    if (typeof shellApi === 'function') {
      Promise.resolve(shellApi(href)).catch((err) => {
        console.warn(`[FirmaDetail] ${label} openExternal hatası:`, err)
      })
      return
    }
    if (window.electron?.ipcRenderer) {
      window.electron.ipcRenderer
        .invoke('shell:openExternal', href)
        .catch((err) => {
          console.warn(`[FirmaDetail] ${label} shell:openExternal hatası:`, err)
        })
      return
    }
    window.open(href, '_self')
  }

  const quickFacts: Array<{
    icon: React.ElementType
    label: string
    value: string | null
    copyValue?: string | null
    sub?: string | null
    mono?: boolean
    actions?: React.ReactNode
  }> = [
    { icon: ShieldAlert, label: kimlik.etiket === 'VKN' ? 'Vergi No' : 'T.C. Kimlik No', value: kimlik.deger, sub: firma.vergi_dairesi ? `${firma.vergi_dairesi} V.D.` : null, mono: true },
    {
      icon: Phone,
      label: 'Telefon',
      value: phoneValue,
      sub: !firma.telefon && firma.birincil_kisi_telefon ? 'Birincil kişi' : null,
      mono: true,
      actions: cleanTelHref ? (
        <button
          type="button"
          onClick={() => openExternalLink(cleanTelHref, 'Ara (tel:)')}
          title={`Telefonla ara (${cleanTelHref})`}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 dark:text-emerald-300 text-[10px] font-semibold transition-colors cursor-pointer"
        >
          <Phone className="w-2.5 h-2.5" />
          Ara
        </button>
      ) : null
    },
    {
      icon: Mail,
      label: 'E-posta',
      value: emailValue,
      sub: !firma.email && firma.kep_adresi ? 'KEP adresi' : null,
      actions: emailValue ? (
        <div className="flex flex-wrap items-center gap-1 mt-1">
          <button
            type="button"
            onClick={() => setIsMailModalOpen(true)}
            title="E-posta gönderme ekranını aç (Kayıtlı SMTP veya farklı hesap)"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:hover:bg-blue-900/60 dark:text-blue-300 text-[10px] font-semibold transition-colors cursor-pointer"
          >
            <Send className="w-2.5 h-2.5" />
            E-posta Gönder
          </button>
          <button
            type="button"
            onClick={() =>
              openExternalLink(`mailto:${encodeURIComponent(emailValue.trim())}`, 'Mailto')
            }
            title="Varsayılan mail uygulamasında (farklı hesapla) aç"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 text-[10px] font-semibold transition-colors cursor-pointer"
          >
            <ExternalLink className="w-2.5 h-2.5" />
            Mailto
          </button>
        </div>
      ) : null
    },
    {
      icon: MapPin,
      label: 'Konum',
      value: konum || null,
      copyValue: fullAddress,
      sub: firma.adres || null
    }
  ]

  return wrapper(
    <>
      {/* UYARILAR */}
      {firma.kara_liste === 1 && (
        <div role="alert" className="bg-rose-500/10 border border-rose-500/40 p-3.5 rounded-2xl flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h3 className="font-bold text-rose-700 dark:text-rose-400 text-xs uppercase tracking-wide">
              Yasaklı / Kara Listedeki Firma
            </h3>
            <p className="text-xs text-rose-600 dark:text-rose-300 mt-0.5">
              Bu firma kurumsal güvenlik veya performans nedeniyle kara listeye alınmıştır.
              {firma.kara_liste_neden && (
                <>
                  {' '}
                  <strong>Gerekçe:</strong> {firma.kara_liste_neden}
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {isPasif && (
        <div className="bg-slate-100 dark:bg-slate-900 border border-slate-300/70 dark:border-slate-700 p-3 rounded-2xl flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <PowerOff className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-600 dark:text-slate-300">
              <strong>Bu firma pasif durumda.</strong> Kayıt ve geçmiş ilişkileri korunmaktadır.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => onToggleAktiflik(firma)}
            disabled={isBusy}
            className="h-7 px-2.5 text-[11px] font-semibold rounded-lg shrink-0 gap-1 text-emerald-700 border-emerald-200 hover:bg-emerald-50 dark:text-emerald-300 dark:border-emerald-900"
          >
            <Power className="w-3 h-3" /> Aktifleştir
          </Button>
        </div>
      )}

      {(imza.durum === 'suresi_doldu' || imza.durum === 'yaklasiyor') && (
        <div
          className={cn(
            'p-3 rounded-2xl flex items-start gap-2.5 border',
            imza.durum === 'suresi_doldu'
              ? 'bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60'
              : 'bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/60'
          )}
        >
          <CalendarClock
            className={cn('w-4 h-4 shrink-0 mt-0.5', imza.durum === 'suresi_doldu' ? 'text-rose-600' : 'text-amber-600')}
          />
          <p className={cn('text-xs', imza.durum === 'suresi_doldu' ? 'text-rose-700 dark:text-rose-300' : 'text-amber-800 dark:text-amber-300')}>
            <strong>İmza sirküleri {imza.durum === 'suresi_doldu' ? 'süresi dolmuş' : 'süresi yaklaşıyor'}:</strong>{' '}
            {formatDate(firma.imza_sirkuleri_bitis_tarihi)}
            {imza.durum === 'suresi_doldu'
              ? ` (${Math.abs(imza.kalanGun ?? 0)} gün önce). Güncel imza sirkülerini temin ederek firma bilgilerini düzenleyin.`
              : ` (${imza.kalanGun} gün kaldı).`}
          </p>
        </div>
      )}

      {/* ÜST BİLGİ KARTI */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-start gap-4 p-4 sm:p-5">
          <div
            className={cn(
              'w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border overflow-hidden',
              firmaLogo
                ? 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700'
                : firma.kara_liste === 1
                  ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 border-rose-200/60 dark:border-rose-900/60'
                  : isPasif
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700'
                    : 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border-blue-200/60 dark:border-blue-800/60'
            )}
          >
            {firmaLogo ? (
              <img src={firmaLogo} alt={firma.unvan} className="w-full h-full object-contain p-1.5" />
            ) : isGercek ? (
              <User className="w-7 h-7" />
            ) : (
              <Building2 className="w-7 h-7" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
              {firma.firma_kodu && (
                <span className="font-mono font-bold text-[11px] text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200/60 dark:border-blue-900/40 px-2 py-0.5 rounded-md">
                  {firma.firma_kodu}
                </span>
              )}
              <span
                className={cn(
                  'text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider',
                  isGercek
                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                    : 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                )}
              >
                {isGercek ? 'Gerçek Kişi' : 'Tüzel Kişi'}
                {!isGercek && firma.sirket_turu ? ` · ${firma.sirket_turu}` : ''}
              </span>
              {firma.e_fatura_mukellefi_mi === 1 && (
                <span className="text-[10px] font-semibold bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 px-2 py-0.5 rounded-md">
                  E-Fatura
                </span>
              )}
              {isPasif ? (
                <span className="text-[10px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full">
                  Pasif
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-200/60 dark:border-emerald-900/40">
                  <CheckCircle2 className="w-3 h-3" /> Aktif
                </span>
              )}
              {firma.kara_liste === 1 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950 px-2 py-0.5 rounded-full">
                  <AlertTriangle className="w-3 h-3" /> Kara Liste
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
              {firma.unvan}
            </h2>
            {firma.istigal_konusu && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2" title={firma.istigal_konusu}>
                {firma.istigal_konusu}
              </p>
            )}
          </div>
        </div>

        {/* Hızlı bilgi şeridi */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border-t border-slate-100 dark:border-slate-800 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-slate-800">
          {quickFacts.map(({ icon: Icon, label, value, copyValue, sub, mono, actions }) => (
            <div key={label} className="group/row px-4 py-3 flex items-start gap-2.5 min-w-0">
              <Icon className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</div>
                <div className="flex items-center gap-1 min-w-0 flex-wrap">
                  <span
                    className={cn(
                      'text-xs font-semibold truncate',
                      value ? 'text-slate-800 dark:text-slate-100' : 'text-slate-300 dark:text-slate-600',
                      mono && value && 'font-mono'
                    )}
                    title={(copyValue || value) ?? undefined}
                  >
                    {value || 'Belirtilmemiş'}
                  </span>
                  {(copyValue || value) && (
                    <CopyButton
                      value={copyValue || value || ''}
                      label={label === 'Konum' ? 'Tam Adres' : label}
                    />
                  )}
                  {label === 'Telefon' && actions}
                </div>
                {sub && (
                  <div className="text-[11px] text-slate-500 truncate" title={sub}>
                    {sub}
                  </div>
                )}
                {label !== 'Telefon' && actions}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 bg-slate-50/70 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
          <span>
            Kayıt tarihi:{' '}
            <strong className="text-slate-700 dark:text-slate-300">
              {formatDate(normalizeSqliteTimestamp(firma.created_at), { fallback: '—' })}
            </strong>
          </span>
          <span>
            Son güncelleme:{' '}
            <strong className="text-slate-700 dark:text-slate-300">
              {formatDate(normalizeSqliteTimestamp(firma.updated_at), { includeTime: true, fallback: '—' })}
            </strong>
          </span>
          {firma.imza_yetkilisi && (
            <span>
              İmza yetkilisi: <strong className="text-slate-700 dark:text-slate-300">{firma.imza_yetkilisi}</strong>
              <ImzaSirkuleriBadge tarih={firma.imza_sirkuleri_bitis_tarihi} />
            </span>
          )}
        </div>
      </div>

      {/* İLİŞKİ ÖZETİ METRİKLERİ */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {metrics.map(({ key, label, value, icon: Icon, tab, tone }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={cn(
              'px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border text-left shadow-2xs flex items-center gap-2.5 transition-all cursor-pointer hover:border-blue-400',
              activeTab === tab && tab !== 'info'
                ? 'border-blue-400 ring-1 ring-blue-500/20'
                : 'border-slate-200/80 dark:border-slate-800'
            )}
          >
            <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', tone)}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              {value === null ? (
                <div className="h-4 w-8 rounded bg-slate-100 dark:bg-slate-800 animate-pulse mb-0.5" />
              ) : (
                <div className="text-base font-extrabold font-mono text-slate-900 dark:text-white leading-tight">
                  {value}
                </div>
              )}
              <div className="text-[10px] font-semibold text-slate-500 truncate">{label}</div>
            </div>
          </button>
        ))}
      </div>
      {isIliskiOzetiError && (
        <div className="-mt-2 flex items-center gap-2 text-[11px] text-rose-600">
          <AlertCircle className="w-3.5 h-3.5" /> İlişki özeti alınamadı.
          <button type="button" onClick={() => refetchIliskiOzeti()} className="font-semibold underline cursor-pointer">
            Tekrar dene
          </button>
        </div>
      )}

      {/* SEKMELER */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-2xs">
        <div className="px-3 sm:px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 rounded-t-2xl overflow-x-auto">
          <div role="tablist" className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 min-w-max">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                role="tab"
                aria-selected={activeTab === id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
                  activeTab === id
                    ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 shadow-xs border border-slate-200/90 dark:border-slate-700'
                    : 'border border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-white/50 dark:hover:bg-slate-800/50'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className={cn('p-4 sm:p-5', activeTab === 'info' && 'bg-slate-50/60 dark:bg-slate-950/30 rounded-b-2xl')}>
          {activeTab === 'info' && (
            <FirmaDetailOverview
              firma={firma}
              kisiler={kisiler}
              isLoadingKisiler={isLoadingKisiler}
              onGoToKisiler={() => setActiveTab('kisiler')}
            />
          )}
          {activeTab === 'kisiler' && <FirmaKisilerTab firmaId={firma.id} />}
          {activeTab === 'banka' && (
            <FirmaBankaHesaplariTab firmaId={firma.id} defaultAccountHolder={firma.unvan} />
          )}
          {activeTab === 'notlar' && (
            <FirmaIletisimNotlariTab firmaId={firma.id} defaultGorusulenKisi={firma.birincil_kisi_adi} />
          )}
          {activeTab === 'teminler' && (
            <FirmaGecmisTeminler firmaId={firma.id} firmaUnvan={firma.unvan} />
          )}
          {activeTab === 'faturalar' && (
            <FirmaFaturalariTab
              firmaId={firma.id}
              firmaUnvan={firma.unvan}
              vergiNo={firma.vergi_no}
              onFaturalarLoaded={() => void refetchIliskiOzeti()}
            />
          )}
        </div>
      </div>
      {emailValue && (
        <FirmaMailModal
          isOpen={isMailModalOpen}
          onClose={() => setIsMailModalOpen(false)}
          firmaUnvan={firma.unvan}
          toEmail={emailValue}
        />
      )}
    </>
  )
}
