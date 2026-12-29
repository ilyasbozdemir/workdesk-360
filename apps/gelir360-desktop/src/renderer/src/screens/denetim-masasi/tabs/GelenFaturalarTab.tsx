import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowUpRight, Award, ExternalLink, Plus, Receipt } from 'lucide-react'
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
  const [attachmentFilter, setAttachmentFilter] = useState<'all' | 'invoice'>('all')

  const isInvoiceAttachment = (a: any): boolean => {
    const label = String(a?.dosya_adi || a?.sablon_kodu || '').toLocaleLowerCase('tr-TR')
    return (
      label.includes('fatura') ||
      label.includes('irsaliye') ||
      label.includes('e-arsiv') ||
      label.includes('e-arşiv') ||
      label.includes('makbuz') ||
      label.includes('fiş') ||
      label.includes('fis')
    )
  }

  const invoiceAttachments = useMemo(
    () => attachments.filter(isInvoiceAttachment),
    [attachments]
  )

  const displayedAttachments =
    attachmentFilter === 'invoice' ? invoiceAttachments : attachments

  const handleOpenAttachment = async (filePath?: string | null): Promise<void> => {
    if (!filePath || !window.electron?.ipcRenderer) return
    try {
      await window.electron.ipcRenderer.invoke('workspace:open-file', filePath)
    } catch (e) {
      console.error('[GelenFaturalarTab] Ek dosya açılamadı:', e)
    }
  }

  const formatAttachmentDate = (raw?: string | null): string => {
    if (!raw) return '—'
    const d = new Date(raw)
    if (Number.isNaN(d.getTime())) return String(raw)
    return d.toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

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

  const openFirmaDetail = (
    firmaId: number | null | undefined,
    tab?: 'info' | 'faturalar',
    firmaUnvan?: string | null
  ): void => {
    const id = Number(firmaId)
    if (!Number.isFinite(id) || id <= 0) return
    const cleanUnvan = (firmaUnvan ?? '').trim()
    const params = new URLSearchParams()
    params.set('firmaId', String(id))
    if (tab) params.set('tab', tab)
    if (cleanUnvan) params.set('firmaAdi', cleanUnvan)
    addTab(`${APP_ROUTES.FIRMALAR}?${params.toString()}`)
    navigate({
      to: APP_ROUTES.FIRMALAR as any,
      search: {
        firmaId: id,
        ...(tab ? { tab } : {}),
        ...(cleanUnvan ? { firmaAdi: cleanUnvan } : {})
      } as any
    })
  }

  useEffect(() => {
    console.info('[GelenFaturalarTab] Eşleşme durumu', {
      activeDosyaId: activeDosya?.id ?? null,
      kazananFirma: kazananFirma
        ? { firma_id: kazananFirma.firma_id, unvan: kazananFirma.unvan, vergi_no: kazananFirma.vergi_no }
        : null,
      totalFaturalar: faturalar.length,
      winnerMatchedCount: winnerInvoices.length,
      sampleFaturalar: faturalar.slice(0, 5).map((f) => ({
        id: f?.id,
        temin_dosya_id: f?.temin_dosya_id,
        firma_id: f?.firma_id,
        tedarikci_vkn: f?.tedarikci_vkn,
        fatura_no_orijinal: f?.fatura_no_orijinal,
        durum: f?.durum
      }))
    })
  }, [activeDosya?.id, kazananFirma, faturalar, winnerInvoices.length])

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
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  {kazananFirma.firma_id ? (
                    <button
                      type="button"
                      onClick={() =>
                        openFirmaDetail(kazananFirma.firma_id, 'info', kazananFirma.unvan)
                      }
                      title="Firma detay kartını aç"
                      className="group inline-flex items-center gap-1 text-left text-xs font-extrabold text-slate-900 dark:text-slate-100 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer min-w-0"
                    >
                      <span className="truncate underline decoration-transparent group-hover:decoration-current underline-offset-2">
                        {kazananFirma.unvan}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-emerald-600/80 dark:text-emerald-400/80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </button>
                  ) : (
                    <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                      {kazananFirma.unvan}
                    </span>
                  )}
                  {kazananFirma.vergi_no ? (
                    <span className="font-mono text-[11px] font-normal text-slate-500">
                      VKN: {kazananFirma.vergi_no}
                    </span>
                  ) : kazananFirma.firma_id ? (
                    <button
                      type="button"
                      onClick={() =>
                        openFirmaDetail(kazananFirma.firma_id, 'info', kazananFirma.unvan)
                      }
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200 text-[10px] font-bold hover:bg-amber-200/80 dark:hover:bg-amber-800/60 transition-colors cursor-pointer"
                      title="Firma kartını açıp vergi numarasını ekleyin"
                    >
                      <span>VKN Eksik — Ekle</span>
                      <ArrowUpRight className="w-2.5 h-2.5" />
                    </button>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200 text-[10px] font-bold">
                      VKN Eksik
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
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {kazananFirma.firma_id && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      openFirmaDetail(kazananFirma.firma_id, 'info', kazananFirma.unvan)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-300/80 dark:border-emerald-700/70 bg-white/80 dark:bg-slate-900/80 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 text-[11px] font-bold text-emerald-800 dark:text-emerald-200 transition-colors cursor-pointer"
                  >
                    <span>Firma Detayı</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openFirmaDetail(kazananFirma.firma_id, 'faturalar', kazananFirma.unvan)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-300/80 dark:border-emerald-700/70 bg-white/80 dark:bg-slate-900/80 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 text-[11px] font-bold text-emerald-800 dark:text-emerald-200 transition-colors cursor-pointer"
                  >
                    <Receipt className="w-3 h-3" />
                    <span>Firma Faturaları</span>
                  </button>
                </>
              )}
              <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200 pl-1">
                Eşleşen Fatura: <span className="font-mono">{winnerInvoices.length}</span>
              </div>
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
                        {f.firma_id ? (
                          <button
                            type="button"
                            onClick={() =>
                              openFirmaDetail(f.firma_id, 'faturalar', f.tedarikci_unvan)
                            }
                            title="Bu firmanın fatura geçmişini aç"
                            className="inline-flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 hover:underline underline-offset-2 cursor-pointer"
                          >
                            <span>{f.tedarikci_unvan || f.tedarikci_vkn}</span>
                            <ArrowUpRight className="w-3 h-3 opacity-60" />
                          </button>
                        ) : (
                          <span>{f.tedarikci_unvan || f.tedarikci_vkn}</span>
                        )}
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

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold">
              Dosyaya Ekli Belgeler ({displayedAttachments.length}
              {attachmentFilter === 'invoice' ? ` / ${attachments.length}` : ''})
            </div>
            <p className="text-[11px] text-slate-400">
              Aktif dosyaya ait <span className="font-mono">DATA_TeminBelge</span> kayıtları
            </p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => setAttachmentFilter('invoice')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                attachmentFilter === 'invoice'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              Fatura / İrsaliye ({invoiceAttachments.length})
            </button>
            <button
              type="button"
              onClick={() => setAttachmentFilter('all')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                attachmentFilter === 'all'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              Tümü ({attachments.length})
            </button>
          </div>
        </div>
        {displayedAttachments.length === 0 ? (
          <p className="text-xs text-slate-400 italic">
            {attachmentFilter === 'invoice'
              ? 'Adında fatura/irsaliye geçen ek belge bulunamadı.'
              : 'Ekli belge kaydı bulunamadı.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {displayedAttachments.map((a: any) => {
              const isInvoice = isInvoiceAttachment(a)
              return (
                <div
                  key={a.id}
                  className="text-xs flex items-center justify-between gap-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold truncate">
                      {a.dosya_adi || a.sablon_kodu || `Belge #${a.id}`}
                    </span>
                    {isInvoice && (
                      <span className="shrink-0 px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                        Fatura / İrsaliye
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-[11px] text-slate-400">
                      {formatAttachmentDate(a.created_at)}
                    </span>
                    {a.dosya_yolu ? (
                      <button
                        type="button"
                        onClick={() => void handleOpenAttachment(a.dosya_yolu)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300 cursor-pointer transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Aç
                      </button>
                    ) : null}
                  </div>
                </div>
              )
            })}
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
