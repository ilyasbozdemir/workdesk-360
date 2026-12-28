// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockSettings = new Map<string, string>()
const mockPrepare = vi.fn()

vi.mock('../../utils/settingsHelper', () => ({
  getSetting: (key: string) => mockSettings.get(key)
}))

vi.mock('../../database/workspace', () => ({
  workspaceManager: {
    getDb: () => ({ prepare: mockPrepare })
  }
}))

import {
  applyPlaceholderVault,
  executeAiTool,
  getAiToolManifest,
  parseToolCall
} from '../aiTools'

describe('MCP-uyumlu AI araç katmanı (aiTools)', () => {
  beforeEach(() => {
    mockSettings.clear()
    mockPrepare.mockReset()
  })

  it('getAiToolManifest hassas handler fonksiyonlarını dışarı sızdırmadan araç şemalarını döndürür', () => {
    const manifest = getAiToolManifest()
    expect(manifest.map((t) => t.name)).toEqual([
      'get_institution_profile',
      'get_procurement_summary',
      'get_active_file_context',
      'list_recent_files'
    ])
    for (const item of manifest) {
      expect((item as any).handler).toBeUndefined()
      expect(item.inputSchema.type).toBe('object')
    }
  })

  it('parseToolCall geçerli <TOOL> bloklarını ayrıştırır ve bozuk JSON için null döner', () => {
    expect(parseToolCall('Normal yanıt')).toBeNull()
    expect(parseToolCall('<TOOL>{bozuk</TOOL>')).toBeNull()
    expect(parseToolCall('<TOOL>{"name":"get_procurement_summary","args":{"year":2026}}</TOOL>')).toEqual({
      name: 'get_procurement_summary',
      args: { year: 2026 }
    })
  })

  it('get_institution_profile kurum adını dış AI için yer tutucuyla değiştirir ve yerelde geri yükler', async () => {
    mockSettings.set('kurumAdi', 'Örnek İlçe Milli Eğitim Müdürlüğü')
    mockSettings.set('harcamaBirimAdi', 'Destek Hizmetleri Birimi')
    mockSettings.set('institutionType', 'Merkezi Yönetim')
    mockSettings.set('kurumsalKod', '13.01.00.00')
    mockSettings.set('ai_gemini_api_key', 'AIzaSUPERSECRET')

    const vault = new Map<string, string>()
    const res = await executeAiTool(
      { name: 'get_institution_profile', args: {} },
      { placeholderVault: vault }
    )

    expect(res.success).toBe(true)
    const serialized = JSON.stringify(res.data)
    expect(serialized).not.toContain('Örnek İlçe Milli Eğitim Müdürlüğü')
    expect(serialized).not.toContain('AIzaSUPERSECRET')
    expect((res.data as any).kurum_adi).toBe('[KURUM_ADI]')
    expect((res.data as any).harcama_birim_adi).toBe('[HARCAMA_BIRIMI]')
    expect((res.data as any).kurumsal_kod).toBe('13.01.00.00')

    const rendered = applyPlaceholderVault(
      '[KURUM_ADI] bünyesindeki [HARCAMA_BIRIMI] aktiftir.',
      vault
    )
    expect(rendered).toBe(
      'Örnek İlçe Milli Eğitim Müdürlüğü bünyesindeki Destek Hizmetleri Birimi aktiftir.'
    )
  })

  it('bilinmeyen araç adı için güvenli hata döndürür', async () => {
    const res = await executeAiTool(
      { name: 'drop_database', args: {} },
      { placeholderVault: new Map() }
    )
    expect(res.success).toBe(false)
    expect(res.error).toContain('Bilinmeyen araç')
  })

  it('get_active_file_context serbest metindeki telefon ve e-postayı maskeler', async () => {
    mockPrepare.mockImplementation((sql: string) => {
      if (sql.startsWith('PRAGMA table_info')) {
        return {
          all: () => [
            { name: 'id' },
            { name: 'temin_no' },
            { name: 'konu' },
            { name: 'durum' },
            { name: 'butce_yili' },
            { name: 'dosya_acilis_tarihi' },
            { name: 'yaklasik_maliyet' },
            { name: 'is_deleted' }
          ]
        }
      }
      return {
        get: () => ({
          id: 12,
          temin_no: '2026/DT-12',
          konu: 'Bilgisayar alımı (İrtibat: 0532 111 22 33, test@kurum.gov.tr)',
          durum: 'Aktif',
          butce_yili: 2026,
          yaklasik_maliyet: 120000
        })
      }
    })

    const res = await executeAiTool(
      { name: 'get_active_file_context', args: {} },
      { activeDosyaId: 12, placeholderVault: new Map() }
    )

    expect(res.success).toBe(true)
    const data = res.data as Record<string, unknown>
    expect(data.konu).not.toContain('0532 111 22 33')
    expect(data.konu).not.toContain('test@kurum.gov.tr')
    expect(String(data.konu)).toContain('[TELEFON_MASKELENDI]')
    expect(String(data.konu)).toContain('[EPOSTA_MASKELENDI]')
  })
})
