import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { ButceKodDto, ButceKodInputDto } from '@temin360/direct-procurement-core'
import { getProcurementClient } from '../../services/procurement/procurementClient'

export type ButceKod = ButceKodDto

// Helper: 4 Düzey Parse Fonksiyonu
export function parseButceKod(kod: string): {
  duzey_1: string | null
  duzey_2: string | null
  duzey_3: string | null
  duzey_4: string | null
  duzey: number
} {
  const clean = kod.trim()
  if (!clean) {
    return { duzey_1: null, duzey_2: null, duzey_3: null, duzey_4: null, duzey: 1 }
  }

  const parts = clean.split('.').filter(Boolean)

  if (parts.length >= 4) {
    return {
      duzey_1: parts[0],
      duzey_2: `${parts[0]}.${parts[1]}`,
      duzey_3: `${parts[0]}.${parts[1]}.${parts[2]}`,
      duzey_4: `${parts[0]}.${parts[1]}.${parts[2]}.${parts[3]}`,
      duzey: 4
    }
  }
  if (parts.length === 3) {
    return {
      duzey_1: parts[0],
      duzey_2: `${parts[0]}.${parts[1]}`,
      duzey_3: `${parts[0]}.${parts[1]}.${parts[2]}`,
      duzey_4: null,
      duzey: 3
    }
  }
  if (parts.length === 2) {
    return {
      duzey_1: parts[0],
      duzey_2: `${parts[0]}.${parts[1]}`,
      duzey_3: null,
      duzey_4: null,
      duzey: 2
    }
  }
  return {
    duzey_1: parts[0] || clean,
    duzey_2: null,
    duzey_3: null,
    duzey_4: null,
    duzey: 1
  }
}

function unwrapIpcError(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message
    if (typeof msg === 'string' && msg.trim()) return msg
  }
  if (typeof error === 'string' && error.trim()) return error
  return fallback
}

const fetchButceKodlar = async (): Promise<ButceKod[]> => {
  const client = getProcurementClient()
  const res = await client.listButceKodlar()
  if (!res.success) {
    throw new Error(unwrapIpcError(res.error, 'Bütçe kodları yüklenemedi.'))
  }
  return res.data ?? []
}

export function useButceKodHooks() {
  const queryClient = useQueryClient()

  const { data: butceKodList = [], isLoading } = useQuery({
    queryKey: ['butce_kodlar'],
    queryFn: fetchButceKodlar
  })

  // Add Mutation
  const addButceKodMutation = useMutation({
    mutationFn: async (kayit: Omit<ButceKod, 'id'>) => {
      const parsed = parseButceKod(kayit.kod)
      const payload: ButceKodInputDto = {
        kod: kayit.kod.trim(),
        duzey_1: kayit.duzey_1 || parsed.duzey_1,
        duzey_2: kayit.duzey_2 || parsed.duzey_2,
        duzey_3: kayit.duzey_3 || parsed.duzey_3,
        duzey_4: kayit.duzey_4 || parsed.duzey_4,
        duzey: kayit.duzey || parsed.duzey,
        hesap_kodu: kayit.hesap_kodu || kayit.kod.trim(),
        hesap_adi: kayit.hesap_adi.trim(),
        butce_turu: kayit.butce_turu || 'Mal Alımı',
        aciklama: kayit.aciklama || '',
        aktif_mi: kayit.aktif_mi ?? 1
      }
      const res = await getProcurementClient().createButceKod(payload)
      if (!res.success) {
        throw new Error(unwrapIpcError(res.error, 'Bütçe kodu eklenemedi.'))
      }
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['butce_kodlar'] })
    }
  })

  // Update Mutation
  const updateButceKodMutation = useMutation({
    mutationFn: async (kayit: ButceKod) => {
      const parsed = parseButceKod(kayit.kod)
      const res = await getProcurementClient().updateButceKod({
        id: kayit.id,
        kod: kayit.kod.trim(),
        duzey_1: kayit.duzey_1 || parsed.duzey_1,
        duzey_2: kayit.duzey_2 || parsed.duzey_2,
        duzey_3: kayit.duzey_3 || parsed.duzey_3,
        duzey_4: kayit.duzey_4 || parsed.duzey_4,
        duzey: kayit.duzey || parsed.duzey,
        hesap_kodu: kayit.hesap_kodu || kayit.kod.trim(),
        hesap_adi: kayit.hesap_adi.trim(),
        butce_turu: kayit.butce_turu || 'Mal Alımı',
        aciklama: kayit.aciklama || '',
        aktif_mi: kayit.aktif_mi ?? 1
      })
      if (!res.success) {
        throw new Error(unwrapIpcError(res.error, 'Bütçe kodu güncellenemedi.'))
      }
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['butce_kodlar'] })
    }
  })

  // Delete Mutation
  const deleteButceKodMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await getProcurementClient().deleteButceKod(id)
      if (!res.success) {
        throw new Error(unwrapIpcError(res.error, 'Bütçe kodu silinemedi.'))
      }
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['butce_kodlar'] })
    }
  })

  return {
    butceKodList,
    isLoading,
    addButceKod: addButceKodMutation.mutateAsync,
    updateButceKod: updateButceKodMutation.mutateAsync,
    deleteButceKod: deleteButceKodMutation.mutateAsync
  }
}
