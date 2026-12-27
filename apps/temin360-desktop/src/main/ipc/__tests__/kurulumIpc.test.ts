import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerKurulumIpc } from '../kurulum.ipc'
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

  registerKurulumIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('kurulum.ipc', () => {
  it('syncs and fetches kurulum takip items', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([
        { key: 'is_new_workspace', value: 'true' },
        { key: 'is_initial_setup_completed', value: 'false' }
      ])
      .mockResolvedValueOnce([
        { id: 1, kurum_adi: 'Ankara Valiliği', il: 'Ankara', ilce: 'Çankaya', makam_adi: 'VALİLİK MAKAMINA' }
      ])
      .mockResolvedValueOnce([
        { id: 1, birim_adi: 'Destek Hizmetleri' },
        { id: 2, birim_adi: 'Fen İşleri' }
      ])
      .mockResolvedValueOnce([
        { id: 1, ad_soyad: 'Ahmet Yılmaz', unvan: 'Müdür' }
      ])
      .mockResolvedValueOnce([{ value: '{"slots":{}}' }])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.KURULUM_SYNC_AND_FETCH_TAKIP)
    expect(res.success).toBe(true)
    expect(res.data.isNewWorkspace).toBe(true)
    expect(res.data.isSetupCompleted).toBe(false)
    expect(res.data.items).toHaveLength(5)
    expect(res.data.items.find((i: any) => i.adim_kodu === 'kurum')?.ozet_bilgi).toContain('Ankara Valiliği')
    expect(sqlExecutor.transaction).toHaveBeenCalledTimes(2)
  })

  it('dismisses and completes kurulum in settings and SYS_KurulumTakip', async () => {
    const { invoke, sqlExecutor } = createHarness()

    const dismissed = await invoke(IPC_PROCUREMENT_CHANNELS.KURULUM_DISMISS)
    expect(dismissed).toEqual({ success: true, data: { dismissed: true } })
    expect(sqlExecutor.transaction).toHaveBeenCalledWith(
      expect.arrayContaining([
        { sql: 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', params: ['setup_dismissed', 'true'] }
      ])
    )

    const completed = await invoke(IPC_PROCUREMENT_CHANNELS.KURULUM_COMPLETE)
    expect(completed).toEqual({ success: true, data: { completed: true } })
    expect(sqlExecutor.transaction).toHaveBeenCalledWith(
      expect.arrayContaining([
        {
          sql: 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
          params: ['is_initial_setup_completed', 'true']
        }
      ])
    )
  })

  it('checks setup status and seals existing workspace when data exists', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { dosyaCount: 3, birimCount: 2, personelCount: 1, kurumAdi: 'Eskişehir İl Sağlık' }
      ])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.KURULUM_CHECK_SETUP_STATUS, {
      sessionDismissed: false
    })
    expect(res.success).toBe(true)
    expect(res.data.hasExistingData).toBe(true)
    expect(res.data.sealedAsExisting).toBe(true)
    expect(sqlExecutor.transaction).toHaveBeenCalledTimes(1)
  })

  it('applies setup atomically without duplicating existing units or personnel', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([]) // TANIM_Kurum
      .mockResolvedValueOnce([{ birim_adi: 'Mevcut Birim', ad: 'Mevcut Birim' }]) // TANIM_Birim
      .mockResolvedValueOnce([{ ad_soyad: 'Mevcut Personel' }]) // TANIM_Personel

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.KURULUM_APPLY_SETUP, {
      kurum: {
        kurumAdi: 'Kadıköy Belediyesi',
        ustKurumAdi: 'T.C.',
        il: 'İstanbul',
        ilce: 'Kadıköy',
        makamAdi: 'BAŞKANLIK MAKAMINA',
        detsisNo: '123',
        harcamaBirimAdi: 'Destek Hizmetleri'
      },
      birimler: [
        { birimAdi: 'Mevcut Birim' },
        { birimAdi: 'Fen İşleri' }
      ],
      personeller: [
        { adSoyad: 'Mevcut Personel', unvan: 'Uzman', gorev: 'Memur', birim: 'Mevcut Birim' },
        { adSoyad: 'Ayşe Kaya', unvan: 'Müdür', gorev: 'Harcama Yetkilisi', birim: 'Fen İşleri' }
      ]
    })

    expect(res).toEqual({ success: true, data: { applied: true } })
    const txStatements = sqlExecutor.transaction.mock.calls[0][0]
    expect(txStatements).toHaveLength(3) // 1 kurum insert + 1 birim insert + 1 personel insert
  })
})
