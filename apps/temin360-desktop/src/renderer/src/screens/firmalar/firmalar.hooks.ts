import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { emitAppEvent } from '../../utils/appEvents'
import {
  addFirmaBankaHesabi,
  addFirmaIletisimNotu,
  addFirmaKisi,
  createFirma,
  deactivateFirma,
  deactivateFirmaBankaHesabi,
  deactivateFirmaKisi,
  deleteFirmaIletisimNotu,
  deleteOrDeactivateFirma,
  listFirmaBankaHesaplari,
  listFirmaIletisimNotlari,
  listFirmaKisileri,
  listFirmalarWithSummary,
  reactivateFirma,
  setDefaultFirmaBankaHesabi,
  setPrimaryFirmaKisi,
  updateFirma,
  updateFirmaBankaHesabi,
  updateFirmaKisi,
  type CreateOrUpdateFirmaPayload,
  type Firma,
  type FirmaBankaHesabi,
  type FirmaBankaHesabiInput,
  type FirmaIletisimNotu,
  type FirmaIletisimNotuInput,
  type FirmaKisi,
  type FirmaKisiInput
} from '../../services/firma/firmaService'

export type {
  Firma,
  FirmaBankaHesabi,
  FirmaBankaHesabiInput,
  FirmaIletisimNotu,
  FirmaIletisimNotuInput,
  FirmaKisi,
  FirmaKisiInput
}

export type FirmaInput = CreateOrUpdateFirmaPayload

export type FirmaIletisimNotuItem = FirmaIletisimNotu

export function useFirmalarHooks() {
  const queryClient = useQueryClient()

  const { data: firmalar = [], isLoading: isLoadingFirmalar } = useQuery({
    queryKey: ['firmalar'],
    queryFn: () => listFirmalarWithSummary(true)
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['firmalar'] })
    emitAppEvent('settings:changed', { entityType: 'firm' })
  }

  const addFirmaMutation = useMutation({
    mutationFn: (firma: FirmaInput) => createFirma(firma),
    onSuccess: invalidate
  })

  const updateFirmaMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<FirmaInput> & { aktif_mi?: number } }) =>
      updateFirma(id, data),
    onSuccess: invalidate
  })

  const deleteFirmaMutation = useMutation({
    mutationFn: (id: number) => deleteOrDeactivateFirma(id, false),
    onSuccess: invalidate
  })

  const deactivateFirmaMutation = useMutation({
    mutationFn: (id: number) => deactivateFirma(id),
    onSuccess: invalidate
  })

  const reactivateFirmaMutation = useMutation({
    mutationFn: (id: number) => reactivateFirma(id),
    onSuccess: invalidate
  })

  return {
    firmalar,
    isLoadingFirmalar,
    addFirma: addFirmaMutation.mutateAsync,
    updateFirma: updateFirmaMutation.mutateAsync,
    deleteFirma: deleteFirmaMutation.mutateAsync,
    deactivateFirma: deactivateFirmaMutation.mutateAsync,
    reactivateFirma: reactivateFirmaMutation.mutateAsync
  }
}

