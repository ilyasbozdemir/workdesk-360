import React, { useState } from 'react'
import { CheckCircle2, CreditCard, Edit3, Plus, Star, Trash2, XCircle } from 'lucide-react'
import {
  formatIban,
  normalizeIban,
  sanitizeTurkishIbanInput,
  validateTurkishIbanDetailed,
  type FirmaBankaHesabi
} from '@temin360/direct-procurement-core'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { dialogs } from '../../../components/ui/alertDialogContext'
import { useFirmaBankaHesaplariHooks } from '../firmalar.hooks'
import { cn } from '../../../utils/cn'

interface Props {
  firmaId: number
  defaultAccountHolder?: string
}

interface BankFormState {
  banka_adi: string
  sube_kodu_adi: string
  hesap_no: string
  iban: string
  para_birimi: string
  hesap_sahibi: string
  varsayilan_mi: number
  notlar: string
}

const CURRENCIES = ['TRY', 'USD', 'EUR', 'GBP'] as const

export const FirmaBankaHesaplariTab: React.FC<Props> = ({ firmaId, defaultAccountHolder }) => {
  const [showInactive, setShowInactive] = useState(false)
  const { hesaplar, isLoadingHesaplar, addHesap, updateHesap, deactivateHesap, setDefaultHesap } =
    useFirmaBankaHesaplariHooks(firmaId, showInactive)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState<BankFormState>({
    banka_adi: '',
    sube_kodu_adi: '',
    hesap_no: '',
    iban: '',
    para_birimi: 'TRY',
    hesap_sahibi: defaultAccountHolder || '',
    varsayilan_mi: 0,
    notlar: ''
  })

  const normalizedIban = normalizeIban(form.iban)
  const ibanCheck = validateTurkishIbanDetailed(normalizedIban)
  const ibanValid = ibanCheck.valid

  const openNew = () => {
    setEditingId(null)
    setForm({
      banka_adi: '',
      sube_kodu_adi: '',
      hesap_no: '',
      iban: 'TR',
      para_birimi: 'TRY',
      hesap_sahibi: defaultAccountHolder || '',
      varsayilan_mi: hesaplar.length === 0 ? 1 : 0,
      notlar: ''
    })
    setModalOpen(true)
  }

  const openEdit = (h: FirmaBankaHesabi) => {
    setEditingId(h.id)
    setForm({
      banka_adi: h.banka_adi || '',
      sube_kodu_adi: h.sube_kodu_adi || '',
      hesap_no: h.hesap_no || '',
      iban: formatIban(h.iban),
      para_birimi: h.para_birimi || 'TRY',
      hesap_sahibi: h.hesap_sahibi || '',
      varsayilan_mi: h.varsayilan_mi ? 1 : 0,
      notlar: h.notlar || ''
    })
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ibanValid) {
      await dialogs.alert({
        title: 'Geçersiz IBAN',
        message:
          ibanCheck.reason ||
          'Lütfen TR ile başlayan 26 karakterlik geçerli bir Türkiye IBAN giriniz.',
        variant: 'warning'
      })
      return
    }
    setSubmitting(true)
    try {
      const payload = { ...form, iban: normalizedIban }
      if (editingId) {
        await updateHesap({ id: editingId, patch: payload })
      } else {
        await addHesap({ firma_id: firmaId, ...payload })
      }
      setModalOpen(false)
    } catch (err: any) {
      await dialogs.alert({
        title: 'Kayıt Hatası',
        message: err?.message || String(err),
        variant: 'warning'
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeactivate = async (h: FirmaBankaHesabi) => {
    const ok = await dialogs.confirm({
      title: 'Banka Hesabını Pasife Al',
      message: `"${h.banka_adi}" hesabını pasife almak istediğinize emin misiniz?`,
      variant: 'danger',
      confirmText: 'Pasife Al'
    })
    if (!ok) return
    await deactivateHesap(h.id)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowInactive(false)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer',
              !showInactive
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
            )}
          >
            Aktif Hesaplar
          </button>
          <button
            type="button"
            onClick={() => setShowInactive(true)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer',
              showInactive
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
            )}
          >
            Tümü (Pasif Dahil)
          </button>
        </div>
        <Button size="sm" onClick={openNew} className="h-8 text-xs">
          <Plus className="w-3.5 h-3.5 mr-1" />
          Yeni Banka Hesabı
        </Button>
      </div>

      {isLoadingHesaplar ? (
        <div className="text-xs text-slate-500 py-8 text-center">Banka hesapları yükleniyor...</div>
      ) : hesaplar.length === 0 ? (
        <div className="border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500">
          Kayıtlı banka hesabı bulunmuyor.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {hesaplar.map((h) => (
            <div
              key={h.id}
              className={cn(
                'p-4 rounded-xl border bg-slate-50/70 dark:bg-slate-950/40 flex flex-col gap-2',
                h.aktif_mi === 0
                  ? 'opacity-60 border-slate-200 dark:border-slate-800'
                  : h.varsayilan_mi === 1
                    ? 'border-emerald-300 dark:border-emerald-800/80'
                    : 'border-slate-200/80 dark:border-slate-800'
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <CreditCard className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    {h.banka_adi}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800">
                    {h.para_birimi}
                  </span>
                  {h.varsayilan_mi === 1 && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                      <Star className="w-3 h-3 fill-current" /> Varsayılan
                    </span>
                  )}
                  {h.aktif_mi === 0 && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-700">
                      Pasif
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {h.aktif_mi === 1 && h.varsayilan_mi !== 1 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDefaultHesap({ hesapId: h.id, paraBirimi: h.para_birimi })}
                      className="h-7 px-2 text-[11px] text-emerald-600"
                    >
                      Varsayılan Yap
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openEdit(h)}
                    className="h-7 w-7 p-0"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </Button>
                  {h.aktif_mi === 1 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeactivate(h)}
                      className="h-7 w-7 p-0 text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>

              <div className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-lg px-2.5 py-1.5">
                {formatIban(h.iban)}
              </div>

              <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                {h.sube_kodu_adi && <span>Şube: {h.sube_kodu_adi}</span>}
                {h.hesap_no && <span>Hesap No: {h.hesap_no}</span>}
                {h.hesap_sahibi && <span>Hesap Sahibi: {h.hesap_sahibi}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Banka Hesabını Düzenle' : 'Yeni Banka Hesabı Ekle'}
        className="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Banka Adı *
              </label>
              <Input
                required
                value={form.banka_adi}
                onChange={(e) => setForm({ ...form, banka_adi: e.target.value })}
                placeholder="Örn: Ziraat Bankası"
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Para Birimi
              </label>
              <select
                value={form.para_birimi}
                onChange={(e) => setForm({ ...form, para_birimi: e.target.value })}
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              IBAN (TR + 24 hane) *
            </label>
            <Input
              required
              value={form.iban}
              onChange={(e) => {
                const sanitized = sanitizeTurkishIbanInput(e.target.value)
                const detailed = validateTurkishIbanDetailed(sanitized)
                setForm((prev) => ({
                  ...prev,
                  iban: formatIban(sanitized),
                  banka_adi:
                    !prev.banka_adi.trim() && detailed.valid && detailed.bankName
                      ? detailed.bankName
                      : prev.banka_adi
                }))
              }}
              placeholder="TR00 0000 0000 0000 0000 0000 00"
              maxLength={32}
              className="h-9 text-xs font-mono"
            />
            {normalizedIban.length > 2 && (
              <div
                className={cn(
                  'mt-1 text-[11px] flex items-center gap-1 font-medium',
                  ibanValid ? 'text-emerald-600' : 'text-rose-600'
                )}
              >
                {ibanValid ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Geçerli Türkiye IBAN (ISO-7064 Mod-97 doğrulandı)
                      {ibanCheck.bankName ? ` · ${ibanCheck.bankName}` : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{ibanCheck.reason || `Geçersiz IBAN (${normalizedIban.length}/26)`}</span>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Şube Kodu / Adı
              </label>
              <Input
                value={form.sube_kodu_adi}
                onChange={(e) => setForm({ ...form, sube_kodu_adi: e.target.value })}
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Hesap No
              </label>
              <Input
                value={form.hesap_no}
                onChange={(e) => setForm({ ...form, hesap_no: e.target.value })}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Hesap Sahibi
            </label>
            <Input
              value={form.hesap_sahibi}
              onChange={(e) => setForm({ ...form, hesap_sahibi: e.target.value })}
              className="h-9 text-xs"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.varsayilan_mi === 1}
              onChange={(e) => setForm({ ...form, varsayilan_mi: e.target.checked ? 1 : 0 })}
            />
            {form.para_birimi} için varsayılan hesap olsun
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit" size="sm" disabled={submitting || !ibanValid}>
              {submitting ? 'Kaydediliyor...' : 'Kaydet'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
