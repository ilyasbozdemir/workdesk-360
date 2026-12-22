import React, { useMemo, useState } from 'react'
import { Building2, CheckCircle2, FileText, Layers, Plus, X } from 'lucide-react'
import { STANDART_SUREC_BELGELERI } from '../../../sub-screens/DosyaAsamalari/SiparisVeSozlesme/components/Step1SonucOnay'

interface DocumentSpecificControlsProps {
  selectedDocId?: string
  formData: Record<string, any>
  setFormData: React.Dispatch<React.SetStateAction<any>>
  birimListesi?: any[]
}

export const DocumentSpecificControls: React.FC<DocumentSpecificControlsProps> = ({
  selectedDocId,
  formData,
  setFormData,
  birimListesi = []
}) => {
  const [newEk, setNewEk] = useState('')

  const isOnayBelgesi =
    selectedDocId === 'dogrudan-temin-onay-belgesi' ||
    selectedDocId === 'dogrudan-temin-sonuc-onay-belgesi'
  const isButceSorgusu = selectedDocId === 'butce-sorgusu'

  const ekler: string[] = useMemo(() => {
    const raw = formData?.ekler
    return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string' && x.trim().length > 0) : []
  }, [formData?.ekler])

  const customEkler = useMemo(
    () => ekler.filter((e) => !STANDART_SUREC_BELGELERI.some((s) => s.label === e)),
    [ekler]
  )

  const sortedBirimler = useMemo(() => {
    const list = Array.isArray(birimListesi) ? [...birimListesi] : []
    return list.sort((a, b) => {
      const aName = String(a?.ad || a?.birim_adi || a?.name || '').toLowerCase()
      const bName = String(b?.ad || b?.birim_adi || b?.name || '').toLowerCase()
      const aPriority = aName.includes('muhasebe') || aName.includes('mali') ? 0 : 1
      const bPriority = bName.includes('muhasebe') || bName.includes('mali') ? 0 : 1
      if (aPriority !== bPriority) return aPriority - bPriority
      return aName.localeCompare(bName, 'tr')
    })
  }, [birimListesi])

  if (!isOnayBelgesi && !isButceSorgusu) {
    return null
  }

  const updateEkler = (next: string[]): void => {
    setFormData((prev: any) => ({ ...prev, ekler: next }))
  }

  const handleToggleEk = (label: string): void => {
    if (ekler.includes(label)) {
      updateEkler(ekler.filter((e) => e !== label))
    } else {
      updateEkler([...ekler, label])
    }
  }

  const handleAddEk = (e: React.FormEvent): void => {
    e.preventDefault()
    const clean = newEk.trim()
    if (!clean || ekler.includes(clean)) return
    updateEkler([...ekler, clean])
    setNewEk('')
  }

  const currentMuhasebeBirimi = String(
    formData?.muhasebeBirimAdi || formData?.muhasebeBirimi || ''
  )

  const handleMuhasebeBirimiChange = (val: string): void => {
    setFormData((prev: any) => ({
      ...prev,
      muhasebeBirimAdi: val,
      muhasebeBirimi: val,
      muhatapBirim: val
    }))
  }

  return (
    <div className="space-y-3">
      {/* Onay Belgesi / Sonuç Onay Belgesi: EKLER Kontrolü */}
      {isOnayBelgesi && (
        <div className="p-3 bg-white dark:bg-slate-950 border border-emerald-200/80 dark:border-emerald-900/60 rounded-xl space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                Eklenecek Evraklar (EKLER)
              </span>
            </div>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold shrink-0">
              {ekler.length}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[10px] font-bold">
            <button
              type="button"
              onClick={() =>
                updateEkler(
                  Array.from(new Set([...ekler, ...STANDART_SUREC_BELGELERI.map((b) => b.label)]))
                )
              }
              className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Tümünü Seç
            </button>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <button
              type="button"
              onClick={() => updateEkler([])}
              className="text-slate-400 hover:text-rose-500 cursor-pointer"
            >
              Temizle
            </button>
          </div>

          <div className="space-y-1">
            {STANDART_SUREC_BELGELERI.map((doc) => {
              const checked = ekler.includes(doc.label)
              return (
                <button
                  key={doc.label}
                  type="button"
                  onClick={() => handleToggleEk(doc.label)}
                  className={`w-full px-2 py-1.5 rounded-lg border text-left flex items-center gap-2 text-[11px] transition-colors cursor-pointer ${
                    checked
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-semibold'
                      : 'bg-slate-50/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  {checked ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                  <span className="truncate">{doc.label}</span>
                </button>
              )
            })}
          </div>

          {customEkler.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {customEkler.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-medium text-slate-700 dark:text-slate-200"
                >
                  <span>{item}</span>
                  <button
                    type="button"
                    onClick={() => updateEkler(ekler.filter((e) => e !== item))}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <form onSubmit={handleAddEk} className="flex items-center gap-1.5 pt-1">
            <input
              type="text"
              value={newEk}
              onChange={(e) => setNewEk(e.target.value)}
              placeholder="Özel ek evrak yaz..."
              className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px]"
            />
            <button
              type="submit"
              disabled={!newEk.trim()}
              className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-[10px] font-bold cursor-pointer shrink-0"
            >
              <Plus className="w-3 h-3" />
              Ekle
            </button>
          </form>
        </div>
      )}

      {/* Bütçe Sorgusu: Muhasebe Birimi Seçimi */}
      {isButceSorgusu && (
        <div className="p-3 bg-white dark:bg-slate-950 border border-blue-200/80 dark:border-blue-900/60 rounded-xl space-y-2">
          <div className="flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
              Muhasebe Birimi Seçimi
            </span>
          </div>

          {sortedBirimler.length > 0 && (
            <select
              value={
                sortedBirimler.some(
                  (b) => String(b?.ad || b?.birim_adi || b?.name || '') === currentMuhasebeBirimi
                )
                  ? currentMuhasebeBirimi
                  : ''
              }
              onChange={(e) => {
                if (e.target.value) handleMuhasebeBirimiChange(e.target.value)
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="">Birimlerden seçin...</option>
              {sortedBirimler.map((b, idx) => {
                const name = String(b?.ad || b?.birim_adi || b?.name || '').trim()
                if (!name) return null
                return (
                  <option key={b?.id ?? idx} value={name}>
                    {name}
                  </option>
                )
              })}
            </select>
          )}

          <input
            type="text"
            value={currentMuhasebeBirimi}
            onChange={(e) => handleMuhasebeBirimiChange(e.target.value)}
            placeholder="Muhasebe birimi adı (ör. Mali Hizmetler Müdürlüğü)"
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
          />
          <p className="text-[10px] text-slate-400">
            Seçtiğiniz birim Bütçe Sorgusu belgesindeki Muhasebe Birimi alanına anında yansır.
          </p>
        </div>
      )}
    </div>
  )
}
