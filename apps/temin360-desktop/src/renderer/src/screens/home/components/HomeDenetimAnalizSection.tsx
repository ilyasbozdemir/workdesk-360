import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileWarning,
  ShieldCheck
} from 'lucide-react'
import { getProcurementClient } from '../../../services/procurement/procurementClient'
import type { ProcurementFileDto } from '@temin360/direct-procurement-core'
import { APP_ROUTES } from '../../../constants/routeConstants'
import { formatDosyaNo } from '../../../utils/formatDosyaNo'

interface HomeDenetimAnalizSectionProps {
  filteredDosyalar: any[]
  formatCurrency: (value: number) => string
  onOpenDosya: (id: string | number, dosya?: any) => void
  onOpenDenetimMasasi: () => void
}

type InsightFilter = 'all' | 'missing' | 'done' | 'active'

interface AnalyzedDossier {
  id: number | string
  no: string
  subject: string
  amount: number
  isCompleted: boolean
  missingItems: string[]
  raw: any
}

function getFieldAmount(d: Partial<ProcurementFileDto> & Record<string, any>): number {
  return (
    Number(
      d?.estimatedCost ??
        d?.totalAmount ??
        d?.yaklasik_maliyet ??
        d?.approximateCost ??
        d?.muhammenBedel?.hesaplananBedel ??
        d?.muhammenBedel?.takdirEdilenMuhammenBedel ??
        0
    ) || 0
  )
}

function getFieldSubject(d: Partial<ProcurementFileDto> & Record<string, any>): string {
  return String(d?.subject ?? d?.konu ?? d?.is_adi ?? d?.isin_adi ?? '').trim()
}

function isDossierCompleted(d: Partial<ProcurementFileDto> & Record<string, any>): boolean {
  const status = String(d?.status ?? d?.durum ?? '').toLowerCase()
  return (
    Boolean(d?.isClosed || d?.dosya_kapali_mi) ||
    status === 'completed' ||
    status === 'tamamlandi' ||
    status === 'kapandi' ||
    Number(d?.stageId ?? d?.asama_sira ?? d?.durum_asama_id ?? 0) >= 5
  )
}

function analyzeDossier(d: Partial<ProcurementFileDto> & Record<string, any>): AnalyzedDossier {
  const id = d?.id ?? ''
  const no = formatDosyaNo(d?.procurementNumber ?? d?.temin_no ?? d?.ihaleKayitNo ?? id)
  const subject = getFieldSubject(d)
  const amount = getFieldAmount(d)
  const isCompleted = isDossierCompleted(d)
  const missingItems: string[] = []

  if (!subject || subject.length < 3) {
    missingItems.push('Konu/başlık eksik')
  }
  if (amount <= 0) {
    missingItems.push('Yaklaşık maliyet girilmemiş')
  }
  const hasWinner = Boolean(
    d?.winningCompanyId ||
      d?.winningCompanyName ||
      d?.firma_id ||
      d?.winnerFirmaId ||
      d?.kazanan_firma_id ||
      d?.kazanan_firma_adi
  )
  if (!hasWinner && !isCompleted) {
    missingItems.push('Yüklenici firma seçilmemiş')
  }

  return {
    id,
    no,
    subject: subject || 'İsimsiz Dosya',
    amount,
    isCompleted,
    missingItems,
    raw: d
  }
}

