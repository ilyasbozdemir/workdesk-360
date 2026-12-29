import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerTestEkranlariIpc } from '../snapshotBrowser.ipc'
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

  registerTestEkranlariIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('testEkranlari.ipc', () => {
  it('lists snapshots for a valid dosyaId', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query.mockResolvedValueOnce([{ id: 1, dosya_id: 5, sablon_kodu: 'onay' }])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.TEST_EKRANLARI_LIST_SNAPSHOTS, { dosyaId: 5 })
    expect(res.success).toBe(true)
    expect(res.data).toHaveLength(1)
  })
})
