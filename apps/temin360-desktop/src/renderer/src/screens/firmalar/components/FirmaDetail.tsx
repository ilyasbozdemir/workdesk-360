import React, { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileText,
  Globe,
  Info,
  Landmark,
  Mail,
  MapPin,
  MessageSquarePlus,
  Phone,
  ShieldAlert,
  Star,
  Trash2,
  User,
  Users
} from 'lucide-react'
import {
  FIRMA_ILETISIM_TURLERI,
  type FirmaIletisimTuru
} from '@temin360/direct-procurement-core'
import { Button } from '../../../components/ui/Button'
import { dialogs } from '../../../components/ui/alertDialogContext'
import { FirmaGecmisTeminler } from './FirmaGecmisTeminler'
import { FirmaFaturalariTab } from './FirmaFaturalariTab'
import { FirmaKisilerTab } from './FirmaKisilerTab'
import { FirmaBankaHesaplariTab } from './FirmaBankaHesaplariTab'
import { useFirmaKisileriHooks, useFirmaNotlariHooks } from '../firmalar.hooks'
import { cn } from '../../../utils/cn'

interface FirmaDetailProps {
  viewingFirma: any
  setViewingFirma: (firma: any | null) => void
}

type DetailTab = 'info' | 'kisiler' | 'banka' | 'notlar' | 'teminler' | 'faturalar'

