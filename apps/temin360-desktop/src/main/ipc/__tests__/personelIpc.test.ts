import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerPersonelIpc } from '../personnel.ipc'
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

  registerPersonelIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('personel.ipc', () => {
  it('lists personel and returns unvan at date', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 1, ad_soyad: 'Ali Veli', unvan: 'Uzman', aktif_mi: 1 }])
      .mockResolvedValueOnce([{ unvan: 'Uzman', gorev: 'Memur', birim: 'Destek' }])

    const listRes = await invoke(IPC_PROCUREMENT_CHANNELS.PERSONEL_LIST)
    expect(listRes.success).toBe(true)
    expect(listRes.data).toHaveLength(1)

    const unvanRes = await invoke(IPC_PROCUREMENT_CHANNELS.PERSONEL_GET_UNVAN_AT_DATE, {
      personelId: 1,
      targetDate: '2026-05-01'
    })
    expect(unvanRes.data).toEqual({ unvan: 'Uzman', gorev: 'Memur', birim: 'Destek' })
  })

  it('updates personel atomically and creates new title history when changed', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query.mockResolvedValueOnce([
      { id: 1, ad_soyad: 'Ali Veli', unvan: 'Memur', gorev: null, birim: 'Destek', aktif_mi: 1 }
    ])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.PERSONEL_UPDATE, {
      id: 1,
      unvan: 'Şube Müdürü',
      assignedRoles: ['harcama_yetkilisi']
    })
    expect(res).toEqual({ success: true, data: { updated: true } })
    expect(sqlExecutor.transaction).toHaveBeenCalledTimes(1)
    const txCalls = sqlExecutor.transaction.mock.calls[0][0]
    expect(txCalls).toHaveLength(5)
  })
})
