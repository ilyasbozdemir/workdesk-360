import React from 'react'
import type { AmbarInput, AmbarStok } from '../types/ambar.types'
import { AmbarFormModal } from './AmbarFormModal'
import { StokHareketModal } from './StokHareketModal'

interface AmbarDialogsProps {
  isAmbarModalOpen: boolean
  onCloseAmbarModal: () => void
  editId: number | null
  initialForm: AmbarInput
  onSaveAmbar: (formData: AmbarInput, id: number | null) => Promise<void>
  isHareketModalOpen: boolean
  onCloseHareketModal: () => void
  selectedStokForHareket: AmbarStok | null
  defaultHareketType: 'giris' | 'cikis' | 'zimmet' | 'iade' | 'hasar'
}

export function AmbarDialogs({
  isAmbarModalOpen,
  onCloseAmbarModal,
  editId,
  initialForm,
  onSaveAmbar,
  isHareketModalOpen,
  onCloseHareketModal,
  selectedStokForHareket,
  defaultHareketType
}: AmbarDialogsProps): React.JSX.Element {
  return (
    <>
      <AmbarFormModal
        isOpen={isAmbarModalOpen}
        onClose={onCloseAmbarModal}
        editId={editId}
        initialForm={initialForm}
        onSave={onSaveAmbar}
      />

      <StokHareketModal
        isOpen={isHareketModalOpen}
        onClose={onCloseHareketModal}
        initialStok={selectedStokForHareket}
        defaultHareketTuru={defaultHareketType}
      />
    </>
  )
}
