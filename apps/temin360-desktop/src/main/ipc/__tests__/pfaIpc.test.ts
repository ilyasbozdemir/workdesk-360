import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerPfaIpc } from '../pfa.ipc'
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

  registerPfaIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('pfa.ipc', () => {
  it('returns empty array when DATA_TeminDosyasi table does not exist', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query.mockResolvedValueOnce([])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.PFA_LIST)
    expect(res).toEqual({ success: true, data: [] })
  })

  it('lists pfa items when schema is present', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ name: 'DATA_TeminDosyasi' }])
      .mockResolvedValueOnce([
        { name: 'id' },
        { name: 'temin_no' },
        { name: 'konu' },
        { name: 'yaklasik_maliyet' },
        { name: 'tur' }
      ])
      .mockResolvedValueOnce([
        {
          id: 5,
          temin_no: 'DT-5',
          konu: 'Kırtasiye',
          birim_adi: 'Genel İdare',
          yaklasik_maliyet: 12000,
          tur: 'mal',
          toplam_teklif_sayisi: 0,
          gecerli_teklif_sayisi: 0,
          en_dusuk_teklif: null,
          kazanan_firma: null,
          kazanan_tutar: null
        }
      ])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.PFA_LIST)
    expect(res.success).toBe(true)
    expect(res.data).toHaveLength(1)
    expect(res.data[0].temin_no).toBe('DT-5')
  })
})
