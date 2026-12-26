import { AppError } from "@worksuite-360/core";

export type DocumentScopeType = "general" | "firm" | "custom";

export type DocumentRevisionReason =
  | "CREATE"
  | "MANUAL_SAVE"
  | "AUTOSAVE"
  | "LOCK"
  | "PRE_UNLOCK"
  | "USER_RESET"
  | "PRE_DELETE"
  | "REFRESH_SOURCE"
  | "COMMISSION_SYNC";

export interface DocumentScopeInput {
  scopeType?: DocumentScopeType;
  scopeId?: string | number | null;
  scopeKey?: string | null;
}

export interface NormalizedDocumentScope {
  scopeType: DocumentScopeType;
  scopeId: string | null;
  scopeKey: string;
}

export interface DocumentSnapshotMeta {
  locked?: boolean;
  lockedAt?: string;
  unlockedAt?: string;
  unlockReason?: string;
  lockReason?: string;
  schemaVersion?: number;
  [key: string]: unknown;
}

export interface DocumentInstance {
  id?: number;
  documentId: string;
  dosyaId: number;
  sablonId?: number | null;
  sablonKodu: string;
  scopeType: DocumentScopeType;
  scopeId: string | null;
  scopeKey: string;
  title?: string | null;
  data: Record<string, unknown>;
  version: number;
  sablonVersiyon: number;
  isLocked: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: number | null;
  updatedBy?: number | null;
}

export interface DocumentRevisionRecord {
  id?: number;
  documentId: string;
  dosyaId: number;
  sablonKodu: string;
  version: number;
  changeReason: DocumentRevisionReason | string;
  data: Record<string, unknown>;
  createdBy?: number | null;
  createdAt?: string;
}

