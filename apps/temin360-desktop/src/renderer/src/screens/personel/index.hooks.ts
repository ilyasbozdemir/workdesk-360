import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { emitAppEvent } from '../../utils/appEvents'
import { getProcurementClient } from '../../services/procurement/procurementClient'

export interface Personel {
  id: number
  ad_soyad: string
  unvan: string | null
  gorev?: string | null
  birim: string | null
  birim_id?: number | null
  sicil_no: string | null
  telefon: string | null
  eposta: string | null
  aktif_mi: number
  notlar: string | null
  avatar?: string | null
}

export interface PersonelUnvanGecmisi {
  id: number
  personel_id: number
  unvan: string
  gorev: string | null
  birim: string | null
  baslangic_tarihi: string
  bitis_tarihi: string | null
  aktif_mi: number
  dayanak_belge: string | null
  aciklama: string | null
  created_at?: string
  updated_at?: string
}

export interface Rol {
  id: number
  rol_adi: string
  rol_kodu: string
  varsayilan_personel_id: number | null
  aciklama: string | null
}

export interface PersonelWithRoles extends Partial<Personel> {
  assignedRoles?: string[]
}

const fetchPersonel = async (): Promise<Personel[]> => {
  const res = await getProcurementClient().listPersoneller()
  if (!res.success) throw new Error(res.error.message)
  return res.data
}

const fetchRoller = async (): Promise<Rol[]> => {
  const res = await getProcurementClient().listPersonelRoller()
  if (!res.success) throw new Error(res.error.message)
  return res.data
}

export const fetchPersonelUnvanGecmisi = async (
  personelId?: number
): Promise<PersonelUnvanGecmisi[]> => {
  if (!personelId) return []
  const res = await getProcurementClient().listPersonelUnvanGecmisi(personelId)
  if (!res.success) throw new Error(res.error.message)
  return res.data || []
}

export const getPersonelUnvanAtDate = async (
  personelId: number,
  targetDate?: string | null
): Promise<{ unvan: string; gorev: string | null; birim: string | null }> => {
  const res = await getProcurementClient().getPersonelUnvanAtDate({ personelId, targetDate })
  if (!res.success) {
    console.error('getPersonelUnvanAtDate hatası:', res.error.message)
    return { unvan: '', gorev: null, birim: null }
  }
  return res.data
}

export interface UsePersonelHooksReturn {
  personelList: Personel[]
  rollerList: Rol[]
  isLoading: boolean
  addPersonel: (personel: PersonelWithRoles) => Promise<unknown>
  updatePersonel: (personel: PersonelWithRoles & { id: number }) => Promise<unknown>
  deletePersonel: (id: number) => Promise<unknown>
}

export function usePersonelHooks(): UsePersonelHooksReturn {
  const queryClient = useQueryClient()

  const { data: personelList = [], isLoading: isPersonelLoading } = useQuery({
    queryKey: ['personel'],
    queryFn: fetchPersonel
  })

  const { data: rollerList = [], isLoading: isRollerLoading } = useQuery({
    queryKey: ['roller'],
    queryFn: fetchRoller
  })

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['personel'] })
    queryClient.invalidateQueries({ queryKey: ['personeller_list'] })
    queryClient.invalidateQueries({ queryKey: ['birimler'] })
    queryClient.invalidateQueries({ queryKey: ['roller'] })
    queryClient.invalidateQueries({ queryKey: ['personel_unvan_gecmisi'] })
    emitAppEvent('commissions:changed')
  }

  const addPersonelMutation = useMutation({
    mutationFn: async (personel: PersonelWithRoles) => {
      const res = await getProcurementClient().addPersonel(personel)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: invalidateAll
  })

  const updatePersonelMutation = useMutation({
    mutationFn: async (personel: PersonelWithRoles & { id: number }) => {
      const res = await getProcurementClient().updatePersonel(personel)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: invalidateAll
  })

  const deletePersonelMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await getProcurementClient().deletePersonel(id)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: invalidateAll
  })

  return {
    personelList,
    rollerList,
    isLoading: isPersonelLoading || isRollerLoading,
    addPersonel: addPersonelMutation.mutateAsync,
    updatePersonel: updatePersonelMutation.mutateAsync,
    deletePersonel: deletePersonelMutation.mutateAsync
  }
}

export function usePersonelUnvanGecmisi(personelId?: number): {
  gecmisList: PersonelUnvanGecmisi[]
  isLoading: boolean
  addUnvanGecmisi: (
    item: Omit<PersonelUnvanGecmisi, 'id' | 'created_at' | 'updated_at'>
  ) => Promise<unknown>
  updateUnvanGecmisi: (
    item: Partial<PersonelUnvanGecmisi> & { id: number }
  ) => Promise<unknown>
  deleteUnvanGecmisi: (id: number) => Promise<unknown>
} {
  const queryClient = useQueryClient()

  const { data: gecmisList = [], isLoading } = useQuery({
    queryKey: ['personel_unvan_gecmisi', personelId],
    queryFn: () => fetchPersonelUnvanGecmisi(personelId),
    enabled: Boolean(personelId)
  })

  const addUnvanGecmisiMutation = useMutation({
    mutationFn: async (item: Omit<PersonelUnvanGecmisi, 'id' | 'created_at' | 'updated_at'>) => {
      const res = await getProcurementClient().addPersonelUnvanGecmisi(item)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personel_unvan_gecmisi'] })
      queryClient.invalidateQueries({ queryKey: ['personel'] })
    }
  })

  const updateUnvanGecmisiMutation = useMutation({
    mutationFn: async (item: Partial<PersonelUnvanGecmisi> & { id: number }) => {
      const res = await getProcurementClient().updatePersonelUnvanGecmisi(item)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personel_unvan_gecmisi'] })
      queryClient.invalidateQueries({ queryKey: ['personel'] })
    }
  })

  const deleteUnvanGecmisiMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await getProcurementClient().deletePersonelUnvanGecmisi(id)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personel_unvan_gecmisi'] })
      queryClient.invalidateQueries({ queryKey: ['personel'] })
    }
  })

  return {
    gecmisList,
    isLoading,
    addUnvanGecmisi: addUnvanGecmisiMutation.mutateAsync,
    updateUnvanGecmisi: updateUnvanGecmisiMutation.mutateAsync,
    deleteUnvanGecmisi: deleteUnvanGecmisiMutation.mutateAsync
  }
}
