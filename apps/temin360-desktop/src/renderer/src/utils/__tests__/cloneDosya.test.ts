import { describe, expect, it, vi } from 'vitest'
import { cloneDosyaWithItems } from '../cloneDosya'

describe('cloneDosyaWithItems', () => {
  it('eski dosyanın kilit, aşama, fatura, kabul tutanağı ve onay alanlarını kopyalamaz; sadece temel tanımları taşır', async () => {
    ;(window as any).electron = {
      ipcRenderer: {
        invoke: vi.fn(async () => ({ success: true, data: [] }))
      }
    }
    let capturedPayload: Record<string, any> | null = null
    const addDosyaFn = vi.fn(async (payload) => {
      capturedPayload = payload
      return { lastInsertRowid: 999 }
    })

    const oldDosya: any = {
      id: 42,
      temin_no: '2026/42',
      konu: 'Yedek Parça Alımı',
      tur: 'mal',
      birim_id: 3,
      durum_asama_id: 5,
      status: 'tamamlandi',
      is_locked: 1,
      lock_reason: 'Tamamlandı',
      yaklasik_maliyet: 229250,
      firma_id: 77,
      kazanan_firma_id: 77,
      sablon_tercihleri: JSON.stringify({
        kabulTutanaklari: [{ id: 'tut_1', tutanakNo: 'KT-1' }],
        faturalar: [{ faturaNo: 'OZC2026000000044' }]
      }),
      piyasa_fiyat_onay_durumu: 'ONAYLANDI',
      starred_docs: '["İhtiyaç Listesi"]'
    }

    const res = await cloneDosyaWithItems(oldDosya, [oldDosya], addDosyaFn, {
      temin_no: '2026/99',
      konu: 'Yedek Parça Alımı (Yeni)',
      cloneItems: false,
      cloneFirms: false,
      cloneCommissions: false
    })

    expect(res.success).toBe(true)
    expect(capturedPayload).not.toBeNull()
    expect(capturedPayload!.temin_no).toBe('2026/99')
    expect(capturedPayload!.konu).toBe('Yedek Parça Alımı (Yeni)')
    expect(capturedPayload!.tur).toBe('mal')
    expect(capturedPayload!.birim_id).toBe(3)

    // Sıfırlanması gereken alanlar
    expect(capturedPayload!.durum_asama_id).toBe(1)
    expect(capturedPayload!.status).toBe('devam_ediyor')
    expect(capturedPayload!.is_locked).toBe(0)
    expect(capturedPayload!.lock_reason).toBeNull()
    expect(capturedPayload!.yaklasik_maliyet).toBe(0)
    expect(capturedPayload!.firma_id).toBeNull()
    expect(capturedPayload!.sablon_tercihleri).toBeNull()
    expect(capturedPayload!.starred_docs).toBeNull()
    expect(capturedPayload!.kazanan_firma_id).toBeUndefined()
    expect(capturedPayload!.piyasa_fiyat_onay_durumu).toBeUndefined()
  })
})
