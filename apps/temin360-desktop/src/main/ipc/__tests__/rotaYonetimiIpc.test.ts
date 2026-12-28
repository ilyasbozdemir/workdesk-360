import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerRotaYonetimiIpc } from '../routeManagement.ipc'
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

  registerRotaYonetimiIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('rotaYonetimi.ipc', () => {
  it('loads bootstrap data including dosya and commissions', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 1, ad_soyad: 'Ali' }])
      .mockResolvedValueOnce([{ id: 2, birim_adi: 'Destek' }])
      .mockResolvedValueOnce([{ id: 1, kurum_adi: 'Valilik' }])
      .mockResolvedValueOnce([{ id: 9, konu: 'Alım' }])
      .mockResolvedValueOnce([{ id: 100, resolved_ad_soyad: 'Ali' }])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.ROTA_GET_BOOTSTRAP_DATA, { dosyaId: 9 })
    expect(res.success).toBe(true)
    expect(res.data.dosya.id).toBe(9)
    expect(res.data.komisyonlar).toHaveLength(1)
  })
})
