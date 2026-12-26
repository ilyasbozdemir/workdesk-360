import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { emitAppEvent } from '../../utils/appEvents'

export interface Birim {
  id: number
  birim_adi: string
  antet_ek_satir: string
  ihtiyac_yeri_eki: string
  sunum_makami: string
  e_butce: string
  say2000i: string
  dtvt_kodu?: string
  detsis_kodu?: string
  muhasebe_kodu?: string
  muhasebe_adi?: string
  harcama_kodu?: string
  harcama_adi?: string
  ayrintili_bilgi_personel: string
  ilgili_personel_id: number | null
  aktif_mi: number
  created_at: string
  personel_sayisi?: number
}

export type BirimInput = Omit<Birim, 'id' | 'aktif_mi' | 'created_at' | 'personel_sayisi'>

const fetchBirimler = async (): Promise<Birim[]> => {
  const res = await window.electron.ipcRenderer.invoke(
    'db:query',
    `SELECT b.*,
      (SELECT COUNT(*) FROM TANIM_Personel p
       WHERE COALESCE(p.aktif_mi, 1) = 1
         AND (p.birim_id = b.id OR (p.birim_id IS NULL AND p.birim = b.birim_adi))
      ) as personel_sayisi
     FROM TANIM_Birim b
     ORDER BY birim_adi ASC`
  )
  if (!res.success) throw new Error(res.error)
  return res.data
}

export interface BirimPersonelItem {
  id: number
  ad_soyad: string
  unvan: string | null
  gorev: string | null
  birim: string | null
  birim_id: number | null
  sicil_no: string | null
  telefon: string | null
  eposta: string | null
  aktif_mi: number
}

export interface AddPersonelToBirimInput {
  birimId: number
  birimAdi: string
  ad_soyad: string
  unvan?: string
  gorev?: string
  sicil_no?: string
  telefon?: string
  eposta?: string
  setAsIlgiliPersonel?: boolean
}

const fetchPersonelList = async (): Promise<BirimPersonelItem[]> => {
  const res = await window.electron.ipcRenderer.invoke(
    'db:query',
    `SELECT id, ad_soyad, unvan, gorev, birim, birim_id, sicil_no, telefon, eposta, aktif_mi
     FROM TANIM_Personel
     WHERE COALESCE(aktif_mi, 1) = 1
     ORDER BY ad_soyad ASC`
  )
  if (!res.success) throw new Error(res.error)
  return res.data || []
}

const EMPTY_PERSONEL_LIST: BirimPersonelItem[] = []

export function usePersonelList() {
  const { data: personeller = EMPTY_PERSONEL_LIST, isLoading } = useQuery({
    queryKey: ['personeller_list'],
    queryFn: fetchPersonelList
  })
  return { personeller, isLoading }
}

