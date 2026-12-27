import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerMalzemelerIpc } from '../malzemeler.ipc'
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

  registerMalzemelerIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('malzemeler.ipc', () => {
  it('lists and gets malzeme records', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 1, barkod_id: 'B-1', kalem_adi: 'A4 Kağıt', tipi: 'Mal', birim: 'Paket', kdv_orani: 20, is_personel: 0, personel_asgari_fark_oran: 0, aktif_mi: 1, tasinir_kodu: null, okas_kodu: null, kategori: null, ozelligi: null, mensei: null, notlar: null }])
      .mockResolvedValueOnce([{ id: 1, barkod_id: 'B-1', kalem_adi: 'A4 Kağıt', tipi: 'Mal', birim: 'Paket', kdv_orani: 20, is_personel: 0, personel_asgari_fark_oran: 0, aktif_mi: 1, tasinir_kodu: null, okas_kodu: null, kategori: null, ozelligi: null, mensei: null, notlar: null }])

    const listRes = await invoke(IPC_PROCUREMENT_CHANNELS.MALZEME_LIST)
    expect(listRes.success).toBe(true)
    expect(listRes.data).toHaveLength(1)

    const getRes = await invoke(IPC_PROCUREMENT_CHANNELS.MALZEME_GET, { id: 1 })
    expect(getRes.success).toBe(true)
    expect(getRes.data?.kalem_adi).toBe('A4 Kağıt')
  })

  it('prevents deleting a malzeme linked to dossiers', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ barkod_id: 'B-1', kalem_adi: 'A4 Kağıt', tasinir_kodu: null, poz_no: null }])
      .mockResolvedValueOnce([{ sayi: 2 }])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.MALZEME_DELETE, { id: 5 })
    expect(res.success).toBe(false)
    expect(res.error.message).toContain('2 doğrudan temin dosyasıyla ilişkili')
    expect(sqlExecutor.transaction).not.toHaveBeenCalled()
  })

  it('checks barkod existence and dossier search threshold', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query.mockResolvedValueOnce([{ id: 10 }])

    const barkodRes = await invoke(IPC_PROCUREMENT_CHANNELS.MALZEME_CHECK_BARKOD, {
      barkodId: 'B-10',
      excludeId: 0
    })
    expect(barkodRes).toEqual({ success: true, data: { exists: true } })

    const shortSearch = await invoke(IPC_PROCUREMENT_CHANNELS.MALZEME_SEARCH_IN_DOSSIERS, {
      query: 'a'
    })
    expect(shortSearch).toEqual({ success: true, data: [] })
  })
})
