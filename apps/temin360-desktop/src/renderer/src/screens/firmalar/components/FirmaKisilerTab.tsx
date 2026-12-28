import React, { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Mail,
  Phone,
  Plus,
  ShieldCheck,
  Star,
  UserCheck,
  UserX
} from 'lucide-react'
import {
  FIRMA_KISI_ROLLERI,
  isSignatureCircularExpiringSoon,
  type FirmaKisi,
  type FirmaKisiRolu
} from '@temin360/direct-procurement-core'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { dialogs } from '../../../components/ui/alertDialogContext'
import { useFirmaKisileriHooks } from '../index.hooks'
import { cn } from '../../../utils/cn'

interface Props {
  firmaId: number
}

interface KisiFormState {
  ad_soyad: string
  gorev: string
  departman: string
  kisi_rolu: FirmaKisiRolu
  imza_yetkilisi_mi: number
  imza_sirkuleri_bitis_tarihi: string
  birincil_mi: number
  telefon: string
  dahili: string
  cep_telefonu: string
  email: string
  notlar: string
}

const EMPTY_KISI: KisiFormState = {
  ad_soyad: '',
  gorev: '',
  departman: '',
  kisi_rolu: 'Yetkili',
  imza_yetkilisi_mi: 0,
  imza_sirkuleri_bitis_tarihi: '',
  birincil_mi: 0,
  telefon: '',
  dahili: '',
  cep_telefonu: '',
  email: '',
  notlar: ''
}

