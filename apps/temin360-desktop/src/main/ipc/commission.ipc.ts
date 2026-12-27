import {
  IPC_PROCUREMENT_CHANNELS,
  type CommissionDetailDto,
  type CommissionDetailMemberDto,
  type CommissionDossierOverviewDto,
  type CommissionHistoryRowDto,
  type CommissionHizliKadroBundleDto,
  type CommissionHizliKadroSaveInputDto,
  type CommissionPersonnelDto,
  type CommissionRoleDetailDto,
  type CommissionTaskDto,
  type CommissionTaskSaveInputDto,
  type CommissionTemplatesBundleDto,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface CommissionIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

function validatePositiveId(rawId: unknown, label = 'kimlik'): number {
  const id = Number(rawId)
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(`Geçersiz ${label}.`)
  }
  return id
}

function isMaliyetCommission(komisyonId: number, komisyonAdi: string): boolean {
  const lower = (komisyonAdi || '').toLowerCase()
  return lower.includes('maliyet') || lower.includes('fiyat') || komisyonId === 1
}

export function registerCommissionIpc(deps: CommissionIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_TASKS,
    (event, input?: { includeInactive?: boolean; withUsage?: boolean }) =>
      handleSafeMainQuery<CommissionTaskDto[]>(
        event,
        IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_TASKS,
        async () => {
          const includeInactive = Boolean(input?.includeInactive)
          const withUsage = Boolean(input?.withUsage)

          if (withUsage) {
            const whereClause = includeInactive ? '' : 'WHERE kg.aktif_mi = 1'
            return sqlExecutor.query<CommissionTaskDto>(
              `SELECT
                kg.*,
                (SELECT COUNT(*) FROM TANIM_KomisyonUye ku WHERE ku.gorev_id = kg.id) as kullanim_sayisi,
                (SELECT GROUP_CONCAT(DISTINCT k.ad) FROM TANIM_Komisyon k INNER JOIN TANIM_KomisyonUye ku ON ku.komisyon_id = k.id WHERE ku.gorev_id = kg.id) as kullanilan_komisyonlar
               FROM TANIM_KomisyonGorevi kg
               ${whereClause}
               ORDER BY kg.id ASC`
            )
          }

          const whereClause = includeInactive ? '' : 'WHERE COALESCE(aktif_mi, 1) = 1'
          return sqlExecutor.query<CommissionTaskDto>(
            `SELECT id, ad, aciklama, aktif_mi FROM TANIM_KomisyonGorevi ${whereClause} ORDER BY id ASC`
          )
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMMISSION_SAVE_TASK,
    (event, input: CommissionTaskSaveInputDto) =>
      handleSafeMainQuery<{ id: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.COMMISSION_SAVE_TASK,
        async () => {
          const ad = String(input?.ad ?? '').trim()
          if (!ad) throw new Error('Görev adı boş olamaz.')
          const aciklama = input?.aciklama != null ? String(input.aciklama) : ''

          if (input?.id != null) {
            const id = validatePositiveId(input.id, 'görev kimliği')
            await sqlExecutor.transaction([
              {
                sql: 'UPDATE TANIM_KomisyonGorevi SET ad = ?, aciklama = ? WHERE id = ?',
                params: [ad, aciklama, id]
              }
            ])
            return { id }
          }

          await sqlExecutor.transaction([
            {
              sql: 'INSERT INTO TANIM_KomisyonGorevi (ad, aciklama) VALUES (?, ?)',
              params: [ad, aciklama]
            }
          ])
          const rows = await sqlExecutor.query<{ id: number }>(
            'SELECT id FROM TANIM_KomisyonGorevi WHERE ad = ? ORDER BY id DESC LIMIT 1',
            [ad]
          )
          return { id: Number(rows[0]?.id ?? 0) }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMMISSION_DELETE_TASK,
    (event, input: { id: number }) =>
      handleSafeMainQuery<{ deleted: boolean }>(
        event,
        IPC_PROCUREMENT_CHANNELS.COMMISSION_DELETE_TASK,
        async () => {
          const id = validatePositiveId(input?.id, 'görev kimliği')
          await sqlExecutor.transaction([
            {
              sql: 'DELETE FROM TANIM_KomisyonGorevi WHERE id = ?',
              params: [id]
            }
          ])
          return { deleted: true }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMMISSION_GET_DETAIL,
    (event, input: { komisyonId: number }) =>
      handleSafeMainQuery<CommissionDetailDto>(
        event,
        IPC_PROCUREMENT_CHANNELS.COMMISSION_GET_DETAIL,
        async () => {
          const komisyonId = validatePositiveId(input?.komisyonId, 'komisyon kimliği')
          const komisyonRows = await sqlExecutor.query<Omit<CommissionDetailDto, 'uyeler'>>(
            'SELECT * FROM TANIM_Komisyon WHERE id = ?',
            [komisyonId]
          )
          if (!komisyonRows.length) {
            throw new Error('Komisyon bulunamadı')
          }

          const members = await sqlExecutor.query<CommissionDetailMemberDto>(
            `SELECT u.id as role_id, u.komisyon_id, u.personel_id, u.gorev_id, u.asil_mi, p.ad_soyad, p.unvan, g.ad as gorev_adi
             FROM TANIM_KomisyonUye u
             LEFT JOIN TANIM_Personel p ON u.personel_id = p.id
             LEFT JOIN TANIM_KomisyonGorevi g ON u.gorev_id = g.id
             WHERE u.komisyon_id = ?
             ORDER BY u.id ASC`,
            [komisyonId]
          )

          return {
            ...komisyonRows[0],
            uyeler: members
          }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMMISSION_ADD_MEMBER_SLOT,
    (event, input: { komisyonId: number; gorevId: number; asilMi: number }) =>
      handleSafeMainQuery<{ id: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.COMMISSION_ADD_MEMBER_SLOT,
        async () => {
          const komisyonId = validatePositiveId(input?.komisyonId, 'komisyon kimliği')
          const gorevId = validatePositiveId(input?.gorevId, 'görev kimliği')
          const asilMi = input?.asilMi === 0 ? 0 : 1

          await sqlExecutor.transaction([
            {
              sql: 'INSERT INTO TANIM_KomisyonUye (komisyon_id, gorev_id, asil_mi) VALUES (?, ?, ?)',
              params: [komisyonId, gorevId, asilMi]
            }
          ])
          const rows = await sqlExecutor.query<{ id: number }>(
            'SELECT id FROM TANIM_KomisyonUye WHERE komisyon_id = ? AND gorev_id = ? ORDER BY id DESC LIMIT 1',
            [komisyonId, gorevId]
          )
          return { id: Number(rows[0]?.id ?? 0) }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMMISSION_DELETE_MEMBER_SLOT,
    (event, input: { roleId: number }) =>
      handleSafeMainQuery<{ deleted: boolean }>(
        event,
        IPC_PROCUREMENT_CHANNELS.COMMISSION_DELETE_MEMBER_SLOT,
        async () => {
          const roleId = validatePositiveId(input?.roleId, 'rol kimliği')
          await sqlExecutor.transaction([
            {
              sql: 'DELETE FROM TANIM_KomisyonUye WHERE id = ?',
              params: [roleId]
            }
          ])
          return { deleted: true }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMMISSION_ASSIGN_MEMBER_PERSONNEL,
    (event, input: { roleId: number; personelId: number | null }) =>
      handleSafeMainQuery<{ updated: boolean }>(
        event,
        IPC_PROCUREMENT_CHANNELS.COMMISSION_ASSIGN_MEMBER_PERSONNEL,
        async () => {
          const roleId = validatePositiveId(input?.roleId, 'rol kimliği')
          const personelId =
            input?.personelId == null ? null : validatePositiveId(input.personelId, 'personel kimliği')

          await sqlExecutor.transaction([
            {
              sql:
                personelId == null
                  ? 'UPDATE TANIM_KomisyonUye SET personel_id = NULL WHERE id = ?'
                  : 'UPDATE TANIM_KomisyonUye SET personel_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              params: personelId == null ? [roleId] : [personelId, roleId]
            }
          ])
          return { updated: true }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMMISSION_GET_ROLE_DETAIL,
    (event, input: { roleId: number }) =>
      handleSafeMainQuery<CommissionRoleDetailDto | null>(
        event,
        IPC_PROCUREMENT_CHANNELS.COMMISSION_GET_ROLE_DETAIL,
        async () => {
          const roleId = validatePositiveId(input?.roleId, 'rol kimliği')
          const rows = await sqlExecutor.query<CommissionRoleDetailDto>(
            `SELECT u.id, u.komisyon_id, u.gorev_id, u.asil_mi, u.sira, u.personel_id,
                    g.ad as gorev_adi, k.ad as komisyon_adi,
                    p.ad_soyad as mevcut_personel, p.unvan as mevcut_unvan
             FROM TANIM_KomisyonUye u
             LEFT JOIN TANIM_KomisyonGorevi g ON u.gorev_id = g.id
             LEFT JOIN TANIM_Komisyon k ON u.komisyon_id = k.id
             LEFT JOIN TANIM_Personel p ON u.personel_id = p.id
             WHERE u.id = ?`,
            [roleId]
          )
          return rows[0] ?? null
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_ACTIVE_PERSONNEL,
    (event) =>
      handleSafeMainQuery<CommissionPersonnelDto[]>(
        event,
        IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_ACTIVE_PERSONNEL,
        async () => {
          return sqlExecutor.query<CommissionPersonnelDto>(
            'SELECT id, ad_soyad, unvan, birim, birim_id FROM TANIM_Personel WHERE COALESCE(aktif_mi, 1) = 1 ORDER BY ad_soyad ASC'
          )
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_TEMPLATES,
    (event) =>
      handleSafeMainQuery<CommissionTemplatesBundleDto>(
        event,
        IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_TEMPLATES,
        async () => {
          const [komisyonlar, members] = await Promise.all([
            sqlExecutor.query<Record<string, unknown>>(
              'SELECT * FROM TANIM_Komisyon WHERE aktif_mi = 1 ORDER BY id ASC'
            ),
            sqlExecutor.query<Record<string, unknown>>(
              `SELECT u.id as role_id, u.komisyon_id, u.asil_mi, u.personel_id,
                      COALESCE(p.ad_soyad, 'İsimsiz') as ad_soyad,
                      COALESCE(p.unvan, '') as unvan,
                      COALESCE(g.ad, 'Üye') as gorev_adi,
                      k.ad as komisyon_adi,
                      k.tur as komisyon_tur_kodu
               FROM TANIM_KomisyonUye u
               LEFT JOIN TANIM_Personel p ON u.personel_id = p.id
               LEFT JOIN TANIM_KomisyonGorevi g ON u.gorev_id = g.id
               LEFT JOIN TANIM_Komisyon k ON u.komisyon_id = k.id
               WHERE u.personel_id IS NOT NULL
               ORDER BY u.komisyon_id ASC, u.sira ASC`
            )
          ])
          return { komisyonlar, members }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_DOSSIER_OVERVIEW,
    (event) =>
      handleSafeMainQuery<CommissionDossierOverviewDto>(
        event,
        IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_DOSSIER_OVERVIEW,
        async () => {
          const [dosyalar, members] = await Promise.all([
            sqlExecutor.query<Record<string, unknown>>(
              `SELECT d.id,
                      COALESCE(d.dosya_no, d.temin_no, '#' || d.id) as dosya_no,
                      COALESCE(d.is_tanimi, d.konu, 'Doğrudan Temin Dosyası') as is_tanimi,
                      d.created_at,
                      (SELECT COUNT(*) FROM DATA_TeminKomisyonHistory h WHERE h.temin_dosya_id = d.id) as history_count
               FROM DATA_TeminDosyasi d
               WHERE COALESCE(d.is_deleted, 0) = 0
               ORDER BY d.id DESC`
            ),
            sqlExecutor.query<Record<string, unknown>>(
              `SELECT k.id, k.temin_dosya_id, k.komisyon_id, k.komisyon_turu, k.asli_yedek, k.personel_id, k.gorev, k.updated_at,
                      COALESCE(k.ad_soyad, p.ad_soyad) as ad_soyad,
                      COALESCE(k.unvan, p.unvan) as unvan,
                      COALESCE(k.gorev, 'Üye') as gorev_adi
               FROM DATA_TeminKomisyon k
               LEFT JOIN TANIM_Personel p ON k.personel_id = p.id
               ORDER BY k.id ASC`
            )
          ])
          return { dosyalar, members }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_HISTORY,
    (event, input?: { dosyaId?: number | null; limit?: number }) =>
      handleSafeMainQuery<CommissionHistoryRowDto[]>(
        event,
        IPC_PROCUREMENT_CHANNELS.COMMISSION_LIST_HISTORY,
        async () => {
          if (input?.dosyaId != null) {
            const dosyaId = validatePositiveId(input.dosyaId, 'dosya kimliği')
            return sqlExecutor.query<CommissionHistoryRowDto>(
              'SELECT * FROM DATA_TeminKomisyonHistory WHERE temin_dosya_id = ? ORDER BY id DESC',
              [dosyaId]
            )
          }

          const rawLimit = Number(input?.limit ?? 150)
          const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 500) : 150
          return sqlExecutor.query<CommissionHistoryRowDto>(
            `SELECT h.id, h.temin_dosya_id, h.komisyon_turu, h.islem_turu, h.islem_yapan, h.snapshot_data, h.created_at,
                    COALESCE(d.dosya_no, d.temin_no, '#' || d.id) as dosya_no,
                    COALESCE(d.is_tanimi, d.konu, 'Doğrudan Temin Dosyası') as is_tanimi
             FROM DATA_TeminKomisyonHistory h
             LEFT JOIN DATA_TeminDosyasi d ON h.temin_dosya_id = d.id
             ORDER BY h.id DESC
             LIMIT ?`,
            [limit]
          )
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMMISSION_GET_HIZLI_KADRO_BUNDLE,
    (event, input: { komisyonId: number; komisyonAdi: string; activeDosyaId?: number | null }) =>
      handleSafeMainQuery<CommissionHizliKadroBundleDto>(
        event,
        IPC_PROCUREMENT_CHANNELS.COMMISSION_GET_HIZLI_KADRO_BUNDLE,
        async () => {
          const komisyonId = validatePositiveId(input?.komisyonId, 'komisyon kimliği')
          const komisyonAdi = String(input?.komisyonAdi ?? '')

          const masterData = await sqlExecutor.query<Record<string, unknown>>(
            `SELECT u.id as db_id, u.komisyon_id, u.personel_id, u.gorev_id, u.asil_mi,
                    COALESCE(u.imza_turu, 'İmza') as imza_turu,
                    COALESCE(u.belgede_goster, 1) as belgede_goster,
                    COALESCE(u.belge_kapsami, 'tumu') as belge_kapsami,
                    u.hedef_belgeler,
                    p.ad_soyad, p.unvan, g.ad as gorev_adi
             FROM TANIM_KomisyonUye u
             LEFT JOIN TANIM_Personel p ON u.personel_id = p.id
             LEFT JOIN TANIM_KomisyonGorevi g ON u.gorev_id = g.id
             WHERE u.komisyon_id = ?
             ORDER BY u.id ASC`,
            [komisyonId]
          )

          let fileData: Record<string, unknown>[] = []
          if (input?.activeDosyaId != null) {
            const activeDosyaId = validatePositiveId(input.activeDosyaId, 'dosya kimliği')
            const isMaliyet = isMaliyetCommission(komisyonId, komisyonAdi)
            fileData = await sqlExecutor.query<Record<string, unknown>>(
              isMaliyet
                ? `SELECT tk.*, tk.gorev as gorev_adi
                   FROM DATA_TeminKomisyon tk
                   WHERE tk.temin_dosya_id = ? AND (tk.komisyon_id = 1 OR LOWER(COALESCE(tk.komisyon_turu, '')) LIKE '%maliyet%' OR LOWER(COALESCE(tk.komisyon_turu, '')) LIKE '%fiyat%')
                   ORDER BY tk.id ASC`
                : `SELECT tk.*, tk.gorev as gorev_adi
                   FROM DATA_TeminKomisyon tk
                   WHERE tk.temin_dosya_id = ? AND (tk.komisyon_id = 2 OR LOWER(COALESCE(tk.komisyon_turu, '')) LIKE '%muayene%' OR LOWER(COALESCE(tk.komisyon_turu, '')) LIKE '%kabul%')
                   ORDER BY tk.id ASC`,
              [activeDosyaId]
            )
          }

          return { masterData, fileData }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.COMMISSION_SAVE_HIZLI_KADRO,
    (event, input: CommissionHizliKadroSaveInputDto) =>
      handleSafeMainQuery<{ saved: boolean }>(
        event,
        IPC_PROCUREMENT_CHANNELS.COMMISSION_SAVE_HIZLI_KADRO,
        async () => {
          const komisyonId = validatePositiveId(input?.komisyonId, 'komisyon kimliği')
          const komisyonAdi = String(input?.komisyonAdi ?? '')
          const rows = Array.isArray(input?.rows) ? input.rows : []
          const activeDosyaId =
            input?.activeDosyaId != null
              ? validatePositiveId(input.activeDosyaId, 'dosya kimliği')
              : null

          const [personeller, existingGorevler] = await Promise.all([
            sqlExecutor.query<CommissionPersonnelDto>(
              'SELECT id, ad_soyad, unvan, birim, birim_id FROM TANIM_Personel WHERE COALESCE(aktif_mi, 1) = 1'
            ),
            sqlExecutor.query<{ id: number; ad: string }>(
              'SELECT id, ad FROM TANIM_KomisyonGorevi WHERE COALESCE(aktif_mi, 1) = 1'
            )
          ])

          const personelMap = new Map<number, CommissionPersonnelDto>(
            personeller.map((p) => [Number(p.id), p])
          )
          const gorevByName = new Map<string, number>(
            existingGorevler.map((g) => [String(g.ad).toLowerCase(), Number(g.id)])
          )

          const resolvedGorevIds: number[] = []
          for (const row of rows) {
            if (row.gorevId && Number(row.gorevId) > 0) {
              resolvedGorevIds.push(Number(row.gorevId))
              continue
            }
            const ad = String(row.gorevAd || 'Üye').trim()
            const key = ad.toLowerCase()
            const found = gorevByName.get(key)
            if (found) {
              resolvedGorevIds.push(found)
              continue
            }
            await sqlExecutor.transaction([
              {
                sql: 'INSERT INTO TANIM_KomisyonGorevi (ad, aktif_mi) VALUES (?, 1)',
                params: [ad]
              }
            ])
            const inserted = await sqlExecutor.query<{ id: number }>(
              'SELECT id FROM TANIM_KomisyonGorevi WHERE LOWER(TRIM(ad)) = LOWER(TRIM(?)) ORDER BY id DESC LIMIT 1',
              [ad]
            )
            const newId = Number(inserted[0]?.id ?? 1)
            gorevByName.set(key, newId)
            resolvedGorevIds.push(newId)
          }

          const txStatements: { sql: string; params: unknown[] }[] = [
            {
              sql: 'DELETE FROM TANIM_KomisyonUye WHERE komisyon_id = ?',
              params: [komisyonId]
            }
          ]

          for (let i = 0; i < rows.length; i++) {
            const r = rows[i]
            const p = r.personelId != null ? personelMap.get(Number(r.personelId)) : undefined
            const isShow = r.belgeSablonIds === null || r.belgeSablonIds.length > 0
            const scope =
              r.belgeSablonIds === null ? 'tumu' : r.belgeSablonIds.length === 0 ? 'gizli' : 'ozel'
            const hedefJson = JSON.stringify(r.belgeSablonIds === null ? ['*'] : r.belgeSablonIds)
            txStatements.push({
              sql: 'INSERT INTO TANIM_KomisyonUye (komisyon_id, gorev_id, personel_id, asil_mi, sira, belgede_goster, belge_kapsami, hedef_belgeler, imza_turu, birim_id, birim) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
              params: [
                komisyonId,
                resolvedGorevIds[i] || 1,
                r.personelId || null,
                r.asilMi === 0 ? 0 : 1,
                i + 1,
                isShow ? 1 : 0,
                scope,
                hedefJson,
                r.imzaTuru || 'İmza',
                p?.birim_id || null,
                p?.birim || null
              ]
            })
          }

          if (input?.syncToActiveFile && activeDosyaId) {
            const isMaliyet = isMaliyetCommission(komisyonId, komisyonAdi)
            txStatements.push({
              sql: isMaliyet
                ? `DELETE FROM DATA_TeminKomisyon WHERE temin_dosya_id = ? AND (komisyon_id = ? OR komisyon_id = 1 OR LOWER(COALESCE(komisyon_turu, '')) LIKE '%maliyet%' OR LOWER(COALESCE(komisyon_turu, '')) LIKE '%fiyat%')`
                : `DELETE FROM DATA_TeminKomisyon WHERE temin_dosya_id = ? AND (komisyon_id = ? OR komisyon_id = 2 OR LOWER(COALESCE(komisyon_turu, '')) LIKE '%muayene%' OR LOWER(COALESCE(komisyon_turu, '')) LIKE '%kabul%')`,
              params: [activeDosyaId, komisyonId]
            })

            const insertedPids = new Set<number>()
            for (const r of rows) {
              if (r.personelId && !insertedPids.has(Number(r.personelId))) {
                const pid = Number(r.personelId)
                insertedPids.add(pid)
                const p = personelMap.get(pid)
                if (p) {
                  const gorevAd = String(r.gorevAd || 'Üye')
                  const rol =
                    r.asilMi === 0
                      ? 'Yedek Üye'
                      : gorevAd.toLowerCase().includes('başkan')
                        ? 'Başkan'
                        : 'Üye'
                  const isShow = r.belgeSablonIds === null || r.belgeSablonIds.length > 0
                  const scope =
                    r.belgeSablonIds === null
                      ? 'tumu'
                      : r.belgeSablonIds.length === 0
                        ? 'gizli'
                        : 'ozel'
                  const hedefJson = JSON.stringify(
                    r.belgeSablonIds === null ? ['*'] : r.belgeSablonIds
                  )
                  txStatements.push({
                    sql: `INSERT INTO DATA_TeminKomisyon
                          (temin_dosya_id, komisyon_id, personel_id, ad_soyad, unvan, gorev, rol, komisyon_turu, belgede_goster, belge_kapsami, hedef_belgeler, asli_yedek, imza_turu, birim_id, birim)
                          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    params: [
                      activeDosyaId,
                      komisyonId,
                      p.id,
                      p.ad_soyad,
                      p.unvan || '',
                      gorevAd,
                      rol,
                      komisyonAdi,
                      isShow ? 1 : 0,
                      scope,
                      hedefJson,
                      r.asilMi === 0 ? 'Yedek' : 'Asil',
                      r.imzaTuru || 'İmza',
                      p.birim_id || null,
                      p.birim || null
                    ]
                  })
                }
              }
            }
          }

          await sqlExecutor.transaction(txStatements)
          return { saved: true }
        }
      )
  )
}
