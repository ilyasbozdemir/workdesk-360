import { describe, expect, it, vi } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS, type IpcMainLike } from '@temin360/direct-procurement-core'
import { registerHomeIpc } from '../home.ipc'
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

  registerHomeIpc({ targetIpc, sqlExecutor, handleSafeMainQuery })

  return {
    invoke: (channel: string, params?: any) => {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`Missing handler for ${channel}`)
      return fn({}, params)
    },
    sqlExecutor
  }
}

describe('home.ipc', () => {
  it('computes dashboard stats cleanly even when optional tables are absent', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query.mockImplementation(async (sql: string) => {
      if (sql.includes('sqlite_master')) {
        return [{ name: 'DATA_TeminDosyasi' }, { name: 'TANIM_Firma' }]
      }
      if (sql.includes('PRAGMA table_info("DATA_TeminDosyasi")')) {
        return [
          { name: 'id' },
          { name: 'tur' },
          { name: 'yaklasik_maliyet' },
          { name: 'is_deleted' }
        ]
      }
      if (sql.includes('SELECT COUNT(*) as count FROM DATA_TeminDosyasi')) {
        return [{ count: 3 }]
      }
      if (sql.includes('SELECT COUNT(*) as count FROM TANIM_Firma')) {
        return [{ count: 5 }]
      }
      if (sql.includes('SELECT COALESCE(SUM(yaklasik_maliyet), 0) as total')) {
        return [{ total: 12000 }]
      }
      if (sql.includes('SELECT tur, COALESCE(SUM(yaklasik_maliyet), 0)')) {
        return [{ tur: 'mal', total: 12000 }]
      }
      if (sql.includes('SELECT tur, COUNT(*) as count')) {
        return [{ tur: 'mal', count: 3 }]
      }
      if (sql.includes('GROUP BY 1') || sql.includes('GROUP BY 2')) {
        return [{ id: 1, birim_adi: 'Belirtilmemiş Birim', dosya_sayisi: 3, toplam_harcama: 12000, total: 12000 }]
      }
      return []
    })

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.HOME_GET_DASHBOARD_STATS, {
      filterMode: 'dogrudan_temin',
      limitType: 'buyuksehir'
    })

    expect(res.success).toBe(true)
    expect(res.data.ihaleDosyaSayisi).toBe(3)
    expect(res.data.kayitliFirmaSayisi).toBe(5)
    expect(res.data.toplamYaklasikMaliyet).toBe(12000)
    expect(res.data.malYaklasikMaliyet).toBe(12000)
    expect(res.data.dogrudanTeminSayisi).toBe(3)
    expect(res.data.birimHarcamalari[0].yuzde).toBe(100)
  })

  it('rejects invalid dossierId in active dosya summary', async () => {
    const { invoke } = createHarness()
    const res = await invoke(IPC_PROCUREMENT_CHANNELS.HOME_GET_ACTIVE_DOSYA_SUMMARY, {
      dossierId: 0
    })
    expect(res.success).toBe(false)
    expect(res.error.message).toContain('Geçersiz')
  })

  it('returns active dosya summary with firm and item counts', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([
        {
          temin_no: 'DT-2026-10',
          konu: 'Kırtasiye Alımı',
          tur: 'mal',
          yaklasik_maliyet: 4500,
          butce_kodu: '03.2',
          ihale_sekli: '22/d',
          kdv: '20',
          teklif_sozlesme_turu: 'Birim Fiyat',
          tekrar_no: 2,
          durum_asama_id: 2,
          birim_adi: 'Destek Hizmetleri',
          firma_unvani: 'Örnek A.Ş.'
        }
      ])
      .mockResolvedValueOnce([{ count: 3 }])
      .mockResolvedValueOnce([{ count: 7 }])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.HOME_GET_ACTIVE_DOSYA_SUMMARY, {
      dossierId: 42
    })
    expect(res.success).toBe(true)
    expect(res.data).toEqual({
      teminNo: 'DT-2026-10',
      konu: 'Kırtasiye Alımı',
      tur: 'mal',
      birimAdi: 'Destek Hizmetleri',
      secilenFirma: 'Örnek A.Ş.',
      katilanFirmaSayisi: 3,
      malzemeSayisi: 7,
      yaklasikMaliyet: 4500,
      butceKodu: '03.2',
      ihaleSekli: '22/d',
      kdv: '20',
      teklifSozlesmeTuru: 'Birim Fiyat',
      tekrarNo: 2,
      durumAsamaId: 2
    })
  })

  it('returns announcements data bundle', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 1, title: 'Bilgi', message: 'Hazır', type: 'info', created_at: '2026-01-01' }])
      .mockResolvedValueOnce([{ id: 2, temin_no: 'DT-1', konu: 'Test', yaklasik_maliyet: 100, durum_asama_id: 1, created_at: '2026-01-02', status: 'aktif', firma_adi: null, birim_adi: 'Bilgi İşlem' }])
      .mockResolvedValueOnce([])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.HOME_LIST_ANNOUNCEMENTS_DATA)
    expect(res.success).toBe(true)
    expect(res.data.systemLogs).toHaveLength(1)
    expect(res.data.recentFiles).toHaveLength(1)
    expect(res.data.trashedFiles).toHaveLength(0)
  })

  it('returns reference meta (asamalar and harcamaYetkilisi)', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query
      .mockResolvedValueOnce([{ id: 1, asama_sira: 1, asama_adi: 'İhtiyaç' }])
      .mockResolvedValueOnce([{ ad_soyad: 'Ali Yılmaz', unvan: 'Müdür' }])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.HOME_GET_REFERENCE_META)
    expect(res.success).toBe(true)
    expect(res.data.asamalar).toHaveLength(1)
    expect(res.data.harcamaYetkilisi).toEqual({ ad_soyad: 'Ali Yılmaz', unvan: 'Müdür' })
  })

  it('returns empty price research list when DATA_TeminDosyasi does not exist', async () => {
    const { invoke, sqlExecutor } = createHarness()
    sqlExecutor.query.mockResolvedValueOnce([])

    const res = await invoke(IPC_PROCUREMENT_CHANNELS.HOME_LIST_PRICE_RESEARCH_TABLE)
    expect(res.success).toBe(true)
    expect(res.data).toEqual([])
  })
})
