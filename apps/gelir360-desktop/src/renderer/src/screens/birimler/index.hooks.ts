import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type {
  AddPersonelToBirimDto,
  BirimDto,
  BirimInputDto,
  BirimMutationResult,
  BirimPersonelDto,
  KurumsalKodDto
} from '@temin360/direct-procurement-core'
import { getProcurementClient } from '../../services/procurement/procurementClient'
import { emitAppEvent } from '../../utils/appEvents'

export type Birim = BirimDto
export type BirimInput = BirimInputDto
export type BirimPersonelItem = BirimPersonelDto
export type AddPersonelToBirimInput = AddPersonelToBirimDto
export type KurumsalKodItem = KurumsalKodDto

const EMPTY_BIRIMLER: Birim[] = []
const EMPTY_PERSONEL_LIST: BirimPersonelItem[] = []
const EMPTY_KURUMSAL_KODLAR: KurumsalKodItem[] = []

function unwrapErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message
    if (typeof msg === 'string' && msg.trim()) return msg
  }
  if (typeof error === 'string' && error.trim()) return error
  return fallback
}

const fetchBirimler = async (): Promise<Birim[]> => {
  const res = await getProcurementClient().listBirimler()
  if (!res.success) {
    throw new Error(unwrapErrorMessage(res.error, 'Birimler yüklenemedi.'))
  }
  return res.data ?? []
}

const fetchPersonelList = async (): Promise<BirimPersonelItem[]> => {
  const res = await getProcurementClient().listBirimPersoneller()
  if (!res.success) {
    throw new Error(unwrapErrorMessage(res.error, 'Personel listesi yüklenemedi.'))
  }
  return res.data ?? []
}

const fetchKurumsalKodlar = async (): Promise<KurumsalKodItem[]> => {
  const res = await getProcurementClient().listKurumsalKodlar()
  if (!res.success) {
    throw new Error(unwrapErrorMessage(res.error, 'Kurumsal kod sözlüğü yüklenemedi.'))
  }
  return res.data ?? []
}

export function usePersonelList(): { personeller: BirimPersonelItem[]; isLoading: boolean } {
  const { data: personeller = EMPTY_PERSONEL_LIST, isLoading } = useQuery<BirimPersonelItem[]>({
    queryKey: ['personeller_list'],
    queryFn: fetchPersonelList
  })
  return { personeller, isLoading }
}

export interface UseBirimPersonelMutationsResult {
  addPersonelToBirim: (input: AddPersonelToBirimInput) => Promise<BirimMutationResult>
  assignPersonelToBirim: (params: {
    personelIds: number[]
    birimId: number
    birimAdi: string
  }) => Promise<{ updatedCount: number }>
  removePersonelFromBirim: (params: {
    personelId: number
    birimId: number
  }) => Promise<{ removed: boolean }>
  isSavingPersonel: boolean
}

export function useBirimPersonelMutations(): UseBirimPersonelMutationsResult {
  const queryClient = useQueryClient()

  const invalidateAll = (): void => {
    queryClient.invalidateQueries({ queryKey: ['birimler'] })
    queryClient.invalidateQueries({ queryKey: ['personel'] })
    queryClient.invalidateQueries({ queryKey: ['personeller'] })
    queryClient.invalidateQueries({ queryKey: ['personeller_list'] })
    queryClient.invalidateQueries({ queryKey: ['personel_unvan_gecmisi'] })
    emitAppEvent('commissions:changed')
    emitAppEvent('settings:changed', { entityType: 'institution' })
  }

  const addPersonelToBirimMutation = useMutation<BirimMutationResult, Error, AddPersonelToBirimInput>({
    mutationFn: async (input: AddPersonelToBirimInput): Promise<BirimMutationResult> => {
      const adSoyad = input.ad_soyad.trim()
      if (!adSoyad) throw new Error('Personel adı soyadı zorunludur.')

      const res = await getProcurementClient().addPersonelToBirim({
        ...input,
        ad_soyad: adSoyad
      })
      if (!res.success) {
        throw new Error(unwrapErrorMessage(res.error, 'Personel eklenemedi'))
      }
      return res.data
    },
    onSuccess: invalidateAll
  })

  const assignPersonelToBirimMutation = useMutation<
    { updatedCount: number },
    Error,
    { personelIds: number[]; birimId: number; birimAdi: string }
  >({
    mutationFn: async ({ personelIds, birimId, birimAdi }): Promise<{ updatedCount: number }> => {
      if (personelIds.length === 0) return { updatedCount: 0 }
      const res = await getProcurementClient().assignPersonelToBirim({
        personelIds,
        birimId,
        birimAdi
      })
      if (!res.success) {
        throw new Error(unwrapErrorMessage(res.error, 'Personel birime bağlanamadı'))
      }
      return res.data
    },
    onSuccess: invalidateAll
  })

  const removePersonelFromBirimMutation = useMutation<
    { removed: boolean },
    Error,
    { personelId: number; birimId: number }
  >({
    mutationFn: async ({ personelId, birimId }): Promise<{ removed: boolean }> => {
      const res = await getProcurementClient().removePersonelFromBirim({
        personelId,
        birimId
      })
      if (!res.success) {
        throw new Error(unwrapErrorMessage(res.error, 'Personel birimden çıkarılamadı'))
      }
      return res.data
    },
    onSuccess: invalidateAll
  })

  return {
    addPersonelToBirim: addPersonelToBirimMutation.mutateAsync,
    assignPersonelToBirim: assignPersonelToBirimMutation.mutateAsync,
    removePersonelFromBirim: removePersonelFromBirimMutation.mutateAsync,
    isSavingPersonel:
      addPersonelToBirimMutation.isPending ||
      assignPersonelToBirimMutation.isPending ||
      removePersonelFromBirimMutation.isPending
  }
}

