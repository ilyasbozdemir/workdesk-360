import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CreateHareketInput } from '../types/ambar.types'
import {
  AMBAR_QUERY_KEYS,
  fetchAmbarHareketler,
  fetchAmbarStoklar,
  invalidateAllAmbarQueries,
  invokeAmbar
} from '../utils/ambarIpc'

export function useAmbarStok(selectedAmbarId?: number) {
  const queryClient = useQueryClient()
  const onSuccess = () => invalidateAllAmbarQueries(queryClient)

  const { data: stoklar = [], isLoading: isLoadingStoklar } = useQuery({
    queryKey: [...AMBAR_QUERY_KEYS.stoklar, selectedAmbarId],
    queryFn: () => fetchAmbarStoklar(selectedAmbarId)
  })

  const { data: hareketler = [], isLoading: isLoadingHareketler } = useQuery({
    queryKey: [...AMBAR_QUERY_KEYS.hareketler, selectedAmbarId],
    queryFn: () => fetchAmbarHareketler(selectedAmbarId)
  })

  // Tekil Stok Hareketi Ekleme (Zimmet, Hasar, Doğrudan Çıkış/Giriş)
  const addHareketMutation = useMutation({
    mutationFn: async (input: CreateHareketInput) => {
      const data = await invokeAmbar<{ lastInsertRowid: number | null }>(
        'ambar:hareket:create',
        input
      )
      return { success: true, lastInsertRowid: data.lastInsertRowid }
    },
    onSuccess
  })

  return {
    stoklar,
    isLoadingStoklar,
    hareketler,
    isLoadingHareketler,
    addHareket: addHareketMutation.mutateAsync
  }
}
