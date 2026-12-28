import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerOkasKodIpc } from '../okasCode.ipc'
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

  registerOkasKodIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('okaskod.ipc', () => {
  it('lists, adds and deletes okas codes', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query.mockResolvedValueOnce([
      { id: 1, kod: '30192700', bolum: '30', grup: '301', sinif: '3019', aciklama: 'A4 Kağıt' }
    ])

    const listRes = await invoke(IPC_PROCUREMENT_CHANNELS.OKASKOD_LIST)
    expect(listRes.success).toBe(true)
    expect(listRes.data).toHaveLength(1)

    expect(
      (
        await invoke(IPC_PROCUREMENT_CHANNELS.OKASKOD_ADD, {
          kod: '30192701',
          bolum: '30',
          grup: '301',
          sinif: '3019',
          aciklama: 'Kalem'
        })
      ).success
    ).toBe(true)

    expect((await invoke(IPC_PROCUREMENT_CHANNELS.OKASKOD_DELETE, { id: 1 })).success).toBe(true)
    expect(sqlExecutor.transaction).toHaveBeenCalledTimes(2)
  })
})
