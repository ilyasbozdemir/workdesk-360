import React, { useState } from 'react'
import {
  ArrowLeft,
  Award,
  Building2,
  Phone,
  Landmark,
  FileText,
  User,
  MapPin,
  ClipboardList,
  Info,
  Star,
  ShieldAlert,
  MessageSquarePlus,
  Trash2,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Mail,
  Globe,
  CreditCard
} from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { dialogs } from '../../../components/ui/alertDialogContext'
import { FirmaGecmisTeminler } from './FirmaGecmisTeminler'
import { FirmaFaturalariTab } from './FirmaFaturalariTab'
import { useFirmaNotlariHooks } from '../firmalar.hooks'
import { cn } from '../../../utils/cn'

interface FirmaDetailProps {
  viewingFirma: any
  setViewingFirma: (firma: any | null) => void
}

export const FirmaDetail: React.FC<FirmaDetailProps> = ({ viewingFirma, setViewingFirma }) => {
  const [activeTab, setActiveTab] = useState<'info' | 'crm' | 'teminler' | 'faturalar'>('info')
  const { notlar, isLoadingNotlar, addNot, deleteNot } = useFirmaNotlariHooks(viewingFirma.id)

  const [newNot, setNewNot] = useState({
    not_metni: '',
    gorusen_kisi: viewingFirma.ilgili_adi || '',
    iletisim_tarihi: new Date().toISOString().split('T')[0]
  })
  const [isSubmittingNot, setIsSubmittingNot] = useState(false)

  const handleAddNot = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newNot.not_metni.trim()) return
    setIsSubmittingNot(true)
    try {
      await addNot({
        firma_id: viewingFirma.id,
        not_metni: newNot.not_metni,
        gorusen_kisi: newNot.gorusen_kisi,
        iletisim_tarihi: newNot.iletisim_tarihi
      })
      setNewNot((prev) => ({ ...prev, not_metni: '' }))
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

  const renderStars = (score: number) => {
    return (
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
        <span className="ml-1 text-xs font-bold text-slate-700 dark:text-slate-300">
          ({score}/5)
        </span>
      </div>
    )
  }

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

      {/* Kara Liste Uyarı Paneli */}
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
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 bg-slate-50/80 dark:bg-slate-950/40 p-4 sm:p-5 rounded-2xl border border-slate-200/70 dark:border-slate-800 mb-5">
          <div className="w-14 h-14 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center shrink-0 border border-blue-200/60 dark:border-blue-800/60">
            <Building2 className="w-7 h-7" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
              {viewingFirma.firma_kodu && (
                <span className="font-mono font-bold text-[11px] text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200/60 dark:border-blue-900/40 px-2 py-0.5 rounded-md">
                  {viewingFirma.firma_kodu}
                </span>
              )}
              {viewingFirma.uyrugu && (
                <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-200/70 dark:bg-slate-800 px-2 py-0.5 rounded-md uppercase tracking-wider">
                  {viewingFirma.uyrugu}
                </span>
              )}
              {viewingFirma.kara_liste === 1 ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950 px-2 py-0.5 rounded-full">
                  <ShieldAlert className="w-3 h-3" />
                  <span>Kara Liste</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-200/60 dark:border-emerald-900/40">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Güvenilir / Aktif</span>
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
        <div className="flex items-center gap-1 bg-slate-100/90 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/70 dark:border-slate-800 mb-5 w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('info')}
            className={cn(
              'flex items-center gap-1.5 py-1.5 px-3.5 text-xs font-semibold rounded-lg transition-all cursor-pointer border-0',
              activeTab === 'info'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 bg-transparent'
            )}
          >
            <Info className="w-3.5 h-3.5" />
            Firma Bilgileri
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('crm')}
            className={cn(
              'flex items-center gap-1.5 py-1.5 px-3.5 text-xs font-semibold rounded-lg transition-all cursor-pointer border-0',
              activeTab === 'crm'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 bg-transparent'
            )}
          >
            <Star className="w-3.5 h-3.5 text-amber-500" />
            CRM &amp; İletişim Notları
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('teminler')}
            className={cn(
              'flex items-center gap-1.5 py-1.5 px-3.5 text-xs font-semibold rounded-lg transition-all cursor-pointer border-0',
              activeTab === 'teminler'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 bg-transparent'
            )}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            Geçmiş Doğrudan Teminler
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('faturalar')}
            className={cn(
              'flex items-center gap-1.5 py-1.5 px-3.5 text-xs font-semibold rounded-lg transition-all cursor-pointer border-0',
              activeTab === 'faturalar'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 bg-transparent'
            )}
          >
            <FileText className="w-3.5 h-3.5 text-blue-500" />
            Fatura Ayarları &amp; Faturalar
          </button>
        </div>

        {activeTab === 'info' && (
          /* FIRMA BİLGİLERİ TAB (Geniş ekranlarda 3 sütunlu dengeli düzen) */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 animate-in fade-in duration-200">
            {/* Sütun 1: İletişim & Yetkili */}
            <div className="space-y-3.5 p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950/30 border border-slate-200/70 dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-200/70 dark:border-slate-800">
                <Phone className="w-3.5 h-3.5" /> İletişim &amp; Yetkili
              </h4>

              <div className="space-y-3 text-xs">
                {viewingFirma.ilgili_adi && (
                  <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
                    <User className="w-4 h-4 text-blue-500 shrink-0" />
                    <div>
                      <div className="text-[10px] text-slate-400 font-semibold uppercase">İlgili Kişi</div>
                      <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        {viewingFirma.ilgili_adi}
                      </div>
                    </div>
                  </div>
                )}

                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5" /> Telefon
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {viewingFirma.telefon || '-'}
                    </span>
                  </div>
                  {viewingFirma.faks && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Faks</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {viewingFirma.faks}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5" /> E-posta
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[200px]">
                      {viewingFirma.email || '-'}
                    </span>
                  </div>
                  {viewingFirma.web_adresi && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5" /> Web
                      </span>
                      <a
                        href={
                          viewingFirma.web_adresi.startsWith('http')
                            ? viewingFirma.web_adresi
                            : `https://${viewingFirma.web_adresi}`
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:underline font-semibold truncate max-w-[200px]"
                      >
                        {viewingFirma.web_adresi}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Sütun 2: Adres & Vergi */}
            <div className="space-y-3.5 p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950/30 border border-slate-200/70 dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-200/70 dark:border-slate-800">
                <MapPin className="w-3.5 h-3.5" /> Adres &amp; Vergi Bilgileri
              </h4>

              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-xs">
                <div className="text-[10px] text-slate-400 font-semibold uppercase mb-1">Adres</div>
                {viewingFirma.adres ? (
                  <div className="text-slate-800 dark:text-slate-200 font-medium leading-relaxed mb-2">
                    {viewingFirma.adres}
                  </div>
                ) : (
                  <div className="text-slate-400 italic mb-2">Adres girilmemiş.</div>
                )}
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span>
                    {[viewingFirma.ilce, viewingFirma.il].filter(Boolean).join(' / ') || '-'}
                  </span>
                  {viewingFirma.posta_kodu && (
                    <span className="ml-auto text-slate-500 font-mono bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                      {viewingFirma.posta_kodu}
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 text-xs space-y-2">
                <div className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" /> Vergi Kimlik
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-[10px] text-slate-500">Vergi Dairesi</div>
                    <div className="font-bold text-slate-800 dark:text-slate-200">
                      {viewingFirma.vergi_dairesi || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Vergi No</div>
                    <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                      {viewingFirma.vergi_no || '-'}
                    </div>
                  </div>
                  {viewingFirma.tc_kimlik_no && (
                    <div className="col-span-2 pt-2 border-t border-amber-200/50 dark:border-amber-900/40">
                      <div className="text-[10px] text-slate-500">TC Kimlik No</div>
                      <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        {viewingFirma.tc_kimlik_no}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Sütun 3: Banka & Ödeme Bilgileri */}
            <div className="space-y-3.5 p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950/30 border border-slate-200/70 dark:border-slate-800 md:col-span-2 xl:col-span-1">
              <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-200/70 dark:border-slate-800">
                <Landmark className="w-3.5 h-3.5" /> Banka &amp; Ödeme
              </h4>

              <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/40 text-xs space-y-3">
                <div>
                  <div className="text-[10px] text-slate-500">Banka Adı</div>
                  <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    {viewingFirma.banka_adi || '-'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Şube</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {viewingFirma.sube_kodu_adi || '-'}
                  </div>
                </div>
                <div className="pt-2 border-t border-emerald-200/50 dark:border-emerald-900/40">
                  <div className="text-[10px] text-slate-500">IBAN / Hesap No</div>
                  <div className="font-mono font-bold text-slate-800 dark:text-slate-100 break-all">
                    {viewingFirma.hesap_no || '-'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'crm' && (
          /* CRM & İLETİŞİM TAB */
          <div className="space-y-5 animate-in fade-in duration-200">
            {/* Skor Kartları */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-slate-50/80 dark:bg-slate-950/40 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-1.5">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-amber-500" /> Deneyim Skoru
                </span>
                <div>{renderStars(viewingFirma.deneyim_skoru || 0)}</div>
                <p className="text-[11px] text-slate-500">
                  {viewingFirma.deneyim_skoru > 3
                    ? 'Geçmiş alımlarda sorun yaşanmadı.'
                    : 'Performansı takibe değer.'}
                </p>
              </div>

              <div className="bg-slate-50/80 dark:bg-slate-950/40 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-1.5">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-blue-500" /> Kalite Skoru
                </span>
                <div>{renderStars(viewingFirma.kalite_skoru || 0)}</div>
                <p className="text-[11px] text-slate-500">
                  Teslim edilen mal/hizmet şartname kalitesi.
                </p>
              </div>

              <div className="bg-slate-50/80 dark:bg-slate-950/40 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-1.5">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-emerald-500" /> Ödeme &amp; Sözleşme Disiplini
                </span>
                <div>
                  {viewingFirma.odeme_disiplini === 0 ? (
                    <span className="text-xs font-bold text-red-600 bg-red-50 dark:bg-red-950 px-2.5 py-1 rounded-lg border border-red-200 flex items-center gap-1.5 w-fit">
                      <AlertTriangle className="w-3.5 h-3.5" /> Gecikmeli / Sorunlu
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950 px-2.5 py-1 rounded-lg border border-emerald-200 flex items-center gap-1.5 w-fit">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Zamanında & Düzenli
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Son İletişim: {viewingFirma.son_iletisim_tarihi || 'Belirtilmedi'}
                </p>
              </div>
            </div>

            {/* İletişim Notu Ekle Formu */}
            <div className="bg-slate-50 dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <MessageSquarePlus className="w-4 h-4 text-blue-600" /> Yeni İletişim Notu Ekle
              </h4>
              <form onSubmit={handleAddNot} className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Görüşülen / İlgili Kişi
                    </label>
                    <input
                      type="text"
                      value={newNot.gorusen_kisi}
                      onChange={(e) => setNewNot({ ...newNot, gorusen_kisi: e.target.value })}
                      placeholder="Firma yetkilisi adı"
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs py-1.5 px-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      İletişim Tarihi
                    </label>
                    <input
                      type="date"
                      value={newNot.iletisim_tarihi}
                      onChange={(e) => setNewNot({ ...newNot, iletisim_tarihi: e.target.value })}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs py-1.5 px-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Görüşme Notu / Açıklama
                  </label>
                  <textarea
                    value={newNot.not_metni}
                    onChange={(e) => setNewNot({ ...newNot, not_metni: e.target.value })}
                    placeholder="Örn: Fiyat teklifi konuşuldu, numune istendi veya teslimat tarihi teyit edildi..."
                    rows={3}
                    required
                    className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs p-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={isSubmittingNot}
                    className="bg-blue-600 hover:bg-blue-700 text-xs font-semibold px-4 py-2"
                  >
                    {isSubmittingNot ? 'Ekleniyor...' : 'Notu Kaydet'}
                  </Button>
                </div>
              </form>
            </div>

            {/* İletişim Notları Listesi */}
            <div className="space-y-3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Geçmiş İletişim Notları ({notlar.length})
              </h4>

              {isLoadingNotlar ? (
                <div className="text-xs text-slate-400">Notlar yükleniyor...</div>
              ) : notlar.length === 0 ? (
                <div className="text-xs text-slate-400 italic bg-slate-50 dark:bg-slate-900 p-4 rounded-xl text-center">
                  Henüz kaydedilmiş bir iletişim notu bulunmuyor.
                </div>
              ) : (
                <div className="space-y-2">
                  {notlar.map((notItem) => (
                    <div
                      key={notItem.id}
                      className="p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-start justify-between gap-4 group"
                    >
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-3 text-[11px] text-slate-400 font-semibold">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" /> {notItem.iletisim_tarihi}
                          </span>
                          {notItem.gorusen_kisi && (
                            <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300 font-bold">
                              <User className="w-3 h-3" /> {notItem.gorusen_kisi}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
                          {notItem.not_metni}
                        </p>
                      </div>

                      <button
                        onClick={() => handleDeleteNot(notItem.id)}
                        className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-all cursor-pointer"
                        title="Notu Sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'teminler' && (
          /* GEÇMİŞ DOĞRUDAN TEMİNLER TAB */
          <FirmaGecmisTeminler firmaId={viewingFirma.id} firmaUnvan={viewingFirma.unvan} />
        )}

        {activeTab === 'faturalar' && (
          <FirmaFaturalariTab
            firmaId={viewingFirma.id}
            firmaUnvan={viewingFirma.unvan}
            vergiNo={viewingFirma.vergi_no}
          />
        )}
      </div>
    </div>
  )
}
