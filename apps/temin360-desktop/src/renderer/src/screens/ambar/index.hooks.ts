import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

export interface Ambar {
  id: number
  ambar_adi: string
  aciklama: string
  adres: string
  semt: string
  posta_kodu: string
  sehir: string
  telefon: string
  faks: string
  web_adresi: string
  email: string
  tasinir_kodu: string
  tasinir_adi: string
  aktif_mi: number
  created_at: string
}

export type AmbarInput = Omit<Ambar, 'id' | 'aktif_mi' | 'created_at'>

export interface AmbarStok {
  id: number
  ambar_id: number
  ambar_adi?: string
  tasinir_kodu?: string
  kalem_adi: string
  olcu_birimi?: string
  toplam_miktar: number
  birim_fiyat?: number
  toplam_tutar?: number
  son_guncelleme?: string
}

export interface AmbarHareket {
  id: number
  ambar_id: number
  ambar_adi?: string
  stok_id?: number
  temin_dosya_id?: number
  dosya_no?: string
  dosya_adi?: string
  hareket_turu: 'giris' | 'cikis' | 'zimmet' | 'iade' | 'hasar'
  tasinir_kodu?: string
  kalem_adi: string
  miktar: number
  olcu_birimi?: string
  birim_fiyat?: number
  toplam_tutar?: number
  belge_turu?: string
  belge_no?: string
  kisi_veya_birim?: string
  raf_lokasyon?: string
  lot_no?: string
  son_kullanma_tarihi?: string
  aciklama?: string
  islem_tarihi?: string
}

export interface TifKayit {
  id: number
  temin_dosya_id: number
  dosya_no?: string
  dosya_adi?: string
  ambar_id: number
  ambar_adi?: string
  fis_no?: string
  fis_tarihi?: string
  fis_turu: 'giris' | 'cikis'
  aciklama?: string
  olusturan_personel_id?: number
  durum: 'taslak' | 'onaylandi' | 'iptal'
  created_at?: string
  kalem_sayisi?: number
  toplam_tutar?: number
  kalemler?: TifKalem[]
}

export interface TifKalem {
  id?: number
  tif_id?: number
  temin_kalem_id?: number
  kalem_adi: string
  miktar: number
  olcu_birimi?: string
  birim_fiyat?: number
  tasinir_kodu?: string
}

export interface CreateTifInput {
  temin_dosya_id: number
  ambar_id: number
  fis_no: string
  fis_tarihi: string
  fis_turu: 'giris' | 'cikis'
  aciklama?: string
  kisi_veya_birim?: string
  raf_lokasyon?: string
  lot_no?: string
  son_kullanma_tarihi?: string
  durum?: 'taslak' | 'onaylandi'
  kalemler: Array<{
    temin_kalem_id?: number
    kalem_adi: string
    miktar: number
    olcu_birimi?: string
    birim_fiyat?: number
    tasinir_kodu?: string
  }>
}

export interface CreateHareketInput {
  ambar_id: number
  stok_id?: number
  temin_dosya_id?: number
  hareket_turu: 'giris' | 'cikis' | 'zimmet' | 'iade' | 'hasar'
  tasinir_kodu?: string
  kalem_adi: string
  miktar: number
  olcu_birimi?: string
  birim_fiyat?: number
  belge_turu?: string
  belge_no?: string
  kisi_veya_birim?: string
  raf_lokasyon?: string
  lot_no?: string
  son_kullanma_tarihi?: string
  aciklama?: string
}

type IpcResponse<T> = { success: true; data: T } | { success: false; error: string }

const invokeAmbar = async <T>(channel: string, ...args: unknown[]): Promise<T> => {
  const res = (await window.electron.ipcRenderer.invoke(channel, ...args)) as IpcResponse<T>
  if (!res?.success) {
    throw new Error((res as { error?: string })?.error || 'Ambar işlemi başarısız oldu.')
  }
  return res.data
}

const fetchAmbarlar = async (): Promise<Ambar[]> => {
  return (await invokeAmbar<Ambar[]>('ambar:list')) || []
}

const fetchAmbarStoklar = async (ambarId?: number): Promise<AmbarStok[]> => {
  return (await invokeAmbar<AmbarStok[]>('ambar:stok:list', ambarId)) || []
}

