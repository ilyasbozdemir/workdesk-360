import type {
  AmbarInput,
  CreateHareketInput,
  CreateTifInput,
  InventoryIpcResult,
  UpdateAmbarPayload,
  UpdateTifDurumPayload
} from '../application/dto/ambar.dto'
import type { InventoryIpcRendererLike } from '../application/ports/InventorySqlExecutor'
import type { Ambar, AmbarHareket, AmbarStok, TifKayit } from '../domain/ambar'
import { IPC_INVENTORY_CHANNELS } from './channels'

export interface InventoryIpcClient {
  listAmbarlar(): Promise<Ambar[]>
  createAmbar(input: AmbarInput): Promise<{ lastInsertRowid: number | null }>
  updateAmbar(payload: UpdateAmbarPayload): Promise<{ updated: boolean }>
  deleteAmbar(id: number): Promise<{ deleted: boolean }>
  listStoklar(ambarId?: number): Promise<AmbarStok[]>
  listHareketler(ambarId?: number): Promise<AmbarHareket[]>
  createHareket(input: CreateHareketInput): Promise<{ lastInsertRowid: number | null }>
  listTifler(teminDosyaId?: number): Promise<TifKayit[]>
  createTif(input: CreateTifInput): Promise<{ tifId: number | null }>
  deleteTif(tifId: number): Promise<{ deleted: boolean }>
  updateTifDurum(payload: UpdateTifDurumPayload): Promise<{ updated: boolean }>
}

export function createInventoryIpcClient(renderer: InventoryIpcRendererLike): InventoryIpcClient {
  const invoke = async <T>(channel: string, ...args: unknown[]): Promise<T> => {
    const res = (await renderer.invoke(channel, ...args)) as InventoryIpcResult<T>
    if (!res?.success) {
      throw new Error((res as { error?: string })?.error || 'Ambar işlemi başarısız oldu.')
    }
    return res.data
  }

  return {
    listAmbarlar: async () => (await invoke<Ambar[]>(IPC_INVENTORY_CHANNELS.LIST)) || [],
    createAmbar: (input) =>
      invoke<{ lastInsertRowid: number | null }>(IPC_INVENTORY_CHANNELS.CREATE, input),
    updateAmbar: (payload) => invoke<{ updated: boolean }>(IPC_INVENTORY_CHANNELS.UPDATE, payload),
    deleteAmbar: (id) => invoke<{ deleted: boolean }>(IPC_INVENTORY_CHANNELS.DELETE, id),
    listStoklar: async (ambarId) =>
      (await invoke<AmbarStok[]>(IPC_INVENTORY_CHANNELS.LIST_STOK, ambarId)) || [],
    listHareketler: async (ambarId) =>
      (await invoke<AmbarHareket[]>(IPC_INVENTORY_CHANNELS.LIST_HAREKET, ambarId)) || [],
    createHareket: (input) =>
      invoke<{ lastInsertRowid: number | null }>(IPC_INVENTORY_CHANNELS.CREATE_HAREKET, input),
    listTifler: async (teminDosyaId) =>
      (await invoke<TifKayit[]>(IPC_INVENTORY_CHANNELS.LIST_TIF, teminDosyaId)) || [],
    createTif: (input) => invoke<{ tifId: number | null }>(IPC_INVENTORY_CHANNELS.CREATE_TIF, input),
    deleteTif: (tifId) => invoke<{ deleted: boolean }>(IPC_INVENTORY_CHANNELS.DELETE_TIF, tifId),
    updateTifDurum: (payload) =>
      invoke<{ updated: boolean }>(IPC_INVENTORY_CHANNELS.UPDATE_TIF_DURUM, payload)
  }
}

