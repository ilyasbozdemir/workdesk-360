import type { QueryClient } from '@tanstack/react-query'
import {
  createInventoryIpcClient,
  type InventoryIpcClient,
  type InventoryIpcResult
} from '@temin360/inventory-core'
import type { Ambar, AmbarHareket, AmbarStok, TifKayit } from '../types/ambar.types'

export type AmbarIpcResponse<T> = InventoryIpcResult<T>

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

export const getInventoryIpcClient = (): InventoryIpcClient =>
  createInventoryIpcClient(window.electron.ipcRenderer)

export const fetchAmbarlar = (): Promise<Ambar[]> => getInventoryIpcClient().listAmbarlar()

export const fetchAmbarStoklar = (ambarId?: number): Promise<AmbarStok[]> =>
  getInventoryIpcClient().listStoklar(ambarId)

export const fetchAmbarHareketler = (ambarId?: number): Promise<AmbarHareket[]> =>
  getInventoryIpcClient().listHareketler(ambarId)

export const fetchTifListesi = (teminDosyaId?: number): Promise<TifKayit[]> =>
  getInventoryIpcClient().listTifler(teminDosyaId)
