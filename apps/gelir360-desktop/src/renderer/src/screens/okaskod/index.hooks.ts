import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getProcurementClient } from '../../services/procurement/procurementClient'

export interface OkasKod {
  id: number
  kod: string // 8 haneli OKAS kodu: örn. 30192700
  bolum: string | null // İlk 2 hane
  grup: string | null // İlk 3 hane
  sinif: string | null // İlk 4 hane
  aciklama: string
}

const fetchOkasKodlar = async (): Promise<OkasKod[]> => {
  const res = await getProcurementClient().listOkasKodlar()
  if (!res.success) throw new Error(res.error.message)
  return res.data
}

export function useOkasKodHooks() {
  const queryClient = useQueryClient()

  const { data: okasKodList = [], isLoading } = useQuery({
    queryKey: ['okas_kodlar'],
    queryFn: fetchOkasKodlar
  })

  const addOkasKodMutation = useMutation({
    mutationFn: async (kayit: Omit<OkasKod, 'id'>) => {
      const res = await getProcurementClient().addOkasKod(kayit)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['okas_kodlar'] })
    }
  })

  const deleteOkasKodMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await getProcurementClient().deleteOkasKod(id)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['okas_kodlar'] })
    }
  })

  return {
    okasKodList,
    isLoading,
    addOkasKod: addOkasKodMutation.mutateAsync,
    deleteOkasKod: deleteOkasKodMutation.mutateAsync
  }
}
