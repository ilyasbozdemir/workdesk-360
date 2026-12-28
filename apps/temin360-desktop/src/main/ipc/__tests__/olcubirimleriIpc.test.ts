import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerOlcuBirimleriIpc } from '../measurementUnits.ipc'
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

  registerOlcuBirimleriIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('olcubirimleri.ipc', () => {
  it('blocks deletion when unit is used by kalem records', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ ad: 'Adet' }])
      .mockResolvedValueOnce([{ count: 3 }])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_DELETE, { id: 1 })
    expect(res.success).toBe(false)
    expect(res.error.message).toContain('3 adet malzemede kullanıldığı için silinemez')
    expect(sqlExecutor.transaction).not.toHaveBeenCalled()
  })

  it('lists and saves units and conversions', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 1, ad: 'Adet', aktif_mi: 1 }])
      .mockResolvedValueOnce([{ id: 1, kaynak_birim_id: 1, hedef_birim_id: 2, aktif_mi: 1 }])

    expect((await invoke(IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_LIST)).data).toHaveLength(1)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.OLCUBIRIMI_SAVE, { ad: 'Kutu' })).success).toBe(true)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_LIST)).data).toHaveLength(1)
    expect(
      (
        await invoke(IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_SAVE, {
          kaynak_birim_id: 1,
          hedef_birim_id: 2,
          donusum_faktoru: 10
        })
      ).success
    ).toBe(true)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.BIRIM_DONUSUM_DELETE, { id: 1 })).success).toBe(true)
    expect(sqlExecutor.transaction).toHaveBeenCalledTimes(3)
  })
})
