// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import Database from 'better-sqlite3'
import {
  createProcurementIpcClient,
  IPC_PROCUREMENT_CHANNELS,
  type BirimInputDto,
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

const baseBirim = (overrides?: Partial<BirimInputDto>): BirimInputDto => ({
  birim_adi: 'Fen İşleri Müdürlüğü',
  antet_ek_satir: 'FEN İŞLERİ MÜDÜRLÜĞÜ',
  ihtiyac_yeri_eki: '[]',
  sunum_makami: 'Başkanlık Makamı',
  e_butce: '01',
  say2000i: '100',
  dtvt_kodu: '12345678',
  detsis_kodu: '12345678',
  muhasebe_kodu: '38220',
  muhasebe_adi: 'Mali Hizmetler',
  harcama_kodu: '38.22.00.01',
  harcama_adi: 'Fen İşleri',
  ayrintili_bilgi_personel: '',
  ilgili_personel_id: null,
  ...overrides
})

describe('Birimler IPC Handler (Real SQLite + In-Memory IPC)', () => {
  let db: Database.Database
  let bridge: InMemoryIpc

  beforeEach(() => {
    db = new Database(':memory:')
    db.pragma('foreign_keys = ON')
    initializeDatabase(db, 'Birimler Test Kurumu', '1.0.0-test', 'temin360')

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

  it('registers all canonical procurement:birimler:* channels', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const listRes = await client.listBirimler()
    const personelRes = await client.listBirimPersoneller()
    const kodRes = await client.listKurumsalKodlar()

    expect(listRes.success).toBe(true)
    expect(personelRes.success).toBe(true)
    expect(kodRes.success).toBe(true)
    expect(IPC_PROCUREMENT_CHANNELS.BIRIMLER_LIST).toBe('procurement:birimler:list')
  })

  it('performs unit CRUD and computes personel_sayisi accurately', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })

    const createRes = await client.createBirim(baseBirim())
    expect(createRes.success).toBe(true)
    if (!createRes.success) return
    const birimId = createRes.data.id
    expect(birimId).toBeGreaterThan(0)

    const addP = await client.addPersonelToBirim({
      birimId,
      birimAdi: 'Fen İşleri Müdürlüğü',
      ad_soyad: 'Ahmet Yılmaz',
      unvan: 'Mühendis',
      gorev: 'Birim Sorumlusu',
      sicil_no: 'S-101',
      telefon: '05551112233',
      eposta: 'ahmet@kurum.gov.tr',
      setAsIlgiliPersonel: true
    })
    expect(addP.success).toBe(true)
    if (!addP.success) return
    const personelId = addP.data.id
    expect(personelId).toBeGreaterThan(0)

    // Unvan geçmişi ve ilgili_personel_id atomik kaydedilmeli
    const unvanRows = db
      .prepare('SELECT * FROM TANIM_PersonelUnvanGecmisi WHERE personel_id = ?')
      .all(personelId) as { unvan: string; birim: string }[]
    expect(unvanRows).toHaveLength(1)
    expect(unvanRows[0].unvan).toBe('Mühendis')
    expect(unvanRows[0].birim).toBe('Fen İşleri Müdürlüğü')

    const listAfterCreate = await client.listBirimler()
    expect(listAfterCreate.success).toBe(true)
    if (!listAfterCreate.success) return
    const created = listAfterCreate.data.find((b) => b.id === birimId)!
    expect(created).toBeDefined()
    expect(created.personel_sayisi).toBe(1)
    expect(created.ilgili_personel_id).toBe(personelId)
    expect(created.ayrintili_bilgi_personel).toBe('Ahmet Yılmaz')

    // Güncellemede bağlı personelin birim adı senkronize edilmeli
    const updRes = await client.updateBirim(birimId, {
      birim_adi: 'Destek Hizmetleri Müdürlüğü'
    })
    expect(updRes.success).toBe(true)

    const personelRow = db
      .prepare('SELECT birim, birim_id FROM TANIM_Personel WHERE id = ?')
      .get(personelId) as { birim: string | null; birim_id: number | null }
    expect(personelRow.birim).toBe('Destek Hizmetleri Müdürlüğü')
    expect(personelRow.birim_id).toBe(birimId)
  })

  it('assigns and removes personel atomically and clears ilgili_personel_id when removed', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })

    const bRes = await client.createBirim(baseBirim({ birim_adi: 'Bilgi İşlem' }))
    expect(bRes.success).toBe(true)
    if (!bRes.success) return
    const birimId = bRes.data.id

    // Mevcut iki personel ekle
    const p1 = Number(
      db
        .prepare("INSERT INTO TANIM_Personel (ad_soyad, unvan, aktif_mi) VALUES ('Veli Kaya', 'Uzman', 1)")
        .run().lastInsertRowid
    )
    const p2 = Number(
      db
        .prepare("INSERT INTO TANIM_Personel (ad_soyad, unvan, aktif_mi) VALUES ('Ayşe Demir', 'Teknisyen', 1)")
        .run().lastInsertRowid
    )

    const assignRes = await client.assignPersonelToBirim({
      personelIds: [p1, p2],
      birimId,
      birimAdi: 'Bilgi İşlem'
    })
    expect(assignRes.success).toBe(true)
    if (assignRes.success) {
      expect(assignRes.data.updatedCount).toBe(2)
    }

    // p1'i ilgili personel yap
    db.prepare('UPDATE TANIM_Birim SET ilgili_personel_id = ? WHERE id = ?').run(p1, birimId)

    const removeRes = await client.removePersonelFromBirim({ personelId: p1, birimId })
    expect(removeRes.success).toBe(true)

    const p1After = db
      .prepare('SELECT birim, birim_id FROM TANIM_Personel WHERE id = ?')
      .get(p1) as { birim: string | null; birim_id: number | null }
    expect(p1After.birim).toBeNull()
    expect(p1After.birim_id).toBeNull()

    const bAfter = db
      .prepare('SELECT ilgili_personel_id FROM TANIM_Birim WHERE id = ?')
      .get(birimId) as { ilgili_personel_id: number | null }
    expect(bAfter.ilgili_personel_id).toBeNull()
  })

  it('cleans TANIM_Personel and DATA_TeminDosyasi references atomically on unit delete', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })

    const bRes = await client.createBirim(baseBirim({ birim_adi: 'Silinecek Birim' }))
    expect(bRes.success).toBe(true)
    if (!bRes.success) return
    const birimId = bRes.data.id

    const pId = Number(
      db
        .prepare(
          'INSERT INTO TANIM_Personel (ad_soyad, birim, birim_id, aktif_mi) VALUES (?, ?, ?, 1)'
        )
        .run('Mehmet Öz', 'Silinecek Birim', birimId).lastInsertRowid
    )
    const dId = Number(
      db
        .prepare(
          "INSERT INTO DATA_TeminDosyasi (temin_no, konu, tur, birim_id, is_deleted) VALUES ('DT-2026-099', 'Test Alım', 'mal', ?, 0)"
        )
        .run(birimId).lastInsertRowid
    )

    const delRes = await client.deleteBirim(birimId)
    expect(delRes.success).toBe(true)

    const birimCount = db
      .prepare('SELECT COUNT(*) as c FROM TANIM_Birim WHERE id = ?')
      .get(birimId) as { c: number }
    expect(birimCount.c).toBe(0)

    const pAfter = db
      .prepare('SELECT birim, birim_id FROM TANIM_Personel WHERE id = ?')
      .get(pId) as { birim: string | null; birim_id: number | null }
    expect(pAfter.birim).toBeNull()
    expect(pAfter.birim_id).toBeNull()

    const dAfter = db
      .prepare('SELECT birim_id FROM DATA_TeminDosyasi WHERE id = ?')
      .get(dId) as { birim_id: number | null }
    expect(dAfter.birim_id).toBeNull()
  })

  it('lists active kurumsal codes from TANIM_KodSozlugu', async () => {
    db.prepare(
      "INSERT INTO TANIM_KodSozlugu (tur, kod, aciklama, aktif_mi) VALUES ('kurumsal', '38.22', 'Merkez Teşkilatı', 1)"
    ).run()
    db.prepare(
      "INSERT INTO TANIM_KodSozlugu (tur, kod, aciklama, aktif_mi) VALUES ('ekonomik', '03.2', 'Tüketime Yönelik Mal', 1)"
    ).run()
    db.prepare(
      "INSERT INTO TANIM_KodSozlugu (tur, kod, aciklama, aktif_mi) VALUES ('kurumsal', '99.99', 'Pasif Birim', 0)"
    ).run()

    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const res = await client.listKurumsalKodlar()
    expect(res.success).toBe(true)
    if (!res.success) return

    expect(res.data.some((k) => k.kod === '38.22' && k.aciklama === 'Merkez Teşkilatı')).toBe(true)
    expect(res.data.some((k) => k.kod === '03.2')).toBe(false)
    expect(res.data.some((k) => k.kod === '99.99')).toBe(false)
  })
})