export function useFirmaKisileriHooks(firmaId?: number | null, includeInactive = false) {
  const queryClient = useQueryClient()

  const { data: kisiler = [], isLoading: isLoadingKisiler } = useQuery({
    queryKey: ['firma_kisileri', firmaId, includeInactive],
    queryFn: () => (firmaId ? listFirmaKisileri(firmaId, includeInactive) : Promise.resolve([])),
    enabled: Boolean(firmaId)
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['firma_kisileri', firmaId] })
    queryClient.invalidateQueries({ queryKey: ['firmalar'] })
    emitAppEvent('settings:changed', { entityType: 'firm' })
  }

  const addKisiMutation = useMutation({
    mutationFn: (input: FirmaKisiInput) => addFirmaKisi(input),
    onSuccess: invalidate
  })

  const updateKisiMutation = useMutation({
    mutationFn: ({
      id,
      patch
    }: {
      id: number
      patch: Partial<FirmaKisiInput> & { aktif_mi?: number }
    }) => updateFirmaKisi(id, firmaId!, patch),
    onSuccess: invalidate
  })

  const deactivateKisiMutation = useMutation({
    mutationFn: (id: number) => deactivateFirmaKisi(id, firmaId!),
    onSuccess: invalidate
  })

  const setPrimaryMutation = useMutation({
    mutationFn: (kisiId: number) => setPrimaryFirmaKisi(firmaId!, kisiId),
    onSuccess: invalidate
  })

  return {
    kisiler,
    isLoadingKisiler,
    addKisi: addKisiMutation.mutateAsync,
    updateKisi: updateKisiMutation.mutateAsync,
    deactivateKisi: deactivateKisiMutation.mutateAsync,
    setPrimaryKisi: setPrimaryMutation.mutateAsync
  }
}

export function useFirmaBankaHesaplariHooks(firmaId?: number | null, includeInactive = false) {
  const queryClient = useQueryClient()

  const { data: hesaplar = [], isLoading: isLoadingHesaplar } = useQuery({
    queryKey: ['firma_banka_hesaplari', firmaId, includeInactive],
    queryFn: () =>
      firmaId ? listFirmaBankaHesaplari(firmaId, includeInactive) : Promise.resolve([]),
    enabled: Boolean(firmaId)
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['firma_banka_hesaplari', firmaId] })
    queryClient.invalidateQueries({ queryKey: ['firmalar'] })
    emitAppEvent('settings:changed', { entityType: 'firm' })
  }

  const addHesapMutation = useMutation({
    mutationFn: (input: FirmaBankaHesabiInput) => addFirmaBankaHesabi(input),
    onSuccess: invalidate
  })

  const updateHesapMutation = useMutation({
    mutationFn: ({
      id,
      patch
    }: {
      id: number
      patch: Partial<FirmaBankaHesabiInput> & { aktif_mi?: number }
    }) => updateFirmaBankaHesabi(id, firmaId!, patch),
    onSuccess: invalidate
  })

  const deactivateHesapMutation = useMutation({
    mutationFn: (id: number) => deactivateFirmaBankaHesabi(id, firmaId!),
    onSuccess: invalidate
  })

  const setDefaultMutation = useMutation({
    mutationFn: ({ hesapId, paraBirimi }: { hesapId: number; paraBirimi: string }) =>
      setDefaultFirmaBankaHesabi(firmaId!, hesapId, paraBirimi),
    onSuccess: invalidate
  })

  return {
    hesaplar,
    isLoadingHesaplar,
    addHesap: addHesapMutation.mutateAsync,
    updateHesap: updateHesapMutation.mutateAsync,
    deactivateHesap: deactivateHesapMutation.mutateAsync,
    setDefaultHesap: setDefaultMutation.mutateAsync
  }
}

export function useFirmaNotlariHooks(firmaId?: number | null) {
  const queryClient = useQueryClient()

  const { data: notlar = [], isLoading: isLoadingNotlar } = useQuery({
    queryKey: ['firma_notlari', firmaId],
    queryFn: () => (firmaId ? listFirmaIletisimNotlari(firmaId) : Promise.resolve([])),
    enabled: Boolean(firmaId)
  })

  const addNotMutation = useMutation({
    mutationFn: (input: FirmaIletisimNotuInput) => addFirmaIletisimNotu(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['firma_notlari', firmaId] })
      queryClient.invalidateQueries({ queryKey: ['firmalar'] })
    }
  })

  const deleteNotMutation = useMutation({
    mutationFn: ({ id }: { id: number; firma_id: number }) => deleteFirmaIletisimNotu(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['firma_notlari', firmaId] })
    }
  })

  return {
    notlar,
    isLoadingNotlar,
    addNot: addNotMutation.mutateAsync,
    deleteNot: deleteNotMutation.mutateAsync
  }
}
