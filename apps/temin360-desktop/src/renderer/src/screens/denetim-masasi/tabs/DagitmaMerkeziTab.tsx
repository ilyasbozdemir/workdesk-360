import React, { useState } from 'react'
import { CheckCircle2, Mail, Printer, Send } from 'lucide-react'
import {
  distributionService,
  type DistributionChannel,
  type DistributionRecord,
  type RecipientType
} from '../../../services/print/DistributionService'

interface DagitmaMerkeziTabProps {
  activeDosyaId: number | null
  sablons: any[]
  invitedFirms: any[]
  distributions: DistributionRecord[]
  onDistributionsChange: (next: DistributionRecord[]) => void
}

export const DagitmaMerkeziTab: React.FC<DagitmaMerkeziTabProps> = ({
  activeDosyaId,
  sablons,
  invitedFirms,
  distributions,
  onDistributionsChange
}) => {
  const [selectedSablonCode, setSelectedSablonCode] = useState('fiyat-arastirma-mektubu')
  const [aliciTipi, setAliciTipi] = useState<RecipientType>('firma')
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([])
  const [customRecipient, setCustomRecipient] = useState('')
  const [kanal, setKanal] = useState<DistributionChannel>('her_ikisi')
  const [belgeAdedi, setBelgeAdedi] = useState(1)

  const toggleRecipient = (name: string) => {
    setSelectedRecipients((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    )
  }

  const handleCreateDistribution = () => {
    if (!activeDosyaId) return
    const sablon = sablons.find(
      (s) => String(s.dosya_adi || '').replace(/\.html$/, '') === selectedSablonCode
    )
    const belgeAdi = sablon?.ad || selectedSablonCode
    const targets = [
      ...selectedRecipients,
      ...(customRecipient.trim() ? [customRecipient.trim()] : [])
    ]
    if (targets.length === 0) return

    const next = distributionService.createBatch(
      targets.map((aliciAdi) => ({
        dosyaId: activeDosyaId,
        templateCode: selectedSablonCode,
        belgeAdi,
        aliciTipi,
        aliciAdi,
        belgeAdedi: Math.max(1, belgeAdedi),
        kanal,
        durum: kanal === 'elektronik' ? 'gonderildi' : 'hazirlandi'
      }))
    )
    onDistributionsChange(next.filter((r) => r.dosyaId === activeDosyaId))
    setSelectedRecipients([])
    setCustomRecipient('')
  }

  const handleMarkStatus = (id: string, durum: DistributionRecord['durum']) => {
    const yanitNotu =
      durum === 'yanit_alindi' ? prompt('Yanıt / teslim notu (opsiyonel):') || undefined : undefined
    const next = distributionService.updateStatus(id, durum, yanitNotu)
    onDistributionsChange(activeDosyaId ? next.filter((r) => r.dosyaId === activeDosyaId) : next)
  }

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
          Yeni Belge Dağıtım Kaydı (Yazdırmadan Bağımsız Dağıtım Takibi)
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">Dağıtılacak Belge</label>
            <select
              value={selectedSablonCode}
              onChange={(e) => setSelectedSablonCode(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {sablons.map((s) => {
                const code = String(s.dosya_adi || '').replace(/\.html$/, '')
                return (
                  <option key={s.id} value={code}>
                    {s.ad}
                  </option>
                )
              })}
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Alıcı Türü</label>
            <select
              value={aliciTipi}
              onChange={(e) => setAliciTipi(e.target.value as RecipientType)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="firma">İstekli Firma</option>
              <option value="birim">Kurum İçi Birim</option>
              <option value="komisyon">Komisyon Heyeti</option>
              <option value="personel">Görevli Personel</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Dağıtım Kanalı</label>
            <select
              value={kanal}
              onChange={(e) => setKanal(e.target.value as DistributionChannel)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="elektronik">Elektronik Gönderim</option>
              <option value="yazdirma">Fiziksel Yazdırma</option>
              <option value="her_ikisi">Her İkisi</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Alıcı Başına Belge Adedi</label>
            <input
              type="number"
              min={1}
              max={20}
              value={belgeAdedi}
              onChange={(e) => setBelgeAdedi(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </div>
        </div>

        {invitedFirms.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-slate-500">
              Dosyadaki İstekli Firmalar ({invitedFirms.length}):
            </span>
            <div className="flex flex-wrap gap-2">
              {invitedFirms.map((f: any) => {
                const name = f.unvan || f.firma_adi || `Firma #${f.id}`
                const checked = selectedRecipients.includes(name)
                return (
                  <button
                    key={f.id || name}
                    type="button"
                    onClick={() => toggleRecipient(name)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                      checked
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {name}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={customRecipient}
            onChange={(e) => setCustomRecipient(e.target.value)}
            placeholder="Ek alıcı (firma, birim veya kişi adı)..."
            className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />
          <button
            type="button"
            disabled={!activeDosyaId}
            onClick={handleCreateDistribution}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Dağıtımı Kaydet</span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 text-xs font-extrabold text-slate-800 dark:text-slate-100">
          Dağıtım Geçmişi ({distributions.length})
        </div>
        {distributions.length === 0 ? (
          <p className="p-4 text-xs text-slate-400 italic">Bu dosyaya ait dağıtım kaydı yok.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {distributions.map((d) => (
              <div
                key={d.id}
                className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-100">
                    {d.belgeAdi} → {d.aliciAdi} ({d.belgeAdedi} adet)
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-2">
                    {d.kanal === 'elektronik' ? (
                      <Mail className="w-3 h-3" />
                    ) : (
                      <Printer className="w-3 h-3" />
                    )}
                    <span>{d.kanal}</span>
                    <span>· {new Date(d.gonderimTarihi).toLocaleString('tr-TR')}</span>
                    {d.yanitNotu && <span>· Not: {d.yanitNotu}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleMarkStatus(d.id, 'gonderildi')}
                    className="px-2 py-1 rounded bg-blue-50 text-blue-700 font-bold cursor-pointer"
                  >
                    Gönderildi
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkStatus(d.id, 'yanit_alindi')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 text-emerald-700 font-bold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Yanıt Alındı</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
