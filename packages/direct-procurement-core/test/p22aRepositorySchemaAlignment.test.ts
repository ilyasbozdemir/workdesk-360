import { describe, it, expect } from 'vitest'
import Database from 'better-sqlite3'
import * as coreRoot from '@worksuite-360/core'
import * as coreNode from '@worksuite-360/core/node'
import * as coreText from '../src/shared/text'
import { initializeDatabase } from '../../database/src/index'
import {
  BetterSqliteExecutor,
  SqliteProcurementFileRepository,
  SqlitePriceResearchRepository,
  SqliteCommissionRepository,
  SqliteApprovalRepository,
  ProcurementFileStatus,
  ProcurementCommissionMember
} from '../src'

function createRealTeminDb(): Database.Database {
  const db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  initializeDatabase(db, 'P2.2-A Test Belediyesi', '1.0.0-rc.91', 'temin360-desktop')
  return db
}

describe('P2.2-A: Core Paket Sınırları & 4 SQLite Repository Şema Uyumluluğu (Electron ABI 140)', () => {
  it('1. @worksuite-360/core kök exportunda Node-only TeminPackage yoktur; ./node ve ./text alt yolları çalışır', () => {
    expect((coreRoot as Record<string, unknown>).TeminPackage).toBeUndefined()
    expect(typeof coreNode.TeminPackage).toBe('function')
    expect(typeof coreText.trKey).toBe('function')
    expect(typeof coreText.matchesSearch).toBe('function')
  })

  it('2. SqliteProcurementFileRepository gerçek DATA_TeminDosyasi şemasında CRUD ve eski durum uyumluluğunu sağlar', async () => {
    const db = createRealTeminDb()
    const executor = new BetterSqliteExecutor(db as never)
    const repo = new SqliteProcurementFileRepository(executor)

    const created = await repo.create({
      procurementNumber: '2026/DT-101',
      documentNumber: '12345-934-001',
      subject: 'Bilişim Sarf Malzemesi Alımı',
      procurementType: 'mal',
      status: ProcurementFileStatus.Draft,
      budgetYear: 2026,
      budgetType: 'Genel Bütçe',
      unitName: 'Bilgi İşlem Müdürlüğü',
      contractType: 'Doğrudan Temin',
      estimatedCost: 45000,
      deliveryDays: 15
    } as any)

    expect(created.success).toBe(true)
    if (!created.success) return
    const fileId = created.data.id

    expect(created.data.procurementNumber).toBe('2026/DT-101')
    expect(created.data.subject).toBe('Bilişim Sarf Malzemesi Alımı')
    expect(created.data.unitName).toBe('Bilgi İşlem Müdürlüğü')
    expect(created.data.deliveryDays).toBe(15)

    // findByNumber, findByYear, findActiveFiles
    const byNo = await repo.findByNumber('2026/DT-101')
    expect(byNo?.id).toBe(fileId)
    expect((await repo.findByYear(2026)).some((f) => f.id === fileId)).toBe(true)
    expect((await repo.findActiveFiles()).some((f) => f.id === fileId)).toBe(true)

    // Update
    const updated = await repo.update(fileId, {
      subject: 'Güncellenmiş Sarf Alımı',
      estimatedCost: 52000,
      deliveryDays: 20,
      status: ProcurementFileStatus.InProgress
    } as any)
    expect(updated.success).toBe(true)
    if (updated.success) {
      expect(updated.data.subject).toBe('Güncellenmiş Sarf Alımı')
      expect(updated.data.estimatedCost).toBe(52000)
      expect(updated.data.status).toBe(ProcurementFileStatus.InProgress)
    }

    // Mevcut .temin dosyasından gelen Türkçe durum metinleri ('Tamamlandı') uyumluluğu
    db.prepare(`UPDATE DATA_TeminDosyasi SET status = 'Tamamlandı' WHERE id = ?`).run(fileId)
    const legacyCompleted = await repo.getById(fileId)
    expect(legacyCompleted.success).toBe(true)
    if (legacyCompleted.success) {
      expect(legacyCompleted.data.status).toBe(ProcurementFileStatus.Completed)
    }
    expect((await repo.findActiveFiles()).some((f) => f.id === fileId)).toBe(false)

    // Soft delete
    const delRes = await repo.delete(fileId)
    expect(delRes.success).toBe(true)
    const existsRes = await repo.exists(fileId)
    expect(existsRes.success && existsRes.data).toBe(false)
    db.close()
  })

  it('3. SqlitePriceResearchRepository gerçek DATA_TeminKalemTeklif şemasında CRUD, FK ve alias uyumluluğunu sağlar', async () => {
    const db = createRealTeminDb()
    const executor = new BetterSqliteExecutor(db as never)
    const fileRepo = new SqliteProcurementFileRepository(executor)
    const priceRepo = new SqlitePriceResearchRepository(executor)

    const fileRes = await fileRepo.create({
      procurementNumber: '2026/DT-102',
      subject: 'Teklif Test Dosyası',
      procurementType: 'mal',
      budgetYear: 2026
    } as any)
    expect(fileRes.success).toBe(true)
    if (!fileRes.success) return
    const dosyaId = fileRes.data.id

    const kalemId = Number(
      db
        .prepare(
          `INSERT INTO DATA_TeminKalem (temin_dosya_id, kalem_adi, miktar, birim, kdv_orani) VALUES (?, 'Toner', 10, 'Adet', 20)`
        )
        .run(dosyaId).lastInsertRowid
    )
    const firmaId = Number(
      db.prepare(`INSERT INTO TANIM_Firma (unvan) VALUES ('Test Tedarik A.Ş.')`).run().lastInsertRowid
    )
    const teminFirmaId = Number(
      db
        .prepare(
          `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan) VALUES (?, ?, 'Test Tedarik A.Ş.')`
        )
        .run(dosyaId, firmaId).lastInsertRowid
    )

    // Create
    const created = await priceRepo.create({
      procurementFileId: dosyaId,
      itemId: kalemId,
      supplierId: teminFirmaId,
      unitPrice: 250.5,
      vatAmount: 50.1,
      hasOffer: true
    } as any)
    expect(created.success).toBe(true)
    if (!created.success) return
    const offerId = created.data.id

    // Fiziksel alias kontrolü (temin_dosya_id ve dosya_id birlikte yazılmalı)
    const rawRow = db
      .prepare('SELECT temin_dosya_id, dosya_id, temin_kalem_id, temin_firma_id, teklif_verildi_mi FROM DATA_TeminKalemTeklif WHERE id = ?')
      .get(offerId) as any
    expect(rawRow).toMatchObject({
      temin_dosya_id: dosyaId,
      dosya_id: dosyaId,
      temin_kalem_id: kalemId,
      temin_firma_id: teminFirmaId,
      teklif_verildi_mi: 1
    })

    // Query helpers
    expect((await priceRepo.findByProcurementFileId(dosyaId)).length).toBe(1)
    expect((await priceRepo.findByItemId(kalemId)).length).toBe(1)
    expect((await priceRepo.findBySupplierId(teminFirmaId)).length).toBe(1)

    // Update
    const updated = await priceRepo.update(offerId, { unitPrice: 240, vatAmount: 48 } as any)
    expect(updated.success).toBe(true)
    if (updated.success) expect(updated.data.unitPrice).toBe(240)

    // FK koruması: olmayan temin_kalem_id reddedilmeli
    const invalidFk = await priceRepo.create({
      procurementFileId: dosyaId,
      itemId: 999999,
      supplierId: teminFirmaId,
      unitPrice: 100
    } as any)
    expect(invalidFk.success).toBe(false)

    // Delete
    expect((await priceRepo.delete(offerId)).success).toBe(true)
    db.close()
  })

  it('4. SqliteCommissionRepository gerçek TANIM_Komisyon ve DATA_TeminKomisyon şemasında CRUD ve zorunlu FK uyumluluğunu sağlar', async () => {
    const db = createRealTeminDb()
    const executor = new BetterSqliteExecutor(db as never)
    const fileRepo = new SqliteProcurementFileRepository(executor)
    const commRepo = new SqliteCommissionRepository(executor)

    const commRes = await commRepo.create({
      name: 'P2.2-A Özel Muayene Komisyonu',
      type: 'muayene_kabul',
      description: 'Test komisyonu',
      isActive: true
    } as any)
    expect(commRes.success).toBe(true)
    if (!commRes.success || commRes.data.id === null) return
    const commId = commRes.data.id
    expect(commRes.data.isActive).toBe(true)

    const updRes = await commRepo.update(commId, { description: 'Güncel açıklama', isActive: false } as any)
    expect(updRes.success).toBe(true)
    if (updRes.success) expect(updRes.data.isActive).toBe(false)

    // Dosya + Personel oluştur ve üye ata
    const fileRes = await fileRepo.create({
      procurementNumber: '2026/DT-103',
      subject: 'Komisyon Test Dosyası',
      procurementType: 'mal',
      budgetYear: 2026
    } as any)
    expect(fileRes.success).toBe(true)
    if (!fileRes.success) return
    const dosyaId = fileRes.data.id

    const personelId = Number(
      db
        .prepare(`INSERT INTO TANIM_Personel (ad_soyad, unvan, aktif_mi) VALUES ('Mehmet Memur', 'Mühendis', 1)`)
        .run().lastInsertRowid
    )

    const member = new ProcurementCommissionMember({
      id: 0,
      procurementFileId: dosyaId,
      commissionId: commId,
      personnelId: personelId,
      fullName: 'Mehmet Memur',
      title: 'Mühendis',
      duty: 'Başkan',
      role: 'Asil',
      commissionType: 'muayene_kabul',
      unitName: 'Fen İşleri'
    })
    await commRepo.saveMember(member)

    const members = await commRepo.findMembersByProcurementFileId(dosyaId)
    expect(members).toHaveLength(1)
    expect(members[0].fullName).toBe('Mehmet Memur')
    expect(members[0].role).toBe('Asil')
    expect(members[0].unitName).toBe('Fen İşleri')

    await commRepo.removeMember(members[0].id!)
    expect(await commRepo.findMembersByProcurementFileId(dosyaId)).toHaveLength(0)

    expect((await commRepo.delete(commId)).success).toBe(true)
    db.close()
  })

  it('5. SqliteApprovalRepository gerçek DATA_TeminBelge şemasında CRUD, durum ve alias uyumluluğunu sağlar', async () => {
    const db = createRealTeminDb()
    const executor = new BetterSqliteExecutor(db as never)
    const fileRepo = new SqliteProcurementFileRepository(executor)
    const approvalRepo = new SqliteApprovalRepository(executor)

    const fileRes = await fileRepo.create({
      procurementNumber: '2026/DT-104',
      subject: 'Belge Onay Test Dosyası',
      procurementType: 'mal',
      budgetYear: 2026
    } as any)
    expect(fileRes.success).toBe(true)
    if (!fileRes.success) return
    const dosyaId = fileRes.data.id

    const created = await approvalRepo.create({
      procurementFileId: dosyaId,
      documentName: 'Doğrudan Temin Onay Belgesi',
      filePath: '/docs/onay.pdf',
      isSigned: false,
      documentDate: '2026-12-14',
      snapshotDataJson: '{"konu":"Test"}',
      status: 'hazirlaniyor'
    } as any)
    expect(created.success).toBe(true)
    if (!created.success) return
    const docId = created.data.id
    expect(created.data.isSigned).toBe(false)
    expect(created.data.status).toBe('hazirlaniyor')

    const updated = await approvalRepo.update(docId, {
      isSigned: true,
      status: 'tamamlandi'
    } as any)
    expect(updated.success).toBe(true)
    if (updated.success) {
      expect(updated.data.isSigned).toBe(true)
      expect(updated.data.status).toBe('tamamlandi')
    }

    expect((await approvalRepo.findByProcurementFileId(dosyaId)).length).toBe(1)
    expect((await approvalRepo.findByStatus('tamamlandi')).some((d) => d.id === docId)).toBe(true)

    expect((await approvalRepo.delete(docId)).success).toBe(true)
    expect((await approvalRepo.findByProcurementFileId(dosyaId)).length).toBe(0)
    db.close()
  })
})
