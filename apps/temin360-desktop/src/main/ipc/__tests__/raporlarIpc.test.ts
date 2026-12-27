import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerRaporlarIpc } from '../raporlar.ipc'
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

  registerRaporlarIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('raporlar.ipc', () => {
  it('returns meta years and birimler', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ butce_yili: 2026 }])
      .mockResolvedValueOnce([{ id: 1, ad: 'Destek Hizmetleri' }])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.RAPORLAR_META)
    expect(res).toEqual({
      success: true,
      data: { years: ['2026'], birimler: [{ id: 1, ad: 'Destek Hizmetleri' }] }
    })
  })

  it('adds and deletes dokuman records', async () => {
    const { invoke, sqlExecutor } = createHarness()
    expect(
      (
        await invoke(IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_ADD, {
          dosyaId: 1,
          belgeAdi: 'Şartname.pdf',
          dosyaYolu: '/tmp/s.pdf',
          belgeTarihi: '2026-01-01'
        })
      ).success
    ).toBe(true)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.RAPORLAR_DOKUMAN_DELETE, { id: 1 })).success).toBe(true)
    expect(sqlExecutor.transaction).toHaveBeenCalledTimes(2)
  })
})
