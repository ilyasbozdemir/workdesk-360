// @vitest-environment node
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import Database from 'better-sqlite3'
import type { IpcMainLike } from '@temin360/direct-procurement-core'
import { initializeDatabase } from '../../database/index'
import type { MainDb, WorkspaceLike } from '../../infrastructure/MainSqlExecutor'
import { IPC_AMBAR_CHANNELS, registerAmbarIpcHandlers } from '../warehouse.ipc'

interface InMemoryIpc {
  ipc: IpcMainLike
  invoke: <T = any>(channel: string, ...args: unknown[]) => Promise<{ success: boolean; data?: T; error?: string }>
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
      return (await fn({ sender: {} }, ...args)) as { success: boolean; data?: any; error?: string }
    }
  }
}

describe('Ambar IPC Handlers (Real SQLite + In-Memory IPC)', () => {
  let db: Database.Database
  let bridge: InMemoryIpc
  let mutations: Array<{ table: string; action: string; count: number }>
  let saveCalls: number

  beforeEach(() => {
    db = new Database(':memory:')
    db.pragma('foreign_keys = ON')
    initializeDatabase(db, 'Ambar Test Kurumu', '1.0.0-test', 'temin360')

    mutations = []
    saveCalls = 0

    const workspace: WorkspaceLike = {
      getDb: () => db as unknown as MainDb,
      recordMutation: (table, action, count) => {
        mutations.push({ table, action, count })
      },
      isDirty: () => mutations.length > 0,
      save: () => {
        saveCalls += 1
      }
    }

    bridge = createInMemoryIpc()
    registerAmbarIpcHandlers({
      ipc: bridge.ipc,
      workspace,
      skipSenderGuard: true
    })

    // TİF ve hareket testleri için bir adet temin dosyası ekle
    db.prepare(`INSERT INTO DATA_TeminDosyasi (id, konu) VALUES (1, 'Kırtasiye Alımı')`).run()
  })

  afterEach(() => {
    db.close()
  })

  it('TANIM_Ambar CRUD (ekleme, listeleme, güncelleme, silme) çalışır', async () => {
    const createRes = await bridge.invoke<{ lastInsertRowid: number }>(IPC_AMBAR_CHANNELS.CREATE, {
      ambar_adi: 'Merkez Ambar',
      aciklama: 'Ana depo',
      adres: 'Atatürk Cad. No:1',
      semt: 'Merkez',
      posta_kodu: '06000',
      sehir: 'Ankara',
      telefon: '03121112233',
      faks: '',
      web_adresi: '',
      email: 'ambar@test.gov.tr',
      tasinir_kodu: '150.01',
      tasinir_adi: 'Tüketim Malları'
    })
    expect(createRes.success).toBe(true)
    const ambarId = createRes.data!.lastInsertRowid
    expect(ambarId).toBeGreaterThan(0)

    const listRes = await bridge.invoke<Array<Record<string, any>>>(IPC_AMBAR_CHANNELS.LIST)
    expect(listRes.success).toBe(true)
    expect(listRes.data).toHaveLength(1)
    expect(listRes.data![0].ambar_adi).toBe('Merkez Ambar')
    expect(listRes.data![0].tasinir_kodu).toBe('150.01')

    const updateRes = await bridge.invoke(IPC_AMBAR_CHANNELS.UPDATE, {
      id: ambarId,
      data: {
        ambar_adi: 'Merkez Ana Ambar',
        sehir: 'İstanbul',
        tasinir_kodu: '150.02'
      }
    })
    expect(updateRes.success).toBe(true)

    const afterUpdate = await bridge.invoke<Array<Record<string, any>>>(IPC_AMBAR_CHANNELS.LIST)
    expect(afterUpdate.data![0].ambar_adi).toBe('Merkez Ana Ambar')
    expect(afterUpdate.data![0].sehir).toBe('İstanbul')
    expect(afterUpdate.data![0].tasinir_kodu).toBe('150.02')

    const deleteRes = await bridge.invoke(IPC_AMBAR_CHANNELS.DELETE, ambarId)
    expect(deleteRes.success).toBe(true)

    const afterDelete = await bridge.invoke<Array<Record<string, any>>>(IPC_AMBAR_CHANNELS.LIST)
    expect(afterDelete.data).toHaveLength(0)
    expect(saveCalls).toBeGreaterThanOrEqual(3)
  })

  it('Hareket ekleme yeni stok oluşturur, mevcut stoğu günceller ve boş tasinir_kodu eski kodu korur', async () => {
    const ambarRes = await bridge.invoke<{ lastInsertRowid: number }>(IPC_AMBAR_CHANNELS.CREATE, {
      ambar_adi: 'Birim Ambarı'
    })
    const ambarId = ambarRes.data!.lastInsertRowid

    // 1. İlk giriş: stok yok, yeni satır oluşmalı
    const giris1 = await bridge.invoke(IPC_AMBAR_CHANNELS.CREATE_HAREKET, {
      ambar_id: ambarId,
      hareket_turu: 'giris',
      tasinir_kodu: '150.01.01',
      kalem_adi: 'A4 Fotokopi Kağıdı',
      miktar: 100,
      olcu_birimi: 'Kutu',
      birim_fiyat: 50,
      belge_turu: 'FATURA',
      belge_no: 'F-001'
    })
    expect(giris1.success).toBe(true)

    let stoklar = await bridge.invoke<Array<Record<string, any>>>(
      IPC_AMBAR_CHANNELS.LIST_STOK,
      ambarId
    )
    expect(stoklar.data).toHaveLength(1)
    expect(stoklar.data![0].toplam_miktar).toBe(100)
    expect(stoklar.data![0].birim_fiyat).toBe(50)
    expect(stoklar.data![0].toplam_tutar).toBe(5000)
    expect(stoklar.data![0].tasinir_kodu).toBe('150.01.01')

    // 2. İkinci giriş: tasinir_kodu boş -> eski '150.01.01' korunmalı
    const giris2 = await bridge.invoke(IPC_AMBAR_CHANNELS.CREATE_HAREKET, {
      ambar_id: ambarId,
      hareket_turu: 'giris',
      tasinir_kodu: '',
      kalem_adi: 'A4 Fotokopi Kağıdı',
      miktar: 25,
      birim_fiyat: 0
    })
    expect(giris2.success).toBe(true)

    stoklar = await bridge.invoke<Array<Record<string, any>>>(IPC_AMBAR_CHANNELS.LIST_STOK, ambarId)
    expect(stoklar.data).toHaveLength(1)
    expect(stoklar.data![0].toplam_miktar).toBe(125)
    expect(stoklar.data![0].birim_fiyat).toBe(50)
    expect(stoklar.data![0].tasinir_kodu).toBe('150.01.01')

    // 3. Çıkış: stok miktarı 0 altına düşmemeli
    const cikis = await bridge.invoke(IPC_AMBAR_CHANNELS.CREATE_HAREKET, {
      ambar_id: ambarId,
      hareket_turu: 'cikis',
      kalem_adi: 'A4 Fotokopi Kağıdı',
      miktar: 200
    })
    expect(cikis.success).toBe(true)

    stoklar = await bridge.invoke<Array<Record<string, any>>>(IPC_AMBAR_CHANNELS.LIST_STOK, ambarId)
    expect(stoklar.data![0].toplam_miktar).toBe(0)
    expect(stoklar.data![0].tasinir_kodu).toBe('150.01.01')

    const hareketler = await bridge.invoke<Array<Record<string, any>>>(
      IPC_AMBAR_CHANNELS.LIST_HAREKET,
      ambarId
    )
    expect(hareketler.success, hareketler.error).toBe(true)
    expect(hareketler.data).toHaveLength(3)
    expect(hareketler.data![0].ambar_adi).toBe('Birim Ambarı')
  })

  it('TİF oluşturma (DATA_TIF + DATA_TIF_Kalem + DATA_AmbarHareket + DATA_AmbarStok) atomik çalışır ve tekrarlı kalemi birleştirir', async () => {
    const ambarRes = await bridge.invoke<{ lastInsertRowid: number }>(IPC_AMBAR_CHANNELS.CREATE, {
      ambar_adi: 'TİF Ambarı'
    })
    const ambarId = ambarRes.data!.lastInsertRowid

    const tifRes = await bridge.invoke<{ tifId: number }>(IPC_AMBAR_CHANNELS.CREATE_TIF, {
      temin_dosya_id: 1,
      ambar_id: ambarId,
      fis_no: 'TIF-2026-001',
      fis_tarihi: '2026-12-27',
      fis_turu: 'giris',
      aciklama: 'Dosyadan aktarım',
      durum: 'onaylandi',
      kalemler: [
        {
          kalem_adi: 'Toner',
          miktar: 4,
          olcu_birimi: 'Adet',
          birim_fiyat: 500,
          tasinir_kodu: '150.03.01'
        },
        {
          kalem_adi: 'Toner',
          miktar: 2,
          olcu_birimi: 'Adet',
          birim_fiyat: 500,
          tasinir_kodu: '150.03.01'
        },
        {
          kalem_adi: 'Kalem Seti',
          miktar: 10,
          olcu_birimi: 'Paket',
          birim_fiyat: 100,
          tasinir_kodu: '150.01.01'
        }
      ]
    })

    expect(tifRes.success).toBe(true)
    const tifId = tifRes.data!.tifId
    expect(tifId).toBeGreaterThan(0)

    const tifList = await bridge.invoke<Array<Record<string, any>>>(IPC_AMBAR_CHANNELS.LIST_TIF, 1)
    expect(tifList.success, tifList.error).toBe(true)
    expect(tifList.data).toHaveLength(1)
    expect(tifList.data![0].kalem_sayisi).toBe(3)
    expect(tifList.data![0].toplam_tutar).toBe(4000)
    expect(tifList.data![0].ambar_adi).toBe('TİF Ambarı')

    const kalemRows = db
      .prepare('SELECT * FROM DATA_TIF_Kalem WHERE tif_id = ?')
      .all(tifId) as Array<Record<string, any>>
    expect(kalemRows).toHaveLength(3)

    const stokList = await bridge.invoke<Array<Record<string, any>>>(
      IPC_AMBAR_CHANNELS.LIST_STOK,
      ambarId
    )
    expect(stokList.data).toHaveLength(2)
    const toner = stokList.data!.find((s) => s.kalem_adi === 'Toner')
    expect(toner?.toplam_miktar).toBe(6)
    expect(toner?.tasinir_kodu).toBe('150.03.01')

    // TİF durum güncelleme
    const durumRes = await bridge.invoke(IPC_AMBAR_CHANNELS.UPDATE_TIF_DURUM, {
      id: tifId,
      durum: 'iptal'
    })
    expect(durumRes.success).toBe(true)

    const updatedTif = await bridge.invoke<Array<Record<string, any>>>(IPC_AMBAR_CHANNELS.LIST_TIF)
    expect(updatedTif.data![0].durum).toBe('iptal')

    // TİF silme (DATA_TIF_Kalem temizliği dahil)
    const delRes = await bridge.invoke(IPC_AMBAR_CHANNELS.DELETE_TIF, tifId)
    expect(delRes.success).toBe(true)

    expect(
      (db.prepare('SELECT COUNT(*) as c FROM DATA_TIF').get() as { c: number }).c
    ).toBe(0)
    expect(
      (db.prepare('SELECT COUNT(*) as c FROM DATA_TIF_Kalem').get() as { c: number }).c
    ).toBe(0)
  })

  it('TİF oluşturma sırasında ara adımda hata olursa tüm transaction geri alınır (kısmi veri kalmaz)', async () => {
    const ambarRes = await bridge.invoke<{ lastInsertRowid: number }>(IPC_AMBAR_CHANNELS.CREATE, {
      ambar_adi: 'Rollback Ambarı'
    })
    const ambarId = ambarRes.data!.lastInsertRowid

    // DATA_AmbarHareket insert'inde hata fırlatacak trigger
    db.exec(`
      CREATE TRIGGER trg_fail_hareket
      BEFORE INSERT ON DATA_AmbarHareket
      WHEN NEW.kalem_adi = 'PATLAYAN_KALEM'
      BEGIN
        SELECT RAISE(ABORT, 'Simüle edilen hareket hatası');
      END;
    `)

    const res = await bridge.invoke(IPC_AMBAR_CHANNELS.CREATE_TIF, {
      temin_dosya_id: 1,
      ambar_id: ambarId,
      fis_no: 'TIF-FAIL-001',
      fis_tarihi: '2026-12-27',
      fis_turu: 'giris',
      kalemler: [
        { kalem_adi: 'Geçerli Kalem', miktar: 5, birim_fiyat: 10, tasinir_kodu: '150.01.01' },
        { kalem_adi: 'PATLAYAN_KALEM', miktar: 3, birim_fiyat: 20, tasinir_kodu: '150.01.02' }
      ]
    })

    expect(res.success).toBe(false)
    expect(res.error).toContain('Simüle edilen hareket hatası')

    // Hiçbir tabloda kısmi kayıt kalmamalı
    expect((db.prepare('SELECT COUNT(*) as c FROM DATA_TIF').get() as { c: number }).c).toBe(0)
    expect((db.prepare('SELECT COUNT(*) as c FROM DATA_TIF_Kalem').get() as { c: number }).c).toBe(
      0
    )
    expect(
      (db.prepare('SELECT COUNT(*) as c FROM DATA_AmbarHareket').get() as { c: number }).c
    ).toBe(0)
    expect(
      (db.prepare('SELECT COUNT(*) as c FROM DATA_AmbarStok').get() as { c: number }).c
    ).toBe(0)
  })

  it('Hareket ekleme sırasında stok güncellemesi hata verirse hareket de geri alınır', async () => {
    const ambarRes = await bridge.invoke<{ lastInsertRowid: number }>(IPC_AMBAR_CHANNELS.CREATE, {
      ambar_adi: 'Rollback Hareket Ambarı'
    })
    const ambarId = ambarRes.data!.lastInsertRowid

    db.exec(`
      CREATE TRIGGER trg_fail_stok
      BEFORE INSERT ON DATA_AmbarStok
      WHEN NEW.kalem_adi = 'HATA_STOK'
      BEGIN
        SELECT RAISE(ABORT, 'Simüle edilen stok hatası');
      END;
    `)

    const res = await bridge.invoke(IPC_AMBAR_CHANNELS.CREATE_HAREKET, {
      ambar_id: ambarId,
      hareket_turu: 'giris',
      kalem_adi: 'HATA_STOK',
      miktar: 10,
      birim_fiyat: 15
    })

    expect(res.success).toBe(false)
    expect(res.error).toContain('Simüle edilen stok hatası')
    expect(
      (db.prepare('SELECT COUNT(*) as c FROM DATA_AmbarHareket').get() as { c: number }).c
    ).toBe(0)
    expect(
      (db.prepare('SELECT COUNT(*) as c FROM DATA_AmbarStok').get() as { c: number }).c
    ).toBe(0)
  })

  it('Geçersiz ID, tür ve durum parametrelerini reddeder', async () => {
    expect((await bridge.invoke(IPC_AMBAR_CHANNELS.UPDATE, { id: -1, data: { ambar_adi: 'X' } })).success).toBe(false)
    expect((await bridge.invoke(IPC_AMBAR_CHANNELS.DELETE, 0)).success).toBe(false)
    expect((await bridge.invoke(IPC_AMBAR_CHANNELS.DELETE_TIF, 'abc')).success).toBe(false)
    expect(
      (await bridge.invoke(IPC_AMBAR_CHANNELS.UPDATE_TIF_DURUM, { id: 1, durum: 'bilinmeyen' }))
        .success
    ).toBe(false)
    expect(
      (
        await bridge.invoke(IPC_AMBAR_CHANNELS.CREATE_HAREKET, {
          ambar_id: 1,
          hareket_turu: 'gecersiz',
          kalem_adi: 'Test',
          miktar: 1
        })
      ).success
    ).toBe(false)
    expect(
      (
        await bridge.invoke(IPC_AMBAR_CHANNELS.CREATE_TIF, {
          temin_dosya_id: 0,
          ambar_id: 1,
          fis_no: 'T-1',
          fis_tarihi: '2026-12-27',
          fis_turu: 'giris',
          kalemler: []
        })
      ).success
    ).toBe(false)
  })

  it('P0.1: Doğrudan IPC üzerinden hizmet, lisans ve yapım işi TİF girişimini engeller', async () => {
    const ambar = await bridge.invoke<{ lastInsertRowid: number }>(IPC_AMBAR_CHANNELS.CREATE, {
      ambar_adi: 'Güvenlik Test Ambarı'
    })
    const ambarId = ambar.data!.lastInsertRowid

    db.prepare(`INSERT INTO DATA_TeminDosyasi (id, konu, tur) VALUES (10, 'Temizlik Hizmeti', 'hizmet')`).run()
    db.prepare(`INSERT INTO DATA_TeminDosyasi (id, konu, tur) VALUES (11, 'Bina Onarım', 'yapim_isi')`).run()
    db.prepare(`INSERT INTO DATA_TeminDosyasi (id, konu, tur) VALUES (12, 'Mal Dosyası', 'mal')`).run()
    db.prepare(
      `INSERT INTO DATA_TeminKalem (id, temin_dosya_id, kalem_adi, tipi, miktar, tasinir_kodu) VALUES (101, 12, 'Yıllık Yazılım Lisansı', 'Lisans', 1, '260.01')`
    ).run()

    const hizmetRes = await bridge.invoke(IPC_AMBAR_CHANNELS.CREATE_TIF, {
      temin_dosya_id: 10,
      ambar_id: ambarId,
      fis_no: 'TIF-H',
      fis_tarihi: '2027-01-01',
      fis_turu: 'giris',
      kalemler: [{ kalem_adi: 'Temizlik', miktar: 1, tasinir_kodu: '150.01.01' }]
    })
    expect(hizmetRes.success).toBe(false)

    const yapimRes = await bridge.invoke(IPC_AMBAR_CHANNELS.CREATE_TIF, {
      temin_dosya_id: 11,
      ambar_id: ambarId,
      fis_no: 'TIF-Y',
      fis_tarihi: '2027-01-01',
      fis_turu: 'giris',
      kalemler: [{ kalem_adi: 'Çatı Tamiri', miktar: 1, tasinir_kodu: '258.01' }]
    })
    expect(yapimRes.success).toBe(false)

    const lisansKalemRes = await bridge.invoke(IPC_AMBAR_CHANNELS.CREATE_TIF, {
      temin_dosya_id: 12,
      ambar_id: ambarId,
      fis_no: 'TIF-L',
      fis_tarihi: '2027-01-01',
      fis_turu: 'giris',
      kalemler: [{ temin_kalem_id: 101, kalem_adi: 'Yıllık Yazılım Lisansı', miktar: 1, tasinir_kodu: '260.01' }]
    })
    expect(lisansKalemRes.success).toBe(false)

    expect((db.prepare('SELECT COUNT(*) as c FROM DATA_TIF').get() as { c: number }).c).toBe(0)
  })

  it('P0.1: Boş taşınır kodu, boş ambar, sıfır/negatif miktar ve kısmen geçersiz kalem listesini reddeder', async () => {
    const ambar = await bridge.invoke<{ lastInsertRowid: number }>(IPC_AMBAR_CHANNELS.CREATE, {
      ambar_adi: 'Kontrol Ambarı'
    })
    const ambarId = ambar.data!.lastInsertRowid

    expect(
      (
        await bridge.invoke(IPC_AMBAR_CHANNELS.CREATE_TIF, {
          temin_dosya_id: 1,
          ambar_id: ambarId,
          fis_no: 'TIF-BOS',
          fis_tarihi: '2027-01-01',
          fis_turu: 'giris',
          kalemler: [{ kalem_adi: 'Kağıt', miktar: 5, tasinir_kodu: '   ' }]
        })
      ).success
    ).toBe(false)

    expect(
      (
        await bridge.invoke(IPC_AMBAR_CHANNELS.CREATE_TIF, {
          temin_dosya_id: 1,
          ambar_id: 0,
          fis_no: 'TIF-AMBAR',
          fis_tarihi: '2027-01-01',
          fis_turu: 'giris',
          kalemler: [{ kalem_adi: 'Kağıt', miktar: 5, tasinir_kodu: '150.01.01' }]
        })
      ).success
    ).toBe(false)

    expect(
      (
        await bridge.invoke(IPC_AMBAR_CHANNELS.CREATE_TIF, {
          temin_dosya_id: 1,
          ambar_id: ambarId,
          fis_no: 'TIF-MIKTAR',
          fis_tarihi: '2027-01-01',
          fis_turu: 'giris',
          kalemler: [{ kalem_adi: 'Kağıt', miktar: 0, tasinir_kodu: '150.01.01' }]
        })
      ).success
    ).toBe(false)

    // Birden fazla kalemden yalnızca biri geçersiz
    expect(
      (
        await bridge.invoke(IPC_AMBAR_CHANNELS.CREATE_TIF, {
          temin_dosya_id: 1,
          ambar_id: ambarId,
          fis_no: 'TIF-KARMA',
          fis_tarihi: '2027-01-01',
          fis_turu: 'giris',
          kalemler: [
            { kalem_adi: 'Geçerli Kağıt', miktar: 5, tasinir_kodu: '150.01.01' },
            { kalem_adi: 'Kodsuz Kalem', miktar: 2, tasinir_kodu: '' }
          ]
        })
      ).success
    ).toBe(false)

    // Geçerli mal alımında TİF oluşturulabilmeli
    const validRes = await bridge.invoke<{ tifId: number }>(IPC_AMBAR_CHANNELS.CREATE_TIF, {
      temin_dosya_id: 1,
      ambar_id: ambarId,
      fis_no: 'TIF-OK',
      fis_tarihi: '2027-01-01',
      fis_turu: 'giris',
      kalemler: [{ kalem_adi: 'Geçerli Kağıt', miktar: 5, tasinir_kodu: '150.01.01' }]
    })
    expect(validRes.success).toBe(true)
    expect(validRes.data!.tifId).toBeGreaterThan(0)
    expect((db.prepare('SELECT COUNT(*) as c FROM DATA_TIF').get() as { c: number }).c).toBe(1)
  })
})
