import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { validateLibraryKalemName } from './kalemNameValidation'
import { useSettingsStore } from '../../store/settingsStore'
import { syncAllDossierItemsToLibrary } from '../../services/dossier/malzemeListesiRepository'
import { getProcurementClient } from '../../services/procurement/procurementClient'

export interface Kalem {
  id: number
  barkod_id: string
  tasinir_kodu: string | null
  okas_kodu: string | null
  kalem_adi: string
  tipi: string
  birim: string
  kategori: string | null
  ozelligi: string | null
  kdv_orani: number
  mensei: string | null
  is_personel: number
  personel_asgari_fark_oran: number
  poz_no?: string | null
  poz_yili?: number | null
  poz_tanimi?: string | null
  poz_grubu_ref_id?: string | null
  olcu_birimi?: string | null
  yapi_sinifi?: string | null
  hizmet_kodu?: string | null
  hizmet_sinifi?: string | null
  sure?: string | null
  personel_sayisi?: number | null
  meslek_kodu?: string | null
  fiyat_donemi?: string | null
  gorsel_url?: string | null
  gorseller?: string | null
  aktif_mi: number
  notlar: string | null
}

const fetchKalemler = async (): Promise<Kalem[]> => {
  if (useSettingsStore.getState().autoAddItemsToLibrary) {
    await syncAllDossierItemsToLibrary(false).catch(() => 0)
  }
  const res = await getProcurementClient().listMalzemeler()
  if (!res.success) throw new Error(res.error.message)
  return res.data
}

export async function countKalemDossierLinks(item: {
  barkod_id?: string | null
  kalem_adi?: string | null
  tasinir_kodu?: string | null
  poz_no?: string | null
}): Promise<number> {
  if (
    !item.barkod_id?.trim() &&
    !item.kalem_adi?.trim() &&
    !item.tasinir_kodu?.trim() &&
    !item.poz_no?.trim()
  ) {
    return 0
  }
  const res = await getProcurementClient().countMalzemeDossierLinks(item)
  return res.success ? res.data.count : 0
}

export function useMalzemelerHooks() {
  const queryClient = useQueryClient()

  const { data: kalemList = [], isLoading } = useQuery({
    queryKey: ['kalemler'],
    queryFn: fetchKalemler
  })

  const { data: linkedDossierRows = [] } = useQuery({
    queryKey: ['kalem-dosya-links'],
    queryFn: async () => {
      const res = await getProcurementClient().listMalzemeLinkedDossierRows()
      return res.success && Array.isArray(res.data) ? res.data : []
    }
  })

  const addKalemMutation = useMutation({
    mutationFn: async (kalem: Partial<Kalem>) => {
      const check = await validateLibraryKalemName(kalem.kalem_adi, 0)
      if (!check.valid) {
        throw new Error(check.error)
      }
      const res = await getProcurementClient().addMalzeme(kalem)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kalemler'] })
    }
  })

  const updateKalemMutation = useMutation({
    mutationFn: async (kalem: Partial<Kalem> & { id: number }) => {
      const res = await getProcurementClient().updateMalzeme(kalem)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kalemler'] })
    }
  })

  const deleteKalemMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await getProcurementClient().deleteMalzeme(id)
      if (!res.success) throw new Error(res.error.message)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kalemler'] })
      queryClient.invalidateQueries({ queryKey: ['kalem-dosya-links'] })
    }
  })

  return {
    kalemList,
    linkedDossierRows,
    isLoading,
    addKalem: addKalemMutation.mutateAsync,
    updateKalem: updateKalemMutation.mutateAsync,
    deleteKalem: deleteKalemMutation.mutateAsync
  }
}
