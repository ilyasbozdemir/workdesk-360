import React, { useState } from 'react'
import { AlertTriangle, Calendar, MessageSquarePlus, Trash2 } from 'lucide-react'
import {
  FIRMA_ILETISIM_TURLERI,
  type FirmaIletisimTuru
} from '@temin360/direct-procurement-core'
import { Button } from '../../../components/ui/Button'
import { dialogs } from '../../../components/ui/alertDialogContext'
import { useFirmaKisileriHooks, useFirmaNotlariHooks } from '../firmalar.hooks'
import { cn } from '../../../utils/cn'

interface FirmaIletisimNotlariTabProps {
  firmaId: number
  defaultGorusulenKisi?: string | null
}

/**
 * Firma iletişim notları (TANIM_FirmaIletisimNotu).
 * Mevcut FirmaDetail içindeki akış birebir korunarak ayrı bileşene taşınmıştır.
 */
export const FirmaIletisimNotlariTab: React.FC<FirmaIletisimNotlariTabProps> = ({
  firmaId,
  defaultGorusulenKisi
}) => {
  const { notlar, isLoadingNotlar, addNot, deleteNot } = useFirmaNotlariHooks(firmaId)
  const { kisiler } = useFirmaKisileriHooks(firmaId, false)

  const todayIso = new Date().toISOString().slice(0, 10)
  const [newNot, setNewNot] = useState({
    iletisim_turu: 'Telefon' as FirmaIletisimTuru,
    not_metni: '',
    gorusulen_kisi: defaultGorusulenKisi || '',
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
        firma_id: firmaId,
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
        await deleteNot({ id, firma_id: firmaId })
      } catch {
        await dialogs.alert({
          title: 'Hata',
          message: 'Not silinemedi!',
          variant: 'danger'
        })
      }
    }
  }

  const inputCls =
    'w-full h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 text-xs'

  return (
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
              className={inputCls}
            >
              {FIRMA_ILETISIM_TURLERI.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Tarih</label>
            <input
              type="date"
              value={newNot.iletisim_tarihi}
              onChange={(e) => setNewNot({ ...newNot, iletisim_tarihi: e.target.value })}
              className={inputCls}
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
            className={cn(inputCls, 'px-2.5')}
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
              className={inputCls}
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
              className={inputCls}
            />
          </div>
        </div>

        <Button type="submit" size="sm" className="w-full" disabled={isSubmittingNot}>
          {isSubmittingNot ? 'Ekleniyor...' : 'Notu Kaydet'}
        </Button>
      </form>

      <div className="lg:col-span-2 space-y-2.5">
        {isLoadingNotlar ? (
          <div className="space-y-2.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-20 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse"
              />
            ))}
          </div>
        ) : notlar.length === 0 ? (
          <div className="border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500">
            Henüz iletişim notu bulunmuyor. Firmayla yapılan görüşmeleri soldaki formdan
            kaydedebilirsiniz.
          </div>
        ) : (
          notlar.map((n) => {
            const isOverdue = Boolean(n.sonraki_adim_tarihi && n.sonraki_adim_tarihi < todayIso)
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
  )
}
