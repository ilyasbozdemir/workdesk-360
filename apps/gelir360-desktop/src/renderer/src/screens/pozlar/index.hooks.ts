import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { generateBarcode } from '../../utils/barcodeUtils'
import { getProcurementClient } from '../../services/procurement/procurementClient'

export interface PozFiyatGecmisi {
  donem: string
  fiyat: number
  tarih?: string
}

export interface PozItem {
  id?: number
  eski_id?: string
  barkod_id?: string
  kalem_adi: string
  tipi?: string
  birim: string
  olcu_birimi?: string
  poz_no: string
  eski_poz_no?: string | null
  fasikul?: string | null
  poz_tipi?: string | null
  poz_yili?: number | null
  poz_tanimi?: string | null
  poz_grubu_ref_id?: string | null
  yapi_sinifi?: string | null
  fiyat_donemi?: string | null
  okas_kodu?: string | null
  kategori?: string | null
  poz_kurumu?: string | null
  ozelligi?: string | null
  notlar?: string | null
  birim_fiyat?: number | null
  birim_fiyatlar?: string | null
  kdv_orani?: number
  aktif_mi?: number
}

const fetchPozlar = async (): Promise<PozItem[]> => {
  const res = await getProcurementClient().listPozlar()
  if (!res.success) throw new Error(res.error.message)
  return res.data || []
}

export function usePozlarHooks() {
  const queryClient = useQueryClient()

  const { data: pozList = [], isLoading } = useQuery({
    queryKey: ['poz_listesi'],
    queryFn: fetchPozlar
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['poz_listesi'] })
    queryClient.invalidateQueries({ queryKey: ['kalemler'] })
    queryClient.invalidateQueries({ queryKey: ['malzemeler'] })
  }

  const addPozMutation = useMutation({
    mutationFn: async (kayit: Omit<PozItem, 'id'>) => {
      const res = await getProcurementClient().addPoz({
        ...kayit,
        barkod_id: kayit.barkod_id || generateBarcode()
      })
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: invalidate
  })

  const updatePozMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<PozItem> }) => {
      const res = await getProcurementClient().updatePoz({ id, data })
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: invalidate
  })

  const deletePozMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await getProcurementClient().deletePoz(id)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['poz_listesi'] })
      queryClient.invalidateQueries({ queryKey: ['malzemeler'] })
    }
  })

  const bulkAddPozMutation = useMutation({
    mutationFn: async (items: Omit<PozItem, 'id'>[]) => {
      const res = await getProcurementClient().bulkAddPozlar(
        items.map((k) => ({ ...k, barkod_id: k.barkod_id || generateBarcode() }))
      )
      if (!res.success) throw new Error(res.error.message)
      return res.data
    },
    onSuccess: invalidate
  })

  return {
    pozList,
    isLoading,
    addPoz: addPozMutation.mutateAsync,
    bulkAddPoz: bulkAddPozMutation.mutateAsync,
    updatePoz: updatePozMutation.mutateAsync,
    deletePoz: deletePozMutation.mutateAsync
  }
}
