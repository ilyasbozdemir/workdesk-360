import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  FileCheck2,
  FileText,
  FolderOpen,
  FolderPlus,
  Printer,
  Search
} from 'lucide-react'
import { APP_ROUTES } from '../../../constants/routeConstants'
import { useWorkspaceStore } from '../../../store/workspaceStore'
import { formatDate } from '../../../utils/formatters'
import type { Sablon } from '../../sablonlar/index.hooks'

interface DosyaSummaryRow {
  id: number
  temin_no?: string | null
  konu?: string | null
  status?: string | null
  durum_asama_id?: number | null
  dosya_kapali_mi?: number | null
  tarih?: string | null
  updated_at?: string | null
}

interface CiktiGenelOzetViewProps {
  sablons: Sablon[]
}

export const CiktiGenelOzetView: React.FC<CiktiGenelOzetViewProps> = ({ sablons }) => {
  const navigate = useNavigate()
  const { setActiveDosyaId } = useWorkspaceStore()

  const [dosyalar, setDosyalar] = useState<DosyaSummaryRow[]>([])
  const [snapshotCount, setSnapshotCount] = useState<number>(0)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')

  const loadOverview = useCallback(async () => {
    const ipc = window.electron?.ipcRenderer
    if (!ipc?.invoke) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [dosyaRes, snapRes] = await Promise.all([
        ipc.invoke(
          'db:query',
          `SELECT id, temin_no, konu, status, durum_asama_id, dosya_kapali_mi, tarih, updated_at
           FROM DATA_TeminDosyasi
           WHERE COALESCE(is_deleted, 0) = 0
           ORDER BY id DESC
           LIMIT 200`
        ),
        ipc
          .invoke(
            'db:query',
            `SELECT COUNT(*) as total FROM DATA_TeminBelgeSnapshot WHERE COALESCE(is_deleted, 0) = 0`
          )
          .catch(() => null)
      ])

      const rows = Array.isArray(dosyaRes)
        ? (dosyaRes as DosyaSummaryRow[])
        : dosyaRes?.success && Array.isArray(dosyaRes.data)
          ? (dosyaRes.data as DosyaSummaryRow[])
          : []
      setDosyalar(rows)

      const snapRows = Array.isArray(snapRes)
        ? snapRes
        : snapRes?.success && Array.isArray(snapRes.data)
          ? snapRes.data
          : []
      setSnapshotCount(Number(snapRows[0]?.total ?? 0) || 0)
    } catch {
      setDosyalar([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadOverview()
  }, [loadOverview])

  const stats = useMemo(() => {
    const total = dosyalar.length
    const active = dosyalar.filter((d) => {
      const st = String(d.status ?? '').toLowerCase()
      return !d.dosya_kapali_mi && st !== 'tamamlandi' && st !== 'kapandi' && st !== 'iptal'
    }).length
    return {
      total,
      active,
      templates: sablons.length,
      snapshots: snapshotCount
    }
  }, [dosyalar, sablons.length, snapshotCount])

  const filteredDosyalar = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR')
    if (!q) return dosyalar.slice(0, 20)
    return dosyalar.filter(
      (d) =>
        String(d.temin_no ?? '')
          .toLocaleLowerCase('tr-TR')
          .includes(q) ||
        String(d.konu ?? '')
          .toLocaleLowerCase('tr-TR')
          .includes(q) ||
        String(d.id).includes(q)
    )
  }, [dosyalar, searchQuery])

  return (
    <div className="space-y-4 mt-2">
      {/* Bilgi Şeridi */}
      <div className="rounded-2xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Printer className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Genel Çıktı &amp; Belge Özeti
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Aktif dosya seçili olmadığı için genel veriler gösteriliyor. Yazdırma ve çıktı araçlarını açmak için aşağıdan bir dosya seçin.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void navigate({ to: APP_ROUTES.YENI_DOSYA })}
          className="h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          <span>Yeni Dosya</span>
        </button>
      </div>

      {/* Özet Kartları */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
            <FolderOpen className="w-3.5 h-3.5 text-slate-400" />
            Toplam Dosya
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {stats.total}
          </div>
        </div>
        <div className="rounded-2xl border border-blue-200 dark:border-blue-900/50 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-bold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5">
            <FolderOpen className="w-3.5 h-3.5" />
            Aktif Dosya
          </div>
          <div className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">
            {stats.active}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1.5">
            <FileCheck2 className="w-3.5 h-3.5" />
            Üretilen Belge
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {stats.snapshots}
          </div>
        </div>
        <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/50 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            Belge Şablonu
          </div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
            {stats.templates}
          </div>
        </div>
      </section>

      {/* Hızlı Dosya Seçici */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Çıktı Almak İçin Dosya Seçin
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Seçtiğiniz dosyanın aktif yazdırma listesi ve belge araçları hemen açılır.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Dosya no veya konu ara..."
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-400">
            Dosyalar yükleniyor...
          </div>
        ) : filteredDosyalar.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            Görüntülenecek dosya kaydı bulunamadı.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[420px] overflow-y-auto custom-scrollbar">
            {filteredDosyalar.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setActiveDosyaId(d.id)}
                className="w-full text-left px-4 py-3 hover:bg-blue-50/40 dark:hover:bg-slate-800/40 flex items-center justify-between gap-4 cursor-pointer transition-colors group"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-blue-600 dark:text-blue-400">
                      {d.temin_no || `#${d.id}`}
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {d.konu || 'Konu belirtilmemiş'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 font-mono">
                    {d.updated_at || d.tarih
                      ? `Son işlem: ${formatDate(d.updated_at || d.tarih || '')}`
                      : `Dosya ID #${d.id}`}
                  </div>
                </div>
                <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 shrink-0 group-hover:translate-x-0.5 transition-transform">
                  <span>Yazdırmaya Aç</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
