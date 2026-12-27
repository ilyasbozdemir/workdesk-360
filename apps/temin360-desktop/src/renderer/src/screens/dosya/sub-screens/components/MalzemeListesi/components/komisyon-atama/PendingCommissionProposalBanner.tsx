import React, { useEffect, useState } from 'react'
import { Check, ChevronDown, ChevronUp, Loader2, Sparkles, X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { onAppEvent } from '@renderer/utils/appEvents'
import { dialogs } from '@renderer/components/ui/alertDialogContext'
import {
  acceptPendingCommissionProposal,
  getPendingCommissionProposal,
  rejectPendingCommissionProposal,
  type PendingCommissionProposal
} from '@renderer/services/commission/commissionProposalService'

function formatProposalDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  } catch {
    return iso
  }
}

export interface PendingCommissionProposalBannerProps {
  proposal: PendingCommissionProposal
  busy?: boolean
  onAccept: () => void | Promise<void>
  onReject: () => void | Promise<void>
}

export const PendingCommissionProposalBanner: React.FC<PendingCommissionProposalBannerProps> = ({
  proposal,
  busy = false,
  onAccept,
  onReject
}) => {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="rounded-xl border border-amber-300/90 bg-amber-50/90 p-3 text-xs text-amber-950 shadow-xs dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-100">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 dark:bg-amber-500/25 dark:text-amber-300">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="font-bold leading-snug">
              Yeni komisyon kadrosu önerisi var — bu dosyaya uygulayalım mı?
            </p>
            <p className="text-[11px] text-amber-800/90 dark:text-amber-200/90">
              <strong>{formatProposalDate(proposal.createdAt)}</strong> tarihinde{' '}
              <strong>{proposal.sourceLabel}</strong> kaynağından{' '}
              <span className="font-mono font-semibold">{proposal.fisNo}</span> fişi ile tetiklendi
              ({proposal.members.length} görevli). Mevcut kadro onayınız olmadan değiştirilmez.
            </p>
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 underline-offset-2 hover:underline dark:text-amber-300 cursor-pointer"
            >
              {expanded ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  Önerilen görevlileri gizle
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  Önerilen görevlileri gör ({proposal.members.length})
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void onReject()}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-amber-700/70 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Reddet
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onAccept()}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            Kabul Et ve Uygula
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-2.5 grid gap-1.5 border-t border-amber-200/80 pt-2.5 sm:grid-cols-2 dark:border-amber-800/60">
          {proposal.members.map((m, idx) => (
            <div
              key={`${m.komisyon_id}-${m.personel_id ?? idx}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-amber-200/70 bg-white/80 px-2.5 py-1.5 text-[11px] dark:border-amber-800/60 dark:bg-slate-900/70"
            >
              <div className="min-w-0 truncate">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {m.ad_soyad || '—'}
                </span>
                {m.unvan ? (
                  <span className="ml-1 text-slate-500 dark:text-slate-400">({m.unvan})</span>
                ) : null}
              </div>
              <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                {m.komisyon_id === 2 ? 'Muayene' : 'Fiyat'}: {m.gorev}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Dosya Detay açılışında bekleyen komisyon önerisi varsa otomatik gösteren bağımsız bileşen.
 */
export const DossierPendingCommissionProposalHost: React.FC<{ dosyaId?: number | null }> = ({
  dosyaId
}) => {
  const queryClient = useQueryClient()
  const [proposal, setProposal] = useState<PendingCommissionProposal | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!dosyaId) {
      setProposal(null)
      return
    }
    let mounted = true
    const load = async () => {
      const next = await getPendingCommissionProposal(dosyaId)
      if (mounted) setProposal(next)
    }
    void load()

    const unsubscribe = onAppEvent('commissions:changed', (event) => {
      if (!event.payload?.dosyaId || event.payload.dosyaId === dosyaId) {
        void load()
      }
    })
    return () => {
      mounted = false
      unsubscribe()
    }
  }, [dosyaId])

  if (!dosyaId || !proposal) return null

  const handleAccept = async () => {
    setBusy(true)
    try {
      const res = await acceptPendingCommissionProposal(dosyaId)
      if (res.success) {
        setProposal(null)
        queryClient.invalidateQueries({ queryKey: ['document_preview'] })
        queryClient.invalidateQueries({ queryKey: ['temin_dosyalari'] })
      } else {
        await dialogs.alert({
          message: 'Öneri uygulanamadı: ' + (res.error || 'Bilinmeyen hata'),
          variant: 'danger'
        })
      }
    } finally {
      setBusy(false)
    }
  }

  const handleReject = async () => {
    setBusy(true)
    try {
      const res = await rejectPendingCommissionProposal(dosyaId)
      if (res.success) {
        setProposal(null)
      } else {
        await dialogs.alert({
          message: 'Öneri reddedilemedi: ' + (res.error || 'Bilinmeyen hata'),
          variant: 'danger'
        })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <PendingCommissionProposalBanner
      proposal={proposal}
      busy={busy}
      onAccept={handleAccept}
      onReject={handleReject}
    />
  )
}
