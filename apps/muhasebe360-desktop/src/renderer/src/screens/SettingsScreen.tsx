import React, { useState } from 'react'
import {
  Settings,
  Save,
  CheckCircle2,
  Sun,
  Moon,
  Building2,
  Percent,
  FolderOpen,
  AlertCircle
} from 'lucide-react'
import type { PlanTipi } from '../../../shared/types'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'

export interface AccountingSettings {
  kurumAdi: string
  maliYil: number
  varsayilanPlan: PlanTipi
  damgaVergisiOrani: string // binde
  kararPuluOrani: string // binde
  varsayilanKdv: number
  otomatikYevmiyeOnayi: boolean
}

export const DEFAULT_SETTINGS: AccountingSettings = {
  kurumAdi: 'Kurum / İdare Adı',
  maliYil: 2026,
  varsayilanPlan: 'kamu',
  damgaVergisiOrani: '9.48',
  kararPuluOrani: '5.69',
  varsayilanKdv: 20,
  otomatikYevmiyeOnayi: false
}

export function loadAccountingSettings(): AccountingSettings {
  try {
    const raw = localStorage.getItem('muhasebe360_settings')
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
  } catch {
    // ignore
  }
  return DEFAULT_SETTINGS
}

interface Props {
  settings: AccountingSettings
  darkMode: boolean
  onToggleDarkMode: () => void
  onSave: (next: AccountingSettings) => void
}

export const SettingsScreen: React.FC<Props> = ({
  settings,
  darkMode,
  onToggleDarkMode,
  onSave
}) => {
  const [form, setForm] = useState<AccountingSettings>(settings)
  const [saved, setSaved] = useState(false)
  const [importMsg, setImportMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const handleImportTemin = async () => {
    setImportMsg(null)
    try {
      const res = await window.muhasebeApi.importFromTemin()
      if (res.canceled) return
      const next: AccountingSettings = {
        ...form,
        kurumAdi: res.kurumAdi || form.kurumAdi,
        maliYil: res.maliYil || form.maliYil
      }
      setForm(next)
      localStorage.setItem('muhasebe360_settings', JSON.stringify(next))
      onSave(next)
      setImportMsg({
        type: 'ok',
        text: `.temin dosyasından alındı: ${next.kurumAdi} (${next.maliYil}) • ${res.importedBudgetCount} yeni bütçe tertibi aktarıldı.`
      })
    } catch (err) {
      setImportMsg({
        type: 'err',
        text: err instanceof Error ? err.message : '.temin dosyası okunamadı.'
      })
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    localStorage.setItem('muhasebe360_settings', JSON.stringify(form))
    onSave(form)
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-slate-500/10 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
            <Settings size={22} />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Muhasebe Ayarları &amp; Parametreler
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Kurum bilgileri, mali yıl, varsayılan hesap planı, vergi/kesinti oranları ve görünüm ayarları.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleDarkMode}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold hover:border-emerald-500 transition"
        >
          {darkMode ? <Sun size={14} className="text-amber-400" /> : <Moon size={14} />}
          <span>{darkMode ? 'Açık Tema (Light)' : 'Koyu Tema (Dark)'}</span>
        </button>
      </div>

      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 size={15} />
          <span>Ayarlar kaydedildi ve uygulandı.</span>
        </div>
      )}

      {/* .temin Dosyasından Kurum & Dönem İçe Aktarma */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FolderOpen size={16} className="text-emerald-500" />
            Temin 360 (.temin) Dosyasından Al
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mevcut bir `.temin` projesini salt-okunur açarak kurum adı, mali yıl ve bütçe ödenek tertiplerini otomatik aktarır.
          </p>
        </div>
        <Button type="button" variant="emerald" size="sm" onClick={handleImportTemin} className="gap-1.5">
          <FolderOpen size={14} />
          <span>.temin Dosyası Seç</span>
        </Button>
      </div>

      {importMsg && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            importMsg.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {importMsg.type === 'ok' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{importMsg.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Building2 size={16} className="text-emerald-500" />
            Kurum ve Dönem Ayarları
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Kurum / Firma Adı
              </label>
              <Input
                value={form.kurumAdi}
                onChange={(e) => setForm({ ...form, kurumAdi: e.target.value })}
                variant="subtle"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Aktif Mali Yıl
              </label>
              <input
                type="number"
                value={form.maliYil}
                onChange={(e) => setForm({ ...form, maliYil: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Varsayılan Hesap Planı Modu
            </label>
            <div className="grid grid-cols-2 gap-2 max-w-sm">
              <button
                type="button"
                onClick={() => setForm({ ...form, varsayilanPlan: 'kamu' })}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  form.varsayilanPlan === 'kamu'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-700 text-slate-500'
                }`}
              >
                Kamu Muhasebesi (5018)
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, varsayilanPlan: 'ozel' })}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  form.varsayilanPlan === 'ozel'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-700 text-slate-500'
                }`}
              >
                Özel Sektör (THP)
              </button>
            </div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Percent size={16} className="text-purple-500" />
            Muhasebe &amp; Kesinti Parametreleri
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Damga Vergisi (Binde ‰)
              </label>
              <input
                value={form.damgaVergisiOrani}
                onChange={(e) => setForm({ ...form, damgaVergisiOrani: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Karar Pulu (Binde ‰)
              </label>
              <input
                value={form.kararPuluOrani}
                onChange={(e) => setForm({ ...form, kararPuluOrani: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Varsayılan KDV (%)
              </label>
              <select
                value={form.varsayilanKdv}
                onChange={(e) => setForm({ ...form, varsayilanKdv: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
              >
                <option value={1}>%1</option>
                <option value={10}>%10</option>
                <option value={20}>%20</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 transition shadow-sm"
          >
            <Save size={15} />
            Ayarları Kaydet
          </button>
        </div>
      </form>
    </div>
  )
}
