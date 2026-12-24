import { create } from 'zustand'
import type { DosyaDetayV2Firma } from '../screens/dosya/dosyaDetay/v2/index.types'
import type { Doc } from '../screens/dosya/dosyaDetay/merkez/types'

/**
 * Merkezi modal kayıt haritası.
 * Yeni bir global modal eklerken id → payload eşleşmesini buraya tanımlayın
 * ve `GlobalModalHost.tsx` içine render dalını ekleyin.
 */
export interface GlobalModalPayloadMap {
  'malzeme-ekle': {
    dosyaId: number | null
    activeDosya?: unknown
  }
  'istekli-firmalar': {
    dosyaId: number | null
    firmalar: DosyaDetayV2Firma[]
    docs?: Doc[]
    onOpenDoc: (doc: Doc) => void
    onOpenStage: (stageNo: number) => void
    onOpenCiktiMerkezi: () => void
  }
}

export type GlobalModalId = keyof GlobalModalPayloadMap

export type ActiveGlobalModal = {
  [K in GlobalModalId]: {
    id: K
    payload: GlobalModalPayloadMap[K]
  }
}[GlobalModalId]

interface GlobalModalState {
  activeModal: ActiveGlobalModal | null
  openModal: <K extends GlobalModalId>(id: K, payload: GlobalModalPayloadMap[K]) => void
  closeModal: () => void
  closeById: (id: GlobalModalId) => void
}

export const useGlobalModalStore = create<GlobalModalState>((set) => ({
  activeModal: null,
  openModal: (id, payload) =>
    set({
      activeModal: { id, payload } as ActiveGlobalModal
    }),
  closeModal: () => set({ activeModal: null }),
  closeById: (id) =>
    set((state) => (state.activeModal?.id === id ? { activeModal: null } : state))
}))

/**
 * Uygulamanın herhangi bir yerinden (bileşen veya servis katmanı)
 * tek satırla tipli global modal açmak için yardımcı fonksiyon.
 */
export function openGlobalModal<K extends GlobalModalId>(
  id: K,
  payload: GlobalModalPayloadMap[K]
): void {
  useGlobalModalStore.getState().openModal(id, payload)
}

export function closeGlobalModal(id?: GlobalModalId): void {
  if (id) {
    useGlobalModalStore.getState().closeById(id)
    return
  }
  useGlobalModalStore.getState().closeModal()
}
