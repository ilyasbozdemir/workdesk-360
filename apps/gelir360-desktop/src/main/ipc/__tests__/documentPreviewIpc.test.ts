// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import Database from 'better-sqlite3'
import {
  createProcurementIpcClient,
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import { initializeDatabase } from '../../database/index'
import type { MainDb, WorkspaceLike } from '../../infrastructure/MainSqlExecutor'
import { registerProcurementIpc } from '../procurement.ipc'

interface InMemoryIpc {
  ipc: IpcMainLike
  invoke: (channel: string, ...args: unknown[]) => Promise<any>
}

function createInMemoryIpc(): InMemoryIpc {
  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  const ipc: IpcMainLike = {
    handle(channel, handler) {
      handlers.set(channel, handler)
    },
    removeHandler(channel) {
      handlers.delete(channel)
    }
  }
  return {
    ipc,
    invoke: async (channel, ...args) => {
      const fn = handlers.get(channel)
      if (!fn) {
        throw new Error(`No IPC handler registered for channel: ${channel}`)
      }
      return await fn({ sender: {} }, ...args)
    }
  }
}

describe('Document Preview IPC Handlers (Real SQLite + In-Memory IPC)', () => {
  let db: Database.Database
  let bridge: InMemoryIpc

  beforeEach(() => {
    db = new Database(':memory:')
    db.pragma('foreign_keys = ON')
    initializeDatabase(db, 'Belge Önizleme Test Kurumu', '1.0.0-test', 'temin360')

    const workspace: WorkspaceLike = {
      getDb: () => db as unknown as MainDb,
      recordMutation: () => {},
      isDirty: () => false,
      save: () => {}
    }

    bridge = createInMemoryIpc()
    registerProcurementIpc({
      ipc: bridge.ipc,
      workspace,
      skipSenderGuard: true
    })
  })

  afterEach(() => {
    db.close()
  })

  it('registers canonical preview IPC channels', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const refRes = await client.getPreviewReferenceLists()
    expect(refRes.success).toBe(true)
    if (refRes.success) {
      expect(Array.isArray(refRes.data.personel)).toBe(true)
      expect(Array.isArray(refRes.data.birim)).toBe(true)
    }

    const raw = await bridge.invoke(IPC_PROCUREMENT_CHANNELS.GET_PREVIEW_DOSYA_LISTS, {
      dosyaId: 999999
    })
    expect(raw.success).toBe(true)
  })

  it('returns active personel, birim, dossier-linked firma (with fallback), and resolved komisyon', async () => {
    const p1 = Number(
      db
        .prepare(
          'INSERT INTO TANIM_Personel (ad_soyad, unvan, gorev, birim, aktif_mi) VALUES (?, ?, ?, ?, 1)'
        )
        .run('Ahmet Yılmaz', 'Şube Müdürü', 'Müdür', 'Satın Alma').lastInsertRowid
    )
    db.prepare(
      'INSERT INTO TANIM_Personel (ad_soyad, unvan, gorev, birim, aktif_mi) VALUES (?, ?, ?, ?, 0)'
    ).run('Pasif Personel', 'Memur', 'Memur', 'Arşiv')

    db.prepare(
      'INSERT INTO TANIM_Birim (ad, birim_adi, aktif_mi) VALUES (?, ?, 1)'
    ).run('Satın Alma', 'Satın Alma Birimi')

    const f1 = Number(
      db
        .prepare('INSERT INTO TANIM_Firma (unvan, vergi_no) VALUES (?, ?)')
        .run('Alpha Ticaret Ltd.', '1111111111').lastInsertRowid
    )
    db.prepare('INSERT INTO TANIM_Firma (unvan, vergi_no) VALUES (?, ?)').run(
      'Beta Bilişim A.Ş.',
      '2222222222'
    )

    const d1 = Number(
      db
        .prepare(
          'INSERT INTO DATA_TeminDosyasi (temin_no, konu, tur, is_deleted) VALUES (?, ?, ?, 0)'
        )
        .run('2026/1', 'Kırtasiye', 'mal').lastInsertRowid
    )
    const d2 = Number(
      db
        .prepare(
          'INSERT INTO DATA_TeminDosyasi (temin_no, konu, tur, is_deleted) VALUES (?, ?, ?, 0)'
        )
        .run('2026/2', 'Boş Dosya', 'mal').lastInsertRowid
    )

    db.prepare(
      'INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan) VALUES (?, ?, ?)'
    ).run(d1, f1, 'Alpha Ticaret Ltd.')

    // Komisyon satırında generic unvan varsa TANIM_Personel.unvan ile çözümlenmeli
    db.prepare(
      `INSERT INTO DATA_TeminKomisyon (temin_dosya_id, komisyon_id, personel_id, ad_soyad, unvan, gorev, belgede_goster)
       VALUES (?, ?, ?, ?, ?, ?, 1)`
    ).run(d1, 1, p1, 'Ahmet Yılmaz', 'Komisyon Başkanı', 'Başkan')

    const client = createProcurementIpcClient({ invoke: bridge.invoke })

    // d1: sadece bağlı firma (Alpha) dönmeli
    const res1 = await client.getPreviewDosyaLists(d1)
    expect(res1.success).toBe(true)
    if (!res1.success) return

    expect(res1.data.personel.some((p) => p.ad_soyad === 'Ahmet Yılmaz')).toBe(true)
    expect(res1.data.personel.some((p) => p.ad_soyad === 'Pasif Personel')).toBe(false)
    expect(res1.data.birim.some((b) => b.birim_adi === 'Satın Alma Birimi')).toBe(true)
    expect(res1.data.firma).toHaveLength(1)
    expect(res1.data.firma[0].unvan).toBe('Alpha Ticaret Ltd.')
    expect(res1.data.komisyon).toHaveLength(1)
    expect(res1.data.komisyon[0].resolved_ad_soyad).toBe('Ahmet Yılmaz')
    expect(res1.data.komisyon[0].resolved_unvan).toBe('Şube Müdürü')

    // d2: bağlı firma olmadığından TANIM_Firma fallback listesi dönmeli
    const res2 = await client.getPreviewDosyaLists(d2)
    expect(res2.success).toBe(true)
    if (!res2.success) return
    expect(res2.data.firma).toHaveLength(2)
  })

  it('updates DATA_TeminDosyasi header fields via syncPreviewDossierHeader', async () => {
    const d1 = Number(
      db
        .prepare(
          'INSERT INTO DATA_TeminDosyasi (temin_no, konu, tur, is_deleted) VALUES (?, ?, ?, 0)'
        )
        .run('2026/1', 'Donanım', 'mal').lastInsertRowid
    )

    const client = createProcurementIpcClient({ invoke: bridge.invoke })

    const updateRes = await client.syncPreviewDossierHeader({
      dosyaId: d1,
      sunulacakMakam: 'BELEDİYE BAŞKANLIĞINA',
      evrakSayisi: '96904102-934.02-0017',
      teminNo: '2026/17'
    })
    expect(updateRes.success).toBe(true)
    if (updateRes.success) {
      expect(updateRes.data.updated).toBe(true)
      expect(updateRes.data.changes).toBe(1)
    }

    const row = db
      .prepare('SELECT sunulacak_makam, evrak_sayisi, temin_no FROM DATA_TeminDosyasi WHERE id = ?')
      .get(d1) as { sunulacak_makam: string; evrak_sayisi: string; temin_no: string }
    expect(row.sunulacak_makam).toBe('BELEDİYE BAŞKANLIĞINA')
    expect(row.evrak_sayisi).toBe('96904102-934.02-0017')
    expect(row.temin_no).toBe('2026/17')

    const missingRes = await client.syncPreviewDossierHeader({
      dosyaId: 999999,
      sunulacakMakam: 'OLMAYAN DOSYA'
    })
    expect(missingRes.success).toBe(true)
    if (missingRes.success) {
      expect(missingRes.data.updated).toBe(false)
      expect(missingRes.data.changes).toBe(0)
    }

    const invalidRes = await client.syncPreviewDossierHeader({
      dosyaId: 0,
      sunulacakMakam: 'GEÇERSİZ'
    })
    expect(invalidRes.success).toBe(false)
  })

  it('returns kurum info via getPreviewKurumInfo', async () => {
    db.prepare('UPDATE TANIM_Kurum SET kurum_adi = ?, il = ?, ilce = ? WHERE id = 1').run(
      'Belge Önizleme Test Kurumu',
      'Karaman',
      'Merkez'
    )
    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const res = await client.getPreviewKurumInfo()
    expect(res.success).toBe(true)
    if (res.success && res.data) {
      expect(res.data.kurum_adi).toBe('Belge Önizleme Test Kurumu')
      expect(res.data.il).toBe('Karaman')
      expect(res.data.ilce).toBe('Merkez')
    }
  })

  it('returns saved snapshot data via preloadPreviewDocument without renderer SQL', async () => {
    const d1 = Number(
      db
        .prepare(
          'INSERT INTO DATA_TeminDosyasi (temin_no, konu, tur, is_deleted) VALUES (?, ?, ?, 0)'
        )
        .run('2026/10', 'Test Alımı', 'mal').lastInsertRowid
    )
    db.prepare(
      `INSERT INTO DATA_TeminBelgeSnapshot (document_id, dosya_id, sablon_kodu, scope_key, veri_json, is_deleted)
       VALUES (?, ?, ?, 'default', ?, 0)`
    ).run(
      'doc-test-preload-1',
      d1,
      'harcama_talimati',
      JSON.stringify({ konu: 'Snapshot Konusu', ozelAlan: 'Korunmalı' })
    )

    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const res = await client.preloadPreviewDocument({
      dosyaId: d1,
      templateId: 'harcama_talimati',
      scopeKey: 'default'
    })

    expect(res.success).toBe(true)
    if (!res.success) return
    expect(res.data.resolvedData.konu).toBe('Snapshot Konusu')
    expect(res.data.resolvedData.ozelAlan).toBe('Korunmalı')
  })
})
