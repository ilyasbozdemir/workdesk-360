import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getProcurementClient } from '../../services/procurement/procurementClient'

export interface Sablon {
  id: number
  ad: string
  dosya_adi: string
  dosya_turu: string
  icerik: string
  aciklama: string | null
  aktif_mi: number
  parent_id: number | null
  versiyon: number
  kategori: string | null
  test_verisi: string | null
  route_path: string | null
  created_at: string
  updated_at: string
}

export interface Placeholder {
  id: number
  anahtar: string
  etiket: string
  kaynak_tablo: string | null
  kaynak_sutun: string | null
  varsayilan: string | null
  aciklama: string | null
}

export function useSablonlar() {
  return useQuery({
    queryKey: ['sablonlar'],
    queryFn: async () => {
      const res = await getProcurementClient().listSablonlar()
      if (!res.success) throw new Error(res.error.message)
      return res.data as Sablon[]
    }
  })
}

export function useSablonHistory(parentId: number | null) {
  return useQuery({
    queryKey: ['sablonlar', 'history', parentId],
    queryFn: async () => {
      if (!parentId) return []
      const res = await getProcurementClient().listSablonHistory(parentId)
      if (!res.success) throw new Error(res.error.message)
      return res.data as Sablon[]
    },
    enabled: !!parentId
  })
}

export function usePlaceholders() {
  return useQuery({
    queryKey: ['placeholders'],
    queryFn: async () => {
      const res = await getProcurementClient().listSablonPlaceholders()
      if (!res.success) throw new Error(res.error.message)
      return res.data as Placeholder[]
    }
  })
}

export function useDbTables() {
  return useQuery({
    queryKey: ['dbTables'],
    queryFn: async () => {
      const res = await getProcurementClient().listSablonDbTables()
      if (!res.success) throw new Error(res.error.message)
      return res.data
    }
  })
}

export function useDbColumns(tableName: string | null) {
  return useQuery({
    queryKey: ['dbColumns', tableName],
    queryFn: async () => {
      if (!tableName) return []
      const res = await getProcurementClient().listSablonDbColumns(tableName)
      if (!res.success) throw new Error(res.error.message)
      return res.data
    },
    enabled: !!tableName
  })
}

export function useDbDictionary() {
  return useQuery({
    queryKey: ['dbDictionary'],
    queryFn: async () => {
      const res = await window.electron.ipcRenderer.invoke('db:get-schema-dict')
      if (!res.success) throw new Error(res.error)
      return res.data as Record<string, { label: string; columns: Record<string, string> }>
    }
  })
}

export function useSaveSablon() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: {
      ad: string
      dosya_adi: string
      dosya_turu: string
      icerik: string
      aciklama: string
      test_verisi?: string | null
      oldSablon?: Sablon
      extractedPlaceholders: Placeholder[]
    }) => {
      const res = await getProcurementClient().saveSablon(input)
      if (!res.success) throw new Error(res.error.message)
      return res.data.id
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sablonlar'] })
    }
  })
}

export function useDeleteSablon() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await getProcurementClient().deleteSablon(id)
      if (!res.success) throw new Error(res.error.message)
      return res.data.id
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sablonlar'] })
    }
  })
}

export function useAddPlaceholder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: Omit<Placeholder, 'id'>) => {
      const res = await getProcurementClient().addSablonPlaceholder(data)
      if (!res.success) throw new Error(res.error.message)
      return res.data.id
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['placeholders'] })
    }
  })
}

export function useUpdatePlaceholder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Omit<Placeholder, 'id'> }) => {
      const res = await getProcurementClient().updateSablonPlaceholder({ id, data })
      if (!res.success) throw new Error(res.error.message)
      return res.data.id
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['placeholders'] })
    }
  })
}

export function useDeletePlaceholder() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: number) => {
      const res = await getProcurementClient().deleteSablonPlaceholder(id)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['placeholders'] })
    }
  })
}

export function useResetPlaceholders() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      const res = await window.electron.ipcRenderer.invoke('db:resetPlaceholders')
      if (res.error) throw new Error(res.error)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['placeholders'] })
    }
  })
}
