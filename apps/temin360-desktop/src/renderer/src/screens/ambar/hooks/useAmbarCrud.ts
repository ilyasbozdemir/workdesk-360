import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AmbarInput } from '../types/ambar.types'
import {
  AMBAR_QUERY_KEYS,
  fetchAmbarlar,
  invalidateAllAmbarQueries,
  invokeAmbar
} from '../utils/ambarIpc'

export function useAmbarCrud() {
  const queryClient = useQueryClient()
  const onSuccess = () => invalidateAllAmbarQueries(queryClient)

  const { data: ambarlar = [], isLoading: isLoadingAmbarlar } = useQuery({
    queryKey: AMBAR_QUERY_KEYS.ambarlar,
    queryFn: fetchAmbarlar
  })

  const addAmbarMutation = useMutation({
    mutationFn: async (ambar: AmbarInput) => {
      const data = await invokeAmbar<{ lastInsertRowid: number | null }>('ambar:create', ambar)
      return { success: true, lastInsertRowid: data.lastInsertRowid }
    },
    onSuccess
  })

  const updateAmbarMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: AmbarInput }) => {
      await invokeAmbar<{ updated: boolean }>('ambar:update', { id, data })
      return { success: true }
    },
    onSuccess
  })

  const deleteAmbarMutation = useMutation({
    mutationFn: async (id: number) => {
      await invokeAmbar<{ deleted: boolean }>('ambar:delete', id)
      return { success: true }
    },
    onSuccess
  })

  return {
    ambarlar,
    isLoadingAmbarlar,
    addAmbar: addAmbarMutation.mutateAsync,
    updateAmbar: updateAmbarMutation.mutateAsync,
    deleteAmbar: deleteAmbarMutation.mutateAsync
  }
}
