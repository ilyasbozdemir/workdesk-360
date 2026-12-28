import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerNotlarIpc } from '../notes.ipc'
import type { MainSqlExecutor } from '../../infrastructure/MainSqlExecutor'

type MockSqlExecutor = MainSqlExecutor & {
  query: ReturnType<typeof vi.fn>
  transaction: ReturnType<typeof vi.fn>
}

interface TestHarness {
  invoke: (channel: string, params?: any) => Promise<any>
  sqlExecutor: MockSqlExecutor
}

function createHarness(): TestHarness {
  const handlers = new Map<string, (event: unknown, params?: any) => Promise<any>>()
  const targetIpc: IpcMainLike = {
    handle(channel, listener) {
      handlers.set(channel, listener)
    }
  }

  const sqlExecutor = {
    query: vi.fn(),
    transaction: vi.fn().mockResolvedValue(undefined)
  } as unknown as MockSqlExecutor

  const handleSafeMainQuery = async <T>(
    _event: unknown,
    _channel: string,
    fn: () => Promise<T>
  ): Promise<{ success: true; data: T } | { success: false; error: { message: string } }> => {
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

  registerNotlarIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any): Promise<any> => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('notlar.ipc', () => {
  it('lists notlar and dosyalar', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 1, uuid: 'u-1', baslik: 'Test', icerik: '', tip: 'todo', kategori: 'Genel', oncelik: 'orta', tamamlandi: 0, renk: 'slate', sabitlendi: 0, sira: 0, temin_dosya_id: null }])
      .mockResolvedValueOnce([{ id: 10, dosya_no: 'DT-10', isin_adi: 'Alım', yil: 2026 }])

    const listRes = await invoke(IPC_PROCUREMENT_CHANNELS.NOTLAR_LIST)
    expect(listRes.success).toBe(true)
    expect(listRes.data).toHaveLength(1)

    const dosyalarRes = await invoke(IPC_PROCUREMENT_CHANNELS.NOTLAR_LIST_DOSYALAR)
    expect(dosyalarRes.success).toBe(true)
    expect(dosyalarRes.data[0].dosya_no).toBe('DT-10')
  })

  it('creates, toggles, pins, updates and deletes not', async () => {
    const { invoke, sqlExecutor } = createHarness()

    expect((await invoke(IPC_PROCUREMENT_CHANNELS.NOTLAR_CREATE, { baslik: 'Yeni' })).success).toBe(true)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.NOTLAR_TOGGLE, { id: 1, tamamlandi: true })).success).toBe(true)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.NOTLAR_TOGGLE_PIN, { id: 1, sabitlendi: true })).success).toBe(true)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.NOTLAR_UPDATE, { id: 1, baslik: 'Güncel' })).success).toBe(true)
    expect((await invoke(IPC_PROCUREMENT_CHANNELS.NOTLAR_DELETE, { id: 1 })).success).toBe(true)
    expect(sqlExecutor.transaction).toHaveBeenCalledTimes(5)
  })
})
