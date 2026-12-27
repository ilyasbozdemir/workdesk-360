import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CreateTifInput } from '../types/ambar.types'
import {
  AMBAR_QUERY_KEYS,
  fetchTifListesi,
  invalidateAllAmbarQueries,
  invokeAmbar
} from '../utils/ambarIpc'

export function useAmbarTif(selectedDosyaId?: number) {
  const queryClient = useQueryClient()
  const onSuccess = () => invalidateAllAmbarQueries(queryClient)

  const { data: tifler = [], isLoading: isLoadingTifler } = useQuery({
    queryKey: [...AMBAR_QUERY_KEYS.tifler, selectedDosyaId],
    queryFn: () => fetchTifListesi(selectedDosyaId)
  })

  // Temin Dosyasından TİF & Ambar Girişi Oluşturma
  const createTifFromDosyaMutation = useMutation({
    mutationFn: async (input: CreateTifInput) => {
      const data = await invokeAmbar<{ tifId: number | null }>('ambar:tif:create', input)
      return { success: true, tifId: data.tifId }
    },
    onSuccess
  })

  // TIF Silme
  const deleteTifMutation = useMutation({
    mutationFn: async (tifId: number) => {
      await invokeAmbar<{ deleted: boolean }>('ambar:tif:delete', tifId)
      return { success: true }
    },
    onSuccess
  })

  // TIF Durum Değiştirme
  const updateTifDurumMutation = useMutation({
    mutationFn: async ({ id, durum }: { id: number; durum: 'taslak' | 'onaylandi' | 'iptal' }) => {
      await invokeAmbar<{ updated: boolean }>('ambar:tif:update-durum', { id, durum })
      return { success: true }
    },
    onSuccess
  })

  return {
    tifler,
    isLoadingTifler,
    createTifFromDosya: createTifFromDosyaMutation.mutateAsync,
    deleteTif: deleteTifMutation.mutateAsync,
    updateTifDurum: updateTifDurumMutation.mutateAsync
  }
}
