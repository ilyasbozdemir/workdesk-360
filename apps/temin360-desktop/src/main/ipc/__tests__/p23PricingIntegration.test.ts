// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'
import { initializeDatabase } from '@dt/database'
import {
  PRICING_BASIS_EN_DUSUK,
  PRICING_BASIS_ORTALAMA,
  createProcurementIpcClient,
  evaluateDossierPricing,
  type IpcMainLike,
  type IpcRendererLike
} from '@temin360/direct-procurement-core'
import { registerTeminTemplates } from '@temin360/document-templates'
import { calculateQuoteMatrix } from '../../../../../../packages/document-templates/src/services/quoteMatrixCalculator'
import type { MainDb, WorkspaceLike } from '../../infrastructure/MainSqlExecutor'
import { registerProcurementIpc } from '../procurement.ipc'

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite')
type DatabaseSync = InstanceType<typeof DatabaseSync>

function createRealInitializedDb(): DatabaseSync & { pragma: (s: string) => any } {
  const db = new DatabaseSync(':memory:') as DatabaseSync & {
    pragma: (s: string) => any
    transaction: <T>(fn: (...args: any[]) => T) => (...args: any[]) => T
  }
  db.pragma = (stmt: string) => {
    const trimmed = stmt.trim()
    if (trimmed.includes('=')) {
      db.exec(`PRAGMA ${trimmed}`)
      return undefined
    }
    return db.prepare(`PRAGMA ${trimmed}`).all()
  }
  db.transaction = <T>(fn: (...args: any[]) => T) => {
    return (...args: any[]) => {
      db.exec('BEGIN')
      try {
        const result = fn(...args)
        db.exec('COMMIT')
        return result
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }
    }
  }
  initializeDatabase(db as any, 'temin360')
  return db
}

function setupPricingRuntime(pdfRendererMock: (html: string, opts?: any) => Promise<Buffer>) {
  const dbA = createRealInitializedDb()
  const dbB = createRealInitializedDb()
  let activeDb: DatabaseSync = dbA

  const seedBase = (db: DatabaseSync, kurumAdi: string) => {
    db.prepare(
      `UPDATE TANIM_Kurum
       SET kurum_adi = ?, kurum_anteti = ?, il = 'Ankara', ilce = 'Çankaya', detsis_kodu = '96904102'
       WHERE id = 1`
    ).run(kurumAdi, JSON.stringify(['T.C.', kurumAdi.toLocaleUpperCase('tr-TR')]))

    db.prepare(
      `INSERT INTO TANIM_Firma (id, firma_tipi, unvan, vergi_no, adres, aktif_mi)
       VALUES (10, 'TUZEL', 'Alfa Bilişim A.Ş.', '1111111111', 'Ankara', 1),
              (11, 'TUZEL', 'Beta Teknoloji Ltd.', '2222222222', 'İzmir', 1),
              (12, 'TUZEL', 'Gama Yazılım A.Ş.', '3333333333', 'Bursa', 1)`
    ).run()
  }

  seedBase(dbA, 'Örnek Belediye Başkanlığı')
  seedBase(dbB, 'İkinci Kurum Müdürlüğü')

  const handlers = new Map<string, (event: any, ...args: any[]) => any>()
  const ipcMain: IpcMainLike = {
    handle(channel, listener) {
      handlers.set(channel, listener)
    },
    removeHandler(channel) {
      handlers.delete(channel)
    }
  }
  const ipcRenderer: IpcRendererLike = {
    async invoke(channel, ...args) {
      const listener = handlers.get(channel)
      if (!listener) throw new Error(`Kayıtlı IPC kanalı yok: ${channel}`)
      return listener({ sender: { getURL: () => 'http://localhost:5173/' } }, ...args)
    }
  }

  const workspace: WorkspaceLike = {
    getDb: () => activeDb as unknown as MainDb,
    recordMutation: () => undefined,
    isDirty: () => false,
    save: () => undefined
  }

  registerTeminTemplates()
  registerProcurementIpc({
    ipc: ipcMain,
    workspace,
    pdfRenderer: pdfRendererMock
  })

  return {
    dbA,
    dbB,
    switchWorkspace: (target: 'A' | 'B') => {
      activeDb = target === 'A' ? dbA : dbB
    },
    client: createProcurementIpcClient(ipcRenderer)
  }
}

