import React from 'react'
import { FileText, X } from 'lucide-react'
import type { KutuphaneGrup } from '../services/kutuphaneService'
import type { GrupFormState } from '../index.hooks'

export interface NewBelgeDialogProps {
  isOpen: boolean
  gruplar: KutuphaneGrup[]
  ad: string
  grupId: number | null
  isSubmitting: boolean
  onAdChange: (value: string) => void
  onGrupChange: (value: number | null) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
}

export function NewBelgeDialog({
  isOpen,
  gruplar,
  ad,
  grupId,
  isSubmitting,
  onAdChange,
  onGrupChange,
  onClose,
  onSubmit
}: NewBelgeDialogProps): React.JSX.Element | null {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <form
        onSubmit={onSubmit}
        className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-50 dark:bg-blue-950/60 rounded-xl text-blue-600 dark:text-blue-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Yeni Belge Oluştur
              </h3>
              <p className="text-[11px] text-slate-500">
                EBYS ve Kamu İhale uyumlu serbest metin veya şablon belgesi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 pt-1">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Belge Adı / Başlığı <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={ad}
              onChange={(e) => onAdChange(e.target.value)}
              placeholder="örn: İhtiyaç ve Piyasa Fiyat Araştırma Tutanağı"
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Klasör / Kategori
            </label>
            <select
              value={grupId === null ? '' : grupId}
              onChange={(e) => onGrupChange(e.target.value === '' ? null : Number(e.target.value))}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            >
              <option value="">📁 Klasörsüz (Kök Dizin)</option>
              {gruplar.map((g) => (
                <option key={g.id} value={g.id}>
                  📂 {g.ad}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex gap-2.5 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-medium transition-colors"
          >
            Vazgeç
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !ad.trim()}
            className="flex-1 py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors flex items-center justify-center gap-1.5"
          >
            {isSubmitting ? 'Oluşturuluyor...' : 'Oluştur ve Düzenle'}
          </button>
        </div>
      </form>
    </div>
  )
}

export interface GrupFormDialogProps {
  isOpen: boolean
  grupForm: GrupFormState
  onChange: (next: GrupFormState) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
}

export function GrupFormDialog({
  isOpen,
  grupForm,
  onChange,
  onClose,
  onSubmit
}: GrupFormDialogProps): React.JSX.Element | null {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <form
        onSubmit={onSubmit}
        className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-xl"
      >
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-4">
          {grupForm.id ? 'Klasörü Düzenle' : 'Yeni Klasör Ekle'}
        </h3>
        <div className="space-y-3 mb-5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Klasör Adı</label>
            <input
              type="text"
              required
              value={grupForm.ad}
              onChange={(e) => onChange({ ...grupForm, ad: e.target.value })}
              placeholder="örn: İhale Sözleşmeleri"
              className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold"
          >
            Kaydet
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs"
          >
            Vazgeç
          </button>
        </div>
      </form>
    </div>
  )
}
