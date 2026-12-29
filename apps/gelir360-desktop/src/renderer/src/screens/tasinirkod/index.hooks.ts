import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getProcurementClient } from '../../services/procurement/procurementClient'

export interface TasinirKod {
  id: number
  hesap_kodu: string
  duzey_1: string | null
  duzey_2: string | null
  duzey_3: string | null
  duzey_4: string | null
  duzey_5: string | null
  tam_kod: string
  aciklama: string
}

const fetchTasinirKodlar = async (): Promise<TasinirKod[]> => {
  const res = await getProcurementClient().listTasinirKodlar()
  if (!res.success) throw new Error(res.error.message)
  return res.data as TasinirKod[]
}

export function useTasinirKodHooks() {
  const queryClient = useQueryClient()

  const { data: tasinirKodList = [], isLoading } = useQuery({
    queryKey: ['tasinir_kodlar'],
    queryFn: fetchTasinirKodlar
  })

  const addTasinirKodMutation = useMutation({
    mutationFn: async (kod: Partial<TasinirKod>) => {
      const res = await getProcurementClient().addTasinirKod(kod)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasinir_kodlar'] })
    }
  })

  const deleteTasinirKodMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await getProcurementClient().deleteTasinirKod(id)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasinir_kodlar'] })
    }
  })

  return {
    tasinirKodList,
    isLoading,
    addTasinirKod: addTasinirKodMutation.mutateAsync,
    deleteTasinirKod: deleteTasinirKodMutation.mutateAsync
  }
}
