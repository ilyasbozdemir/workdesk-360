import React, { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { CheckCircle2, Eye, FileText, Printer, Search } from 'lucide-react'
import { APP_ROUTES } from '../../../constants/routeConstants'
import { useTabStore } from '../../../store/tabStore'
import { matchesTurkishSearch } from '../../../../../shared/utils/turkishSearch'
import { outputProfileService, type OutputProfileConfigState } from '../../../services/print/OutputProfileService'
import type { QueuedDocument } from '../../../store/printQueueStore'

type DocCategoryFilter =
  | 'all'
  | 'hazirlanacak'
  | 'hazirlanmis'
  | 'yazdirilmis'
  | 'dagitilacak'
  | 'gelen'
  | 'faturalar'
  | 'yazdirilacak'
  | 'tamamlanmis'

interface MerkeziBelgelerTabProps {
  activeDosya: any | null
  sablons: any[]
  snapshots: any[]
  queueItems: QueuedDocument[]
  faturalar: any[]
  attachments: any[]
  outputConfig: OutputProfileConfigState
  onPreviewSablon: (sablon: any) => void
  onQuickPrintSablon: (sablon: any) => void
  onToggleManualPrinted: (sablon: any) => void
}

export const MerkeziBelgelerTab: React.FC<MerkeziBelgelerTabProps> = ({
  activeDosya,
  sablons,
  snapshots,
  queueItems,
  faturalar,
  attachments,
  outputConfig,
  onPreviewSablon,
  onQuickPrintSablon,
  onToggleManualPrinted
}) => {
  const navigate = useNavigate()
  const addTab = useTabStore((s) => s.addTab)
  const [category, setCategory] = useState<DocCategoryFilter>('all')
  const [query, setQuery] = useState('')

  const snapshotSet = useMemo(() => {
    const s = new Set<string>()
    for (const snap of snapshots) {
      if (snap?.sablon_kodu) s.add(String(snap.sablon_kodu).replace(/\.html$/, ''))
    }
    return s
  }, [snapshots])

  const printedMap = useMemo(() => {
    const m = new Map<string, QueuedDocument>()
    for (const item of queueItems) {
      if (item?.docKey) {
        m.set(String(item.docKey).replace(/\.html$/, ''), item)
      }
    }
    return m
  }, [queueItems])

  const categories: Array<{ id: DocCategoryFilter; label: string }> = [
    { id: 'all', label: 'Tümü' },
    { id: 'hazirlanacak', label: 'Hazırlanacak' },
    { id: 'hazirlanmis', label: 'Hazırlanmış' },
    { id: 'yazdirilmis', label: 'Yazdırıldı' },
    { id: 'dagitilacak', label: 'Dağıtılacak' },
    { id: 'gelen', label: 'Gelen Belgeler' },
    { id: 'faturalar', label: 'Faturalar' },
    { id: 'yazdirilacak', label: 'Yazdırılacak' },
    { id: 'tamamlanmis', label: 'Tamamlanmış' }
  ]

  const filteredSablons = useMemo(() => {
    return sablons.filter((s) => {
      if (!matchesTurkishSearch([s.ad, s.dosya_adi, s.kategori], query)) return false
      const code = String(s.dosya_adi || '').replace(/\.html$/, '')
      const hasSnap = snapshotSet.has(code)
      const isPrinted = printedMap.get(code)?.status === 'printed'
      if (category === 'hazirlanacak') return !hasSnap && !isPrinted
      if (category === 'hazirlanmis') return hasSnap
      if (category === 'yazdirilmis' || category === 'tamamlanmis') return isPrinted
      if (category === 'yazdirilacak') return !isPrinted
      if (category === 'dagitilacak') {
        return code.includes('mektub') || code.includes('teklif') || code.includes('gorevlendirme')
      }
      if (category === 'gelen' || category === 'faturalar') return false
      return true
    })
  }, [sablons, query, category, snapshotSet, printedMap])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                category === c.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Belge ara..."
              className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              addTab(APP_ROUTES.DOSYA_CIKTI_MERKEZI)
              navigate({ to: APP_ROUTES.DOSYA_CIKTI_MERKEZI as any })
            }}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
          >
            Çıktı Merkezini Aç
          </button>
        </div>
      </div>

      {category === 'faturalar' && (
        <div className="space-y-2">
          {faturalar.length === 0 ? (
            <p className="text-xs text-slate-400 italic">Bu dosya için kayıtlı fatura yok.</p>
          ) : (
            faturalar.map((f: any) => (
              <div
                key={f.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-100">
                    {f.fatura_no_orijinal} — {f.tedarikci_unvan || f.tedarikci_vkn}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Tarih: {f.fatura_tarihi} · Tutar: {f.genel_toplam} ₺ · Durum: {f.durum}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {category === 'gelen' && (
        <div className="space-y-2">
          {attachments.length === 0 ? (
            <p className="text-xs text-slate-400 italic">Gelen ek belge kaydı bulunamadı.</p>
          ) : (
            attachments.map((a: any) => (
              <div
                key={a.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between text-xs"
              >
                <div className="font-bold text-slate-800 dark:text-slate-100">
                  {a.dosya_adi || a.sablon_kodu}
                </div>
                <span className="text-[11px] text-slate-500">{a.created_at}</span>
              </div>
            ))
          )}
        </div>
      )}

      {category !== 'faturalar' && category !== 'gelen' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold">
              <tr>
                <th className="p-3">Belge Adı</th>
                <th className="p-3">Süreç Aşaması</th>
                <th className="p-3">Çıktı Profili</th>
                <th className="p-3">Durum</th>
                <th className="p-3 text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredSablons.map((s) => {
                const code = String(s.dosya_adi || '').replace(/\.html$/, '')
                const hasSnap = snapshotSet.has(code)
                const queueEntry = printedMap.get(code)
                const isPrinted = queueEntry?.status === 'printed'
                const profile = outputProfileService.resolveProfileForTemplate(
                  code,
                  null,
                  outputConfig
                )
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="p-3 font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      <span>{s.ad}</span>
                    </td>
                    <td className="p-3 text-slate-500">{s.kategori || '-'}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                        {profile.name}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            hasSnap
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {hasSnap ? 'Hazırlandı' : 'Hazırlanacak'}
                        </span>
                        {isPrinted && (
                          <span
                            title={
                              queueEntry?.lastPrintedAt
                                ? `Son yazdırma: ${new Date(queueEntry.lastPrintedAt).toLocaleString('tr-TR')}`
                                : 'Yazdırıldı'
                            }
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700"
                          >
                            Yazdırıldı
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3 text-right space-x-1.5">
                      <button
                        type="button"
                        disabled={!activeDosya}
                        onClick={() => onPreviewSablon(s)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold cursor-pointer disabled:opacity-40"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Önizle</span>
                      </button>
                      <button
                        type="button"
                        disabled={!activeDosya}
                        onClick={() => onToggleManualPrinted(s)}
                        title={
                          isPrinted
                            ? 'Elle yazdırıldı işaretini kaldır'
                            : 'Eskiden/dışarıdan yazdırıldı olarak elle işaretle'
                        }
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded font-bold cursor-pointer disabled:opacity-40 ${
                          isPrinted
                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{isPrinted ? 'Yazdırıldı' : 'İşaretle'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!activeDosya}
                        onClick={() => onQuickPrintSablon(s)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer disabled:opacity-40"
                      >
                        <Printer className="w-3 h-3" />
                        <span>Yazdır</span>
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
