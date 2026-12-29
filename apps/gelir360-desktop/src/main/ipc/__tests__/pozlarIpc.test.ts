import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerPozlarIpc } from '../constructionItems.ipc'
import type { MainSqlExecutor } from '../../infrastructure/MainSqlExecutor'

function createHarness() {
  const handlers = new Map<string, (event: unknown, params?: any) => Promise<any>>()
  const targetIpc: IpcMainLike = {
    handle(channel, listener) {
      handlers.set(channel, listener)
    }
  }

  const sqlExecutor = {
    query: vi.fn(),
    transaction: vi.fn().mockResolvedValue(undefined)
  } as unknown as MainSqlExecutor & {
    query: ReturnType<typeof vi.fn>
    transaction: ReturnType<typeof vi.fn>
  }

  const handleSafeMainQuery = async <T>(_event: unknown, _channel: string, fn: () => Promise<T>) => {
    try {
      const data = await fn()
      return { success: true, data }
    } catch (error) {
      return {
        success: false,
        error: { message: error instanceof Error ? error.message : String(error) }
      }
    }
  }

  registerPozlarIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('pozlar.ipc', () => {
  it('lists, adds, updates, deletes and bulk-adds pozlar', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query.mockResolvedValueOnce([{ id: 1, poz_no: '15.100.1001', kalem_adi: 'Kazı', birim: 'm³' }])

    expect((await invoke(IPC_PROCUREMENT_CHANNELS.POZ_LIST)).data).toHaveLength(1)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.POZ_ADD, { poz_no: '15.1', kalem_adi: 'Beton', birim: 'm³' })).success).toBe(true)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.POZ_UPDATE, { id: 1, data: { poz_no: '15.1', kalem_adi: 'Beton v2', birim: 'm³' } })).success).toBe(true)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.POZ_DELETE, { id: 1 })).success).toBe(true)
    const bulkRes = await invoke(IPC_PROCUREMENT_CHANNELS.POZ_BULK_ADD, {
      items: [
        { poz_no: '15.2', kalem_adi: 'Demir', birim: 'ton' },
        { poz_no: '', kalem_adi: '', birim: 'adet' }
      ]
    })
    expect(bulkRes).toEqual({ success: true, data: { successCount: 1, total: 2 } })
    expect(sqlExecutor.transaction).toHaveBeenCalledTimes(4)
  })
})