const fetchAmbarHareketler = async (ambarId?: number): Promise<AmbarHareket[]> => {
  return (await invokeAmbar<AmbarHareket[]>('ambar:hareket:list', ambarId)) || []
}

const fetchTifListesi = async (teminDosyaId?: number): Promise<TifKayit[]> => {
  return (await invokeAmbar<TifKayit[]>('ambar:tif:list', teminDosyaId)) || []
}

export function useAmbarHooks(selectedAmbarId?: number, selectedDosyaId?: number) {
  const queryClient = useQueryClient()

  const { data: ambarlar = [], isLoading: isLoadingAmbarlar } = useQuery({
    queryKey: ['ambarlar'],
    queryFn: fetchAmbarlar
  })

  const { data: stoklar = [], isLoading: isLoadingStoklar } = useQuery({
    queryKey: ['ambar_stoklar', selectedAmbarId],
    queryFn: () => fetchAmbarStoklar(selectedAmbarId)
  })

  const { data: hareketler = [], isLoading: isLoadingHareketler } = useQuery({
    queryKey: ['ambar_hareketler', selectedAmbarId],
    queryFn: () => fetchAmbarHareketler(selectedAmbarId)
  })

  const { data: tifler = [], isLoading: isLoadingTifler } = useQuery({
    queryKey: ['tif_listesi', selectedDosyaId],
    queryFn: () => fetchTifListesi(selectedDosyaId)
  })

  const invalidateAllAmbar = () => {
    queryClient.invalidateQueries({ queryKey: ['ambarlar'] })
    queryClient.invalidateQueries({ queryKey: ['ambar_stoklar'] })
    queryClient.invalidateQueries({ queryKey: ['ambar_hareketler'] })
    queryClient.invalidateQueries({ queryKey: ['tif_listesi'] })
  }

  const addAmbarMutation = useMutation({
    mutationFn: async (ambar: AmbarInput) => {
      const data = await invokeAmbar<{ lastInsertRowid: number | null }>('ambar:create', ambar)
      return { success: true, lastInsertRowid: data.lastInsertRowid }
    },
    onSuccess: invalidateAllAmbar
  })

  const updateAmbarMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: AmbarInput }) => {
      await invokeAmbar<{ updated: boolean }>('ambar:update', { id, data })
      return { success: true }
    },
    onSuccess: invalidateAllAmbar
  })

  const deleteAmbarMutation = useMutation({
    mutationFn: async (id: number) => {
      await invokeAmbar<{ deleted: boolean }>('ambar:delete', id)
      return { success: true }
    },
    onSuccess: invalidateAllAmbar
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
    onSuccess: invalidateAllAmbar
  })

  // Temin Dosyasından TİF & Ambar Girişi Oluşturma
  const createTifFromDosyaMutation = useMutation({
    mutationFn: async (input: CreateTifInput) => {
      const data = await invokeAmbar<{ tifId: number | null }>('ambar:tif:create', input)
      return { success: true, tifId: data.tifId }
    },
    onSuccess: invalidateAllAmbar
  })

  // TIF Silme
  const deleteTifMutation = useMutation({
    mutationFn: async (tifId: number) => {
      await invokeAmbar<{ deleted: boolean }>('ambar:tif:delete', tifId)
      return { success: true }
    },
    onSuccess: invalidateAllAmbar
  })

  // TIF Durum Değiştirme
  const updateTifDurumMutation = useMutation({
    mutationFn: async ({ id, durum }: { id: number; durum: 'taslak' | 'onaylandi' | 'iptal' }) => {
      await invokeAmbar<{ updated: boolean }>('ambar:tif:update-durum', { id, durum })
      return { success: true }
    },
    onSuccess: invalidateAllAmbar
  })

  return {
    ambarlar,
    isLoadingAmbarlar,
    stoklar,
    isLoadingStoklar,
    hareketler,
    isLoadingHareketler,
    tifler,
    isLoadingTifler,
    addAmbar: addAmbarMutation.mutateAsync,
    updateAmbar: updateAmbarMutation.mutateAsync,
    deleteAmbar: deleteAmbarMutation.mutateAsync,
    addHareket: addHareketMutation.mutateAsync,
    createTifFromDosya: createTifFromDosyaMutation.mutateAsync,
    deleteTif: deleteTifMutation.mutateAsync,
    updateTifDurum: updateTifDurumMutation.mutateAsync
  }
}
