import React, { useMemo, useState } from 'react'
import { Check, Search, UserCheck, UserPlus, Users } from 'lucide-react'
import { Modal } from '../../../components/ui/Modal'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { cn } from '../../../utils/cn'
import type { AddPersonelToBirimInput, Birim, BirimPersonelItem } from '../birimler.hooks'

interface BirimPersonelModalProps {
  isOpen: boolean
  onClose: () => void
  targetBirim: Birim | null
  personeller: BirimPersonelItem[]
  isSaving: boolean
  onCreatePersonel: (input: AddPersonelToBirimInput) => Promise<unknown>
  onAssignExisting: (params: {
    personelIds: number[]
    birimId: number
    birimAdi: string
  }) => Promise<unknown>
}

export const BirimPersonelModal: React.FC<BirimPersonelModalProps> = ({
  isOpen,
  onClose,
  targetBirim,
  personeller,
  isSaving,
  onCreatePersonel,
  onAssignExisting
}) => {
  const [activeTab, setActiveTab] = useState<'new' | 'existing'>('new')
  const [adSoyad, setAdSoyad] = useState('')
  const [unvan, setUnvan] = useState('')
  const [gorev, setGorev] = useState('')
  const [sicilNo, setSicilNo] = useState('')
  const [telefon, setTelefon] = useState('')
  const [eposta, setEposta] = useState('')
  const [setAsIlgili, setSetAsIlgili] = useState(false)

  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [error, setError] = useState<string | null>(null)

  const assignablePersonel = useMemo(() => {
    if (!targetBirim) return []
    const q = search.trim().toLocaleLowerCase('tr-TR')
    return personeller.filter((p) => {
      const alreadyInUnit =
        p.birim_id === targetBirim.id ||
        (!p.birim_id &&
          (p.birim || '').trim().toLocaleLowerCase('tr-TR') ===
            targetBirim.birim_adi.trim().toLocaleLowerCase('tr-TR'))
      if (alreadyInUnit) return false
      if (!q) return true
      return (
        p.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        (p.unvan || '').toLocaleLowerCase('tr-TR').includes(q) ||
        (p.birim || '').toLocaleLowerCase('tr-TR').includes(q)
      )
    })
  }, [personeller, targetBirim, search])

  const resetAndClose = () => {
    setAdSoyad('')
    setUnvan('')
    setGorev('')
    setSicilNo('')
    setTelefon('')
    setEposta('')
    setSetAsIlgili(false)
    setSearch('')
    setSelectedIds([])
    setError(null)
    onClose()
  }

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!targetBirim) return
    if (!adSoyad.trim()) {
      setError('Personel adı soyadı zorunludur.')
      return
    }
    setError(null)
    try {
      await onCreatePersonel({
        birimId: targetBirim.id,
        birimAdi: targetBirim.birim_adi,
        ad_soyad: adSoyad.trim(),
        unvan: unvan.trim() || undefined,
        gorev: gorev.trim() || undefined,
        sicil_no: sicilNo.trim() || undefined,
        telefon: telefon.trim() || undefined,
        eposta: eposta.trim() || undefined,
        setAsIlgiliPersonel: setAsIlgili
      })
      resetAndClose()
    } catch (err: any) {
      setError(err?.message || 'Personel eklenirken hata oluştu.')
    }
  }

  const handleAssignSubmit = async () => {
    if (!targetBirim || selectedIds.length === 0) return
    setError(null)
    try {
      await onAssignExisting({
        personelIds: selectedIds,
        birimId: targetBirim.id,
        birimAdi: targetBirim.birim_adi
      })
      resetAndClose()
    } catch (err: any) {
      setError(err?.message || 'Personel birime bağlanırken hata oluştu.')
    }
  }

  if (!targetBirim) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={resetAndClose}
      title={`${targetBirim.birim_adi} — Personel Ekle / Bağla`}
      description="Eklenen veya bağlanan personel hem bu birimde hem Personel Yönetimi ekranında çift yönlü olarak güncellenir."
      className="max-w-xl"
    >
      <div className="space-y-4">
        {/* Sekmeler */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setActiveTab('new')
              setError(null)
            }}
            className={cn(
              'flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer',
              activeTab === 'new'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            )}
          >
            <UserPlus className="w-4 h-4" />
            Yeni Personel Oluştur
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('existing')
              setError(null)
            }}
            className={cn(
              'flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer',
              activeTab === 'existing'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            )}
          >
            <Users className="w-4 h-4" />
            Mevcut Personeli Bağla ({assignablePersonel.length})
          </button>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
            {error}
          </div>
        )}

        {activeTab === 'new' ? (
          <form onSubmit={handleCreateSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Ad Soyad <span className="text-red-500">*</span>
                </label>
                <Input
                  required
                  autoFocus
                  value={adSoyad}
                  onChange={(e) => setAdSoyad(e.target.value)}
                  placeholder="Örn: Mehmet Demir"
                  className="h-9 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Kadro Unvanı
                </label>
                <Input
                  value={unvan}
                  onChange={(e) => setUnvan(e.target.value)}
                  placeholder="Örn: Mühendis, Şef, Memur"
                  className="h-9 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Görev / Rol
                </label>
                <Input
                  value={gorev}
                  onChange={(e) => setGorev(e.target.value)}
                  placeholder="Örn: Birim Sorumlusu"
                  className="h-9 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Sicil No
                </label>
                <Input
                  value={sicilNo}
                  onChange={(e) => setSicilNo(e.target.value)}
                  placeholder="Opsiyonel"
                  className="h-9 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Telefon
                </label>
                <Input
                  value={telefon}
                  onChange={(e) => setTelefon(e.target.value)}
                  placeholder="0xxx xxx xx xx"
                  className="h-9 text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  E-Posta
                </label>
                <Input
                  type="email"
                  value={eposta}
                  onChange={(e) => setEposta(e.target.value)}
                  placeholder="ornek@kurum.gov.tr"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={setAsIlgili}
                onChange={(e) => setSetAsIlgili(e.target.checked)}
              />
              Bu personeli birimin &quot;İlgili Personeli&quot; olarak da ata
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button type="button" variant="ghost" size="sm" onClick={resetAndClose}>
                Vazgeç
              </Button>
              <Button type="submit" size="sm" disabled={isSaving || !adSoyad.trim()}>
                <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                {isSaving ? 'Kaydediliyor...' : 'Birime Personel Ekle'}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Personel adı, unvanı veya mevcut birimi ile ara..."
                className="h-9 pl-9 text-xs"
              />
            </div>

            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
              {assignablePersonel.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Bağlanabilecek uygun personel bulunamadı.
                </div>
              ) : (
                assignablePersonel.map((p) => {
                  const checked = selectedIds.includes(p.id)
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleSelect(p.id)}
                      className={cn(
                        'w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer',
                        checked
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-900/60'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {p.ad_soyad}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {[p.unvan, p.birim ? `Mevcut: ${p.birim}` : 'Birimsiz']
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                      <div
                        className={cn(
                          'w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors',
                          checked
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-700'
                        )}
                      >
                        {checked && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </button>
                  )
                })
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button type="button" variant="ghost" size="sm" onClick={resetAndClose}>
                Vazgeç
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSaving || selectedIds.length === 0}
                onClick={handleAssignSubmit}
              >
                <UserCheck className="w-3.5 h-3.5 mr-1.5" />
                {isSaving
                  ? 'Bağlanıyor...'
                  : `Seçilenleri Birime Bağla (${selectedIds.length})`}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