export function useKurumsalKodlar(): { kurumsalKodlar: KurumsalKodItem[]; isLoading: boolean } {
  const { data: kurumsalKodlar = EMPTY_KURUMSAL_KODLAR, isLoading } = useQuery<KurumsalKodItem[]>({
    queryKey: ['kurumsal_kodlar'],
    queryFn: fetchKurumsalKodlar
  })
  return { kurumsalKodlar, isLoading }
}

export interface UseBirimlerHooksResult {
  birimler: Birim[]
  isLoadingBirimler: boolean
  addBirim: (birim: BirimInput) => Promise<BirimMutationResult>
  updateBirim: (params: { id: number; data: Partial<BirimInput> }) => Promise<{ updated: boolean }>
  deleteBirim: (id: number) => Promise<{ deleted: boolean }>
}

export function useBirimlerHooks(): UseBirimlerHooksResult {
  const queryClient = useQueryClient()

  const { data: birimler = EMPTY_BIRIMLER, isLoading: isLoadingBirimler } = useQuery<Birim[]>({
    queryKey: ['birimler'],
    queryFn: fetchBirimler
  })

  const addBirimMutation = useMutation<BirimMutationResult, Error, BirimInput>({
    mutationFn: async (birim: BirimInput): Promise<BirimMutationResult> => {
      const res = await getProcurementClient().createBirim(birim)
      if (!res.success) {
        throw new Error(unwrapErrorMessage(res.error, 'Birim eklenemedi.'))
      }
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['birimler'] })
      emitAppEvent('settings:changed', { entityType: 'institution' })
    }
  })

  const updateBirimMutation = useMutation<
    { updated: boolean },
    Error,
    { id: number; data: Partial<BirimInput> }
  >({
    mutationFn: async ({ id, data }): Promise<{ updated: boolean }> => {
      const res = await getProcurementClient().updateBirim(id, data)
      if (!res.success) {
        throw new Error(unwrapErrorMessage(res.error, 'Birim güncellenemedi.'))
      }
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['birimler'] })
      queryClient.invalidateQueries({ queryKey: ['personel'] })
      queryClient.invalidateQueries({ queryKey: ['personeller_list'] })
      emitAppEvent('settings:changed', { entityType: 'institution' })
    }
  })

  const deleteBirimMutation = useMutation<{ deleted: boolean }, Error, number>({
    mutationFn: async (id: number): Promise<{ deleted: boolean }> => {
      const res = await getProcurementClient().deleteBirim(id)
      if (!res.success) {
        throw new Error(unwrapErrorMessage(res.error, 'Birim silinemedi'))
      }
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['birimler'] })
      queryClient.invalidateQueries({ queryKey: ['personeller_list'] })
      queryClient.invalidateQueries({ queryKey: ['personeller'] })
      emitAppEvent('settings:changed', { entityType: 'institution' })
    }
  })

  return {
    birimler,
    isLoadingBirimler,
    addBirim: addBirimMutation.mutateAsync,
    updateBirim: updateBirimMutation.mutateAsync,
    deleteBirim: deleteBirimMutation.mutateAsync
  }
}
