import React, { useEffect, useMemo, useState } from 'react'
import { Plus, Trash2, CheckCircle2, RotateCcw, AlertCircle } from 'lucide-react'
import {
  formatKurus,
  tlToKurus,
  type FisDurumu,
  type FisTuru,
  type HesapPlaniItem,
  type PlanTipi,
  type YevmiyeFis
} from '../../../shared/types'

interface Props {
  planTipi: PlanTipi
  title?: string
  subtitle?: string
  filterFisTuru?: FisTuru | 'all'
}

interface DraftLine {
  hesap_kodu: string
  borc: string
  alacak: string
  tertip_kodu: string
  aciklama: string
}

const emptyLine = (): DraftLine => ({
  hesap_kodu: '',
  borc: '',
  alacak: '',
  tertip_kodu: '',
  aciklama: ''
})

export const JournalEntriesScreen: React.FC<Props> = ({
  planTipi,
  title = 'Yevmiye Defteri & Fiş Kayıtları',
  subtitle = 'Borç = Alacak kuralıyla çift kayıtlı fiş girişi, kesinleştirme ve storno (ters kayıt)',
  filterFisTuru = 'all'
}) => {
  const [entries, setEntries] = useState<YevmiyeFis[]>([])
  const [accounts, setAccounts] = useState<HesapPlaniItem[]>([])
  const [filterDurum, setFilterDurum] = useState<FisDurumu | 'all'>('all')
  const [showNew, setShowNew] = useState(false)

  const [tarih, setTarih] = useState(() => new Date().toISOString().slice(0, 10))
  const [fisTuru, setFisTuru] = useState<FisTuru>(
    filterFisTuru !== 'all' ? filterFisTuru : planTipi === 'kamu' ? 'oeb' : 'mahsup'
  )
  const [aciklama, setAciklama] = useState('')
  const [lines, setLines] = useState<DraftLine[]>([emptyLine(), emptyLine()])
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    const [eList, aList] = await Promise.all([
      window.muhasebeApi.listEntries(planTipi, filterDurum, filterFisTuru),
      window.muhasebeApi.listAccounts(planTipi)
    ])
    setEntries(eList)
    setAccounts(aList)
  }

  useEffect(() => {
    setFisTuru(filterFisTuru !== 'all' ? filterFisTuru : planTipi === 'kamu' ? 'oeb' : 'mahsup')
    load()
  }, [planTipi, filterDurum, filterFisTuru])

  const totals = useMemo(() => {
    const borc = lines.reduce((acc, l) => acc + (l.borc ? tlToKurus(l.borc) : 0), 0)
    const alacak = lines.reduce((acc, l) => acc + (l.alacak ? tlToKurus(l.alacak) : 0), 0)
    return { borc, alacak, fark: borc - alacak }
  }, [lines])

  const updateLine = (idx: number, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)))
  }

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      await window.muhasebeApi.createDraftEntry({
        tarih,
        plan_tipi: planTipi,
        fis_turu: fisTuru,
        aciklama,
        satirlar: lines.map((l) => ({
          hesap_kodu: l.hesap_kodu,
          borc_kurus: l.borc ? tlToKurus(l.borc) : 0,
          alacak_kurus: l.alacak ? tlToKurus(l.alacak) : 0,
          tertip_kodu: l.tertip_kodu || null,
          aciklama: l.aciklama || null
        }))
      })
      setAciklama('')
      setLines([emptyLine(), emptyLine()])
      setShowNew(false)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fiş kaydedilemedi.')
    }
  }

  const handlePost = async (id: number) => {
    setError(null)
    try {
      await window.muhasebeApi.postEntry(id)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fiş kesinleştirilemedi.')
    }
  }

  const handleReverse = async (id: number) => {
    setError(null)
    try {
      await window.muhasebeApi.reverseEntry(id)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Storno kaydı oluşturulamadı.')
    }
  }

  const handleDeleteDraft = async (id: number) => {
    setError(null)
    try {
      await window.muhasebeApi.deleteDraftEntry(id)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Taslak silinemedi.')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{title}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterDurum}
            onChange={(e) => setFilterDurum(e.target.value as FisDurumu | 'all')}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
          >
            <option value="all">Tüm Durumlar</option>
            <option value="taslak">Taslak</option>
            <option value="kesinlesti">Kesinleşti</option>
            <option value="iptal">İptal (Stornolu)</option>
          </select>

          <button
            onClick={() => setShowNew((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <Plus size={14} /> Yeni Fiş
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      )}

      {showNew && (
        <form
          onSubmit={handleSaveDraft}
          className="rounded-2xl border border-emerald-500/30 bg-slate-900/90 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tarih</label>
              <input
                type="date"
                value={tarih}
                onChange={(e) => setTarih(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Fiş Türü</label>
              <select
                value={fisTuru}
                onChange={(e) => setFisTuru(e.target.value as FisTuru)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                <option value="oeb">ÖEB (Ödeme Emri Belgesi)</option>
                <option value="mif">MİF (Muhasebe İşlem Fişi)</option>
                <option value="mahsup">Mahsup Fişi</option>
                <option value="tahsil">Tahsil Fişi</option>
                <option value="tediye">Tediye Fişi</option>
                <option value="acilis">Açılış Fişi</option>
                <option value="kapanis">Kapanış Fişi</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-400 mb-1">Fiş Açıklaması</label>
              <input
                value={aciklama}
                onChange={(e) => setAciklama(e.target.value)}
                required
                placeholder="Örn: Kırtasiye malzeme alımı ödeme emri kaydı"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Fiş Satırları</span>
              <button
                type="button"
                onClick={() => setLines((prev) => [...prev, emptyLine()])}
                className="text-emerald-400 hover:text-emerald-300 font-medium"
              >
                + Satır Ekle
              </button>
            </div>

            {lines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  value={line.hesap_kodu}
                  onChange={(e) => updateLine(idx, { hesap_kodu: e.target.value })}
                  required
                  className="col-span-4 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="">Hesap Kodu Seçin</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.kod}>
                      {a.kod} — {a.ad}
                    </option>
                  ))}
                </select>
                <input
                  value={line.borc}
                  onChange={(e) => updateLine(idx, { borc: e.target.value, alacak: '' })}
                  placeholder="Borç (TL)"
                  className="col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-emerald-300 font-mono text-right"
                />
                <input
                  value={line.alacak}
                  onChange={(e) => updateLine(idx, { alacak: e.target.value, borc: '' })}
                  placeholder="Alacak (TL)"
                  className="col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-sky-300 font-mono text-right"
                />
                <input
                  value={line.aciklama}
                  onChange={(e) => updateLine(idx, { aciklama: e.target.value })}
                  placeholder="Satır açıklaması"
                  className="col-span-3 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={lines.length <= 2}
                  onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 flex justify-center text-slate-500 hover:text-rose-400 disabled:opacity-30"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="text-emerald-300">Borç: {formatKurus(totals.borc)}</span>
              <span className="text-sky-300">Alacak: {formatKurus(totals.alacak)}</span>
              <span className={totals.fark === 0 && totals.borc > 0 ? 'text-emerald-400' : 'text-amber-400'}>
                Fark: {formatKurus(totals.fark)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Taslak Olarak Kaydet
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {entries.map((fis) => (
          <div
            key={fis.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-bold text-white">
                  {fis.yevmiye_no ?? `TASLAK-#${fis.id}`}
                </span>
                <span className="text-[11px] text-slate-400">{fis.tarih}</span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                  {fis.fis_turu}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    fis.durum === 'kesinlesti'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : fis.durum === 'iptal'
                        ? 'bg-rose-500/15 text-rose-300'
                        : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {fis.durum}
                </span>
                <span className="text-xs text-slate-300">{fis.aciklama}</span>
              </div>

              <div className="flex items-center gap-2">
                {fis.durum === 'taslak' && (
                  <>
                    <button
                      onClick={() => handlePost(fis.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/20 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-600/30"
                    >
                      <CheckCircle2 size={12} /> Kesinleştir
                    </button>
                    <button
                      onClick={() => handleDeleteDraft(fis.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2 py-1 text-[11px] text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 size={12} />
                    </button>
                  </>
                )}
                {fis.durum === 'kesinlesti' && (
                  <button
                    onClick={() => handleReverse(fis.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 border border-rose-500/30 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25"
                  >
                    <RotateCcw size={12} /> Storno (Ters Kayıt)
                  </button>
                )}
              </div>
            </div>

            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-slate-800/50">
                {fis.satirlar?.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2 font-mono text-emerald-300 w-36">{s.hesap_kodu}</td>
                    <td className="px-4 py-2 text-slate-200">{s.hesap_adi ?? s.hesap_kodu}</td>
                    <td className="px-4 py-2 text-slate-400">{s.aciklama ?? ''}</td>
                    <td className="px-4 py-2 text-right font-mono text-emerald-300 w-36">
                      {s.borc_kurus > 0 ? formatKurus(s.borc_kurus) : ''}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-sky-300 w-36">
                      {s.alacak_kurus > 0 ? formatKurus(s.alacak_kurus) : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-950/50 text-[11px] font-semibold">
                <tr>
                  <td colSpan={3} className="px-4 py-2 text-right text-slate-400">
                    Fiş Toplamı
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-emerald-300">
                    {formatKurus(fis.toplam_borc_kurus)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-sky-300">
                    {formatKurus(fis.toplam_alacak_kurus)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ))}

        {entries.length === 0 && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-12 text-center text-xs text-slate-500">
            Bu filtreye uygun yevmiye fişi bulunmuyor.
          </div>
        )}
      </div>
    </div>
  )
}
