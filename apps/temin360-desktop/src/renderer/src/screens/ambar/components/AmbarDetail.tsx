import React, { useMemo, useState } from 'react'
import {
  Archive,
  ArrowLeft,
  Boxes,
  CheckCircle2,
  ChevronRight,
  Edit2,
  FileText,
  Globe,
  Info,
  Layers,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Trash2,
  TrendingUp
} from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { cn } from '../../../utils/cn'
import { Ambar, AmbarHareket, AmbarStok, TifKayit } from '../ambar.hooks'
import { AmbarStoklarTab } from './AmbarStoklarTab'
import { AmbarHareketlerTab } from './AmbarHareketlerTab'
import { AmbarTiflerTab } from './AmbarTiflerTab'

type DetailTab = 'overview' | 'stoklar' | 'hareketler' | 'tifler'

interface AmbarDetailProps {
  ambar: Ambar
  stoklar: AmbarStok[]
  hareketler: AmbarHareket[]
  tifler: TifKayit[]
  onBack: () => void
  onEdit: (ambar: Ambar) => void
  onDelete: (id: number) => void
  onOpenHareketModal: (stok: AmbarStok, type: 'zimmet' | 'cikis') => void
  onOpenNewHareket: () => void
  onDeleteTif: (id: number) => void
}

const InfoRow: React.FC<{ label: string; value?: string | null; mono?: boolean; multiline?: boolean }> = ({
  label,
  value,
  mono,
  multiline
}) => {
  const isEmpty = !value || !value.trim()
  return (
    <div className="grid grid-cols-[minmax(7rem,38%)_1fr] gap-3 py-2 border-b border-slate-100 dark:border-slate-800/70 last:border-b-0">
      <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400 pt-px">{label}</dt>
      <dd
        className={cn(
          'text-xs font-semibold min-w-0',
          isEmpty ? 'text-slate-300 dark:text-slate-600 font-normal' : 'text-slate-800 dark:text-slate-200',
          mono && !isEmpty && 'font-mono',
          multiline ? 'whitespace-pre-wrap break-words' : 'break-words'
        )}
      >
        {isEmpty ? 'Belirtilmemiş' : value}
      </dd>
    </div>
  )
}

const SectionCard: React.FC<{
  title: string
  icon: React.ElementType
  children: React.ReactNode
}> = ({ title, icon: Icon, children }) => (
  <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs flex flex-col">
    <header className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
      <h4 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5" /> {title}
      </h4>
    </header>
    <div className="px-4 py-1.5 flex-1">{children}</div>
  </section>
)

