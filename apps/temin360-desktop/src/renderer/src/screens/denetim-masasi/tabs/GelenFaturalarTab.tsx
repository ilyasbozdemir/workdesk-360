import React, { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ExternalLink, Plus, Receipt } from 'lucide-react'
import { FaturaKayitModal } from '../../../components/fatura/FaturaKayitModal'
import { APP_ROUTES } from '../../../constants/routeConstants'
import { useTabStore } from '../../../store/tabStore'

interface GelenFaturalarTabProps {
  activeDosya: any | null
  faturalar: any[]
  attachments: any[]
  onRefresh: () => void
}

export const GelenFaturalarTab: React.FC<GelenFaturalarTabProps> = ({
  activeDosya,
  faturalar,
  attachments,
  onRefresh
}) => {
  const navigate = useNavigate()
  const addTab = useTabStore((s) => s.addTab)
  const [modalOpen, setModalOpen] = useState(false)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-600 dark:text-slate-300">
          Gelen faturalar doğrudan <code className="font-mono">faturalar</code> kaydına işlenir;
          muayene-kabul ve ödeme adımlarından ayrı yönetilir.
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              addTab(APP_ROUTES.KABUL_VE_ODEME)
              navigate({ to: APP_ROUTES.KABUL_VE_ODEME as any })
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Kabul &amp; Ödeme Ekranı</span>
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Yeni Fatura Kaydet</span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 text-xs font-extrabold flex items-center gap-2">
          <Receipt className="w-4 h-4 text-purple-600" />
          <span>Kayıtlı Faturalar ({faturalar.length})</span>
        </div>
        {faturalar.length === 0 ? (
          <p className="p-4 text-xs text-slate-400 italic">Kayıtlı fatura bulunamadı.</p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
              <tr>
                <th className="p-3">Fatura No</th>
                <th className="p-3">Tedarikçi</th>
                <th className="p-3">Tarih</th>
                <th className="p-3 text-right">Genel Toplam</th>
                <th className="p-3">Durum</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {faturalar.map((f: any) => (
                <tr key={f.id}>
                  <td className="p-3 font-mono font-bold">{f.fatura_no_orijinal}</td>
                  <td className="p-3">{f.tedarikci_unvan || f.tedarikci_vkn}</td>
                  <td className="p-3">{f.fatura_tarihi}</td>
                  <td className="p-3 text-right font-mono font-bold">{f.genel_toplam} ₺</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                      {f.durum}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
        <div className="text-xs font-extrabold">Ekli Gelen Belgeler ({attachments.length})</div>
        {attachments.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Ekli belge kaydı bulunamadı.</p>
        ) : (
          <div className="space-y-1">
            {attachments.map((a: any) => (
              <div key={a.id} className="text-xs flex justify-between py-1 border-b border-slate-100 dark:border-slate-800 last:border-0">
                <span className="font-semibold">{a.dosya_adi || a.sablon_kodu}</span>
                <span className="text-slate-400">{a.created_at}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <FaturaKayitModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        teminDosyaId={activeDosya?.id || null}
        onSaved={() => onRefresh()}
      />
    </div>
  )
}
