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

describe('DenetimMasasi IPC Handler (Real SQLite + In-Memory IPC)', () => {
  let db: Database.Database
  let bridge: InMemoryIpc

  beforeEach(() => {
    db = new Database(':memory:')
    db.pragma('foreign_keys = OFF')
    initializeDatabase(db, 'Test Belediyesi', '1.0.0-test', 'temin360')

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

  it('registers canonical procurement:denetim-masasi:* channels and loads all 5 overview datasets accurately', async () => {
    expect(IPC_PROCUREMENT_CHANNELS.DENETIM_MASASI_LOAD_OVERVIEW).toBe(
      'procurement:denetim-masasi:load-overview'
    )
    expect(IPC_PROCUREMENT_CHANNELS.DENETIM_MASASI_LOAD_DOSYA_DETAIL).toBe(
      'procurement:denetim-masasi:load-dosya-detail'
    )
    expect(IPC_PROCUREMENT_CHANNELS.DENETIM_MASASI_TOGGLE_DOSYA_COMPLETED).toBe(
      'procurement:denetim-masasi:toggle-dosya-completed'
    )

    // Seed firms
    db.prepare(
      `INSERT INTO TANIM_Firma (id, unvan, vergi_no, ilgili_adi, imza_yetkilisi, email)
       VALUES (1, 'Alfa Ltd', '1111111111', 'Ali Kaya', 'Veli Demir', 'alfa@example.com')`
    ).run()
    db.prepare(
      `INSERT INTO TANIM_Firma (id, unvan, vergi_no, ilgili_adi, imza_yetkilisi, email)
       VALUES (2, 'Beta A.Ş.', '2222222222', '', 'Ayşe Yılmaz', 'beta@example.com')`
    ).run()

    // Seed dossiers: 1 active mal (stage 3), 1 completed hizmet (stage 5), 1 deleted (ignored)
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, tur, durum_asama_id, status, updated_at, is_deleted)
       VALUES (10, '2026/10', 'Kırtasiye Alımı', 'mal', 3, 'devam_ediyor', '2026-02-01T10:00:00Z', 0)`
    ).run()
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, tur, durum_asama_id, status, updated_at, is_deleted)
       VALUES (20, '2026/20', 'Bakım Hizmeti', 'hizmet', 5, 'tamamlandi', '2026-02-02T10:00:00Z', 0)`
    ).run()
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, tur, durum_asama_id, status, updated_at, is_deleted)
       VALUES (30, '2026/30', 'Silinmiş Dosya', 'mal', 2, 'devam_ediyor', '2026-02-03T10:00:00Z', 1)`
    ).run()

    // Seed snapshots (1 active for dossier 10, 1 deleted for dossier 10)
    db.prepare(
      `INSERT INTO DATA_TeminBelgeSnapshot (document_id, dosya_id, sablon_kodu, veri_json, is_deleted, updated_at)
       VALUES ('doc-10-onay', 10, 'onay_belgesi', '{}', 0, '2026-02-01T11:00:00Z')`
    ).run()
    db.prepare(
      `INSERT INTO DATA_TeminBelgeSnapshot (document_id, dosya_id, sablon_kodu, veri_json, is_deleted, updated_at)
       VALUES ('doc-10-del', 10, 'silinmis_sablon', '{}', 1, '2026-02-01T12:00:00Z')`
    ).run()

    // Seed firm participations
    db.prepare(
      `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, yasaklilik_durumu, aktif_mi, is_deleted)
       VALUES (10, 1, 'Alfa Ltd', 'Kazandı', 150050, 'Sorgulanmadı', 1, 0)`
    ).run()
    db.prepare(
      `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, yasaklilik_durumu, aktif_mi, is_deleted)
       VALUES (10, 2, 'Beta A.Ş.', 'Teklif Verdi', 200000, 'Yasaklı Değil', 1, 0)`
    ).run()
    db.prepare(
      `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, yasaklilik_durumu, aktif_mi, is_deleted)
       VALUES (20, 1, 'Alfa Ltd', 'Kazandı', 50000, 'Yasaklı Değil', 1, 0)`
    ).run()

    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const res = await client.loadDenetimMasasiOverview()
    expect(res.success).toBe(true)
    if (!res.success) return

    // 1. dossierStats
    expect(res.data.dossierStats).toEqual({ total: 2, completed: 1 })

    // 2. allDossiers ordered by updated_at DESC, id DESC with non-deleted snapshot count
    expect(res.data.allDossiers.map((d) => d.id)).toEqual([20, 10])
    const d10 = res.data.allDossiers.find((d) => d.id === 10)
    const d20 = res.data.allDossiers.find((d) => d.id === 20)
    expect(d10?.ready_count).toBe(1)
    expect(d20?.ready_count).toBe(0)

    // 3. recurringBidders
    const alfa = res.data.recurringBidders.find((b) => b.firma_id === 1)
    expect(alfa).toEqual({
      firma_id: 1,
      unvan: 'Alfa Ltd',
      vergi_no: '1111111111',
      dosya_sayisi: 2,
      teklif_sayisi: 2,
      kazanma_sayisi: 2,
      yasaklilik_eksik_sayisi: 1,
      toplam_kazanilan_tutar: 2000.5
    })

    // 4. typeBreakdown
    const malType = res.data.typeBreakdown.find((t) => t.tur === 'mal')
    const hizmetType = res.data.typeBreakdown.find((t) => t.tur === 'hizmet')
    expect(malType).toEqual({ tur: 'mal', dosya_sayisi: 1, toplam_tutar: 1500.5 })
    expect(hizmetType).toEqual({ tur: 'hizmet', dosya_sayisi: 1, toplam_tutar: 500 })

    // 5. lowCompetitionDossiers (< 3 bidders)
    expect(res.data.lowCompetitionDossiers).toHaveLength(2)
    const low10 = res.data.lowCompetitionDossiers.find((d) => d.id === 10)
    const low20 = res.data.lowCompetitionDossiers.find((d) => d.id === 20)
    expect(low10?.istekli_sayisi).toBe(2)
    expect(low10?.teklif_veren_sayisi).toBe(2)
    expect(low20?.istekli_sayisi).toBe(1)
  })

  it('loads dosya detail with activeDosya, non-deleted snapshots, attachments, and COALESCE firm priority', async () => {
    db.prepare(
      `INSERT INTO TANIM_Firma (id, unvan, vergi_no, ilgili_adi, imza_yetkilisi, email)
       VALUES (1, 'Alfa Ltd', '1111111111', 'Havuz İlgili', 'Havuz İmza', 'havuz1@example.com')`
    ).run()
    db.prepare(
      `INSERT INTO TANIM_Firma (id, unvan, vergi_no, ilgili_adi, imza_yetkilisi, email)
       VALUES (2, 'Beta A.Ş.', '2222222222', '', 'Beta İmza', 'havuz2@example.com')`
    ).run()

    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, tur, durum_asama_id, status)
       VALUES (42, '2026/42', 'Detay Dosyası', 'mal', 3, 'devam_ediyor')`
    ).run()

    db.prepare(
      `INSERT INTO DATA_TeminBelgeSnapshot (document_id, dosya_id, sablon_kodu, veri_json, is_deleted)
       VALUES ('doc-42-piyasa', 42, 'piyasa_arastirma', '{}', 0)`
    ).run()
    db.prepare(
      `INSERT INTO DATA_TeminBelgeSnapshot (document_id, dosya_id, sablon_kodu, veri_json, is_deleted)
       VALUES ('doc-42-del', 42, 'silinmis', '{}', 1)`
    ).run()

    db.prepare(
      `INSERT INTO DATA_TeminBelge (id, temin_dosya_id, belge_adi, dosya_yolu, sablon_id)
       VALUES (1, 42, 'eski.pdf', '/tmp/eski.pdf', 1)`
    ).run()
    db.prepare(
      `INSERT INTO DATA_TeminBelge (id, temin_dosya_id, belge_adi, dosya_yolu, sablon_id)
       VALUES (2, 42, 'yeni.pdf', '/tmp/yeni.pdf', 2)`
    ).run()

    // Firm 1 overrides ilgili_kisi and email on DATA_TeminFirma
    db.prepare(
      `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, ilgili_kisi, email, teklif_durumu, teklif_toplami_kurus)
       VALUES (42, 1, 'Alfa Ltd', 'Dosya İlgili', 'dosya1@example.com', 'Teklif Verdi', 9900)`
    ).run()
    // Firm 2 leaves ilgili_kisi & email empty -> falls back to imza_yetkilisi and f.email
    db.prepare(
      `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, ilgili_kisi, email, teklif_durumu, teklif_toplami_kurus)
       VALUES (42, 2, 'Beta A.Ş.', '', '', 'Davet Edildi', 0)`
    ).run()

    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const res = await client.loadDenetimMasasiDosyaDetail(42)
    expect(res.success).toBe(true)
    if (!res.success) return

    expect(res.data.activeDosya?.id).toBe(42)
    expect(res.data.snapshots).toHaveLength(1)
    expect(res.data.snapshots[0].sablon_kodu).toBe('piyasa_arastirma')
    expect(res.data.attachments.map((a) => a.dosya_adi)).toEqual(['yeni.pdf', 'eski.pdf'])

    const f1 = res.data.invitedFirms.find((f) => f.firma_id === 1)
    const f2 = res.data.invitedFirms.find((f) => f.firma_id === 2)
    expect(f1?.ilgili_kisi).toBe('Dosya İlgili')
    expect(f1?.email).toBe('dosya1@example.com')
    expect(f1?.vergi_no).toBe('1111111111')
    expect(f2?.ilgili_kisi).toBe('Beta İmza')
    expect(f2?.email).toBe('havuz2@example.com')
    expect(f2?.vergi_no).toBe('2222222222')

    const badRes = await client.loadDenetimMasasiDosyaDetail(0)
    expect(badRes.success).toBe(false)
  })

  it('toggles dosya completed status atomically between 5/tamamlandi and 4/devam_ediyor and validates id', async () => {
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, tur, durum_asama_id, status)
       VALUES (77, '2026/77', 'Durum Testi', 'mal', 3, 'devam_ediyor')`
    ).run()

    const client = createProcurementIpcClient({ invoke: bridge.invoke })

    // Mark completed (isDone: false -> 5 / 'tamamlandi')
    const completeRes = await client.toggleDenetimMasasiDosyaCompleted({
      dosyaId: 77,
      isDone: false
    })
    expect(completeRes.success).toBe(true)
    if (completeRes.success) {
      expect(completeRes.data.durum_asama_id).toBe(5)
      expect(completeRes.data.status).toBe('tamamlandi')
    }

    let row = db
      .prepare('SELECT durum_asama_id, status FROM DATA_TeminDosyasi WHERE id = 77')
      .get() as { durum_asama_id: number; status: string }
    expect(row).toEqual({ durum_asama_id: 5, status: 'tamamlandi' })

    // Reopen (isDone: true -> 4 / 'devam_ediyor')
    const reopenRes = await client.toggleDenetimMasasiDosyaCompleted({
      dosyaId: 77,
      isDone: true
    })
    expect(reopenRes.success).toBe(true)
    if (reopenRes.success) {
      expect(reopenRes.data.durum_asama_id).toBe(4)
      expect(reopenRes.data.status).toBe('devam_ediyor')
    }

    row = db
      .prepare('SELECT durum_asama_id, status FROM DATA_TeminDosyasi WHERE id = 77')
      .get() as { durum_asama_id: number; status: string }
    expect(row).toEqual({ durum_asama_id: 4, status: 'devam_ediyor' })

    // Invalid id rejected
    const badRes = await client.toggleDenetimMasasiDosyaCompleted({
      dosyaId: -5,
      isDone: false
    })
    expect(badRes.success).toBe(false)
  })
})
