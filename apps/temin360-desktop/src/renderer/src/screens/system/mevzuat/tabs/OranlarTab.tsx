import React, { useEffect, useState } from 'react'
import {
  Calculator,
  Check,
  CheckCircle2,
  Pencil,
  Percent,
  Plus,
  Save,
  Trash2,
  X
} from 'lucide-react'
import { useAyarlarHooks } from '../../../ayarlar/index.hooks'
import { useSettingsStore } from '../../../../store/settingsStore'
import { dialogs } from '@renderer/components/ui/alertDialogContext'

type VergiOrani = {
  id: string
  ad: string
  oran: string
  tur: 'yuzde' | 'binde'
  hesapKodu: string
}

type TevkifatOrani = {
  id: string
  ad: string
  pay: number
  payda: number
}

export function OranlarTab(): React.JSX.Element {
  const { settings, saveSettings } = useAyarlarHooks()
  const { loadSettings: reloadSettingsStore } = useSettingsStore()

  const [rates, _setRates] = useState<VergiOrani[]>([
    {
      id: '1',
      ad: 'Hakediş Damga Vergisi',
      oran: '9,48',
      tur: 'binde',
      hesapKodu: '360.01.01'
    },
    {
      id: '2',
      ad: 'İhale Karar Damga Vergisi',
      oran: '5,69',
      tur: 'binde',
      hesapKodu: '360.01.02'
    },
    {
      id: '3',
      ad: 'Katma Değer Vergisi (%20)',
      oran: '20',
      tur: 'yuzde',
      hesapKodu: '360.02.01'
    },
    {
      id: '4',
      ad: 'Katma Değer Vergisi (%10)',
      oran: '10',
      tur: 'yuzde',
      hesapKodu: '360.02.02'
    },
    {
      id: '5',
      ad: 'Katma Değer Vergisi (%1)',
      oran: '1',
      tur: 'yuzde',
      hesapKodu: '360.02.03'
    }
  ])

  const [tevkifatRates, _setTevkifatRates] = useState<TevkifatOrani[]>([
    { id: '1', ad: 'Temizlik, Çevre ve Bahçe Bakım Hizmetleri', pay: 9, payda: 10 },
    { id: '2', ad: 'Özel Güvenlik ve İşgücü Temin Hizmetleri', pay: 9, payda: 10 },
    { id: '3', ad: 'Danışmanlık, Denetim ve Müşavirlik Hizmetleri', pay: 9, payda: 10 },
    { id: '4', ad: 'Makine, Teçhizat, Demirbaş Bakım Onarım', pay: 7, payda: 10 },
    {
      id: '5',
      ad: 'Yapım İşleri ile Mimarlık-Mühendislik ve Etüt-Proje Hizmetleri',
      pay: 4,
      payda: 10
    },
    { id: '6', ad: 'Yemek Servis ve Organizasyon Hizmetleri', pay: 5, payda: 10 },
    { id: '7', ad: 'Servis ve Servis Taşımacılığı Hizmetleri', pay: 5, payda: 10 },
    { id: '8', ad: 'Diğer Hizmet Alımları', pay: 5, payda: 10 }
  ])

  const [editingRateId, setEditingRateId] = useState<string | null>(null)
  const [editingTevkifatId, setEditingTevkifatId] = useState<string | null>(null)
  const [isConfirmed, setIsConfirmed] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState<string | null>(null)
  const [isDirty, setIsDirty] = useState(false)

  const setRates = (val: React.SetStateAction<typeof rates>) => {
    _setRates(val)
    setIsConfirmed(false)
    setIsDirty(true)
  }

  const setTevkifatRates = (val: React.SetStateAction<typeof tevkifatRates>) => {
    _setTevkifatRates(val)
    setIsConfirmed(false)
    setIsDirty(true)
  }

  useEffect(() => {
    if (settings?.rates) {
      try {
        _setRates(JSON.parse(settings.rates))
      } catch (e) {
        console.error('Error parsing rates', e)
      }
    }
    if (settings?.tevkifatRates) {
      try {
        _setTevkifatRates(JSON.parse(settings.tevkifatRates))
      } catch (e) {
        console.error('Error parsing tevkifatRates', e)
      }
    }
  }, [settings])

  const handleAddRate = (): void => {
    const newId = Date.now().toString()
    setRates([
      ...rates,
      {
        id: newId,
        ad: 'Yeni Kesinti',
        oran: '0',
        tur: 'yuzde',
        hesapKodu: ''
      }
    ])
    setEditingRateId(newId)
  }

  const handleAddTevkifat = (): void => {
    const newId = Date.now().toString()
    setTevkifatRates([
      ...tevkifatRates,
      {
        id: newId,
        ad: 'Yeni Tevkifat',
        pay: 5,
        payda: 10
      }
    ])
    setEditingTevkifatId(newId)
  }

  const handleSave = async (): Promise<void> => {
    setIsSaving(true)
    try {
      await saveSettings({
        rates: JSON.stringify(rates),
        tevkifatRates: JSON.stringify(tevkifatRates)
      })
      await reloadSettingsStore()
      setEditingRateId(null)
      setEditingTevkifatId(null)
      setIsDirty(false)
      setSaveMsg('Vergi ve tevkifat oranları kaydedildi.')
      setTimeout(() => setSaveMsg(null), 3000)
    } catch (error) {
      console.error('Error saving mevzuat settings:', error)
      await dialogs.alert({
        message: 'Kaydetme hatası!',
        variant: 'danger'
      })
    } finally {
      setIsSaving(false)
      setIsConfirmed(false)
    }
  }

  return (
    <div className="flex flex-col h-full relative">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-6 py-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 rounded-t-2xl">
        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isConfirmed}
              onChange={(e) => setIsConfirmed(e.target.checked)}
              className="w-4 h-4 rounded text-blue-600 border-slate-300 dark:border-slate-700 focus:ring-blue-500 cursor-pointer"
            />
            <span>Değerlerin doğruluğunu onaylıyorum</span>
          </label>
          {isDirty && (
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
              Kaydedilmemiş değişiklik
            </span>
          )}
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving || !isConfirmed}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded-xl text-sm font-semibold transition-all shadow-sm shadow-blue-500/30 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {isSaving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
        </button>
      </div>

      <div className="p-6 space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
        {saveMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{saveMsg}</span>
          </div>
        )}

        <div className="flex items-start gap-4 p-4 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-800 dark:text-emerald-300 rounded-xl border border-emerald-100 dark:border-emerald-800/50">
          <Calculator className="w-5 h-5 shrink-0 mt-0.5 text-emerald-500" />
          <div className="text-sm space-y-1">
            <p className="font-semibold">Vergi ve Tevkifat Oranları</p>
            <p className="text-xs sm:text-sm opacity-90">
              Kartların üzerindeki düzenle butonuna tıklayarak oranları güncelleyebilirsiniz.
              Kaydettiğiniz değerler hakediş ve ödeme emri belgelerinde varsayılan olarak kullanılır.
            </p>
            <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              Uyarı: Hesaplama ve oran verilerinde hata olabilir; işlem yapmadan önce resmî mevzuat
              (GİB / Resmî Gazete) kaynaklarından mutlaka teyit ediniz.
            </p>
          </div>
        </div>

        {/* VERGİ VE KESİNTİ TANIMLARI - KART GRID */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
                <Percent className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Vergi ve Kesinti Tanımları
                <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                  {rates.length}
                </span>
              </h3>
            </div>
            <button
              type="button"
              onClick={handleAddRate}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Yeni Kesinti Ekle
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {rates.map((rate, index) => {
              const isEditing = editingRateId === rate.id
              const isBinde = rate.tur === 'binde'
              return (
                <div
                  key={rate.id}
                  className={`rounded-2xl border transition-all p-4 flex flex-col gap-3 ${
                    isEditing
                      ? 'bg-blue-50/40 dark:bg-blue-950/20 border-blue-400 dark:border-blue-600 shadow-md ring-2 ring-blue-500/15'
                      : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm group'
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider">
                          Kart Düzenleme
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingRateId(null)}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          title="Kapat"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          Kesinti / Vergi Adı
                        </label>
                        <input
                          type="text"
                          value={rate.ad}
                          onChange={(e) => {
                            const next = [...rates]
                            next[index] = { ...next[index], ad: e.target.value }
                            setRates(next)
                          }}
                          className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                            Türü
                          </label>
                          <select
                            value={rate.tur}
                            onChange={(e) => {
                              const next = [...rates]
                              next[index] = {
                                ...next[index],
                                tur: e.target.value as 'yuzde' | 'binde'
                              }
                              setRates(next)
                            }}
                            className="w-full px-2.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                          >
                            <option value="yuzde">Yüzde (%)</option>
                            <option value="binde">Binde (‰)</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                            Oran ({isBinde ? '‰' : '%'})
                          </label>
                          <input
                            type="text"
                            value={rate.oran}
                            onChange={(e) => {
                              const next = [...rates]
                              next[index] = { ...next[index], oran: e.target.value }
                              setRates(next)
                            }}
                            className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-right text-emerald-600 dark:text-emerald-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          Muhasebe Hesap Kodu
                        </label>
                        <input
                          type="text"
                          value={rate.hesapKodu || ''}
                          onChange={(e) => {
                            const next = [...rates]
                            next[index] = { ...next[index], hesapKodu: e.target.value }
                            setRates(next)
                          }}
                          placeholder="Örn: 360.01.01"
                          className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingRateId(null)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Tamam
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-xl text-base font-black font-mono ${
                            isBinde
                              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800'
                          }`}
                        >
                          {isBinde ? `‰ ${rate.oran}` : `% ${rate.oran}`}
                        </span>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingRateId(rate.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                            title="Düzenle"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (
                                await dialogs.confirm({
                                  message: `'${
                                    rate.ad || 'Bu kesinti'
                                  }' adlı öğeyi silmek istediğinize emin misiniz?`,
                                  variant: 'danger'
                                })
                              ) {
                                setRates(rates.filter((r) => r.id !== rate.id))
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                            title="Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 leading-snug">
                          {rate.ad || 'İsimsiz Kesinti'}
                        </h4>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {isBinde ? 'Binde (‰)' : 'Yüzde (%)'}
                        </span>
                        <span className="text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-md">
                          {rate.hesapKodu || 'Kod Yok'}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              )
            })}

            {rates.length === 0 && (
              <div className="col-span-full text-center py-8 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl text-slate-400 text-sm">
                Henüz vergi veya kesinti tanımlanmamış.
              </div>
            )}
          </div>
        </section>

        {/* KDV TEVKİFAT ORANLARI - KART GRID */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
                <Calculator className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                KDV Tevkifat Oranları
                <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                  {tevkifatRates.length}
                </span>
              </h3>
            </div>
            <button
              type="button"
              onClick={handleAddTevkifat}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Yeni Tevkifat Ekle
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {tevkifatRates.map((rate, index) => {
              const isEditing = editingTevkifatId === rate.id
              const ratioPct = rate.payda > 0 ? Math.round((rate.pay / rate.payda) * 100) : 0
              return (
                <div
                  key={rate.id}
                  className={`rounded-2xl border transition-all p-4 flex flex-col gap-3 ${
                    isEditing
                      ? 'bg-blue-50/40 dark:bg-blue-950/20 border-blue-400 dark:border-blue-600 shadow-md ring-2 ring-blue-500/15'
                      : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm'
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider">
                          Tevkifat Düzenleme
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingTevkifatId(null)}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          title="Kapat"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          Tevkifat Adı / Hizmet Türü
                        </label>
                        <input
                          type="text"
                          value={rate.ad}
                          onChange={(e) => {
                            const next = [...tevkifatRates]
                            next[index] = { ...next[index], ad: e.target.value }
                            setTevkifatRates(next)
                          }}
                          className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        />
                      </div>

                      <div className="flex items-end gap-2">
                        <div className="flex-1">
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                            Pay
                          </label>
                          <input
                            type="number"
                            value={rate.pay}
                            onChange={(e) => {
                              const next = [...tevkifatRates]
                              next[index] = { ...next[index], pay: parseInt(e.target.value) || 0 }
                              setTevkifatRates(next)
                            }}
                            className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-center font-bold text-emerald-600 dark:text-emerald-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                          />
                        </div>
                        <span className="pb-2 text-slate-400 font-bold">/</span>
                        <div className="flex-1">
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                            Payda
                          </label>
                          <input
                            type="number"
                            value={rate.payda}
                            onChange={(e) => {
                              const next = [...tevkifatRates]
                              next[index] = {
                                ...next[index],
                                payda: parseInt(e.target.value) || 10
                              }
                              setTevkifatRates(next)
                            }}
                            className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-center font-bold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingTevkifatId(null)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Tamam
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-base font-black font-mono bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800">
                            {rate.pay}/{rate.payda}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            (%{ratioPct})
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingTevkifatId(rate.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                            title="Düzenle"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (
                                await dialogs.confirm({
                                  message: `'${rate.ad}' adlı tevkifat oranını silmek istediğinize emin misiniz?`,
                                  variant: 'danger'
                                })
                              ) {
                                setTevkifatRates(tevkifatRates.filter((r) => r.id !== rate.id))
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                            title="Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                          {rate.ad || 'İsimsiz Tevkifat'}
                        </h4>
                      </div>
                    </>
                  )}
                </div>
              )
            })}

            {tevkifatRates.length === 0 && (
              <div className="col-span-full text-center py-8 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl text-slate-400 text-sm">
                Henüz tevkifat oranı tanımlanmamış.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
