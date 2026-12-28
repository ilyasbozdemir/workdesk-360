import type { SqlExecutor } from "@worksuite-360/core";

/**
 * SqliteSystemToolsRepository
 *
 * Tek kaynak SQLite veri erişim katmanı (@temin360/direct-procurement-core).
 */
export class SqliteSystemToolsRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async systemKikLimitList(): Promise<any> {
      return await this.sqlExecutor.query(
        'SELECT * FROM TANIM_KikLimitDonemleri ORDER BY donem_kodu DESC'
      )
    }

    async systemKikLimitUpsert(payload: Record<string, any>): Promise<any> {
        await this.sqlExecutor.transaction([
          {
            sql: `INSERT INTO TANIM_KikLimitDonemleri (donem_kodu, baslangic_tarihi, bitis_tarihi, buyuksehir_limit, diger_limit, kaynak)
                  VALUES (?, ?, ?, ?, ?, ?)
                  ON CONFLICT(donem_kodu) DO UPDATE SET
                  baslangic_tarihi = excluded.baslangic_tarihi,
                  bitis_tarihi = excluded.bitis_tarihi,
                  buyuksehir_limit = excluded.buyuksehir_limit,
                  diger_limit = excluded.diger_limit,
                  kaynak = excluded.kaynak`,
            params: [
              payload.donem_kodu,
              payload.baslangic_tarihi,
              payload.bitis_tarihi,
              payload.buyuksehir_limit,
              payload.diger_limit,
              payload.kaynak || 'Kullanıcı Güncelledi'
            ]
          }
        ])
        return { changes: 1 }
    }

    async systemKikLimitDelete(payload: { id: number }): Promise<any> {
        await this.sqlExecutor.transaction([
          { sql: 'DELETE FROM TANIM_KikLimitDonemleri WHERE id = ?', params: [payload.id] }
        ])
        return { deleted: true }
    }

    async systemMaliListKodSozlugu(): Promise<any> {
      return await this.sqlExecutor.query('SELECT * FROM TANIM_KodSozlugu WHERE aktif_mi = 1')
    }

    async systemMaliSaveKodSozlugu(payload: {
        kodRows: Array<{ tur: string; kod: string; aciklama: string }>
        birimUpdates: Array<{ id: number; e_butce: string; say2000i: string }>
      }): Promise<any> {
        const statements: Array<{ sql: string; params: unknown[] }> = [
          { sql: 'DELETE FROM TANIM_KodSozlugu', params: [] },
          ...(payload?.kodRows || []).map((c) => ({
            sql: 'INSERT INTO TANIM_KodSozlugu (tur, kod, aciklama) VALUES (?, ?, ?)',
            params: [c.tur, c.kod, c.aciklama]
          })),
          { sql: 'UPDATE TANIM_Birim SET e_butce = NULL, say2000i = NULL', params: [] },
          ...(payload?.birimUpdates || []).map((lb) => ({
            sql: 'UPDATE TANIM_Birim SET e_butce = ?, say2000i = ? WHERE id = ?',
            params: [lb.e_butce, lb.say2000i, lb.id]
          }))
        ]
        await this.sqlExecutor.transaction(statements)
        return { saved: true }
    }

    async systemListAsamalar(): Promise<any> {
      return await this.sqlExecutor.query(
        'SELECT * FROM TANIM_Asama WHERE aktif_mi = 1 ORDER BY asama_sira ASC'
      )
    }

    async systemGetStarredDocs(payload: { dosyaId: number }): Promise<any> {
        const rows = await this.sqlExecutor.query<{ starred_docs?: string | null }>(
          'SELECT starred_docs FROM DATA_TeminDosyasi WHERE id = ?',
          [payload.dosyaId]
        )
        return { starredDocs: rows[0]?.starred_docs ?? null }
    }

    async systemSetStarredDocs(payload: { dosyaId: number; starredDocs: string }): Promise<any> {
        await this.sqlExecutor.transaction([
          {
            sql: 'UPDATE DATA_TeminDosyasi SET starred_docs = ? WHERE id = ?',
            params: [payload.starredDocs, payload.dosyaId]
          }
        ])
        return { updated: true }
    }

    async systemTakipUpdateDosya(payload: Record<string, any>): Promise<any> {
        await this.sqlExecutor.transaction([
          {
            sql: 'UPDATE DATA_TeminDosyasi SET status = ?, dosya_acilis_tarihi = ?, son_teklif_verme_tarihi = ?, temin_tarihi = ?, teslim_tarihi = ?, notlar = ? WHERE id = ?',
            params: [
              payload.status,
              payload.acilisTarihi || null,
              payload.sonTeklifTarihi || null,
              payload.teminTarihi || null,
              payload.teslimTarihi || null,
              payload.notlar || null,
              payload.dosyaId
            ]
          }
        ])
        return { updated: true }
    }

    async systemTakipListBelgeler(payload: { dosyaId: number }): Promise<any> {
        return await this.sqlExecutor.query(
          'SELECT * FROM DATA_TeminBelge WHERE temin_dosya_id = ?',
          [payload.dosyaId]
        )
    }

    async systemTakipListAllBelgeler(): Promise<any> {
      return await this.sqlExecutor.query(
        'SELECT id, belge_adi, is_signed, temin_dosya_id FROM DATA_TeminBelge'
      )
    }

    async systemTakipListKomisyonlar(payload: { dosyaId: number }): Promise<any> {
          return await this.sqlExecutor.query(
            'SELECT * FROM DATA_TeminKomisyon WHERE temin_dosya_id = ? ORDER BY id ASC',
            [payload.dosyaId]
          )
    }

    async systemTakipToggleSign(payload: { belgeId: number; isSigned: number }): Promise<any> {
        await this.sqlExecutor.transaction([
          {
            sql: 'UPDATE DATA_TeminBelge SET is_signed = ? WHERE id = ?',
            params: [payload.isSigned ? 1 : 0, payload.belgeId]
          }
        ])
        return { updated: true }
    }

    async systemTakipUpsertBelge(payload: { dosyaId: number; belgeAdi: string; isSigned: boolean; existingId?: number }): Promise<any> {
        const signedVal = payload.isSigned ? 1 : 0
        if (payload.existingId) {
          await this.sqlExecutor.transaction([
            {
              sql: 'UPDATE DATA_TeminBelge SET is_signed = ? WHERE id = ?',
              params: [signedVal, payload.existingId]
            }
          ])
        } else {
          const today = new Date().toISOString().slice(0, 10)
          await this.sqlExecutor.transaction([
            {
              sql: 'INSERT INTO DATA_TeminBelge (temin_dosya_id, belge_adi, is_signed, belge_tarihi) VALUES (?, ?, ?, ?)',
              params: [payload.dosyaId, payload.belgeAdi, signedVal, today]
            }
          ])
        }
        return { updated: true }
    }

    async systemTakipUpdateBelge(payload: { belgeId: number; patch: Record<string, any> }): Promise<any> {
        const patch = payload?.patch || {}
        const sets: string[] = []
        const params: unknown[] = []
        if (patch.belge_adi !== undefined) {
          sets.push('belge_adi = ?')
          params.push(String(patch.belge_adi).trim())
        }
        if (patch.is_signed !== undefined) {
          sets.push('is_signed = ?')
          params.push(patch.is_signed ? 1 : 0)
        }
        if (patch.belge_tarihi !== undefined) {
          sets.push('belge_tarihi = ?')
          params.push(patch.belge_tarihi || null)
        }
        if (patch.durum !== undefined) {
          sets.push('durum = ?')
          params.push(patch.durum || 'hazirlaniyor')
        }
        if (patch.bekleme_nedeni !== undefined) {
          sets.push('bekleme_nedeni = ?')
          params.push(patch.bekleme_nedeni || null)
        }
        if (sets.length === 0) return { updated: false }
        params.push(payload.belgeId)
        await this.sqlExecutor.transaction([
          { sql: `UPDATE DATA_TeminBelge SET ${sets.join(', ')} WHERE id = ?`, params }
        ])
        return { updated: true }
    }

    async systemTakipDeleteBelge(payload: { belgeId: number }): Promise<any> {
        await this.sqlExecutor.transaction([
          { sql: 'DELETE FROM DATA_TeminBelge WHERE id = ?', params: [payload.belgeId] }
        ])
        return { deleted: true }
    }

    async systemDosyaUpdateHesaplamaEsasi(payload: { dosyaId: number; hesaplamaEsasi: string }): Promise<any> {
          await this.sqlExecutor.transaction([
            {
              sql: 'UPDATE DATA_TeminDosyasi SET hesaplama_esasi = ? WHERE id = ?',
              params: [payload.hesaplamaEsasi, payload.dosyaId]
            }
          ])
          return { updated: true }
    }

    async systemDosyaUpdateKaynakId(payload: { dosyaId: number; kaynakKayitId: string }): Promise<any> {
          await this.sqlExecutor.transaction([
            {
              sql: 'UPDATE DATA_TeminDosyasi SET kaynak_kayit_id = ?, kayit_kaynagi = COALESCE(kayit_kaynagi, ?) WHERE id = ?',
              params: [payload.kaynakKayitId, 'eski_sistem', payload.dosyaId]
            }
          ])
          return { updated: true }
    }

    async systemDosyaUpdateStageStatus(payload: { dosyaId: number; stageId: number; status: string }): Promise<any> {
          await this.sqlExecutor.transaction([
            {
              sql: 'UPDATE DATA_TeminDosyasi SET durum_asama_id = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              params: [payload.stageId, payload.status, payload.dosyaId]
            }
          ])
          return { updated: true }
    }

    async systemDosyaToggleLock(payload: { dosyaId: number; isLocked: boolean; reason?: string }): Promise<any> {
        await this.sqlExecutor.transaction([
          {
            sql: 'UPDATE DATA_TeminDosyasi SET is_locked = ?, lock_reason = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            params: [
              payload.isLocked ? 1 : 0,
              payload.isLocked ? payload.reason || 'Kullanıcı tarafından kilitlendi' : null,
              payload.dosyaId
            ]
          }
        ])
        return { updated: true }
    }

    async systemDosyaPersistProgress(payload: {
        dosyaId: number
        nextChecklist: Record<string, boolean>
        targetStageId: number
        targetStatus: string
      }): Promise<any> {
          const rows = await this.sqlExecutor.query<{ sablon_tercihleri?: string | null }>(
            'SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1',
            [payload.dosyaId]
          )
          let prefs: Record<string, unknown> = {}
          const raw = rows[0]?.sablon_tercihleri
          if (raw) {
            try {
              const parsed = JSON.parse(raw)
              if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                prefs = parsed
              }
            } catch {
              prefs = {}
            }
          }
          if (Object.keys(payload.nextChecklist || {}).length > 0) {
            prefs.progress_checklist = payload.nextChecklist
          } else {
            delete prefs.progress_checklist
          }
          await this.sqlExecutor.transaction([
            {
              sql: 'UPDATE DATA_TeminDosyasi SET sablon_tercihleri = ?, durum_asama_id = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              params: [
                JSON.stringify(prefs),
                payload.targetStageId,
                payload.targetStatus,
                payload.dosyaId
              ]
            }
          ])
          return { updated: true }
    }

    async systemHizliDosyaList(payload: { limit?: number }): Promise<any> {
        const limit = Math.max(1, Math.min(500, Number(payload?.limit ?? 50)))
        return await this.sqlExecutor.query(
          `SELECT id, temin_no, ekap_no, konu, isin_aciklamasi, ihale_tipi, ihale_sekli,
                  dosya_acilis_tarihi, son_teklif_verme_tarihi, teslim_tarihi, status, tur
           FROM DATA_TeminDosyasi
           WHERE is_deleted = 0
           ORDER BY COALESCE(dosya_acilis_tarihi, created_at) DESC, id DESC
           LIMIT ?`,
          [limit]
        )
    }

    async systemHizliDosyaSoftDelete(payload: { id: number }): Promise<any> {
          await this.sqlExecutor.transaction([
            {
              sql: 'UPDATE DATA_TeminDosyasi SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              params: [payload.id]
            }
          ])
          return { deleted: true }
    }

    async systemHizliDosyaInsert(row: Record<string, any>): Promise<any> {
        await this.sqlExecutor.transaction([
          {
            sql: `INSERT INTO DATA_TeminDosyasi
                  (temin_no, ekap_no, konu, isin_aciklamasi, ihale_tipi, ihale_sekli,
                   dosya_acilis_tarihi, son_teklif_verme_tarihi, teslim_tarihi, status, tur, is_deleted)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
            params: [
              row.dosya_no || null,
              row.dt_no || null,
              row.dosya_adi,
              row.aciklama || null,
              'Doğrudan Temin',
              row.temin_sekli || '22/d',
              row.dosya_acilis_tarihi || null,
              row.son_teklif_verme_tarihi || null,
              row.teslim_tarihi || null,
              row.status,
              row.tur
            ]
          }
        ])
        return { inserted: true }
    }

    async systemHizliDosyaUpdate(row: Record<string, any>): Promise<any> {
        await this.sqlExecutor.transaction([
          {
            sql: `UPDATE DATA_TeminDosyasi SET
                  temin_no = ?, ekap_no = ?, konu = ?, isin_aciklamasi = ?,
                  ihale_tipi = ?, ihale_sekli = ?,
                  dosya_acilis_tarihi = ?, son_teklif_verme_tarihi = ?, teslim_tarihi = ?,
                  status = ?, tur = ?, updated_at = CURRENT_TIMESTAMP
                  WHERE id = ?`,
            params: [
              row.dosya_no || null,
              row.dt_no || null,
              row.dosya_adi,
              row.aciklama || null,
              'Doğrudan Temin',
              row.temin_sekli || '22/d',
              row.dosya_acilis_tarihi || null,
              row.son_teklif_verme_tarihi || null,
              row.teslim_tarihi || null,
              row.status,
              row.tur,
              row.id
            ]
          }
        ])
        return { updated: true }
    }

    async systemHariciListDossiers(): Promise<any> {
      return await this.sqlExecutor.query(
        `SELECT id, temin_no, ekap_no, konu, butce_yili, durum_asama_id, yaklasik_maliyet, created_at,
                kayit_kaynagi, kaynak_kayit_id, is_locked, lock_reason
         FROM DATA_TeminDosyasi
         WHERE is_deleted = 0
         ORDER BY id DESC
         LIMIT 1000`
      )
    }

    async systemHariciSearchDossiers(payload: { query?: string }): Promise<any> {
          const q = String(payload?.query ?? '').trim()
          if (!q) return []
          const pattern = `%${q}%`
          return await this.sqlExecutor.query(
            `SELECT id, temin_no, ekap_no, konu, butce_yili, durum_asama_id, yaklasik_maliyet, created_at,
                    kayit_kaynagi, kaynak_kayit_id, is_locked, lock_reason
             FROM DATA_TeminDosyasi
             WHERE is_deleted = 0 AND (temin_no LIKE ? OR ekap_no LIKE ? OR konu LIKE ?)
             ORDER BY id DESC
             LIMIT 50`,
            [pattern, pattern, pattern]
          )
    }

    async systemHariciExecuteTx(payload: { queries: Array<{ sql: string; params?: unknown[] }> }): Promise<any> {
        const queries = Array.isArray(payload?.queries) ? payload.queries : []
        if (queries.length > 0) {
          await this.sqlExecutor.transaction(
            queries.map((q) => ({ sql: q.sql, params: q.params ?? [] }))
          )
        }
        const idRows = await this.sqlExecutor.query<{ id: number }>('SELECT last_insert_rowid() as id')
        const id = Number(idRows[0]?.id ?? 0)
        return { rootInsertRowid: id, lastInsertRowid: id }
    }

    async systemHariciGetDossierLock(payload: { id: number }): Promise<{
        is_locked?: number | boolean | null
        lock_reason?: string | null
        temin_no?: string | null
        kayit_kaynagi?: string | null
    } | null> {
        const rows = await this.sqlExecutor.query<{
            is_locked?: number | boolean | null
            lock_reason?: string | null
            temin_no?: string | null
            kayit_kaynagi?: string | null
        }>(
            'SELECT is_locked, lock_reason, temin_no, kayit_kaynagi FROM DATA_TeminDosyasi WHERE id = ?',
            [payload.id]
        )
        return rows[0] ?? null
    }

    async systemHariciListTeminNumbers(payload: { butceYili: number }): Promise<
        Array<{ temin_no?: string | null; kaynak_kayit_id?: string | null }>
    > {
        return await this.sqlExecutor.query<{
            temin_no?: string | null
            kaynak_kayit_id?: string | null
        }>(
            'SELECT temin_no, kaynak_kayit_id FROM DATA_TeminDosyasi WHERE is_deleted = 0 AND butce_yili = ?',
            [payload.butceYili]
        )
    }

    async systemHariciSyncIhtiyacRaporu(payload: {
        dosyaId: number
        butceYili?: string | number | null
        dosyaNo?: string | null
        dogrudanTeminNumarasi?: string | null
        isinAdi?: string | null
        aciklama?: string | null
        ihalesiYapilacakBirim?: string | null
        dosyaAcilisTarihi?: string | null
        itemType: string
        calculatedYaklasikMaliyet: number
        materials: Array<{
            siraNo?: number
            malzemeAdi: string
            birimi?: string | null
            miktar?: number | null
            kdvOrani?: number | null
            tasinirKodu?: string | null
            okasKodu?: string | null
            ozelligi?: string | null
            fiyatKaynagi?: string | null
            birimFiyat?: number | null
        }>
    }): Promise<{
        action: 'linked_existing' | 'created_new' | 'none'
        raporNo?: string
        raporId?: number
        message?: string
    }> {
        await this.sqlExecutor.transaction([
            {
                sql: `CREATE TABLE IF NOT EXISTS DATA_IhtiyacRaporu (
                  id INTEGER PRIMARY KEY AUTOINCREMENT,
                  rapor_no TEXT NOT NULL UNIQUE,
                  baslik TEXT NOT NULL,
                  gerekce TEXT,
                  birim_id INTEGER,
                  birim_adi TEXT,
                  talep_eden_personel_id INTEGER,
                  talep_eden_personel TEXT,
                  talep_eden_unvan TEXT,
                  durum TEXT DEFAULT 'taslak',
                  temin_dosya_id INTEGER,
                  tarih DATE DEFAULT CURRENT_DATE,
                  onay_tarihi DATE,
                  tahmini_butce REAL DEFAULT 0,
                  notlar TEXT,
                  evrak_sayisi TEXT,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )`,
                params: []
            },
            {
                sql: `CREATE TABLE IF NOT EXISTS DATA_IhtiyacRaporuKalem (
                  id INTEGER PRIMARY KEY AUTOINCREMENT,
                  rapor_id INTEGER NOT NULL,
                  sira_no INTEGER,
                  kalem_adi TEXT NOT NULL,
                  tipi TEXT DEFAULT 'Mal',
                  birim TEXT DEFAULT 'Adet',
                  miktar REAL NOT NULL DEFAULT 1,
                  kdv_orani REAL DEFAULT 20,
                  tasinir_kodu TEXT,
                  okas_kodu TEXT,
                  poz_no TEXT,
                  aciklama TEXT,
                  tahmini_birim_fiyat REAL DEFAULT 0,
                  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )`,
                params: []
            }
        ])

        const incomingMaterials = payload.materials || []
        if (incomingMaterials.length === 0) {
            return { action: 'none' }
        }

        const materialNames = incomingMaterials
            .map((m) => m.malzemeAdi && m.malzemeAdi.trim())
            .filter(Boolean)

        let matchedRapor: {
            id: number
            rapor_no: string
            baslik: string
            temin_dosya_id: number | null
        } | null = null

        if (payload.dosyaId) {
            const linkedRows = await this.sqlExecutor.query<{
                id: number
                rapor_no: string
                baslik: string
                temin_dosya_id: number | null
            }>(
                'SELECT id, rapor_no, baslik, temin_dosya_id FROM DATA_IhtiyacRaporu WHERE temin_dosya_id = ? LIMIT 1',
                [payload.dosyaId]
            )
            if (linkedRows.length > 0) {
                matchedRapor = linkedRows[0]
            }
        }

        if (!matchedRapor && materialNames.length > 0) {
            const placeholders = materialNames.map(() => '?').join(', ')
            const commonRows = await this.sqlExecutor.query<{
                id: number
                rapor_no: string
                baslik: string
                temin_dosya_id: number | null
            }>(
                `SELECT r.id, r.rapor_no, r.baslik, r.temin_dosya_id, COUNT(k.id) as ortak_sayisi
                 FROM DATA_IhtiyacRaporu r
                 JOIN DATA_IhtiyacRaporuKalem k ON k.rapor_id = r.id
                 WHERE LOWER(TRIM(k.kalem_adi)) IN (${placeholders})
                 GROUP BY r.id
                 ORDER BY ortak_sayisi DESC, r.id DESC
                 LIMIT 1`,
                materialNames.map((n) => n.toLowerCase())
            )
            if (commonRows.length > 0) {
                matchedRapor = commonRows[0]
            }
        }

        const itemType = payload.itemType || 'Mal'

        if (matchedRapor) {
            const existingRows = await this.sqlExecutor.query<{ ad: string }>(
                'SELECT LOWER(TRIM(kalem_adi)) as ad FROM DATA_IhtiyacRaporuKalem WHERE rapor_id = ?',
                [matchedRapor.id]
            )
            const existingNameSet = new Set(existingRows.map((r) => String(r.ad).toLowerCase()))

            const maxRows = await this.sqlExecutor.query<{ max_sira: number }>(
                'SELECT COALESCE(MAX(sira_no), 0) as max_sira FROM DATA_IhtiyacRaporuKalem WHERE rapor_id = ?',
                [matchedRapor.id]
            )
            let currentSira = Number(maxRows[0]?.max_sira || 0)

            const statements: Array<{ sql: string; params: unknown[] }> = [
                {
                    sql: `UPDATE DATA_IhtiyacRaporu
                          SET temin_dosya_id = ?, durum = 'dosyaya_aktarildi', updated_at = CURRENT_TIMESTAMP
                          WHERE id = ?`,
                    params: [payload.dosyaId, matchedRapor.id]
                }
            ]

            for (const m of incomingMaterials) {
                const cleanName = (m.malzemeAdi || '').trim().toLowerCase()
                if (!existingNameSet.has(cleanName)) {
                    currentSira++
                    statements.push({
                        sql: `INSERT INTO DATA_IhtiyacRaporuKalem (
                          rapor_id, sira_no, kalem_adi, tipi, birim, miktar, kdv_orani,
                          tasinir_kodu, okas_kodu, aciklama, tahmini_birim_fiyat
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        params: [
                            matchedRapor.id,
                            currentSira,
                            m.malzemeAdi.trim(),
                            itemType,
                            m.birimi || 'Adet',
                            m.miktar ?? 1,
                            m.kdvOrani ?? 20,
                            m.tasinirKodu || null,
                            m.okasKodu || null,
                            m.ozelligi || m.fiyatKaynagi || null,
                            m.birimFiyat ?? 0
                        ]
                    })
                    existingNameSet.add(cleanName)
                }
            }

            statements.push({
                sql: `UPDATE DATA_IhtiyacRaporu
                      SET tahmini_butce = (
                        SELECT COALESCE(SUM(miktar * tahmini_birim_fiyat), 0)
                        FROM DATA_IhtiyacRaporuKalem
                        WHERE rapor_id = ?
                      ), updated_at = CURRENT_TIMESTAMP
                      WHERE id = ?`,
                params: [matchedRapor.id, matchedRapor.id]
            })

            await this.sqlExecutor.transaction(statements)

            return {
                action: 'linked_existing',
                raporNo: matchedRapor.rapor_no,
                raporId: matchedRapor.id,
                message: `Ortak malzeme tespit edildi: Dosya mevcut ${matchedRapor.rapor_no} nolu İhtiyaç Raporuna bağlandı.`
            }
        }

        const year = payload.butceYili || new Date().getFullYear()
        const cleanNo = String(
            payload.dosyaNo || payload.dogrudanTeminNumarasi || payload.dosyaId
        ).replace(/[^a-zA-Z0-9_-]/g, '')
        const baseRaporNo = `IR-${year}/${cleanNo || '001'}`
        let raporNo = baseRaporNo

        const existing = await this.sqlExecutor.query<{ id: number }>(
            'SELECT id FROM DATA_IhtiyacRaporu WHERE rapor_no = ? LIMIT 1',
            [raporNo]
        )
        if (existing.length > 0) {
            raporNo = `${baseRaporNo}-${Date.now().toString().slice(-4)}`
        }

        await this.sqlExecutor.transaction([
            {
                sql: `INSERT INTO DATA_IhtiyacRaporu (
                  rapor_no, baslik, gerekce, birim_adi, durum, temin_dosya_id, tarih, tahmini_butce
                ) VALUES (?, ?, ?, ?, 'dosyaya_aktarildi', ?, ?, ?)`,
                params: [
                    raporNo,
                    payload.isinAdi || 'Doğrudan Temin Alımı',
                    payload.aciklama || 'Harici aktarım ile oluşturulan doğrudan temin dosyası ihtiyaç listesi.',
                    payload.ihalesiYapilacakBirim || null,
                    payload.dosyaId,
                    payload.dosyaAcilisTarihi || new Date().toISOString().slice(0, 10),
                    payload.calculatedYaklasikMaliyet
                ]
            }
        ])

        const fetchRows = await this.sqlExecutor.query<{ id: number }>(
            'SELECT id FROM DATA_IhtiyacRaporu WHERE rapor_no = ? LIMIT 1',
            [raporNo]
        )
        const newRaporId = Number(fetchRows[0]?.id || 0)

        if (newRaporId > 0) {
            await this.sqlExecutor.transaction(
                incomingMaterials.map((m, i) => ({
                    sql: `INSERT INTO DATA_IhtiyacRaporuKalem (
                      rapor_id, sira_no, kalem_adi, tipi, birim, miktar, kdv_orani,
                      tasinir_kodu, okas_kodu, aciklama, tahmini_birim_fiyat
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    params: [
                        newRaporId,
                        m.siraNo || i + 1,
                        (m.malzemeAdi || '').trim(),
                        itemType,
                        m.birimi || 'Adet',
                        m.miktar ?? 1,
                        m.kdvOrani ?? 20,
                        m.tasinirKodu || null,
                        m.okasKodu || null,
                        m.ozelligi || m.fiyatKaynagi || null,
                        m.birimFiyat ?? 0
                    ]
                }))
            )
        }

        return {
            action: 'created_new',
            raporNo,
            raporId: newRaporId,
            message: `Dosya için yeni ${raporNo} nolu İhtiyaç Raporu oluşturuldu ve ${incomingMaterials.length} malzeme işlendi.`
        }
    }
}
