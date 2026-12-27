import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getProcurementClient } from '../../services/procurement/procurementClient'
import { NotVeGorev, NotInput } from './types'

export interface DosyaOption {
  id: number
  dosya_no: string
  isin_adi: string
  yil: number
}

const fetchNotlar = async (): Promise<NotVeGorev[]> => {
  const res = await getProcurementClient().listNotlar()
  if (!res.success) {
    console.warn('DATA_NotVeGorev sorgulanamadı:', res.error.message)
    return []
  }
  return (res.data || []) as NotVeGorev[]
}

const fetchDosyalar = async (): Promise<DosyaOption[]> => {
  const res = await getProcurementClient().listNotDosyalar()
  if (!res.success) return []
  return res.data || []
}

export function useNotlarHooks() {
  const queryClient = useQueryClient()

  const {
    data: notlar = [],
    isLoading: isLoadingNotlar,
    refetch: refetchNotlar
  } = useQuery({
    queryKey: ['notlar'],
    queryFn: fetchNotlar,
    staleTime: 1000 * 10
  })

  const { data: dosyalar = [], isLoading: isLoadingDosyalar } = useQuery({
    queryKey: ['notlar_dosyalar'],
    queryFn: fetchDosyalar,
    staleTime: 1000 * 60 * 2
  })

  const createNotMutation = useMutation({
    mutationFn: async (input: Partial<NotInput>) => {
      const uuid =
        input.uuid ||
        (typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `not_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`)
      const res = await getProcurementClient().createNot({
        ...input,
        uuid,
        tamamlandi: input.tamamlandi ? 1 : 0,
        sabitlendi: input.sabitlendi ? 1 : 0
      })
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notlar'] })
    }
  })

  const toggleNotMutation = useMutation({
    mutationFn: async ({ id, tamamlandi }: { id: number; tamamlandi: boolean }) => {
      const res = await getProcurementClient().toggleNot({ id, tamamlandi })
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notlar'] })
    }
  })

  const togglePinMutation = useMutation({
    mutationFn: async ({ id, sabitlendi }: { id: number; sabitlendi: boolean }) => {
      const res = await getProcurementClient().toggleNotPin({ id, sabitlendi })
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notlar'] })
    }
  })

  const updateNotMutation = useMutation({
    mutationFn: async (item: Partial<NotVeGorev> & { id: number }) => {
      const res = await getProcurementClient().updateNot(item)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notlar'] })
    }
  })

  const deleteNotMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await getProcurementClient().deleteNot(id)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notlar'] })
    }
  })

  return {
    notlar,
    isLoadingNotlar,
    dosyalar,
    isLoadingDosyalar,
    refetchNotlar,
    createNot: createNotMutation.mutateAsync,
    isCreating: createNotMutation.isPending,
    toggleNot: toggleNotMutation.mutateAsync,
    togglePin: togglePinMutation.mutateAsync,
    updateNot: updateNotMutation.mutateAsync,
    isUpdating: updateNotMutation.isPending,
    deleteNot: deleteNotMutation.mutateAsync,
    isDeleting: deleteNotMutation.isPending
  }
}