export const FirmaDetail: React.FC<FirmaDetailProps> = ({ viewingFirma, setViewingFirma }) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('info')
  const { notlar, isLoadingNotlar, addNot, deleteNot } = useFirmaNotlariHooks(viewingFirma.id)
  const { kisiler } = useFirmaKisileriHooks(viewingFirma.id, false)

  const todayIso = new Date().toISOString().slice(0, 10)
  const [newNot, setNewNot] = useState({
    iletisim_turu: 'Telefon' as FirmaIletisimTuru,
    not_metni: '',
    gorusulen_kisi: viewingFirma.birincil_kisi_adi || '',
    gorusen_kisi: '',
    iletisim_tarihi: todayIso,
    sonraki_adim: '',
    sonraki_adim_tarihi: ''
  })
  const [isSubmittingNot, setIsSubmittingNot] = useState(false)

  const handleAddNot = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newNot.not_metni.trim()) return
    setIsSubmittingNot(true)
    try {
      await addNot({
        firma_id: viewingFirma.id,
        iletisim_turu: newNot.iletisim_turu,
        not_metni: newNot.not_metni,
        gorusulen_kisi: newNot.gorusulen_kisi,
        gorusen_kisi: newNot.gorusen_kisi,
        iletisim_tarihi: newNot.iletisim_tarihi,
        sonraki_adim: newNot.sonraki_adim,
        sonraki_adim_tarihi: newNot.sonraki_adim_tarihi
      })
      setNewNot((prev) => ({
        ...prev,
        not_metni: '',
        sonraki_adim: '',
        sonraki_adim_tarihi: ''
      }))
    } catch (err: any) {
      await dialogs.alert({
        title: 'Hata',
        message: 'Not eklenirken hata oluştu: ' + (err.message || err),
        variant: 'warning'
      })
    } finally {
      setIsSubmittingNot(false)
    }
  }

  const handleDeleteNot = async (id: number) => {
    const ok = await dialogs.confirm({
      title: 'Notu Sil',
      message: 'Bu iletişim notunu silmek istediğinize emin misiniz?',
      variant: 'danger',
      confirmText: 'Evet, Sil'
    })
    if (ok) {
      try {
        await deleteNot({ id, firma_id: viewingFirma.id })
      } catch {
        await dialogs.alert({
          title: 'Hata',
          message: 'Not silinemedi!',
          variant: 'danger'
        })
      }
    }
  }

  const renderStars = (score: number) => (
    <div className="flex items-center gap-1 text-amber-500">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn(
            'w-4 h-4',
            star <= score ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-700'
          )}
        />
      ))}
      <span className="ml-1 text-xs font-bold text-slate-700 dark:text-slate-300">({score}/5)</span>
    </div>
  )

  const isGercek = viewingFirma.firma_tipi === 'GERCEK'

  return (
    <div className="p-4 sm:p-6 flex flex-col gap-4 w-full animate-in fade-in slide-in-from-bottom-4 duration-500 overflow-y-auto max-h-full">
      <div className="sticky top-0 z-20 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-md flex items-center justify-between gap-3 py-2 -mt-2">
        <Button
          variant="ghost"
          onClick={() => setViewingFirma(null)}
          className="h-8 px-3 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-2xs"
        >
          <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
          Listeye Geri Dön
        </Button>
      </div>

      {viewingFirma.kara_liste === 1 && (
        <div className="bg-rose-500/10 border border-rose-500/40 p-4 rounded-2xl flex items-start gap-3.5">
          <ShieldAlert className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-bold text-rose-700 dark:text-rose-400 text-sm">
              DİKKAT: YASAKLI / KARA LİSTEDEKİ FİRMA
            </h3>
            <p className="text-xs text-rose-600 dark:text-rose-300 mt-0.5 font-medium">
              Bu firma kurumsal güvenlik veya performans nedeniyle kara listeye alınmıştır.
            </p>
            {viewingFirma.kara_liste_neden && (
              <div className="mt-2 p-2.5 bg-rose-100/60 dark:bg-rose-950/60 rounded-xl border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-800 dark:text-rose-200">
                Gerekçe: {viewingFirma.kara_liste_neden}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-2xs w-full">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 bg-slate-50/80 dark:bg-slate-950/40 p-4 sm:p-5 rounded-2xl border border-slate-200/70 dark:border-slate-800 mb-5">
          <div className="w-14 h-14 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center shrink-0 border border-blue-200/60 dark:border-blue-800/60">
            {isGercek ? <User className="w-7 h-7" /> : <Building2 className="w-7 h-7" />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
              {viewingFirma.firma_kodu && (
                <span className="font-mono font-bold text-[11px] text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200/60 dark:border-blue-900/40 px-2 py-0.5 rounded-md">
                  {viewingFirma.firma_kodu}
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
              </span>
              {viewingFirma.e_fatura_mukellefi_mi === 1 && (
                <span className="text-[10px] font-semibold bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 px-2 py-0.5 rounded-md">
                  E-Fatura
                </span>
              )}
              {viewingFirma.aktif_mi === 0 && (
                <span className="text-[10px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-md">
                  Pasif
                </span>
              )}
              {viewingFirma.kara_liste === 1 ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950 px-2 py-0.5 rounded-full">
                  <ShieldAlert className="w-3 h-3" /> Kara Liste
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-200/60 dark:border-emerald-900/40">
                  <CheckCircle2 className="w-3 h-3" /> Güvenilir
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 leading-snug">
              {viewingFirma.unvan}
            </h2>
            {viewingFirma.istigal_konusu && (
              <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">İştigal:</span>{' '}
                {viewingFirma.istigal_konusu}
              </div>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex flex-wrap items-center gap-1 bg-slate-100/90 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/70 dark:border-slate-800 mb-5 w-fit">
          {(
            [
              { id: 'info', label: 'Genel Bilgiler', icon: Info },
              { id: 'kisiler', label: `Kişiler (${kisiler.length})`, icon: Users },
              { id: 'banka', label: 'Banka Hesapları', icon: CreditCard },
              { id: 'notlar', label: `İletişim Notları (${notlar.length})`, icon: Star },
              { id: 'teminler', label: 'Temin Geçmişi', icon: ClipboardList },
              { id: 'faturalar', label: 'Faturalar', icon: FileText }
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={cn(
                'flex items-center gap-1.5 py-1.5 px-3 text-xs font-semibold rounded-lg transition-all cursor-pointer border-0',
                activeTab === id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 bg-transparent'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* 1. Genel Bilgiler */}
        {activeTab === 'info' && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 animate-in fade-in duration-200">
            <div className="space-y-3 p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950/30 border border-slate-200/70 dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-200/70 dark:border-slate-800">
                <Landmark className="w-3.5 h-3.5" /> Resmi &amp; Vergi Bilgileri
              </h4>
              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-slate-400">Firma Tipi:</span>{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {isGercek ? 'Gerçek Kişi' : `Tüzel Kişi${viewingFirma.sirket_turu ? ` (${viewingFirma.sirket_turu})` : ''}`}
                  </strong>
                </div>
                {isGercek ? (
                  <>
                    <div>
                      <span className="text-slate-400">T.C. Kimlik No:</span>{' '}
                      <strong className="font-mono">{viewingFirma.tc_kimlik_no || '—'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400">Doğum Tarihi:</span>{' '}
                      <strong>{viewingFirma.dogum_tarihi || '—'}</strong>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <span className="text-slate-400">Vergi No:</span>{' '}
                      <strong className="font-mono">{viewingFirma.vergi_no || '—'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400">MERSİS No:</span>{' '}
                      <strong className="font-mono">{viewingFirma.mersis_no || '—'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400">Ticaret / Oda Sicil:</span>{' '}
                      <strong>
                        {[viewingFirma.ticaret_sicil_no, viewingFirma.oda_sicil_no]
                          .filter(Boolean)
                          .join(' / ') || '—'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400">İmza Yetkilisi:</span>{' '}
                      <strong>{viewingFirma.imza_yetkilisi || '—'}</strong>
                    </div>
                  </>
                )}
                <div>
                  <span className="text-slate-400">Vergi Dairesi:</span>{' '}
                  <strong>{viewingFirma.vergi_dairesi || '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-400">KEP Adresi:</span>{' '}
                  <strong>{viewingFirma.kep_adresi || '—'}</strong>
                </div>
              </div>
            </div>

            <div className="space-y-3 p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950/30 border border-slate-200/70 dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-200/70 dark:border-slate-800">
                <MapPin className="w-3.5 h-3.5" /> Adres &amp; İletişim
              </h4>
              <div className="space-y-2 text-xs">
                <div className="text-slate-700 dark:text-slate-300">
                  {viewingFirma.adres || 'Adres belirtilmemiş'}
                </div>
                <div className="text-slate-500">
                  {[viewingFirma.ilce, viewingFirma.il, viewingFirma.posta_kodu]
                    .filter(Boolean)
                    .join(' / ') || '—'}
                </div>
                {viewingFirma.telefon && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400" /> {viewingFirma.telefon}
                  </div>
                )}
                {viewingFirma.email && (
                  <div className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-slate-400" /> {viewingFirma.email}
                  </div>
                )}
                {viewingFirma.web_adresi && (
                  <div className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-slate-400" /> {viewingFirma.web_adresi}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3 p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950/30 border border-slate-200/70 dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-200/70 dark:border-slate-800">
                <Star className="w-3.5 h-3.5 text-amber-500" /> CRM &amp; Performans
              </h4>
              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="text-slate-400 mb-0.5">Deneyim Skoru</div>
                  {renderStars(viewingFirma.deneyim_skoru || 0)}
                </div>
                <div>
                  <div className="text-slate-400 mb-0.5">Kalite Skoru</div>
                  {renderStars(viewingFirma.kalite_skoru || 0)}
                </div>
                <div>
                  <span className="text-slate-400">Ödeme Disiplini:</span>{' '}
                  <strong>
                    {viewingFirma.odeme_disiplini === 0 ? 'Aksatıyor / Sorunlu' : 'Zamanında / Düzenli'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Son İletişim Tarihi:</span>{' '}
                  <strong>{viewingFirma.son_iletisim_tarihi || '—'}</strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. Kişiler */}
        {activeTab === 'kisiler' && <FirmaKisilerTab firmaId={viewingFirma.id} />}

        {/* 3. Banka Hesapları */}
        {activeTab === 'banka' && (
          <FirmaBankaHesaplariTab
            firmaId={viewingFirma.id}
            defaultAccountHolder={viewingFirma.unvan}
          />
        )}

        {/* 4. İletişim Notları */}
        {activeTab === 'notlar' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 animate-in fade-in duration-200">
            <form
              onSubmit={handleAddNot}
              className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950/30 border border-slate-200/70 dark:border-slate-800 space-y-3 h-fit"
            >
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <MessageSquarePlus className="w-4 h-4 text-blue-600" /> Yeni İletişim Notu
              </h4>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Tür</label>
                  <select
                    value={newNot.iletisim_turu}
                    onChange={(e) =>
                      setNewNot({ ...newNot, iletisim_turu: e.target.value as FirmaIletisimTuru })
                    }
                    className="w-full h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 text-xs"
                  >
                    {FIRMA_ILETISIM_TURLERI.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Tarih
                  </label>
                  <input
                    type="date"
                    value={newNot.iletisim_tarihi}
                    onChange={(e) => setNewNot({ ...newNot, iletisim_tarihi: e.target.value })}
                    className="w-full h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Görüşülen Kişi (Firma)
                </label>
                <input
                  list="firma-kisiler-datalist"
                  value={newNot.gorusulen_kisi}
                  onChange={(e) => setNewNot({ ...newNot, gorusulen_kisi: e.target.value })}
                  placeholder="Firma kişisi seçin veya yazın"
                  className="w-full h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 text-xs"
                />
                <datalist id="firma-kisiler-datalist">
                  {kisiler.map((k) => (
                    <option key={k.id} value={k.ad_soyad} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Görüşme Notu *
                </label>
                <textarea
                  required
                  rows={3}
                  value={newNot.not_metni}
                  onChange={(e) => setNewNot({ ...newNot, not_metni: e.target.value })}
                  placeholder="Görüşme özeti..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Sonraki Adım
                  </label>
                  <input
                    value={newNot.sonraki_adim}
                    onChange={(e) => setNewNot({ ...newNot, sonraki_adim: e.target.value })}
                    placeholder="Örn: Teklif teyidi"
                    className="w-full h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Sonraki Adım Tarihi
                  </label>
                  <input
                    type="date"
                    value={newNot.sonraki_adim_tarihi}
                    onChange={(e) => setNewNot({ ...newNot, sonraki_adim_tarihi: e.target.value })}
                    className="w-full h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 text-xs"
                  />
                </div>
              </div>

              <Button type="submit" size="sm" className="w-full" disabled={isSubmittingNot}>
                {isSubmittingNot ? 'Ekleniyor...' : 'Notu Kaydet'}
              </Button>
            </form>

            <div className="lg:col-span-2 space-y-2.5">
              {isLoadingNotlar ? (
                <div className="text-xs text-slate-500 py-8 text-center">Notlar yükleniyor...</div>
              ) : notlar.length === 0 ? (
                <div className="border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500">
                  Henüz iletişim notu bulunmuyor.
                </div>
              ) : (
                notlar.map((n) => {
                  const isOverdue = Boolean(
                    n.sonraki_adim_tarihi && n.sonraki_adim_tarihi < todayIso
                  )
                  return (
                    <div
                      key={n.id}
                      className={cn(
                        'p-3.5 rounded-xl border bg-slate-50/70 dark:bg-slate-950/40',
                        isOverdue
                          ? 'border-rose-300 dark:border-rose-800 bg-rose-50/40 dark:bg-rose-950/20'
                          : 'border-slate-200/70 dark:border-slate-800'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 flex-wrap text-[11px]">
                          <span className="font-bold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                            {n.iletisim_turu || 'Telefon'}
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Calendar className="w-3 h-3" /> {n.iletisim_tarihi || '—'}
                          </span>
                          {n.gorusulen_kisi && (
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              Görüşülen: {n.gorusulen_kisi}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteNot(n.id)}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Notu Sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                        {n.not_metni}
                      </p>
                      {(n.sonraki_adim || n.sonraki_adim_tarihi) && (
                        <div
                          className={cn(
                            'mt-2 text-[11px] px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-semibold',
                            isOverdue
                              ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                          )}
                        >
                          {isOverdue && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                          Sonraki Adım: {n.sonraki_adim || 'Takip'} ({n.sonraki_adim_tarihi || '—'})
                          {isOverdue ? ' — Gecikmiş!' : ''}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </div>
        )}

        {/* 5. Temin Geçmişi */}
        {activeTab === 'teminler' && (
          <FirmaGecmisTeminler firmaId={viewingFirma.id} firmaUnvan={viewingFirma.unvan} />
        )}

        {/* 6. Faturalar */}
        {activeTab === 'faturalar' && (
          <FirmaFaturalariTab firmaId={viewingFirma.id} firmaUnvan={viewingFirma.unvan} />
        )}
      </div>
    </div>
  )
}
