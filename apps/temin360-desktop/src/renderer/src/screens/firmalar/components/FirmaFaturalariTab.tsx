import React, { useEffect, useState } from 'react'
import { CheckCircle2, FileText, Plus, Star, Trash2 } from 'lucide-react'
import type { FirmaFaturaSeri } from '../../../../../shared/utils/faturaHesaplama'
import type { FaturaRecord } from '../../../../../shared/types/fatura'
import { FaturaKayitModal } from '../../../components/fatura/FaturaKayitModal'

interface FirmaFaturalariTabProps {
  firmaId: number
  firmaUnvan: string
  vergiNo?: string | null
  onFaturalarLoaded?: () => void
}

export const FirmaFaturalariTab: React.FC<FirmaFaturalariTabProps> = ({
  firmaId,
  firmaUnvan,
  vergiNo,
  onFaturalarLoaded
}) => {
  const [seriler, setSeriler] = useState<FirmaFaturaSeri[]>([])
  const [newKod, setNewKod] = useState('')
  const [savingSeri, setSavingSeri] = useState(false)
  const [faturalar, setFaturalar] = useState<FaturaRecord[]>([])
  const [wonDosyaMap, setWonDosyaMap] = useState<Map<number, { temin_no: string; konu: string }>>(
    () => new Map()
  )
  const [loadingFaturalar, setLoadingFaturalar] = useState(true)
  const [isFaturaModalOpen, setIsFaturaModalOpen] = useState(false)

  const settingsKey = `firma_fatura_serileri_${firmaId}`

  const loadFaturalar = async (): Promise<void> => {
    setLoadingFaturalar(true)
    try {
      const [res, wonRes] = await Promise.all([
        window.electron.ipcRenderer.invoke('fatura:list') as Promise<{
          success?: boolean
          data?: FaturaRecord[]
        }>,
        window.electron.ipcRenderer.invoke(
          'db:query',
          `SELECT tf.temin_dosya_id, d.temin_no, d.konu
           FROM DATA_TeminFirma tf
           JOIN DATA_TeminDosyasi d ON d.id = tf.temin_dosya_id
           WHERE tf.firma_id = ? AND tf.teklif_durumu = 'Kazandı'`,
          [firmaId]
        ) as Promise<{
          success?: boolean
          data?: Array<{ temin_dosya_id: number; temin_no?: string; konu?: string }>
        }>
      ])

      const nextWonMap = new Map<number, { temin_no: string; konu: string }>()
      if (wonRes?.success && Array.isArray(wonRes.data)) {
        for (const row of wonRes.data) {
          if (row?.temin_dosya_id) {
            nextWonMap.set(Number(row.temin_dosya_id), {
              temin_no: row.temin_no || `DT-${row.temin_dosya_id}`,
              konu: row.konu || ''
            })
          }
        }
      }
      setWonDosyaMap(nextWonMap)

      if (res?.success && Array.isArray(res.data)) {
        const cleanVkn = String(vergiNo ?? '').trim()
        setFaturalar(
          res.data.filter(
            (f) =>
              Number(f.firma_id) === Number(firmaId) ||
              (cleanVkn !== '' && String(f.tedarikci_vkn || '').trim() === cleanVkn) ||
              (f.temin_dosya_id ? nextWonMap.has(Number(f.temin_dosya_id)) : false)
          )
        )
      } else {
        setFaturalar([])
      }
      onFaturalarLoaded?.()
    } catch {
      setFaturalar([])
    } finally {
      setLoadingFaturalar(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    const loadSeriler = (): void => {
      window.electron.ipcRenderer
        .invoke('db:get-settings')
        .then((res: { success?: boolean; data?: Record<string, string> }) => {
          if (cancelled || !res?.success || !res.data) return
          const raw = res.data[settingsKey]
          if (!raw) return
          try {
            const parsed = JSON.parse(raw)
            if (Array.isArray(parsed)) setSeriler(parsed)
          } catch {
            // ignore
          }
        })
        .catch(() => {})
    }
    loadSeriler()
    void loadFaturalar()
    const onChanged = (ev: Event): void => {
      const detail = (ev as CustomEvent<{ firmaId?: number }>).detail
      if (!detail?.firmaId || detail.firmaId === firmaId) loadSeriler()
    }
    window.addEventListener('firma_fatura_serileri_changed', onChanged)
    return () => {
      cancelled = true
      window.removeEventListener('firma_fatura_serileri_changed', onChanged)
    }
  }, [firmaId, settingsKey, vergiNo])

  const persistSeriler = async (next: FirmaFaturaSeri[]): Promise<void> => {
    setSeriler(next)
    setSavingSeri(true)
    try {
      await window.electron.ipcRenderer.invoke('db:save-settings', {
        [settingsKey]: JSON.stringify(next)
      })
    } finally {
      setSavingSeri(false)
    }
  }

  const handleAddSeri = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const clean = newKod
      .trim()
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
    if (!/^[A-Z0-9]{3}$/.test(clean)) return
    if (seriler.some((s) => s.kod === clean)) return
    const next: FirmaFaturaSeri[] = [
      ...seriler,
      { kod: clean, varsayilan: seriler.length === 0, aktif: true }
    ]
    setNewKod('')
    await persistSeriler(next)
  }

  const handleSetDefault = async (kod: string): Promise<void> => {
    const next = seriler.map((s) => ({
      ...s,
      varsayilan: s.kod === kod,
      aktif: s.kod === kod ? true : s.aktif
    }))
    await persistSeriler(next)
  }

  const handleToggleActive = async (kod: string): Promise<void> => {
    const next = seriler.map((s) =>
      s.kod === kod ? { ...s, aktif: !s.aktif, varsayilan: !s.aktif ? s.varsayilan : false } : s
    )
    await persistSeriler(next)
  }

  const handleDeleteSeri = async (kod: string): Promise<void> => {
    const next = seriler.filter((s) => s.kod !== kod)
    await persistSeriler(next)
  }

  const defaultSeri = seriler.find((s) => s.varsayilan && s.aktif)?.kod || seriler[0]?.kod || ''

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* 1. Firma Fatura Seri Kodları */}
      <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950/30 border border-slate-200/70 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
              Firma Fatura Seri Kodları
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Muayene ve Kabul Tutanağı ile fatura kayıtlarında bu firmanın seri kodları otomatik
              seçenek olarak sunulur.
            </p>
          </div>
          {savingSeri && <span className="text-[11px] text-blue-600 font-semibold">Kaydediliyor...</span>}
        </div>

        <form onSubmit={(e) => void handleAddSeri(e)} className="flex items-center gap-2">
          <input
            type="text"
            maxLength={3}
            value={newKod}
            onChange={(e) => setNewKod(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())}
            placeholder="Seri kodu (ör. ACA)"
            className="w-44 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono uppercase"
          />
          <button
            type="submit"
            disabled={newKod.trim().length !== 3}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
          >
            <Plus size={13} />
            Seri Ekle
          </button>
        </form>

        {seriler.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Henüz tanımlı fatura seri kodu yok.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {seriler.map((s) => (
              <div
                key={s.kod}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs ${
                  s.aktif
                    ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                    : 'bg-slate-100 dark:bg-slate-950 border-slate-200/60 opacity-60'
                }`}
              >
                <span className="font-mono font-extrabold text-slate-800 dark:text-slate-100">
                  {s.kod}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSetDefault(s.kod)}
                  title={s.varsayilan ? 'Varsayılan seri' : 'Varsayılan yap'}
                  className={`p-0.5 rounded cursor-pointer ${
                    s.varsayilan ? 'text-amber-500' : 'text-slate-300 hover:text-amber-400'
                  }`}
                >
                  <Star size={13} className={s.varsayilan ? 'fill-amber-400' : ''} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleActive(s.kod)}
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded cursor-pointer ${
                    s.aktif
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {s.aktif ? 'Aktif' : 'Pasif'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteSeri(s.kod)}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  title="Seriyi Sil"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. Firmaya Ait Faturalar */}
      <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-950/30 border border-slate-200/70 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
            <FileText size={14} className="text-blue-600" />
            Kayıtlı Faturalar ({faturalar.length})
          </h4>
          <button
            type="button"
            onClick={() => setIsFaturaModalOpen(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
          >
            <Plus size={13} />
            Yeni Fatura Kaydet
          </button>
        </div>

        {loadingFaturalar ? (
          <p className="text-xs text-slate-400">Faturalar yükleniyor...</p>
        ) : faturalar.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Bu firmaya ait kayıtlı fatura bulunamadı.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/70 dark:bg-slate-800/60 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="py-2 px-3">Fatura No</th>
                  <th className="py-2 px-3">Dosya</th>
                  <th className="py-2 px-3">Tür</th>
                  <th className="py-2 px-3">Tarih</th>
                  <th className="py-2 px-3 text-right">Genel Toplam</th>
                  <th className="py-2 px-3">Durum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {faturalar.map((f) => {
                  const wonInfo = f.temin_dosya_id
                    ? wonDosyaMap.get(Number(f.temin_dosya_id))
                    : undefined
                  return (
                    <tr key={f.id}>
                      <td className="py-2 px-3 font-mono font-bold text-slate-800 dark:text-slate-100">
                        {f.fatura_no_orijinal}
                      </td>
                      <td className="py-2 px-3">
                        {wonInfo ? (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                              {wonInfo.temin_no}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 text-[9px] font-bold">
                              Kazanan
                            </span>
                          </div>
                        ) : f.temin_dosya_id ? (
                          <span className="font-mono text-slate-500">#{f.temin_dosya_id}</span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2 px-3">{f.fatura_turu}</td>
                      <td className="py-2 px-3 font-mono">{f.fatura_tarihi}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold">
                        {Number(f.genel_toplam).toLocaleString('tr-TR', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })}{' '}
                        TL
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            f.durum === 'AKTIF'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                          }`}
                        >
                          <CheckCircle2 size={10} />
                          {f.durum}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <FaturaKayitModal
        isOpen={isFaturaModalOpen}
        onClose={() => setIsFaturaModalOpen(false)}
        onSaved={() => void loadFaturalar()}
        firmaId={firmaId}
        defaultUnvan={firmaUnvan}
        defaultVkn={vergiNo || ''}
        defaultSeri={defaultSeri}
      />
    </div>
  )
}
