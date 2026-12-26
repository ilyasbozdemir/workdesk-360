import type { SqlExecutor, SqlStatement } from "@worksuite-360/core";
import type {
  CreateDocumentInstanceRepoInput,
  DeleteDocumentInstanceRepoInput,
  DeleteDocumentInstanceRepoOutcome,
  IDocumentInstanceRepository,
  SaveDocumentInstanceRepoInput,
  SaveDocumentInstanceRepoOutcome,
} from "../../../application/contracts/IDocumentInstanceRepository";
import {
  buildTemplateKeyCandidates,
  type DocumentInstance,
  type DocumentRevisionRecord,
  type DocumentScopeType,
  isDocumentDataLocked,
  normalizeDocumentScope,
} from "../../../domain/documents/DocumentInstance";

interface RawSnapshotRow {
  id: number;
  document_id?: string | null;
  dosya_id: number;
  sablon_id?: number | null;
  sablon_kodu: string;
  scope_type?: string | null;
  scope_id?: string | null;
  scope_key?: string | null;
  title?: string | null;
  veri_json: string;
  version?: number | null;
  sablon_versiyon?: number | null;
  is_locked?: number | null;
  created_at?: string;
  updated_at?: string;
  created_by?: number | null;
  updated_by?: number | null;
}

function safeJsonParse(raw: unknown): Record<string, unknown> {
  if (typeof raw !== "string" || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function mapRowToInstance(row: RawSnapshotRow): DocumentInstance {
  const data = safeJsonParse(row.veri_json);
  const rawScopeKey = row.scope_key || "default";
  const baseScopeKey = rawScopeKey.includes("#copy:")
    ? rawScopeKey.split("#copy:")[0]
    : rawScopeKey;
  const baseScope = normalizeDocumentScope({
    scopeType: (row.scope_type as DocumentScopeType | undefined) || undefined,
    scopeId: row.scope_id,
    scopeKey: baseScopeKey,
  });
  const docId =
    row.document_id && String(row.document_id).trim() !== ""
      ? String(row.document_id)
      : `legacy_${row.id}`;
  const isLocked = isDocumentDataLocked(row.is_locked, data);

  return {
    id: Number(row.id),
    documentId: docId,
    dosyaId: Number(row.dosya_id),
    sablonId: row.sablon_id !== undefined && row.sablon_id !== null ? Number(row.sablon_id) : null,
    sablonKodu: String(row.sablon_kodu),
    scopeType: baseScope.scopeType,
    scopeId: baseScope.scopeId,
    scopeKey: rawScopeKey,
    title: row.title ?? null,
    data,
    version: Math.max(1, Number(row.version ?? 1) || 1),
    sablonVersiyon: Math.max(1, Number(row.sablon_versiyon ?? 1) || 1),
    isLocked,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    createdBy: row.created_by ?? null,
    updatedBy: row.updated_by ?? null,
  };
}

/**
 * `DATA_TeminBelgeSnapshot` ve `DATA_TeminBelgeRevizyon` tabloları için
 * tek SQLite erişim katmanı.
 *
 * Tüm yazmalar `SqlExecutor.transaction` üzerinden atomik yürütülür ve
 * kilit (`is_locked`) + iyimser eşzamanlılık (`version = expectedVersion`) kurallarını zorlar.
 */
export class SqliteDocumentInstanceRepository implements IDocumentInstanceRepository {
  constructor(private readonly db: SqlExecutor) {}

  async findByDocumentId(documentId: string): Promise<DocumentInstance | null> {
    if (!documentId || !String(documentId).trim()) return null;
    const rows = await this.db.query<RawSnapshotRow>(
      `SELECT *
       FROM DATA_TeminBelgeSnapshot
       WHERE document_id = ?
         AND (is_deleted = 0 OR is_deleted IS NULL)
       LIMIT 1`,
      [String(documentId).trim()],
    );
    return rows.length > 0 ? mapRowToInstance(rows[0]) : null;
  }

  async findByLookup(params: {
    dosyaId: number;
    sablonKodu: string;
    candidateKeys?: string[];
    scopeKey?: string;
  }): Promise<DocumentInstance | null> {
    const keys =
      params.candidateKeys && params.candidateKeys.length > 0
        ? params.candidateKeys
        : buildTemplateKeyCandidates(params.sablonKodu).candidates;
    if (keys.length === 0) return null;

    const placeholders = keys.map(() => "?").join(", ");
    const targetScopeKey = params.scopeKey || "default";

    const rows = await this.db.query<RawSnapshotRow>(
      `SELECT *
       FROM DATA_TeminBelgeSnapshot
       WHERE dosya_id = ?
         AND sablon_kodu IN (${placeholders})
         AND COALESCE(scope_key, 'default') = ?
         AND (is_deleted = 0 OR is_deleted IS NULL)
       ORDER BY updated_at DESC, id DESC
       LIMIT 1`,
      [params.dosyaId, ...keys, targetScopeKey],
    );
    return rows.length > 0 ? mapRowToInstance(rows[0]) : null;
  }

  async listByDosyaId(
    dosyaId: number,
    filter?: {
      sablonKodu?: string;
      candidateKeys?: string[];
      scopeType?: DocumentScopeType;
      scopeId?: string;
      includeCopies?: boolean;
    },
  ): Promise<DocumentInstance[]> {
    const conditions: string[] = [
      "dosya_id = ?",
      "(is_deleted = 0 OR is_deleted IS NULL)",
    ];
    const params: unknown[] = [dosyaId];

    if (filter?.sablonKodu) {
      const keys =
        filter.candidateKeys && filter.candidateKeys.length > 0
          ? filter.candidateKeys
          : buildTemplateKeyCandidates(filter.sablonKodu).candidates;
      conditions.push(`sablon_kodu IN (${keys.map(() => "?").join(", ")})`);
      params.push(...keys);
    }

    if (filter?.scopeType) {
      conditions.push("COALESCE(scope_type, 'general') = ?");
      params.push(filter.scopeType);
    }

    if (filter?.scopeId !== undefined) {
      conditions.push("scope_id = ?");
      params.push(filter.scopeId);
    }

    if (filter?.includeCopies === false) {
      conditions.push("COALESCE(scope_key, 'default') NOT LIKE '%#copy:%'");
    }

    const rows = await this.db.query<RawSnapshotRow>(
      `SELECT *
       FROM DATA_TeminBelgeSnapshot
       WHERE ${conditions.join(" AND ")}
       ORDER BY updated_at DESC, id DESC`,
      params,
    );
    return rows.map(mapRowToInstance);
  }

  private async resolveSablonId(
    sablonKodu: string,
    explicitSablonId?: number | null,
  ): Promise<number | null> {
    if (explicitSablonId && Number(explicitSablonId) > 0) {
      return Number(explicitSablonId);
    }
    const { candidates } = buildTemplateKeyCandidates(sablonKodu);
    if (candidates.length === 0) return null;
    try {
      const placeholders = candidates.map(() => "?").join(", ");
      const rows = await this.db.query<{ id: number }>(
        `SELECT id FROM TANIM_Sablon WHERE dosya_adi IN (${placeholders}) LIMIT 1`,
        candidates,
      );
      return rows[0]?.id ? Number(rows[0].id) : null;
    } catch {
      return null;
    }
  }

  async create(input: CreateDocumentInstanceRepoInput): Promise<DocumentInstance> {
    // Genel/firma kapsamlı singleton kayıtlarda idempotent kontrol; kopyalar yeni UUID ile açılır
    if (!input.scopeKey.includes("#copy:")) {
      const existing = await this.findByLookup({
        dosyaId: input.dosyaId,
        sablonKodu: input.sablonKodu,
        scopeKey: input.scopeKey,
      });
      if (existing) return existing;
    }

    const resolvedSablonId = await this.resolveSablonId(
      input.sablonKodu,
      input.sablonId,
    );
    const jsonStr = JSON.stringify(input.data || {});
    const isLockedNum = input.isLocked ? 1 : 0;
    const sablonVer = input.sablonVersiyon ?? 1;

    const stmts: SqlStatement[] = [
      {
        sql: `INSERT INTO DATA_TeminBelgeSnapshot (
                document_id,
                dosya_id,
                sablon_id,
                sablon_kodu,
                scope_type,
                scope_id,
                scope_key,
                title,
                veri_json,
                version,
                sablon_versiyon,
                is_locked,
                created_by,
                updated_by,
                is_active,
                is_deleted,
                created_at,
                updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        params: [
          input.documentId,
          input.dosyaId,
          resolvedSablonId,
          input.sablonKodu,
          input.scopeType,
          input.scopeId,
          input.scopeKey,
          input.title ?? null,
          jsonStr,
          sablonVer,
          isLockedNum,
          input.createdBy ?? null,
          input.createdBy ?? null,
        ],
      },
    ];

    if (input.revisionReason) {
      stmts.push({
        sql: `INSERT INTO DATA_TeminBelgeRevizyon (
                document_id,
                dosya_id,
                sablon_kodu,
                version,
                change_reason,
                veri_json,
                created_by,
                created_at
              ) VALUES (?, ?, ?, 1, ?, ?, ?, CURRENT_TIMESTAMP)`,
        params: [
          input.documentId,
          input.dosyaId,
          input.sablonKodu,
          input.revisionReason,
          jsonStr,
          input.createdBy ?? null,
        ],
      });
    }

    await this.db.transaction(stmts);
    const created = await this.findByDocumentId(input.documentId);
    if (!created) {
      throw new Error(
        `Belge oluşturuldu ancak geri okunamadı (documentId: ${input.documentId}).`,
      );
    }
    return created;
  }

  async saveWithVersion(
    input: SaveDocumentInstanceRepoInput,
  ): Promise<SaveDocumentInstanceRepoOutcome> {
    const existing = await this.findByDocumentId(input.documentId);
    if (!existing) {
      return { status: "not_found" };
    }

    const currentlyLocked = isDocumentDataLocked(existing.isLocked, existing.data);
    if (currentlyLocked && !input.allowUnlock) {
      return { status: "locked", record: existing };
    }

    const expectedVersion = input.expectedVersion ?? existing.version;
    if (existing.version !== expectedVersion) {
      return {
        status: "conflict",
        expectedVersion,
        actualVersion: existing.version,
        serverRecord: existing,
      };
    }

    const resolvedSablonId = await this.resolveSablonId(
      input.sablonKodu,
      input.sablonId ?? existing.sablonId,
    );
    const nextLockedNum = input.isLocked ? 1 : 0;
    const jsonStr = JSON.stringify(input.data || {});
    const sablonVer = input.sablonVersiyon ?? existing.sablonVersiyon;
    const nextVersion = existing.version + 1;

    const stmts: SqlStatement[] = [];

    // 1. Önce kritik değişim nedenlerinde (kilit, kilit açma, reset, manuel kayıt, refresh, komisyon)
    // yalnızca beklenen version eşleşirse önceki/yeni anlık görüntüyü DATA_TeminBelgeRevizyon'a al.
    if (input.revisionReason && input.revisionReason !== "AUTOSAVE") {
      stmts.push({
        sql: `INSERT INTO DATA_TeminBelgeRevizyon (
                document_id,
                dosya_id,
                sablon_kodu,
                version,
                change_reason,
                veri_json,
                created_by,
                created_at
              )
              SELECT
                document_id,
                dosya_id,
                sablon_kodu,
                ?,
                ?,
                ?,
                ?,
                CURRENT_TIMESTAMP
              FROM DATA_TeminBelgeSnapshot
              WHERE document_id = ?
                AND COALESCE(version, 1) = ?
                AND (? = 1 OR COALESCE(is_locked, 0) = 0)`,
        params: [
          input.revisionReason === "PRE_UNLOCK" ? existing.version : nextVersion,
          input.revisionReason,
          input.revisionReason === "PRE_UNLOCK" ? JSON.stringify(existing.data) : jsonStr,
          input.updatedBy ?? null,
          existing.documentId,
          expectedVersion,
          input.allowUnlock ? 1 : 0,
        ],
      });
    }

    // 2. Atomik Optimistic-Lock + Lock Guard UPDATE
    stmts.push({
      sql: `UPDATE DATA_TeminBelgeSnapshot
            SET sablon_id = COALESCE(?, sablon_id),
                sablon_kodu = ?,
                title = ?,
                veri_json = ?,
                version = COALESCE(version, 1) + 1,
                sablon_versiyon = ?,
                is_locked = ?,
                updated_by = ?,
                is_active = 1,
                is_deleted = 0,
                updated_at = CURRENT_TIMESTAMP
            WHERE document_id = ?
              AND COALESCE(version, 1) = ?
              AND (? = 1 OR COALESCE(is_locked, 0) = 0)`,
      params: [
        resolvedSablonId,
        input.sablonKodu,
        input.title !== undefined ? input.title : (existing.title ?? null),
        jsonStr,
        sablonVer,
        nextLockedNum,
        input.updatedBy ?? null,
        existing.documentId,
        expectedVersion,
        input.allowUnlock ? 1 : 0,
      ],
    });

    // 3. Yalnızca genel dosya belgelerinde istenirse sunulacak_makam üst bilgisini senkronla
    if (
      input.syncDossierHeader?.sunulacakMakam &&
      existing.scopeType === "general" &&
      !nextLockedNum
    ) {
      stmts.push({
        sql: `UPDATE DATA_TeminDosyasi
              SET sunulacak_makam = ?, updated_at = CURRENT_TIMESTAMP
              WHERE id = ?`,
        params: [input.syncDossierHeader.sunulacakMakam, existing.dosyaId],
      });
    }

    await this.db.transaction(stmts);

    const after = await this.findByDocumentId(existing.documentId);
    if (!after) {
      return { status: "not_found" };
    }
    if (after.version === nextVersion) {
      return { status: "saved", record: after };
    }
    if (isDocumentDataLocked(after.isLocked, after.data) && !input.allowUnlock) {
      return { status: "locked", record: after };
    }
    return {
      status: "conflict",
      expectedVersion,
      actualVersion: after.version,
      serverRecord: after,
    };
  }

  async deleteByDocumentId(
    input: DeleteDocumentInstanceRepoInput,
  ): Promise<DeleteDocumentInstanceRepoOutcome> {
    const existing = await this.findByDocumentId(input.documentId);
    if (!existing) {
      return { status: "not_found" };
    }
    if (isDocumentDataLocked(existing.isLocked, existing.data)) {
      return { status: "locked", record: existing };
    }

    const stmts: SqlStatement[] = [];
    if (input.archiveBeforeDelete !== false) {
      stmts.push({
        sql: `INSERT INTO DATA_TeminBelgeRevizyon (
                document_id,
                dosya_id,
                sablon_kodu,
                version,
                change_reason,
                veri_json,
                created_by,
                created_at
              )
              SELECT
                document_id,
                dosya_id,
                sablon_kodu,
                COALESCE(version, 1),
                ?,
                veri_json,
                ?,
                CURRENT_TIMESTAMP
              FROM DATA_TeminBelgeSnapshot
              WHERE document_id = ?
                AND COALESCE(is_locked, 0) = 0`,
        params: [
          input.reason ?? "PRE_DELETE",
          input.deletedBy ?? null,
          existing.documentId,
        ],
      });
    }

    stmts.push({
      sql: `DELETE FROM DATA_TeminBelgeSnapshot
            WHERE document_id = ?
              AND COALESCE(is_locked, 0) = 0`,
      params: [existing.documentId],
    });

    await this.db.transaction(stmts);
    const stillExists = await this.findByDocumentId(existing.documentId);
    if (stillExists) {
      return { status: "locked", record: stillExists };
    }
    return { status: "deleted" };
  }

  async listRevisions(documentId: string): Promise<DocumentRevisionRecord[]> {
    const rows = await this.db.query<{
      id: number;
      document_id: string;
      dosya_id: number;
      sablon_kodu: string;
      version: number;
      change_reason: string;
      veri_json: string;
      created_by?: number | null;
      created_at?: string;
    }>(
      `SELECT id, document_id, dosya_id, sablon_kodu, version, change_reason, veri_json, created_by, created_at
       FROM DATA_TeminBelgeRevizyon
       WHERE document_id = ?
       ORDER BY id DESC
       LIMIT 100`,
      [documentId],
    );

    return rows.map((r) => ({
      id: Number(r.id),
      documentId: r.document_id,
      dosyaId: Number(r.dosya_id),
      sablonKodu: r.sablon_kodu,
      version: Number(r.version),
      changeReason: r.change_reason,
      data: safeJsonParse(r.veri_json),
      createdBy: r.created_by ?? null,
      createdAt: r.created_at,
    }));
  }
}
