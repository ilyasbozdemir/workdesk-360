import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerSablonlarIpc } from '../templatesCatalog.ipc'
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

  registerSablonlarIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('sablonlar.ipc', () => {
  it('lists templates and validates table names for PRAGMA', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 1, ad: 'Onay' }])
      .mockResolvedValueOnce([{ name: 'TANIM_Kurum' }])
      .mockResolvedValueOnce([{ name: 'id' }])

    expect((await invoke(IPC_PROCUREMENT_CHANNELS.SABLON_LIST)).data).toHaveLength(1)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.SABLON_LIST_DB_TABLES)).data).toEqual(['TANIM_Kurum'])
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.SABLON_LIST_DB_COLUMNS, { tableName: 'TANIM_Kurum' })).data).toEqual(['id'])
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.SABLON_LIST_DB_COLUMNS, { tableName: 'bad;drop' })).data).toEqual([])
  })
})