export interface DocumentInstanceSummary {
  documentId: string;
  dosyaId: number;
  sablonKodu: string;
  scopeType: DocumentScopeType;
  scopeId: string | null;
  scopeKey: string;
  title?: string | null;
  version: number;
  isLocked: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export function generateDocumentUuid(): string {
  const webCrypto = globalThis.crypto;
  if (webCrypto && typeof webCrypto.randomUUID === "function") {
    return webCrypto.randomUUID();
  }
  if (webCrypto && typeof webCrypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    webCrypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  throw new AppError({
    code: "CRYPTO_UNAVAILABLE",
    message: "UUID üretimi için kriptografik Web Crypto API (globalThis.crypto) kullanılamıyor.",
  });
}

/**
 * Doğrudan temin belge kapsamını (`general`, `firm`, `custom`) deterministik
 * bir `scopeKey` yapısına normalize eder.
 * Not: `scopeKey` yalnızca indeksli arama kapsamıdır; asla `documentId` yerine geçmez.
 */
export function normalizeDocumentScope(
  input?: DocumentScopeInput | null,
): NormalizedDocumentScope {
  if (!input) {
    return { scopeType: "general", scopeId: null, scopeKey: "default" };
  }

  const rawKey = input.scopeKey ? String(input.scopeKey).trim() : "";
  if (rawKey) {
    if (rawKey === "default" || rawKey === "general") {
      return { scopeType: "general", scopeId: null, scopeKey: "default" };
    }
    if (rawKey.startsWith("firma:") || rawKey.startsWith("firm:")) {
      const idPart = rawKey.split(":").slice(1).join(":").trim();
      const num = Number(idPart);
      if (!Number.isFinite(num) || num <= 0) {
        throw new AppError({
          code: "INVALID_DOCUMENT_SCOPE",
          message: `Geçersiz firma kapsam anahtarı: "${rawKey}".`,
        });
      }
      const cleanId = String(Math.trunc(num));
      return {
        scopeType: "firm",
        scopeId: cleanId,
        scopeKey: `firma:${cleanId}`,
      };
    }
    const cleanScopeId =
      input.scopeId !== undefined && input.scopeId !== null && String(input.scopeId).trim() !== ""
        ? String(input.scopeId).trim()
        : rawKey.replace(/^custom:/, "");
    return {
      scopeType: input.scopeType === "firm" ? "firm" : "custom",
      scopeId: cleanScopeId || null,
      scopeKey: rawKey,
    };
  }

  if (input.scopeType === "firm") {
    const num = Number(input.scopeId);
    if (!Number.isFinite(num) || num <= 0) {
      throw new AppError({
        code: "INVALID_DOCUMENT_SCOPE",
        message: "Firma kapsamlı belge oluşturmak için pozitif bir firma ID gereklidir.",
      });
    }
    const cleanId = String(Math.trunc(num));
    return {
      scopeType: "firm",
      scopeId: cleanId,
      scopeKey: `firma:${cleanId}`,
    };
  }

  if (input.scopeType === "custom") {
    const customId =
      input.scopeId !== undefined && input.scopeId !== null && String(input.scopeId).trim() !== ""
        ? String(input.scopeId).trim()
        : generateDocumentUuid();
    return {
      scopeType: "custom",
      scopeId: customId,
      scopeKey: `custom:${customId}`,
    };
  }

  return { scopeType: "general", scopeId: null, scopeKey: "default" };
}

/**
 * Şablon anahtarı için kanonik alt çizgili kodu ve geriye dönük uyumlu alternatifleri döner.
 */
export function buildTemplateKeyCandidates(templateKey: string): {
  cleanKey: string;
  canonicalKey: string;
  candidates: string[];
} {
  const cleanKey = String(templateKey || "")
    .replace(/\.html$/i, "")
    .trim();
  const hyphenKey = cleanKey.replace(/_/g, "-");
  const underscoreKey = cleanKey.replace(/-/g, "_");
  const canonicalKey = underscoreKey || cleanKey;
  const candidates = Array.from(
    new Set(
      [
        cleanKey,
        canonicalKey,
        hyphenKey,
        underscoreKey,
        cleanKey ? `${cleanKey}.html` : "",
        canonicalKey ? `${canonicalKey}.html` : "",
        hyphenKey ? `${hyphenKey}.html` : "",
        underscoreKey ? `${underscoreKey}.html` : "",
      ].filter(Boolean),
    ),
  );
  return { cleanKey, canonicalKey, candidates };
}

/**
 * Kanonik kilit doğrulaması: `is_locked` sütunu ile JSON içi `snapshot.locked` tek gerçeği temsil eder.
 */
export function isDocumentDataLocked(
  isLockedColumn: boolean | number | null | undefined,
  data?: Record<string, unknown> | null,
): boolean {
  if (isLockedColumn === true || Number(isLockedColumn) === 1) {
    return true;
  }
  const snap = data?.snapshot as { locked?: unknown } | undefined;
  return snap?.locked === true;
}

/**
 * Belge JSON verisinin `snapshot.locked` alanını kanonik kilit durumuyla senkronlar.
 */
export function withSyncedCanonicalLock(
  data: Record<string, unknown>,
  isLocked: boolean,
  meta?: {
    reason?: string;
    at?: string;
  },
): Record<string, unknown> {
  const prevSnap =
    data?.snapshot && typeof data.snapshot === "object"
      ? { ...(data.snapshot as Record<string, unknown>) }
      : {};
  const timestamp = meta?.at ?? new Date().toISOString();

  if (isLocked) {
    return {
      ...data,
      snapshot: {
        ...prevSnap,
        locked: true,
        lockedAt: prevSnap.lockedAt || timestamp,
        ...(meta?.reason ? { lockReason: meta.reason } : {}),
      },
    };
  }

  return {
    ...data,
    snapshot: {
      ...prevSnap,
      locked: false,
      unlockedAt: timestamp,
      ...(meta?.reason ? { unlockReason: meta.reason } : {}),
    },
  };
}
