import type { QueryClient } from '@tanstack/react-query'
import type { Ambar, AmbarHareket, AmbarStok, TifKayit } from '../types/ambar.types'

export type AmbarIpcResponse<T> = { success: true; data: T } | { success: false; error: string }

export const AMBAR_QUERY_KEYS = {
  ambarlar: ['ambarlar'] as const,
  stoklar: ['ambar_stoklar'] as const,
  hareketler: ['ambar_hareketler'] as const,
  tifler: ['tif_listesi'] as const
}

export const invalidateAllAmbarQueries = (queryClient: QueryClient): void => {
  queryClient.invalidateQueries({ queryKey: AMBAR_QUERY_KEYS.ambarlar })
  queryClient.invalidateQueries({ queryKey: AMBAR_QUERY_KEYS.stoklar })
  queryClient.invalidateQueries({ queryKey: AMBAR_QUERY_KEYS.hareketler })
  queryClient.invalidateQueries({ queryKey: AMBAR_QUERY_KEYS.tifler })
}

export const invokeAmbar = async <T>(channel: string, ...args: unknown[]): Promise<T> => {
  const res = (await window.electron.ipcRenderer.invoke(channel, ...args)) as AmbarIpcResponse<T>
  if (!res?.success) {
    throw new Error((res as { error?: string })?.error || 'Ambar işlemi başarısız oldu.')
  }
  return res.data
}

export const fetchAmbarlar = async (): Promise<Ambar[]> => {
  return (await invokeAmbar<Ambar[]>('ambar:list')) || []
}

export const fetchAmbarStoklar = async (ambarId?: number): Promise<AmbarStok[]> => {
  return (await invokeAmbar<AmbarStok[]>('ambar:stok:list', ambarId)) || []
}

export const fetchAmbarHareketler = async (ambarId?: number): Promise<AmbarHareket[]> => {
  return (await invokeAmbar<AmbarHareket[]>('ambar:hareket:list', ambarId)) || []
}

export const fetchTifListesi = async (teminDosyaId?: number): Promise<TifKayit[]> => {
  return (await invokeAmbar<TifKayit[]>('ambar:tif:list', teminDosyaId)) || []
}