export const FirmaKisilerTab: React.FC<Props> = ({ firmaId }) => {
  const [showInactive, setShowInactive] = useState(false)
  const { kisiler, isLoadingKisiler, addKisi, updateKisi, deactivateKisi, setPrimaryKisi } =
    useFirmaKisileriHooks(firmaId, showInactive)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<KisiFormState>(EMPTY_KISI)
  const [submitting, setSubmitting] = useState(false)

  const openNew = () => {
    setEditingId(null)
    setForm({ ...EMPTY_KISI, birincil_mi: kisiler.length === 0 ? 1 : 0 })
    setModalOpen(true)
  }

  const openEdit = (k: FirmaKisi) => {
    setEditingId(k.id)
    setForm({
      ad_soyad: k.ad_soyad || '',
      gorev: k.gorev || '',
      departman: k.departman || '',
      kisi_rolu: (k.kisi_rolu as FirmaKisiRolu) || 'Yetkili',
      imza_yetkilisi_mi: k.imza_yetkilisi_mi ? 1 : 0,
      imza_sirkuleri_bitis_tarihi: k.imza_sirkuleri_bitis_tarihi || '',
      birincil_mi: k.birincil_mi ? 1 : 0,
      telefon: k.telefon || '',
      dahili: k.dahili || '',
      cep_telefonu: k.cep_telefonu || '',
      email: k.email || '',
      notlar: k.notlar || ''
    })
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      if (editingId) {
        await updateKisi({ id: editingId, patch: form })
      } else {
        await addKisi({ firma_id: firmaId, ...form })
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

  const handleDeactivate = async (k: FirmaKisi) => {
    const ok = await dialogs.confirm({
      title: 'Kişiyi Pasife Al',
      message: `"${k.ad_soyad}" kaydını pasife almak istiyor musunuz?`,
      variant: 'danger',
      confirmText: 'Pasife Al'
    })
    if (!ok) return
    try {
      await deactivateKisi(k.id)
    } catch (err: any) {
      await dialogs.alert({ title: 'Hata', message: err?.message || String(err), variant: 'danger' })
    }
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
            Aktif Kişiler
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
          Yeni Kişi Ekle
        </Button>
      </div>

      {isLoadingKisiler ? (
        <div className="text-xs text-slate-500 py-8 text-center">Kişiler yükleniyor...</div>
      ) : kisiler.length === 0 ? (
        <div className="border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500">
          Henüz ilgili kişi tanımlanmamış. "Yeni Kişi Ekle" ile yetkili ekleyebilirsiniz.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {kisiler.map((k) => {
            const sigStatus = isSignatureCircularExpiringSoon(k.imza_sirkuleri_bitis_tarihi, 30)
            return (
              <div
                key={k.id}
                className={cn(
                  'p-4 rounded-xl border bg-slate-50/70 dark:bg-slate-950/40 flex flex-col gap-2',
                  k.aktif_mi === 0
                    ? 'opacity-60 border-slate-200 dark:border-slate-800'
                    : k.birincil_mi === 1
                      ? 'border-blue-300 dark:border-blue-800/80'
                      : 'border-slate-200/80 dark:border-slate-800'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {k.ad_soyad}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {k.kisi_rolu}
                      </span>
                      {k.birincil_mi === 1 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                          <Star className="w-3 h-3 fill-current" /> Birincil
                        </span>
                      )}
                      {k.imza_yetkilisi_mi === 1 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                          <ShieldCheck className="w-3 h-3" /> İmza Yetkilisi
                        </span>
                      )}
                      {k.aktif_mi === 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                          Pasif
                        </span>
                      )}
                    </div>
                    {(k.gorev || k.departman) && (
                      <div className="text-xs text-slate-500 mt-0.5">
                        {[k.gorev, k.departman].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {k.aktif_mi === 1 && k.birincil_mi !== 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setPrimaryKisi(k.id)}
                        title="Birincil Kişi Yap"
                        className="h-7 px-2 text-[11px] text-blue-600"
                      >
                        <UserCheck className="w-3.5 h-3.5 mr-1" />
                        Birincil
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEdit(k)}
                      className="h-7 w-7 p-0"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </Button>
                    {k.aktif_mi === 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeactivate(k)}
                        className="h-7 w-7 p-0 text-rose-600"
                        title="Pasife Al"
                      >
                        <UserX className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                  {k.cep_telefonu && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {k.cep_telefonu}
                    </span>
                  )}
                  {k.telefon && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {k.telefon}
                      {k.dahili ? ` (Dhl: ${k.dahili})` : ''}
                    </span>
                  )}
                  {k.email && (
                    <span className="inline-flex items-center gap-1">
                      <Mail className="w-3 h-3" /> {k.email}
                    </span>
                  )}
                </div>

                {k.imza_yetkilisi_mi === 1 && k.imza_sirkuleri_bitis_tarihi && (
                  <div
                    className={cn(
                      'text-[11px] px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-medium',
                      sigStatus.expired
                        ? 'bg-rose-100/80 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                        : sigStatus.expiringSoon
                          ? 'bg-amber-100/80 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                    )}
                  >
                    {sigStatus.expired || sigStatus.expiringSoon ? (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                    )}
                    İmza Sirküleri Bitiş: {k.imza_sirkuleri_bitis_tarihi}
                    {sigStatus.expired
                      ? ' (Süresi Dolmuş!)'
                      : sigStatus.expiringSoon
                        ? ` (${sigStatus.daysLeft} gün kaldı)`
                        : ''}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'İlgili Kişiyi Düzenle' : 'Yeni İlgili Kişi Ekle'}
        className="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Ad Soyad *
              </label>
              <Input
                required
                value={form.ad_soyad}
                onChange={(e) => setForm({ ...form, ad_soyad: e.target.value })}
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Rol
              </label>
              <select
                value={form.kisi_rolu}
                onChange={(e) => setForm({ ...form, kisi_rolu: e.target.value as FirmaKisiRolu })}
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs"
              >
                {FIRMA_KISI_ROLLERI.map((rol) => (
                  <option key={rol} value={rol}>
                    {rol}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Görev / Unvan
              </label>
              <Input
                value={form.gorev}
                onChange={(e) => setForm({ ...form, gorev: e.target.value })}
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Departman
              </label>
              <Input
                value={form.departman}
                onChange={(e) => setForm({ ...form, departman: e.target.value })}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Cep Telefonu
              </label>
              <Input
                value={form.cep_telefonu}
                onChange={(e) => setForm({ ...form, cep_telefonu: e.target.value })}
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Sabit Telefon
              </label>
              <Input
                value={form.telefon}
                onChange={(e) => setForm({ ...form, telefon: e.target.value })}
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Dahili
              </label>
              <Input
                value={form.dahili}
                onChange={(e) => setForm({ ...form, dahili: e.target.value })}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              E-Posta
            </label>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="h-9 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={form.birincil_mi === 1}
                onChange={(e) => setForm({ ...form, birincil_mi: e.target.checked ? 1 : 0 })}
              />
              Birincil İletişim Kişisi
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={form.imza_yetkilisi_mi === 1}
                onChange={(e) =>
                  setForm({ ...form, imza_yetkilisi_mi: e.target.checked ? 1 : 0 })
                }
              />
              İmza Yetkilisi
            </label>
          </div>

          {form.imza_yetkilisi_mi === 1 && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                İmza Sirküleri Bitiş Tarihi (ISO)
              </label>
              <Input
                type="date"
                value={form.imza_sirkuleri_bitis_tarihi}
                onChange={(e) =>
                  setForm({ ...form, imza_sirkuleri_bitis_tarihi: e.target.value })
                }
                className="h-9 text-xs"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? 'Kaydediliyor...' : 'Kaydet'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
