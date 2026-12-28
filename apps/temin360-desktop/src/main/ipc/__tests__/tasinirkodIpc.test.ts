import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerTasinirKodIpc } from '../movableCode.ipc'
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

  registerTasinirKodIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('tasinirkod.ipc', () => {
  it('lists, adds and deletes tasinir codes', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query.mockResolvedValueOnce([{ id: 1, tam_kod: '150.01', aciklama: 'Kırtasiye' }])

    expect((await invoke(IPC_PROCUREMENT_CHANNELS.TASINIRKOD_LIST)).data).toHaveLength(1)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.TASINIRKOD_ADD, { hesap_kodu: '150', tam_kod: '150.02', aciklama: 'Kağıt' })).success).toBe(true)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.TASINIRKOD_DELETE, { id: 1 })).success).toBe(true)
    expect(sqlExecutor.transaction).toHaveBeenCalledTimes(2)
  })
})
