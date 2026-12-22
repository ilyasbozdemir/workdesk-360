import React, { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Award, ExternalLink, Plus, Receipt } from 'lucide-react'
import { FaturaKayitModal } from '../../../components/fatura/FaturaKayitModal'
import { APP_ROUTES } from '../../../constants/routeConstants'
import { useTabStore } from '../../../store/tabStore'

interface GelenFaturalarTabProps {
  activeDosya: any | null
  faturalar: any[]
  invitedFirms?: any[]
  attachments: any[]
  onRefresh: () => void
}

export const GelenFaturalarTab: React.FC<GelenFaturalarTabProps> = ({
  activeDosya,
  faturalar,
  invitedFirms = [],
  attachments,
  onRefresh
}) => {
  const navigate = useNavigate()
  const addTab = useTabStore((s) => s.addTab)
  const [modalOpen, setModalOpen] = useState(false)
  const [onlyWinner, setOnlyWinner] = useState(false)

  const kazananFirma = useMemo(() => {
    if (!invitedFirms.length) return null
    return (
      invitedFirms.find((f) => f?.teklif_durumu === 'Kazandı') ||
      (activeDosya?.firma_id
        ? invitedFirms.find((f) => Number(f?.firma_id) === Number(activeDosya.firma_id))
        : null) ||
      null
    )
  }, [invitedFirms, activeDosya?.firma_id])

  const isWinnerInvoice = (f: any): boolean => {
    if (!kazananFirma) return false
    if (
      kazananFirma.firma_id &&
      f?.firma_id &&
      Number(f.firma_id) === Number(kazananFirma.firma_id)
    ) {
      return true
    }
    if (
      kazananFirma.vergi_no &&
      f?.tedarikci_vkn &&
      String(f.tedarikci_vkn).trim() === String(kazananFirma.vergi_no).trim()
    ) {
      return true
    }
    return false
  }

  const winnerInvoices = useMemo(
    () => faturalar.filter((f) => isWinnerInvoice(f)),
    [faturalar, kazananFirma]
  )
  const visibleInvoices = onlyWinner && kazananFirma ? winnerInvoices : faturalar

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-600 dark:text-slate-300">
          Gelen faturalar <code className="font-mono">faturalar</code> kaydına işlenir; kazanan
          firmaya ait faturalar burada otomatik eşleştirilir.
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
            <span>{kazananFirma ? 'Kazanan Firmaya Fatura Ekle' : 'Yeni Fatura Kaydet'}</span>
          </button>
        </div>
      </div>

      {/* Kazanan Firma Entegre Özet Kartı */}
      {activeDosya && (
        <div className="p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Kazanan Firma (Yüklenici)
              </div>
              {kazananFirma ? (
                <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                  {kazananFirma.unvan}
                  {kazananFirma.vergi_no && (
                    <span className="ml-2 font-mono font-normal text-slate-500">
                      VKN: {kazananFirma.vergi_no}
                    </span>
                  )}
                </div>
              ) : (
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  Bu dosyada henüz kazanan firma belirlenmemiş.
                </div>
              )}
            </div>
          </div>
          {kazananFirma && (
            <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200 shrink-0">
              Eşleşen Fatura: <span className="font-mono">{winnerInvoices.length}</span>
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 text-xs font-extrabold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-purple-600" />
            <span>Kayıtlı Faturalar ({visibleInvoices.length})</span>
          </div>
          {kazananFirma && (
            <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setOnlyWinner(false)}
                className={`px-2 py-1 rounded cursor-pointer ${
                  !onlyWinner ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                }`}
              >
                Tümü ({faturalar.length})
              </button>
              <button
                type="button"
                onClick={() => setOnlyWinner(true)}
                className={`px-2 py-1 rounded cursor-pointer ${
                  onlyWinner ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs' : 'text-slate-500'
                }`}
              >
                Kazanan Firma ({winnerInvoices.length})
              </button>
            </div>
          )}
        </div>
        {visibleInvoices.length === 0 ? (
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
              {visibleInvoices.map((f: any) => {
                const winnerMatch = isWinnerInvoice(f)
                return (
                  <tr
                    key={f.id}
                    className={winnerMatch ? 'bg-emerald-50/40 dark:bg-emerald-950/15' : undefined}
                  >
                    <td className="p-3 font-mono font-bold">{f.fatura_no_orijinal}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span>{f.tedarikci_unvan || f.tedarikci_vkn}</span>
                        {winnerMatch && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 text-[9px] font-bold">
                            Kazanan
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3">{f.fatura_tarihi}</td>
                    <td className="p-3 text-right font-mono font-bold">{f.genel_toplam} ₺</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                        {f.durum}
                      </span>
                    </td>
                  </tr>
                )
              })}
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
              <div
                key={a.id}
                className="text-xs flex justify-between py-1 border-b border-slate-100 dark:border-slate-800 last:border-0"
              >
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
        firmaId={kazananFirma?.firma_id || null}
        defaultVkn={kazananFirma?.vergi_no || ''}
        defaultUnvan={kazananFirma?.unvan || ''}
        onSaved={() => onRefresh()}
      />
    </div>
  )
}