export const AmbarDetail: React.FC<AmbarDetailProps> = ({
  ambar,
  stoklar,
  hareketler,
  tifler,
  onBack,
  onEdit,
  onDelete,
  onOpenHareketModal,
  onOpenNewHareket,
  onDeleteTif
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('overview')

  const ambarStoklar = useMemo(
    () => stoklar.filter((s) => s.ambar_id === ambar.id),
    [stoklar, ambar.id]
  )
  const ambarHareketler = useMemo(
    () => hareketler.filter((h) => h.ambar_id === ambar.id),
    [hareketler, ambar.id]
  )
  const ambarTifler = useMemo(
    () => tifler.filter((t) => t.ambar_id === ambar.id),
    [tifler, ambar.id]
  )

  const totalUnits = ambarStoklar.reduce((sum, s) => sum + (Number(s.toplam_miktar) || 0), 0)
  const totalValue = ambarStoklar.reduce((sum, s) => sum + (Number(s.toplam_tutar) || 0), 0)
  const zimmetCount = ambarHareketler.filter((h) => h.hareket_turu === 'zimmet').length
  const isPasif = ambar.aktif_mi === 0
  const konum = [ambar.semt, ambar.sehir].filter(Boolean).join(', ')

  const metrics: Array<{
    key: string
    label: string
    value: string
    icon: React.ElementType
    tab: DetailTab
    tone: string
  }> = [
    {
      key: 'stok',
      label: 'Stok Çeşidi',
      value: String(ambarStoklar.length),
      icon: Boxes,
      tab: 'stoklar',
      tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-400'
    },
    {
      key: 'birim',
      label: 'Toplam Birim',
      value: totalUnits.toLocaleString('tr-TR'),
      icon: Layers,
      tab: 'stoklar',
      tone: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50 dark:text-blue-400'
    },
    {
      key: 'zimmet',
      label: 'Aktif Zimmet',
      value: String(zimmetCount),
      icon: ShieldCheck,
      tab: 'hareketler',
      tone: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 dark:text-indigo-400'
    },
    {
      key: 'hareket',
      label: 'Toplam Hareket',
      value: String(ambarHareketler.length),
      icon: Layers,
      tab: 'hareketler',
      tone: 'text-sky-600 bg-sky-50 dark:bg-sky-950/50 dark:text-sky-400'
    },
    {
      key: 'tif',
      label: 'TİF Belgesi',
      value: String(ambarTifler.length),
      icon: FileText,
      tab: 'tifler',
      tone: 'text-violet-600 bg-violet-50 dark:bg-violet-950/50 dark:text-violet-400'
    },
    {
      key: 'deger',
      label: 'Stok Değeri',
      value: `${totalValue.toLocaleString('tr-TR', { maximumFractionDigits: 0 })} ₺`,
      icon: TrendingUp,
      tab: 'stoklar',
      tone: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-400'
    }
  ]

  const tabs: Array<{ id: DetailTab; label: string; icon: React.ElementType }> = [
    { id: 'overview', label: 'Genel Bakış', icon: Info },
    { id: 'stoklar', label: `Stok Durumu (${ambarStoklar.length})`, icon: Boxes },
    { id: 'hareketler', label: `Hareketler & Zimmet (${ambarHareketler.length})`, icon: Layers },
    { id: 'tifler', label: `TİF Belgeleri (${ambarTifler.length})`, icon: FileText }
  ]

  return (
    <div className="p-4 sm:p-6 flex flex-col gap-4 w-full h-full overflow-y-auto max-h-full animate-in fade-in duration-300">
      {/* Sticky Breadcrumb Toolbar */}
      <div className="sticky top-0 z-20 -mx-4 sm:-mx-6 -mt-4 sm:-mt-6 px-4 sm:px-6 py-2.5 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
        <nav className="flex items-center gap-1.5 min-w-0 text-xs" aria-label="Breadcrumb">
          <Button
            variant="ghost"
            onClick={onBack}
            className="h-8 px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-2xs shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:mr-1.5" />
            <span className="hidden sm:inline">Ambarlar</span>
          </Button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span
            className="font-semibold text-slate-700 dark:text-slate-200 truncate"
            title={ambar.ambar_adi}
          >
            {ambar.ambar_adi}
          </span>
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="outline"
            onClick={onOpenNewHareket}
            className="h-8 px-2.5 text-xs font-semibold rounded-xl gap-1.5 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/30"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Hareket / Zimmet</span>
          </Button>
          <Button
            variant="outline"
            onClick={() => onDelete(ambar.id)}
            className="h-8 px-2.5 text-xs font-semibold rounded-xl gap-1.5 text-rose-600 border-rose-200 hover:bg-rose-50 dark:text-rose-400 dark:border-rose-900/60 dark:hover:bg-rose-950/30"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Sil</span>
          </Button>
          <Button
            onClick={() => onEdit(ambar)}
            className="h-8 px-3 text-xs font-semibold rounded-xl gap-1.5 bg-blue-600 hover:bg-blue-700 text-white shadow-xs"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Düzenle</span>
          </Button>
        </div>
      </div>

      {/* Üst Bilgi Kartı */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-start gap-4 p-4 sm:p-5">
          <div
            className={cn(
              'w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border',
              isPasif
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700'
                : 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border-blue-200/60 dark:border-blue-800/60'
            )}
          >
            <Archive className="w-7 h-7" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
              {ambar.tasinir_kodu && (
                <span className="font-mono font-bold text-[11px] text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200/60 dark:border-blue-900/40 px-2 py-0.5 rounded-md">
                  {ambar.tasinir_kodu}
                </span>
              )}
              {isPasif ? (
                <span className="text-[10px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full">
                  Pasif
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-200/60 dark:border-emerald-900/40">
                  <CheckCircle2 className="w-3 h-3" /> Aktif Depo
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
              {ambar.ambar_adi}
            </h2>
            {ambar.aciklama && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                {ambar.aciklama}
              </p>
            )}
          </div>
        </div>

        {/* Hızlı bilgi şeridi */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border-t border-slate-100 dark:border-slate-800 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-slate-800">
          {[
            { icon: Archive, label: 'Taşınır Adı', value: ambar.tasinir_adi },
            { icon: Phone, label: 'Telefon', value: ambar.telefon, mono: true },
            { icon: Mail, label: 'E-posta', value: ambar.email },
            { icon: MapPin, label: 'Konum', value: konum || ambar.adres }
          ].map(({ icon: Icon, label, value, mono }) => (
            <div key={label} className="px-4 py-3 flex items-start gap-2.5 min-w-0">
              <Icon className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {label}
                </div>
                <div
                  className={cn(
                    'text-xs font-semibold truncate',
                    value ? 'text-slate-800 dark:text-slate-100' : 'text-slate-300 dark:text-slate-600',
                    mono && value && 'font-mono'
                  )}
                  title={value || undefined}
                >
                  {value || 'Belirtilmemiş'}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* İlişki Özeti Metrikleri */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {metrics.map(({ key, label, value, icon: Icon, tab, tone }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={cn(
              'px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border text-left shadow-2xs flex items-center gap-2.5 transition-all cursor-pointer hover:border-blue-400',
              activeTab === tab && tab !== 'overview'
                ? 'border-blue-400 ring-1 ring-blue-500/20'
                : 'border-slate-200/80 dark:border-slate-800'
            )}
          >
            <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', tone)}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold font-mono text-slate-900 dark:text-white leading-tight truncate">
                {value}
              </div>
              <div className="text-[10px] font-semibold text-slate-500 truncate">{label}</div>
            </div>
          </button>
        ))}
      </div>

      {/* Sekmeler */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
        <div className="px-3 sm:px-4 pt-3 border-b border-slate-100 dark:border-slate-800 overflow-x-auto">
          <div role="tablist" className="flex items-center gap-1 min-w-max">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                role="tab"
                aria-selected={activeTab === id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 -mb-px transition-colors cursor-pointer whitespace-nowrap bg-transparent',
                  activeTab === id
                    ? 'border-blue-600 text-blue-700 dark:text-blue-300 dark:border-blue-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className={cn(activeTab === 'overview' && 'p-4 sm:p-5 bg-slate-50/60 dark:bg-slate-950/30')}>
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <SectionCard title="Genel & Taşınır Bilgileri" icon={Archive}>
                <dl>
                  <InfoRow label="Ambar Adı" value={ambar.ambar_adi} />
                  <InfoRow label="Taşınır Kodu" value={ambar.tasinir_kodu} mono />
                  <InfoRow label="Taşınır Adı" value={ambar.tasinir_adi} />
                  <InfoRow label="Açıklama" value={ambar.aciklama} multiline />
                  <InfoRow label="Durum" value={isPasif ? 'Pasif' : 'Aktif'} />
                </dl>
              </SectionCard>

              <SectionCard title="İletişim & Adres Bilgileri" icon={Globe}>
                <dl>
                  <InfoRow label="Açık Adres" value={ambar.adres} multiline />
                  <InfoRow label="Semt / Şehir" value={konum || null} />
                  <InfoRow label="Posta Kodu" value={ambar.posta_kodu} mono />
                  <InfoRow label="Telefon" value={ambar.telefon} mono />
                  <InfoRow label="Faks" value={ambar.faks} mono />
                  <InfoRow label="E-posta" value={ambar.email} />
                  <InfoRow label="Web Adresi" value={ambar.web_adresi} />
                </dl>
              </SectionCard>
            </div>
          )}

          {activeTab === 'stoklar' && (
            <AmbarStoklarTab
              filteredStoklar={ambarStoklar}
              isLoadingStoklar={false}
              onOpenHareketModal={onOpenHareketModal}
            />
          )}

          {activeTab === 'hareketler' && (
            <AmbarHareketlerTab
              filteredHareketler={ambarHareketler}
              isLoadingHareketler={false}
            />
          )}

          {activeTab === 'tifler' && (
            <AmbarTiflerTab
              filteredTifler={ambarTifler}
              isLoadingTifler={false}
              onDeleteTif={onDeleteTif}
            />
          )}
        </div>
      </div>
    </div>
  )
}
