import React, { useMemo, useState } from 'react'
import {
  Firma,
  FirmaColumn,
  FirmaEkleModali,
  FirmaFooterBar,
  FirmaHeader,
  FirmaTablo,
  FiyatIstenenFirmalarınSecilmesiProps,
  MAX_FIRMS
} from './FiyatIstenenFirmalari'
import { FirmaModal } from '../../../../firmalar/components/FirmaModal'
import type { FirmaInput } from '../../../../firmalar/firmalar.hooks'

const EMPTY_FIRMA_FORM: FirmaInput = {
  firma_kodu: '',
  unvan: '',
  ilgili_adi: '',
  uyrugu: 'T.C.',
  istigal_konusu: '',
  adres: '',
  ilce: '',
  posta_kodu: '',
  il: '',
  telefon: '',
  faks: '',
  email: '',
  web_adresi: '',
  banka_adi: '',
  sube_kodu_adi: '',
  hesap_no: '',
  tc_kimlik_no: '',
  dogum_tarihi: '',
  vergi_dairesi: '',
  vergi_no: '',
  deneyim_skoru: 0,
  kalite_skoru: 0,
  odeme_disiplini: 1,
  kara_liste: 0,
  kara_liste_neden: '',
  son_iletisim_tarihi: '',
  sorumlu_personel_id: null,
  iletisim_notlari: '[]'
}

export type { Firma, FirmaColumn, FiyatIstenenFirmalarınSecilmesiProps }

export function FiyatIstenenFirmalarınSecilmesi({
  title = 'Fiyat İstenen Firmaların Seçilmesi',
  firms,
  columns,
  onFirmaEkle,
  onCreateNewFirm,
  onFirmaCikar,
  onFiyatGir,
  onFiyatPiyasaFormu,
  onIdareFiyatArastirmaMektubu,
  onBirimFiyatArastirmasi,
  onBosTeklifCetveli,
  onEkapSorgula,
  onOpenFirmaSecmeModali,
  extraHeaderAction,
  winnerFirmaId,
  onSetWinnerFirma
}: FiyatIstenenFirmalarınSecilmesiProps): React.JSX.Element {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isNewFirmModalOpen, setIsNewFirmModalOpen] = useState(false)
  const [newFirmForm, setNewFirmForm] = useState<FirmaInput>(EMPTY_FIRMA_FORM)
  const [showExtraFields, setShowExtraFields] = useState(false)

  const addedFirms = useMemo(() => {
    const seen = new Set<number>()
    return firms.filter((f) => {
      if (!f.isAdded) return false
      const key = f.temin_firma_id ?? f.id
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [firms])

  const availableFirms = useMemo(() => {
    const seen = new Set<number>()
    return firms.filter((f) => {
      if (f.isAdded || seen.has(f.id)) return false
      seen.add(f.id)
      return true
    })
  }, [firms])

  const canAdd = addedFirms.length < MAX_FIRMS

  const handleConfirm = async (selected: Firma[]) => {
    for (const f of selected) {
      await onFirmaEkle(f)
    }
    setIsModalOpen(false)
  }

  const handleOpenNewFirmModal = () => {
    setNewFirmForm(EMPTY_FIRMA_FORM)
    setShowExtraFields(false)
    setIsNewFirmModalOpen(true)
  }

  const handleFirmaModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newFirmForm.unvan.trim()) return
    if (onCreateNewFirm) {
      await onCreateNewFirm({
        unvan: newFirmForm.unvan.trim(),
        vergi_no: newFirmForm.vergi_no.trim(),
        telefon: newFirmForm.telefon.trim(),
        email: newFirmForm.email.trim(),
        sehir: newFirmForm.il.trim()
      })
    }
    setIsNewFirmModalOpen(false)
  }

  const handleOpenModal = () => {
    if (onOpenFirmaSecmeModali) {
      onOpenFirmaSecmeModali()
    } else {
      setIsModalOpen(true)
    }
  }

  return (
    <>
      {isModalOpen && (
        <FirmaEkleModali
          availableFirms={availableFirms}
          addedCount={addedFirms.length}
          onConfirm={handleConfirm}
          onOpenNewFirm={handleOpenNewFirmModal}
          onClose={() => setIsModalOpen(false)}
        />
      )}

      <FirmaModal
        isOpen={isNewFirmModalOpen}
        onClose={() => setIsNewFirmModalOpen(false)}
        editingId={null}
        form={newFirmForm}
        handleChange={(field, value) =>
          setNewFirmForm((prev) => ({ ...prev, [field]: value }))
        }
        handleSubmit={handleFirmaModalSubmit}
        showExtraFields={showExtraFields}
        setShowExtraFields={setShowExtraFields}
      />

      <div className="space-y-0 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md shadow-xs overflow-hidden">
        <FirmaHeader
          title={title}
          addedCount={addedFirms.length}
          canAdd={canAdd}
          onOpenModal={handleOpenModal}
          onOpenNewFirmModal={handleOpenNewFirmModal}
          onFiyatGir={onFiyatGir}
          extraHeaderAction={extraHeaderAction}
        />

        <FirmaTablo
          columns={columns}
          addedFirms={addedFirms}
          winnerFirmaId={winnerFirmaId}
          onOpenModal={() => setIsModalOpen(true)}
          onOpenNewFirmModal={handleOpenNewFirmModal}
          onFirmaCikar={onFirmaCikar}
          onFiyatGir={onFiyatGir}
          onFiyatPiyasaFormu={onFiyatPiyasaFormu}
          onIdareFiyatArastirmaMektubu={onIdareFiyatArastirmaMektubu}
          onBirimFiyatArastirmasi={onBirimFiyatArastirmasi}
          onBosTeklifCetveli={onBosTeklifCetveli}
          onEkapSorgula={onEkapSorgula}
          onSetWinnerFirma={onSetWinnerFirma}
        />
      </div>
    </>
  )
}