describe('P2.3 Gerçek SQLite Entegrasyonu — Merkezi Domain Fiyatlandırma, DocumentContext ve Şablon Eşitliği', () => {
  let pdfSpy: ReturnType<typeof vi.fn<(html: string, opts?: any) => Promise<Buffer>>>

  beforeEach(() => {
    pdfSpy = vi.fn(async () => Buffer.from('%PDF-1.4\n%P23_TEST\n%%EOF'))
  })

  it('Domain evaluateDossierPricing === DocumentContext === Template QuoteMatrix === Preview/PDF HTML (Ortalama & En Düşük)', async () => {
    const { dbA, client } = setupPricingRuntime(pdfSpy)

    // 1. Dosya oluştur (hesaplama_esasi = Ortalama)
    const created = await client.createFile({
      subject: 'Sunucu ve Lisans Alımı',
      procurementType: 'mal',
      estimatedCost: 0
    })
    expect(created.success).toBe(true)
    if (!created.success) return
    const dossierId = created.data.id

    dbA
      .prepare('UPDATE DATA_TeminDosyasi SET hesaplama_esasi = ? WHERE id = ?')
      .run(PRICING_BASIS_ORTALAMA, dossierId)

    // 2. Çok kalemli + küsuratlı miktarlı ihtiyaç kalemleri
    dbA
      .prepare(
        `INSERT INTO DATA_TeminKalem (id, temin_dosya_id, sira_no, kalem_adi, miktar, birim, kdv_orani)
         VALUES (101, ?, 1, 'Sunucu', 3, 'Adet', 20),
                (102, ?, 2, 'Lisans Paketi', 2.5, 'Paket', 20)`
      )
      .run(dossierId, dossierId)

    // 3. Üç firma davet et (teklif_toplami_kurus = 0 -> merkezi motor kalem tekliflerinden türetir)
    dbA
      .prepare(
        `INSERT INTO DATA_TeminFirma (id, temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, aktif_mi)
         VALUES (201, ?, 10, 'Alfa Bilişim A.Ş.', 'Teklif Verdi', 0, 1),
                (202, ?, 11, 'Beta Teknoloji Ltd.', 'Teklif Verdi', 0, 1),
                (203, ?, 12, 'Gama Yazılım A.Ş.', 'Teklif Verdi', 0, 1)`
      )
      .run(dossierId, dossierId, dossierId)

    // 4. Kalem teklifleri
    dbA
      .prepare(
        `INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat, kdv_tutari, teklif_verildi_mi)
         VALUES (?, 101, 201, 100, 0, 1),
                (?, 101, 202, 110, 0, 1),
                (?, 101, 203, 120, 0, 1),
                (?, 102, 201, 50.10, 0, 1),
                (?, 102, 202, 40.20, 0, 1),
                (?, 102, 203, 45.30, 0, 1)`
      )
      .run(dossierId, dossierId, dossierId, dossierId, dossierId, dossierId)

    // 5. Doğrudan Domain değerlendirmesi (beklenen kanonik sonuç)
    const domainEval = evaluateDossierPricing({
      items: [
        { id: 101, miktar: 3 },
        { id: 102, miktar: 2.5 }
      ],
      firms: [
        { id: 201, firma_id: 10, unvan: 'Alfa Bilişim A.Ş.' },
        { id: 202, firma_id: 11, unvan: 'Beta Teknoloji Ltd.' },
        { id: 203, firma_id: 12, unvan: 'Gama Yazılım A.Ş.' }
      ],
      bids: {
        '101_201': 100,
        '101_202': 110,
        '101_203': 120,
        '102_201': 50.1,
        '102_202': 40.2,
        '102_203': 45.3
      },
      hesaplamaEsasi: PRICING_BASIS_ORTALAMA
    })

    // 6. DocumentContext sonucu Domain sonucuyla birebir eşit olmalı
    const ctxRes = await client.getDocumentContext({ dossierId, forceRefresh: true })
    expect(ctxRes.success).toBe(true)
    if (!ctxRes.success) return

    const ctx = ctxRes.data
    expect(ctx.pricing.yaklasikMaliyet).toBe(domainEval.approximateCost.effectiveTotal) // 443.00
    expect(ctx.pricing.yaklasikMaliyetKurus).toBe(domainEval.approximateCost.effectiveTotalKurus) // 44300
    expect(ctx.pricing.enUygunTeklifToplami).toBe(domainEval.lowestFirm?.total) // 425.25
    expect(ctx.pricing.enUygunTeklifKurus).toBe(domainEval.lowestFirm?.totalKurus) // 42525
    expect(ctx.pricing.kazananFirmaId).toBe(domainEval.winner.firmaId) // 201 (Alfa)
    expect(ctx.pricing.kazananFirmaAdi).toBe('Alfa Bilişim A.Ş.')
    expect(ctx.pricing.teklifVerenFirmaSayisi).toBe(3)

    // Kalem bazlı minimum ve ortalama eşitliği
    expect(ctx.items[0].enDusukFiyat).toBe(domainEval.items[0].lowestUnitPrice)
    expect(ctx.items[0].ortalamaFiyat).toBe(domainEval.items[0].averageUnitPrice)
    expect(ctx.items[1].enDusukFiyat).toBe(domainEval.items[1].lowestUnitPrice)
    expect(ctx.items[1].ortalamaFiyat).toBe(domainEval.items[1].averageUnitPrice)

    // 7. Template QuoteMatrix sonucu Domain sonucuyla eşit olmalı
    const matrix = calculateQuoteMatrix(ctx.templateBaseData)
    expect(matrix.displayFirmaToplamlari).toEqual([
      { toplam: '425,25' },
      { toplam: '430,50' },
      { toplam: '473,25' }
    ])
    expect(matrix.formattedGenelToplam).toBe('443,00')
    expect(matrix.hesaplamaEsasiText).toBe('birim fiyatların ortalaması')

    // 8. Preview ve PDF HTML parity (Yaklaşık Maliyet Cetveli & Piyasa Fiyat Araştırma Tutanağı)
    const ymPreview = await client.previewDocument({
      dossierId,
      templateId: 'yaklasik_maliyet_cetveli'
    })
    const ymPdf = await client.exportDocumentPdf({
      dossierId,
      templateId: 'yaklasik_maliyet_cetveli'
    })
    expect(ymPreview.success).toBe(true)
    expect(ymPdf.success).toBe(true)
    if (ymPreview.success) {
      expect(ymPreview.data.html).toContain('443,00')
      expect(ymPreview.data.html).toContain('425,25')
      expect(pdfSpy).toHaveBeenCalledWith(ymPreview.data.html, expect.any(Object))
    }

    const pfatPreview = await client.previewDocument({
      dossierId,
      templateId: 'piyasa_fiyat_arastirma_tutanagi'
    })
    expect(pfatPreview.success).toBe(true)
    if (pfatPreview.success) {
      expect(pfatPreview.data.html).toContain('Alfa Bilişim A.Ş.')
      expect(pfatPreview.data.html).toContain('425,25')
    }

    // 9. Hesaplama esası En Düşük yapılıp teklif değiştiğinde + cache invalidation sonrası güncel sonuç
    dbA
      .prepare('UPDATE DATA_TeminDosyasi SET hesaplama_esasi = ? WHERE id = ?')
      .run(PRICING_BASIS_EN_DUSUK, dossierId)
    dbA
      .prepare(
        `UPDATE DATA_TeminKalemTeklif
         SET birim_fiyat = 80
         WHERE temin_dosya_id = ? AND temin_kalem_id = 101 AND temin_firma_id = 202`
      )
      .run(dossierId)

    // Beta yeni toplam: 3*80 + 2.5*40.2 = 340.50 -> yeni en düşük & en_dusuk yaklaşık maliyet = 340.50
    const updatedCtxRes = await client.getDocumentContext({ dossierId, forceRefresh: true })
    expect(updatedCtxRes.success).toBe(true)
    if (updatedCtxRes.success) {
      expect(updatedCtxRes.data.pricing.enUygunTeklifToplami).toBe(340.5)
      expect(updatedCtxRes.data.pricing.yaklasikMaliyet).toBe(340.5)
      expect(updatedCtxRes.data.pricing.kazananFirmaId).toBe(202)
      expect(updatedCtxRes.data.pricing.kazananFirmaAdi).toBe('Beta Teknoloji Ltd.')
    }
  })

  it('Workspace izolasyonu: Workspace A ve Workspace B fiyatlandırma sonuçları birbirine karışmaz', async () => {
    const { dbA, dbB, switchWorkspace, client } = setupPricingRuntime(pdfSpy)

    switchWorkspace('A')
    const fileA = await client.createFile({ subject: 'Dosya A', procurementType: 'mal' })
    expect(fileA.success).toBe(true)
    if (!fileA.success) return
    dbA
      .prepare(`INSERT INTO DATA_TeminKalem (id, temin_dosya_id, sira_no, kalem_adi, miktar, birim) VALUES (1, ?, 1, 'A Kalemi', 2, 'Adet')`)
      .run(fileA.data.id)
    dbA
      .prepare(`INSERT INTO DATA_TeminFirma (id, temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, aktif_mi) VALUES (1, ?, 10, 'Alfa Bilişim A.Ş.', 'Teklif Verdi', 0, 1)`)
      .run(fileA.data.id)
    dbA
      .prepare(`INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat, teklif_verildi_mi) VALUES (?, 1, 1, 500, 1)`)
      .run(fileA.data.id)

    switchWorkspace('B')
    const fileB = await client.createFile({ subject: 'Dosya B', procurementType: 'mal' })
    expect(fileB.success).toBe(true)
    if (!fileB.success) return
    dbB
      .prepare(`INSERT INTO DATA_TeminKalem (id, temin_dosya_id, sira_no, kalem_adi, miktar, birim) VALUES (1, ?, 1, 'B Kalemi', 4, 'Adet')`)
      .run(fileB.data.id)
    dbB
      .prepare(`INSERT INTO DATA_TeminFirma (id, temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, aktif_mi) VALUES (1, ?, 11, 'Beta Teknoloji Ltd.', 'Teklif Verdi', 0, 1)`)
      .run(fileB.data.id)
    dbB
      .prepare(`INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat, teklif_verildi_mi) VALUES (?, 1, 1, 200, 1)`)
      .run(fileB.data.id)

    const ctxB = await client.getDocumentContext({ dossierId: fileB.data.id })
    expect(ctxB.success).toBe(true)
    if (ctxB.success) {
      expect(ctxB.data.pricing.yaklasikMaliyet).toBe(800)
      expect(ctxB.data.pricing.kazananFirmaAdi).toBe('Beta Teknoloji Ltd.')
    }

    switchWorkspace('A')
    const ctxA = await client.getDocumentContext({ dossierId: fileA.data.id })
    expect(ctxA.success).toBe(true)
    if (ctxA.success) {
      expect(ctxA.data.pricing.yaklasikMaliyet).toBe(1000)
      expect(ctxA.data.pricing.kazananFirmaAdi).toBe('Alfa Bilişim A.Ş.')
    }
  })
})
