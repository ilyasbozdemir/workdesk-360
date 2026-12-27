import type {
  AmbarInput,
  CreateHareketInput,
  CreateTifInput,
  InventoryIpcResult,
  UpdateAmbarPayload,
  UpdateTifDurumPayload
} from '../application/dto/ambar.dto'
import type { InventoryIpcMainLike } from '../application/ports/InventorySqlExecutor'
import type { InventoryService } from '../application/services/InventoryService'
import { IPC_INVENTORY_CHANNELS } from './channels'

export interface RegisterInventoryIpcOptions {
  onBeforeHandle?: (event: unknown, channel: string) => void
}

export function registerInventoryIpcHandlers(
  ipc: InventoryIpcMainLike,
  service: InventoryService,
  options?: RegisterInventoryIpcOptions
): void {
  const register = <T>(channel: string, handler: (...args: unknown[]) => Promise<T>): void => {
    ipc.handle(channel, async (event, ...args: unknown[]): Promise<InventoryIpcResult<T>> => {
      options?.onBeforeHandle?.(event, channel)
      try {
        const data = await handler(...args)
        return { success: true, data }
      } catch (err: unknown) {
        return {
          success: false,
          error: err instanceof Error ? err.message : String(err)
        }
      }
    })
  }

  register(IPC_INVENTORY_CHANNELS.LIST, () => service.listAmbarlar())
  register(IPC_INVENTORY_CHANNELS.CREATE, (input) =>
    service.createAmbar(input as Partial<AmbarInput>)
  )
  register(IPC_INVENTORY_CHANNELS.UPDATE, (payload) => {
    const p = (payload ?? {}) as Partial<UpdateAmbarPayload>
    return service.updateAmbar(p.id, p.data ?? {})
  })
  register(IPC_INVENTORY_CHANNELS.DELETE, (id) => service.deleteAmbar(id))

  register(IPC_INVENTORY_CHANNELS.LIST_STOK, (ambarId) => service.listStoklar(ambarId))
  register(IPC_INVENTORY_CHANNELS.LIST_HAREKET, (ambarId) => service.listHareketler(ambarId))
  register(IPC_INVENTORY_CHANNELS.CREATE_HAREKET, (input) =>
    service.createHareket(input as CreateHareketInput)
  )

  register(IPC_INVENTORY_CHANNELS.LIST_TIF, (teminDosyaId) => service.listTifler(teminDosyaId))
  register(IPC_INVENTORY_CHANNELS.CREATE_TIF, (input) =>
    service.createTif(input as CreateTifInput)
  )
  register(IPC_INVENTORY_CHANNELS.DELETE_TIF, (tifId) => service.deleteTif(tifId))
  register(IPC_INVENTORY_CHANNELS.UPDATE_TIF_DURUM, (payload) => {
    const p = (payload ?? {}) as Partial<UpdateTifDurumPayload>
    return service.updateTifDurum(p.id, p.durum)
  })
}
