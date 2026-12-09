import React, { useMemo, useState } from 'react'
import Decimal from 'decimal.js'
import { AlertTriangle, CheckCircle2, FileText, X } from 'lucide-react'
import type {
  CreateFaturaResult,
  FaturaRecord,
  FaturaTuru,
  KdvDurumu
} from '../../../../shared/types/fatura'
import { persistFirmaFaturaSerisi } from './FaturaNoBuilder'

interface FaturaKayitModalProps {
  isOpen: boolean
  onClose: () => void
  onSaved?: (fatura: FaturaRecord) => void
  teminDosyaId?: number | null
  firmaId?: number | null
  defaultVkn?: string
  defaultUnvan?: string
  defaultSeri?: string
}

export const FaturaKayitModal: React.FC<FaturaKayitModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  teminDosyaId = null,
  firmaId = null,
  defaultVkn = '',
  defaultUnvan = '',
  defaultSeri = ''
}) => {
  const [faturaTuru, setFaturaTuru] = useState<FaturaTuru>('E_FATURA')
  const [tedarikciVkn, setTedarikciVkn] = useState(defaultVkn)
  const [tedarikciUnvan, setTedarikciUnvan] = useState(defaultUnvan)
  const [faturaTarihi, setFaturaTarihi] = useState('')
  const [seriKodu, setSeriKodu] = useState(defaultSeri)
  const [siraNo, setSiraNo] = useState('')
  const [manualNo, setManualNo] = useState('')
  const [araToplam, setAraToplam] = useState('0.00')
  const [kdvToplam, setKdvToplam] = useState('0.00')
  const [genelToplam, setGenelToplam] = useState('0.00')
  const [kdvDurumu, setKdvDurumu] = useState<KdvDurumu>('HARIC')
  const [kdvOrani, setKdvOrani] = useState<number>(20)
  const [girilenTutar, setGirilenTutar] = useState('')
  const [aciklama, setAciklama] = useState('')

  const recalculateTotals = (rawAmount: string, mode: KdvDurumu, rate: number): void => {
    const clean = rawAmount.trim().replace(',', '.')
    if (!clean) {
      setAraToplam('0.00')
      setKdvToplam('0.00')
      setGenelToplam('0.00')
      return
    }
    try {
      const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP })
      const val = new D(clean)
      if (!val.isFinite() || val.isNegative()) return
      const r2 = (x: Decimal): string => x.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2)
      if (mode === 'HARIC') {
        const kdv = val.mul(rate).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        const ara = val.toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        setAraToplam(r2(ara))
        setKdvToplam(r2(kdv))
        setGenelToplam(r2(ara.plus(kdv)))
      } else {
        const genel = val.toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        const divisor = new D(1).plus(new D(rate).div(100))
        const ara = genel.div(divisor).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        const kdv = genel.minus(ara).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        setAraToplam(r2(ara))
        setKdvToplam(r2(kdv))
        setGenelToplam(r2(genel))
      }
    } catch {
      // ignore invalid partial input
    }
  }

  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [similarWarning, setSimilarWarning] = useState<FaturaRecord[] | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const derivedYear = useMemo(() => {
    const match = faturaTarihi.match(/^(\d{4})-\d{2}-\d{2}$/)
    return match ? match[1] : '----'
  }, [faturaTarihi])

  const livePreviewNo = useMemo(() => {
    if (faturaTuru === 'KAGIT') {
      return manualNo.trim().toUpperCase() || `${seriKodu.trim().toUpperCase()}${siraNo.trim()}`
    }
    const cleanSeri = seriKodu.trim().toUpperCase()
    const cleanSira = siraNo.trim()
    if (!cleanSeri && !cleanSira) return ''
    const padded = /^\d{1,9}$/.test(cleanSira) ? cleanSira.padStart(9, '0') : cleanSira
    return `${cleanSeri}${derivedYear}${padded}`
  }, [faturaTuru, seriKodu, derivedYear, siraNo, manualNo])

  if (!isOpen) return null

  const submit = async (confirmSimilar = false): Promise<void> => {
    setErrorMsg(null)
    setIsSaving(true)
    try {
      const res = (await window.electron.ipcRenderer.invoke('fatura:create', {
        temin_dosya_id: teminDosyaId,
        firma_id: firmaId,
        tedarikci_vkn: tedarikciVkn,
        tedarikci_unvan: tedarikciUnvan,
        fatura_turu: faturaTuru,
        seri_kodu: seriKodu,
        sira_no: siraNo,
        fatura_no_orijinal: faturaTuru === 'KAGIT' ? manualNo : livePreviewNo,
        fatura_tarihi: faturaTarihi,
        ara_toplam: araToplam,
        kdv_toplam: kdvToplam,
        genel_toplam: genelToplam,
        kdv_durumu: kdvDurumu,
        kdv_orani: kdvOrani,
        aciklama,
        confirmSimilar
      })) as CreateFaturaResult

      if (res.success && res.fatura) {
        if (firmaId && seriKodu.trim()) {
          await persistFirmaFaturaSerisi(firmaId, seriKodu)
        }
        setSimilarWarning(null)
        onSaved?.(res.fatura)
        onClose()
        return
      }

      if (res.code === 'SIMILAR_INVOICE_WARNING' && res.similarInvoices) {
        setSimilarWarning(res.similarInvoices)
        return
      }

      setErrorMsg(res.error || 'Fatura kaydedilemedi.')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <FileText size={18} className="text-blue-600" />
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
              Tedarikçi Faturası Kaydet
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold mb-1">Fatura Türü</label>
              <select
                value={faturaTuru}
                onChange={(e) => setFaturaTuru(e.target.value as FaturaTuru)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="E_FATURA">e-Fatura</option>
                <option value="E_ARSIV">e-Arşiv</option>
                <option value="KAGIT">Kâğıt Fatura</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Tedarikçi VKN / TCKN</label>
              <input
                type="text"
                value={tedarikciVkn}
                onChange={(e) => setTedarikciVkn(e.target.value)}
                placeholder="10 veya 11 hane"
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Fatura Tarihi</label>
              <input
                type="date"
                value={faturaTarihi}
                onChange={(e) => setFaturaTarihi(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          {faturaTuru === 'KAGIT' ? (
            <div>
              <label className="block font-bold mb-1">Fatura Numarası</label>
              <input
                type="text"
                value={manualNo}
                onChange={(e) => setManualNo(e.target.value)}
                placeholder="Örn. 000123"
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Seri Kodu</label>
                <input
                  type="text"
                  maxLength={3}
                  value={seriKodu}
                  onChange={(e) => setSeriKodu(e.target.value.toUpperCase())}
                  placeholder="ACA"
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono uppercase"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Sıra Numarası</label>
                <input
                  type="text"
                  maxLength={9}
                  value={siraNo}
                  onChange={(e) => setSiraNo(e.target.value)}
                  placeholder="1"
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
            </div>
          )}

          {livePreviewNo && (
            <div className="px-3 py-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex items-center justify-between">
              <span className="text-blue-700 dark:text-blue-300 font-semibold">
                Fatura Numarası Önizlemesi:
              </span>
              <span className="font-mono font-extrabold text-blue-900 dark:text-blue-100">
                {livePreviewNo}
              </span>
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5">
                {(['HARIC', 'DAHIL'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setKdvDurumu(m)
                      if (girilenTutar) recalculateTotals(girilenTutar, m, kdvOrani)
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                      kdvDurumu === m
                        ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {m === 'HARIC' ? 'KDV Hariç' : 'KDV Dahil'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500">KDV Oranı:</span>
                {[0, 1, 10, 20].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => {
                      setKdvOrani(rate)
                      if (girilenTutar) recalculateTotals(girilenTutar, kdvDurumu, rate)
                    }}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold border cursor-pointer ${
                      kdvOrani === rate
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    %{rate}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block font-bold mb-1">
                  Tutar ({kdvDurumu === 'HARIC' ? 'KDV Hariç' : 'KDV Dahil'})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={girilenTutar}
                  onChange={(e) => {
                    setGirilenTutar(e.target.value)
                    recalculateTotals(e.target.value, kdvDurumu, kdvOrani)
                  }}
                  placeholder="0.00"
                  className="w-full px-2.5 py-2 rounded-lg border border-blue-300 dark:border-blue-800 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Ara Toplam</label>
                <input
                  type="text"
                  value={araToplam}
                  onChange={(e) => setAraToplam(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">KDV Toplam</label>
                <input
                  type="text"
                  value={kdvToplam}
                  onChange={(e) => setKdvToplam(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Genel Toplam</label>
                <input
                  type="text"
                  value={genelToplam}
                  onChange={(e) => setGenelToplam(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold"
                />
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 text-red-700 dark:text-red-300 font-semibold">
              {errorMsg}
            </div>
          )}

          {similarWarning && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-amber-800 dark:text-amber-200 space-y-2">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle size={15} />
                Olası Mükerrer Fatura Uyarısı
              </div>
              <p>
                Aynı tedarikçi, fatura tarihi ve tutarla farklı numaralı {similarWarning.length}{' '}
                aktif kayıt bulundu ({similarWarning.map((s) => s.fatura_no_orijinal).join(', ')}).
                Yine de kaydetmek istiyor musunuz?
              </p>
              <button
                type="button"
                onClick={() => void submit(true)}
                className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold cursor-pointer"
              >
                Uyarıyı Onayla ve Kaydet
              </button>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void submit(false)}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 size={14} />
            {isSaving ? 'Kaydediliyor...' : 'Faturayı Kaydet'}
          </button>
        </div>
      </div>
    </div>
  )
}
