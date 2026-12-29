import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  Plus,
  Trash2,
  User
} from 'lucide-react'
import {
  TEKLIF_DURUMLARI,
  TEKNIK_UYGUNLUK_SECENEKLERI,
  type FirmaKisi,
  type UpdateDossierFirmInput
} from '@temin360/direct-procurement-core'
import {
  addFirmaKisi,
  listFirmaKisileri
} from '../../../../services/firma/firmaService'
import { cn } from '../../../../utils/cn'
import { TeminFirmaItem } from './useIstekliFirmalarLogic'

interface IstekliFirmalarListPanelProps {
  loading: boolean
  associatedFirms: TeminFirmaItem[]
  onSelectFirmaForQuery: (firma: TeminFirmaItem) => void
  onRemoveFirm: (teminFirmaId: number) => void
  onUpdateOfferDetails?: (
    teminFirmaId: number,
    patch: UpdateDossierFirmInput & { teklif_toplami_tl?: number | null }
  ) => Promise<void>
}

const CURRENCIES = ['TRY', 'USD', 'EUR', 'GBP'] as const

function FirmOfferDetailPanel({
  firma,
  onSave
}: {
  firma: TeminFirmaItem
  onSave: (
    teminFirmaId: number,
    patch: UpdateDossierFirmInput & { teklif_toplami_tl?: number | null }
  ) => Promise<void>
}) {
  const [contacts, setContacts] = useState<FirmaKisi[]>([])
  const [quickAddName, setQuickAddName] = useState('')
  const [showQuickAdd, setShowQuickAdd] = useState(false)

  const [ilgiliKisiId, setIlgiliKisiId] = useState<number | ''>(firma.ilgili_kisi_id ?? '')
  const [teklifDurumu, setTeklifDurumu] = useState(firma.teklif_durumu || 'Davet Edildi')
  const [tutarTl, setTutarTl] = useState(
    firma.teklif_toplami != null ? String(firma.teklif_toplami) : ''
  )
  const [paraBirimi, setParaBirimi] = useState(firma.para_birimi || 'TRY')
  const [kur, setKur] = useState(String(firma.kur || 1))
  const [kdvDahil, setKdvDahil] = useState(Boolean(firma.kdv_dahil_mi))
  const [gecerlilikTarihi, setGecerlilikTarihi] = useState(firma.teklif_gecerlilik_tarihi || '')
  const [teknikUygunluk, setTeknikUygunluk] = useState(
    firma.teknik_uygunluk || 'Değerlendirilmedi'
  )
  const [teknikNotu, setTeknikNotu] = useState(firma.teknik_uygunluk_notu || '')
  const [kazanmaNedeni, setKazanmaNedeni] = useState(firma.kazanma_nedeni || '')
  const [redNedeni, setRedNedeni] = useState(firma.red_nedeni || '')
  const [saving, setSaving] = useState(false)

  const loadContacts = async () => {
    if (!firma.firma_id) return
    try {
      const list = await listFirmaKisileri(firma.firma_id, false)
      setContacts(list)
    } catch {
      setContacts([])
    }
  }

  useEffect(() => {
    void loadContacts()
  }, [firma.firma_id])

  const handleQuickAddContact = async () => {
    if (!firma.firma_id || !quickAddName.trim()) return
    await addFirmaKisi({
      firma_id: firma.firma_id,
      ad_soyad: quickAddName.trim(),
      birincil_mi: contacts.length === 0 ? 1 : 0
    })
    setQuickAddName('')
    setShowQuickAdd(false)
    await loadContacts()
  }

  const parsedTl = tutarTl.trim() === '' ? null : Number(tutarTl.replace(',', '.'))
  const parsedKur = paraBirimi === 'TRY' ? 1 : Number(kur.replace(',', '.')) || 1
  const computedTry = parsedTl !== null && Number.isFinite(parsedTl) ? parsedTl * parsedKur : null

  const handleSave = async () => {
    setSaving(true)
    try {
      const selectedContact = contacts.find((c) => c.id === Number(ilgiliKisiId))
      await onSave(firma.temin_firma_id, {
        ilgili_kisi_id: ilgiliKisiId === '' ? null : Number(ilgiliKisiId),
        ilgili_kisi: selectedContact?.ad_soyad ?? firma.ilgili_kisi ?? null,
        teklif_durumu: teklifDurumu,
        teklif_toplami_tl: parsedTl !== null && Number.isFinite(parsedTl) ? parsedTl : null,
        para_birimi: paraBirimi,
        kur: parsedKur,
        kdv_dahil_mi: kdvDahil ? 1 : 0,
        teklif_gecerlilik_tarihi: gecerlilikTarihi || null,
        teknik_uygunluk: teknikUygunluk,
        teknik_uygunluk_notu: teknikNotu || null,
        kazanma_nedeni: kazanmaNedeni || null,
        red_nedeni: redNedeni || null
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-2.5 text-[11px]">
      {/* İlgili Kişi */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="font-semibold text-slate-500">İlgili Kişi</label>
          <button
            type="button"
            onClick={() => setShowQuickAdd((v) => !v)}
            className="text-[10px] font-bold text-blue-600 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Hızlı Kişi Ekle
          </button>
        </div>
        {showQuickAdd ? (
          <div className="flex gap-1.5">
            <input
              value={quickAddName}
              onChange={(e) => setQuickAddName(e.target.value)}
              placeholder="Ad Soyad..."
              className="flex-1 h-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 text-xs"
            />
            <button
              type="button"
              onClick={handleQuickAddContact}
              className="px-2.5 h-7 rounded-lg bg-blue-600 text-white text-[10px] font-bold cursor-pointer"
            >
              Ekle
            </button>
          </div>
        ) : (
          <select
            value={ilgiliKisiId}
            onChange={(e) => setIlgiliKisiId(e.target.value ? Number(e.target.value) : '')}
            className="w-full h-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 text-xs"
          >
            <option value="">Seçiniz...</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.ad_soyad} ({c.kisi_rolu}
                {c.birincil_mi === 1 ? ' · Birincil' : ''})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Teklif Durumu & Teknik Uygunluk */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block font-semibold text-slate-500 mb-1">Teklif Durumu</label>
          <select
            value={teklifDurumu}
            onChange={(e) => setTeklifDurumu(e.target.value)}
            className="w-full h-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 text-xs"
          >
            {TEKLIF_DURUMLARI.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-semibold text-slate-500 mb-1">Teknik Uygunluk</label>
          <select
            value={teknikUygunluk}
            onChange={(e) => setTeknikUygunluk(e.target.value)}
            className="w-full h-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 text-xs"
          >
            {TEKNIK_UYGUNLUK_SECENEKLERI.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tutar, Para Birimi, Kur */}
      <div className="grid grid-cols-3 gap-2">
        <div className={paraBirimi === 'TRY' ? 'col-span-2' : ''}>
          <label className="block font-semibold text-slate-500 mb-1">Teklif Tutarı ({paraBirimi})</label>
          <input
            type="number"
            step="0.01"
            value={tutarTl}
            onChange={(e) => setTutarTl(e.target.value)}
            placeholder="0.00"
            className="w-full h-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 text-xs font-mono"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-500 mb-1">Para Birimi</label>
          <select
            value={paraBirimi}
            onChange={(e) => setParaBirimi(e.target.value)}
            className="w-full h-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 text-xs"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        {paraBirimi !== 'TRY' && (
          <div>
            <label className="block font-semibold text-slate-500 mb-1">Kur (TRY)</label>
            <input
              type="number"
              step="0.0001"
              value={kur}
              onChange={(e) => setKur(e.target.value)}
              className="w-full h-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 text-xs font-mono"
            />
          </div>
        )}
      </div>

      {paraBirimi !== 'TRY' && computedTry !== null && (
        <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-1 rounded">
          TRY Karşılığı: {computedTry.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 items-center">
        <label className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={kdvDahil}
            onChange={(e) => setKdvDahil(e.target.checked)}
          />
          KDV Dahil
        </label>
        <div>
          <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
            Geçerlilik Tarihi
          </label>
          <input
            type="date"
            value={gecerlilikTarihi}
            onChange={(e) => setGecerlilikTarihi(e.target.value)}
            className="w-full h-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 text-xs"
          />
        </div>
      </div>

      {teknikUygunluk === 'Uygun Değil' && (
        <input
          value={teknikNotu}
          onChange={(e) => setTeknikNotu(e.target.value)}
          placeholder="Teknik uygunsuzluk gerekçesi..."
          className="w-full h-7 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 px-2 text-xs"
        />
      )}

      {teklifDurumu === 'Kazandı' && (
        <input
          value={kazanmaNedeni}
          onChange={(e) => setKazanmaNedeni(e.target.value)}
          placeholder="Kazanma / tercih nedeni (örn: Ekonomik açıdan en avantajlı teklif)"
          className="w-full h-7 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 px-2 text-xs"
        />
      )}

      {(teklifDurumu === 'Elendi' || teklifDurumu === 'Davet Reddedildi') && (
        <input
          value={redNedeni}
          onChange={(e) => setRedNedeni(e.target.value)}
          placeholder="Elenme / red nedeni..."
          className="w-full h-7 rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 px-2 text-xs"
        />
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Kaydediliyor...' : 'Teklif Bilgilerini Kaydet'}
        </button>
      </div>
    </div>
  )
}

export function IstekliFirmalarListPanel({
  loading,
  associatedFirms,
  onSelectFirmaForQuery,
  onRemoveFirm,
  onUpdateOfferDetails
}: IstekliFirmalarListPanelProps): React.JSX.Element {
  const [expandedId, setExpandedId] = useState<number | null>(null)

  const sortedFirms = [...associatedFirms].sort((a, b) => {
    const ra = a.siralama ?? 9999
    const rb = b.siralama ?? 9999
    if (ra !== rb) return ra - rb
    return a.id - b.id
  })

  return (
    <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm min-h-[400px] flex flex-col">
      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4">
        Dosyaya Davet Edilen İstekli Listesi ({associatedFirms.length})
      </h3>
      {loading ? (
        <div className="flex-1 flex items-center justify-center text-xs text-slate-400 italic">
          Yükleniyor...
        </div>
      ) : sortedFirms.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-slate-400">
          <Building2 className="w-10 h-10 text-slate-300 dark:text-slate-700 mb-2" />
          <p className="text-xs">
            Henüz bu doğrudan temin dosyası için herhangi bir istekli firma eklenmemiş.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto max-h-[600px] custom-scrollbar pr-1">
          {sortedFirms.map((f) => {
            const isExpanded = expandedId === f.temin_firma_id
            const isWinner = f.teklif_durumu === 'Kazandı'
            const isBanned = f.yasaklilik_durumu === 'Yasaklı' || f.kara_liste === 1
            return (
              <div
                key={f.id}
                className={cn(
                  'p-4 border rounded-2xl flex flex-col justify-between hover:shadow-md transition-all',
                  isBanned
                    ? 'border-rose-300 dark:border-rose-900 bg-rose-50/20 dark:bg-rose-950/10'
                    : isWinner
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/20 dark:bg-emerald-950/10'
                      : 'border-slate-150 dark:border-slate-800 bg-slate-50/20 dark:bg-slate-950/20'
                )}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {f.siralama && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[9px] font-black">
                            #{f.siralama}
                          </span>
                        )}
                        <h4
                          className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate"
                          title={f.unvan}
                        >
                          {f.unvan}
                        </h4>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={cn(
                          'px-1.5 py-0.5 rounded text-[9px] font-bold',
                          isWinner
                            ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                            : 'bg-blue-100/50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                        )}
                      >
                        {f.teklif_durumu || 'Davet Edildi'}
                      </span>
                      <span
                        className={cn(
                          'px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase tracking-wider',
                          f.yasaklilik_durumu === 'Yasaklı' &&
                            'bg-red-50 text-red-600 dark:bg-red-950/20 dark:text-red-400 border border-red-100 dark:border-red-900/30',
                          f.yasaklilik_durumu === 'Yasaklı Değil' &&
                            'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30',
                          f.yasaklilik_durumu === 'Belirsiz' &&
                            'bg-amber-50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400 border border-amber-100',
                          (f.yasaklilik_durumu === 'Sorgulanmadı' || !f.yasaklilik_durumu) &&
                            'bg-slate-50 text-slate-500 dark:bg-slate-900/30 dark:text-slate-400 border border-slate-100 dark:border-slate-800'
                        )}
                      >
                        {f.yasaklilik_durumu || 'Sorgulanmadı'}
                      </span>
                    </div>
                  </div>

                  {isBanned && (
                    <div className="flex items-center gap-1 text-[10px] font-bold text-rose-600">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      {f.yasaklilik_durumu === 'Yasaklı' ? 'Yasaklı Firma!' : 'Kara Listedeki Firma!'}
                    </div>
                  )}

                  <div className="space-y-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                    {f.ilgili_kisi && (
                      <p className="inline-flex items-center gap-1">
                        <User className="w-3 h-3" /> {f.ilgili_kisi}
                      </p>
                    )}
                    {f.teklif_toplami != null && Number(f.teklif_toplami) > 0 && (
                      <p className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        Teklif: {Number(f.teklif_toplami).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}{' '}
                        {f.para_birimi || 'TRY'}
                        {f.kdv_dahil_mi ? ' (KDV Dahil)' : ' (KDV Hariç)'}
                      </p>
                    )}
                    {f.telefon && <p>Telefon: {f.telefon}</p>}
                    <p>
                      Vergi: {f.vergi_dairesi || '-'} / {f.vergi_no || f.tc_kimlik_no || '-'}
                    </p>
                  </div>
                </div>

                {isExpanded && onUpdateOfferDetails && (
                  <FirmOfferDetailPanel firma={f} onSave={onUpdateOfferDetails} />
                )}

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-850 flex justify-between items-center gap-1">
                  <div>
                    {onUpdateOfferDetails && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : f.temin_firma_id)}
                        className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer flex items-center gap-1 text-[10px] font-bold"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                        Teklif / Detay
                      </button>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => onSelectFirmaForQuery(f)}
                      className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors cursor-pointer flex items-center gap-1 text-[10px] font-bold"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      Yasaklılık
                    </button>
                    <button
                      onClick={() => onRemoveFirm(f.temin_firma_id)}
                      className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg transition-colors cursor-pointer flex items-center gap-1 text-[10px] font-bold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Çıkar
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