export function useBirimPersonelMutations() {
  const queryClient = useQueryClient()

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['birimler'] })
    queryClient.invalidateQueries({ queryKey: ['personel'] })
    queryClient.invalidateQueries({ queryKey: ['personeller'] })
    queryClient.invalidateQueries({ queryKey: ['personeller_list'] })
    queryClient.invalidateQueries({ queryKey: ['personel_unvan_gecmisi'] })
    emitAppEvent('commissions:changed')
    emitAppEvent('settings:changed', { entityType: 'institution' })
  }

  const addPersonelToBirimMutation = useMutation({
    mutationFn: async (input: AddPersonelToBirimInput) => {
      const adSoyad = input.ad_soyad.trim()
      if (!adSoyad) throw new Error('Personel adı soyadı zorunludur.')

      const res = await window.electron.ipcRenderer.invoke(
        'db:run',
        `INSERT INTO TANIM_Personel
          (ad_soyad, unvan, gorev, birim, birim_id, sicil_no, telefon, eposta, aktif_mi)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          adSoyad,
          input.unvan?.trim() || null,
          input.gorev?.trim() || null,
          input.birimAdi,
          input.birimId,
          input.sicil_no?.trim() || null,
          input.telefon?.trim() || null,
          input.eposta?.trim() || null
        ]
      )
      if (!res.success) throw new Error(res.error || 'Personel eklenemedi')

      const newPersonelId = Number(res.lastInsertRowid)

      if (input.unvan?.trim() && newPersonelId > 0) {
        await window.electron.ipcRenderer.invoke(
          'db:run',
          `INSERT INTO TANIM_PersonelUnvanGecmisi
            (personel_id, unvan, gorev, birim, baslangic_tarihi, aktif_mi, aciklama)
           VALUES (?, ?, ?, ?, ?, 1, 'Birim Yönetimi Üzerinden İlk Kayıt')`,
          [
            newPersonelId,
            input.unvan.trim(),
            input.gorev?.trim() || null,
            input.birimAdi,
            new Date().toISOString().split('T')[0]
          ]
        )
      }

      if (input.setAsIlgiliPersonel && newPersonelId > 0) {
        await window.electron.ipcRenderer.invoke(
          'db:run',
          'UPDATE TANIM_Birim SET ilgili_personel_id = ?, ayrintili_bilgi_personel = ? WHERE id = ?',
          [newPersonelId, adSoyad, input.birimId]
        )
      }

      return { id: newPersonelId }
    },
    onSuccess: invalidateAll
  })

  const assignPersonelToBirimMutation = useMutation({
    mutationFn: async ({
      personelIds,
      birimId,
      birimAdi
    }: {
      personelIds: number[]
      birimId: number
      birimAdi: string
    }) => {
      if (personelIds.length === 0) return
      const statements = personelIds.map((pid) => ({
        sql: 'UPDATE TANIM_Personel SET birim_id = ?, birim = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        params: [birimId, birimAdi, pid]
      }))
      const res = await window.electron.ipcRenderer.invoke('db:transaction', statements)
      if (!res.success) throw new Error(res.error || 'Personel birime bağlanamadı')
      return res
    },
    onSuccess: invalidateAll
  })

  const removePersonelFromBirimMutation = useMutation({
    mutationFn: async ({ personelId, birimId }: { personelId: number; birimId: number }) => {
      const statements = [
        {
          sql: 'UPDATE TANIM_Personel SET birim_id = NULL, birim = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          params: [personelId]
        },
        {
          sql: 'UPDATE TANIM_Birim SET ilgili_personel_id = NULL WHERE id = ? AND ilgili_personel_id = ?',
          params: [birimId, personelId]
        }
      ]
      const res = await window.electron.ipcRenderer.invoke('db:transaction', statements)
      if (!res.success) throw new Error(res.error || 'Personel birimden çıkarılamadı')
      return res
    },
    onSuccess: invalidateAll
  })

  return {
    addPersonelToBirim: addPersonelToBirimMutation.mutateAsync,
    assignPersonelToBirim: assignPersonelToBirimMutation.mutateAsync,
    removePersonelFromBirim: removePersonelFromBirimMutation.mutateAsync,
    isSavingPersonel:
      addPersonelToBirimMutation.isPending ||
      assignPersonelToBirimMutation.isPending ||
      removePersonelFromBirimMutation.isPending
  }
}

const fetchKurumsalKodlar = async (): Promise<{ kod: string; aciklama: string }[]> => {
  const res = await window.electron.ipcRenderer.invoke(
    'db:query',
    "SELECT kod, aciklama FROM TANIM_KodSozlugu WHERE tur = 'kurumsal' AND aktif_mi = 1 ORDER BY aciklama ASC"
  )
  if (!res.success) throw new Error(res.error)
  return res.data
}

const EMPTY_KURUMSAL_KODLAR: { kod: string; aciklama: string }[] = []

export function useKurumsalKodlar() {
  const { data: kurumsalKodlar = EMPTY_KURUMSAL_KODLAR, isLoading } = useQuery({
    queryKey: ['kurumsal_kodlar'],
    queryFn: fetchKurumsalKodlar
  })
  return { kurumsalKodlar, isLoading }
}

const EMPTY_BIRIMLER: Birim[] = []

export function useBirimlerHooks() {
  const queryClient = useQueryClient()

  const { data: birimler = EMPTY_BIRIMLER, isLoading: isLoadingBirimler } = useQuery({
    queryKey: ['birimler'],
    queryFn: fetchBirimler
  })

  const addBirimMutation = useMutation({
    mutationFn: async (birim: BirimInput) => {
      const nameVal = birim.birim_adi || ''
      const cols = [
        'ad',
        'birim_adi',
        'antet_ek_satir',
        'ihtiyac_yeri_eki',
        'sunum_makami',
        'e_butce',
        'say2000i',
        'dtvt_kodu',
        'detsis_kodu',
        'muhasebe_kodu',
        'muhasebe_adi',
        'harcama_kodu',
        'harcama_adi',
        'ayrintili_bilgi_personel',
        'ilgili_personel_id'
      ]
      const placeholders = cols.map(() => '?').join(', ')
      const values = cols.map((col) => {
        if (col === 'ad') return nameVal
        return (birim as any)[col] ?? null
      })
      const res = await window.electron.ipcRenderer.invoke(
        'db:run',
        `INSERT INTO TANIM_Birim (${cols.join(', ')}, aktif_mi) VALUES (${placeholders}, 1)`,
        values
      )
      if (!res.success) throw new Error(res.error)
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['birimler'] })
      emitAppEvent('settings:changed', { entityType: 'institution' })
    }
  })

  const updateBirimMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<BirimInput> }) => {
      const updateData = { ...data }
      let oldBirimAdi: string | null = null
      if (updateData.birim_adi !== undefined) {
        ;(updateData as any).ad = updateData.birim_adi
        const prevRes = await window.electron.ipcRenderer.invoke(
          'db:query',
          'SELECT birim_adi, ad FROM TANIM_Birim WHERE id = ?',
          [id]
        )
        oldBirimAdi = prevRes?.data?.[0]?.birim_adi || prevRes?.data?.[0]?.ad || null
      }
      const entries = Object.entries(updateData).filter(([, v]) => v !== undefined)
      if (entries.length === 0) return
      const setClause = entries.map(([k]) => `${k} = ?`).join(', ')
      const values = [...entries.map(([, v]) => v), id]
      const res = await window.electron.ipcRenderer.invoke(
        'db:run',
        `UPDATE TANIM_Birim SET ${setClause} WHERE id = ?`,
        values
      )
      if (!res.success) throw new Error(res.error)

      // Çift yönlü tutarlılık: Birim adı değiştiyse bağlı personellerin birim adını ve birim_id'sini senkronize et
      if (updateData.birim_adi && updateData.birim_adi !== oldBirimAdi) {
        await window.electron.ipcRenderer.invoke(
          'db:run',
          `UPDATE TANIM_Personel
           SET birim = ?, birim_id = ?, updated_at = CURRENT_TIMESTAMP
           WHERE birim_id = ? OR (birim_id IS NULL AND birim = ?)`,
          [updateData.birim_adi, id, id, oldBirimAdi || updateData.birim_adi]
        )
      }
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['birimler'] })
      queryClient.invalidateQueries({ queryKey: ['personel'] })
      queryClient.invalidateQueries({ queryKey: ['personeller_list'] })
      emitAppEvent('settings:changed', { entityType: 'institution' })
    }
  })

  const deleteBirimMutation = useMutation({
    mutationFn: async (id: number) => {
      try {
        const getRes = await window.electron.ipcRenderer.invoke(
          'db:query',
          'SELECT id, birim_adi, ad FROM TANIM_Birim WHERE id = ?',
          [id]
        )
        if (getRes?.data && getRes.data.length > 0) {
          const birimRow = getRes.data[0]
          const birimAdi = birimRow.birim_adi || birimRow.ad
          // Birime bağlı personellerin birim ve birim_id alanlarını güvenle temizle
          await window.electron.ipcRenderer.invoke(
            'db:run',
            'UPDATE TANIM_Personel SET birim = NULL, birim_id = NULL WHERE birim_id = ? OR birim = ? OR birim = ?',
            [id, birimAdi || '', birimRow.ad || birimAdi || '']
          )
          // Birime bağlı temin dosyalarının birim_id alanını güvenle boşa çıkar
          await window.electron.ipcRenderer.invoke(
            'db:run',
            'UPDATE DATA_TeminDosyasi SET birim_id = NULL WHERE birim_id = ?',
            [id]
          )
        }
      } catch (cleanupErr) {
        console.warn('Silme öncesi bağlı kayıtları temizleme uyarısı:', cleanupErr)
      }

      const res = await window.electron.ipcRenderer.invoke(
        'db:run',
        'DELETE FROM TANIM_Birim WHERE id = ?',
        [id]
      )
      if (!res.success) throw new Error(res.error || 'Birim silinemedi')
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['birimler'] })
      queryClient.invalidateQueries({ queryKey: ['personeller_list'] })
      queryClient.invalidateQueries({ queryKey: ['personeller'] })
      emitAppEvent('settings:changed', { entityType: 'institution' })
    }
  })

  return {
    birimler,
    isLoadingBirimler,
    addBirim: addBirimMutation.mutateAsync,
    updateBirim: updateBirimMutation.mutateAsync,
    deleteBirim: deleteBirimMutation.mutateAsync
  }
}