export const HomeDenetimAnalizSection: React.FC<HomeDenetimAnalizSectionProps> = ({
  filteredDosyalar,
  formatCurrency,
  onOpenDosya,
  onOpenDenetimMasasi
}) => {
  const [filter, setFilter] = useState<InsightFilter>('all')
  const [coreFiles, setCoreFiles] = useState<ProcurementFileDto[] | null>(null)

  // Doğrudan `@temin360/direct-procurement-core` IPC hattından özet dosya listesi çekilir
  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const client = getProcurementClient()
        const listRes = await client.listFiles({})
        if (cancelled) return
        if (listRes?.success && Array.isArray(listRes.data)) {
          setCoreFiles(listRes.data)
        }
      } catch {
        // Fallback: prop olarak gelen filteredDosyalar üzerinden devam et
      }
    })()
    return () => {
      cancelled = true
    }
  }, [filteredDosyalar.length])

  const sourceList = useMemo(() => {
    if (coreFiles && coreFiles.length > 0) return coreFiles
    return filteredDosyalar
  }, [coreFiles, filteredDosyalar])

  const analyzed = useMemo(() => sourceList.map(analyzeDossier), [sourceList])

  const stats = useMemo(() => {
    const total = analyzed.length
    const completed = analyzed.filter((d) => d.isCompleted).length
    const missingAmount = analyzed.filter((d) =>
      d.missingItems.includes('Yaklaşık maliyet girilmemiş')
    ).length
    const missingWinner = analyzed.filter((d) =>
      d.missingItems.includes('Yüklenici firma seçilmemiş')
    ).length
    const missingSubject = analyzed.filter((d) =>
      d.missingItems.includes('Konu/başlık eksik')
    ).length
    const withIssues = analyzed.filter((d) => d.missingItems.length > 0).length
    const active = Math.max(0, analyzed.length - completed)
    return { total, completed, active, withIssues, missingAmount, missingWinner, missingSubject }
  }, [analyzed])

  const visibleItems = useMemo(() => {
    let list = analyzed
    if (filter === 'missing') list = analyzed.filter((d) => d.missingItems.length > 0)
    else if (filter === 'done') list = analyzed.filter((d) => d.isCompleted)
    else if (filter === 'active') list = analyzed.filter((d) => !d.isCompleted)
    return list.slice(0, 6)
  }, [analyzed, filter])

  const summaryLines = useMemo(() => {
    const lines: Array<{ tone: 'warn' | 'ok' | 'info'; text: string }> = []
    if (stats.missingAmount > 0) {
      lines.push({
        tone: 'warn',
        text: `${stats.missingAmount} dosyada yaklaşık maliyet / teklif tutarı henüz girilmemiş.`
      })
    }
    if (stats.missingWinner > 0) {
      lines.push({
        tone: 'warn',
        text: `${stats.missingWinner} aktif dosyada yüklenici / kazanan firma belirlenmemiş.`
      })
    }
    if (stats.missingSubject > 0) {
      lines.push({
        tone: 'warn',
        text: `${stats.missingSubject} dosyada konu / işin adı bilgisi eksik.`
      })
    }
    if (stats.completed > 0) {
      lines.push({
        tone: 'ok',
        text: `${stats.completed} dosya tamamlandı ve denetim masasında kontrole hazır.`
      })
    }
    if (lines.length === 0) {
      lines.push({
        tone: 'info',
        text: 'Henüz analiz edilecek dosya kaydı bulunmuyor.'
      })
    }
    return lines
  }, [stats])

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
      {/* Başlık */}
      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Denetim Masası Analiz Özeti
              <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60">
                direct-procurement-core
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Eksik alanlar, tamamlanan dosyalar ve hızlı denetim bulguları
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenDenetimMasasi}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer transition-colors"
        >
          <span>Denetim Masası</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-5 space-y-4">
        {/* 4 Sade Özet Kartı */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Toplam Dosya
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {stats.total}
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30 p-3">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Tamamlanan
            </div>
            <div className="text-xl font-black text-emerald-700 dark:text-emerald-300 mt-0.5">
              {stats.completed}
            </div>
          </div>

          <div className="rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/30 p-3">
            <div className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              Devam Eden
            </div>
            <div className="text-xl font-black text-blue-700 dark:text-blue-300 mt-0.5">
              {stats.active}
            </div>
          </div>

          <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/30 p-3">
            <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              Eksik / Dikkat
            </div>
            <div className="text-xl font-black text-amber-700 dark:text-amber-300 mt-0.5">
              {stats.withIssues}
            </div>
          </div>
        </div>

        {/* Otomatik Analiz Yorumları */}
        <div className="space-y-1.5">
          {summaryLines.map((line, idx) => (
            <div
              key={idx}
              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold border ${
                line.tone === 'warn'
                  ? 'bg-amber-50/70 dark:bg-amber-950/25 text-amber-900 dark:text-amber-200 border-amber-200/70 dark:border-amber-900/50'
                  : line.tone === 'ok'
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/25 text-emerald-900 dark:text-emerald-200 border-emerald-200/70 dark:border-emerald-900/50'
                    : 'bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-slate-700'
              }`}
            >
              {line.tone === 'warn' ? (
                <FileWarning className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>{line.text}</span>
            </div>
          ))}
        </div>

        {/* Sade Filtre Pill'leri (Select yerine) */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {(
            [
              { id: 'all', label: `Tümü (${analyzed.length})` },
              { id: 'missing', label: `Eksik Var (${stats.withIssues})` },
              { id: 'active', label: `Devam Eden (${stats.active})` },
              { id: 'done', label: `Tamamlanan (${stats.completed})` }
            ] as Array<{ id: InsightFilter; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-all border ${
                filter === item.id
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Özet Bulgu Listesi (En fazla 6 satır) */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          {visibleItems.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Bu filtreye uyan dosya bulunamadı.
            </div>
          ) : (
            visibleItems.map((item) => (
              <button
                key={String(item.id)}
                type="button"
                onClick={() => onOpenDosya(item.id, item.raw)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 shrink-0">
                      {item.no}
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {item.subject}
                    </span>
                  </div>
                  {item.missingItems.length > 0 ? (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {item.missingItems.map((m) => (
                        <span
                          key={m}
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60"
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      Temel bilgiler tamam
                    </div>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <div className="text-xs font-mono font-bold text-slate-800 dark:text-slate-100">
                    {item.amount > 0 ? formatCurrency(item.amount) : '—'}
                  </div>
                  <div
                    className={`text-[10px] font-bold mt-0.5 ${
                      item.isCompleted
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : item.missingItems.length > 0
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-blue-600 dark:text-blue-400'
                    }`}
                  >
                    {item.isCompleted
                      ? 'Tamamlandı'
                      : item.missingItems.length > 0
                        ? 'Eksik Var'
                        : 'Devam Ediyor'}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </section>
  )
}

export { APP_ROUTES }
