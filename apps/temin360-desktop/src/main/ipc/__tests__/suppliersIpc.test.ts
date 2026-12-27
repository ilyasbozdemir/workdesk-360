import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerSuppliersIpc } from '../suppliers.ipc'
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
    run: vi.fn(),
    transaction: vi.fn().mockResolvedValue(undefined)
  } as unknown as MainSqlExecutor & {
    query: ReturnType<typeof vi.fn>
    run: ReturnType<typeof vi.fn>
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

  registerSuppliersIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('suppliers.ipc', () => {
  it('lists matching data with normalized numeric usage statistics', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 1, unvan: 'A Ltd.' }])
      .mockResolvedValueOnce([
        { firma_id: 1, dosya_sayisi: '2', toplam_teklif: '1500.5', kazandi_sayisi: '1' }
      ])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.SUPPLIERS_LIST_MATCHING_DATA)
    expect(res.success).toBe(true)
    expect(res.data.firms).toHaveLength(1)
    expect(res.data.usages[0]).toEqual({
      firma_id: 1,
      dosya_sayisi: 2,
      toplam_teklif: 1500.5,
      kazandi_sayisi: 1
    })
  })

  it('merges a stub supplier into a master supplier atomically', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 10, unvan: 'Stub', telefon: '555', email: null, adres: null, il: null, ilce: null }])
      .mockResolvedValueOnce([{ id: 20, unvan: 'Master Ltd.', vergi_no: '1234567890' }])
      .mockResolvedValueOnce([{ name: 'DATA_TeminFirma' }, { name: 'DATA_TeminDosyasi' }])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.SUPPLIERS_MERGE, { sourceId: 10, targetId: 20 })
    expect(res.success).toBe(true)
    expect(res.data).toEqual({ merged: true, sourceId: 10, targetId: 20 })
    expect(sqlExecutor.transaction).toHaveBeenCalledTimes(1)
    const txQueries = sqlExecutor.transaction.mock.calls[0][0]
    expect(txQueries).toHaveLength(4) // TeminFirma, TeminDosyasi, enrich master, delete stub
  })

  it('rejects merging a supplier with itself', async () => {
    const { invoke } = createHarness()
    const res = await invoke(IPC_PROCUREMENT_CHANNELS.SUPPLIERS_MERGE, { sourceId: 5, targetId: 5 })
    expect(res.success).toBe(false)
    expect(res.error.message).toContain('kendisiyle')
  })

  it('assigns next sequential 4-digit supplier code', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query.mockResolvedValueOnce([{ firma_kodu: '0042' }])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.SUPPLIERS_ASSIGN_CODE, { supplierId: 7 })
    expect(res.success).toBe(true)
    expect(res.data).toEqual({ supplierId: 7, code: '0043' })
  })

  it('auto-assigns codes to all stub suppliers', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ firma_kodu: '0009' }])
      .mockResolvedValueOnce([{ id: 1 }, { id: 2 }])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.SUPPLIERS_AUTO_ASSIGN_CODES)
    expect(res.success).toBe(true)
    expect(res.data).toEqual({ assignedCount: 2 })
    const txQueries = sqlExecutor.transaction.mock.calls[0][0]
    expect(txQueries[0].params).toEqual(['0010', 1])
    expect(txQueries[1].params).toEqual(['0011', 2])
  })

  it('syncs orphan bids and returns updated row count', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query.mockResolvedValueOnce([{ count: 3 }])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.SUPPLIERS_SYNC_ORPHAN_BIDS)
    expect(res.success).toBe(true)
    expect(res.data).toEqual({ updatedCount: 3 })
    expect(sqlExecutor.transaction).toHaveBeenCalledTimes(1)
  })
})
