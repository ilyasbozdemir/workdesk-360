/**
 * Tek veri & eylem adaptörü — mock akış ile gerçek veritabanı/önizleme akışını izole eder.
 */
import {
  resolveDossierCommissionForTemplate,
  resolveTemplateKey,
} from "@temin360/document-templates";
import { APP_ROUTES } from "../../../../constants/routeConstants";
import { MAL_ALIMI_STEPS } from "../../components/ProcessStepper/steps.config";
import { fetchCanonicalDossierPricing } from "../../../../services/dossier/dossierPriceSyncService";
import { useGlobalDocumentPreviewStore } from "../../../../store/globalDocumentPreviewStore";
import {
  type AlimTuru,
  applyPatch,
  type DocEval,
  type DosyaContextDTO,
  normalizeDocToken,
  type SnapshotDTO,
  type SnapshotMap,
  STAGES,
} from "./belgeEngine";
import type { DosyaBelgeWorkflowBundle } from "./types";

export const INITIAL_CTX: DosyaContextDTO = {
  dosyaId: null,
  dosyaNo: null,
  konu: "Büro malzemesi alımı (mock)",
  alimTuru: "Mal",
  harcamaBirimi: null,
  kalemSayisi: 0,
  firmaSayisi: 0,
  gorevliAtandi: false,
  fiyatlarGirildi: false,
  kazananBelirli: false,
  teslimAlanAtandi: false,
  kabulKomisyonuVar: false,
  faturaVar: false,
};

export const INITIAL_SNAPSHOTS: SnapshotMap = {};

export function resolveStageRoute(
  routeKey: string,
  alimTuru?: AlimTuru,
): string {
  if (alimTuru === "Mal" && routeKey === "KABUL_VE_ODEME") {
    return `${APP_ROUTES.SIPARIS_VE_SOZLESME}?tab=kabul`;
  }
  return APP_ROUTES[routeKey as keyof typeof APP_ROUTES] ||
    APP_ROUTES.HAZIRLIK_VE_IHTIYAC;
}

export function getStageNavItems(alimTuru?: AlimTuru): Array<{
  step: 1 | 2 | 3 | 4;
  label: string;
  fullLabel: string;
  route: string;
}> {
  if (alimTuru === "Mal") {
    return [
      {
        step: STAGES[0].step,
        label: STAGES[0].label,
        fullLabel: STAGES[0].fullLabel,
        route: resolveStageRoute(STAGES[0].routeKey, alimTuru),
      },
      {
        step: STAGES[1].step,
        label: STAGES[1].label,
        fullLabel: STAGES[1].fullLabel,
        route: resolveStageRoute(STAGES[1].routeKey, alimTuru),
      },
      {
        step: 3,
        label: MAL_ALIMI_STEPS[2].shortLabel,
        fullLabel: `3. ${MAL_ALIMI_STEPS[2].label}`,
        route: MAL_ALIMI_STEPS[2].route,
      },
    ];
  }
  return STAGES.map((s) => ({
    step: s.step,
    label: s.label,
    fullLabel: s.fullLabel,
    route: resolveStageRoute(s.routeKey),
  }));
}

export function createMockSnapshot(
  prevSnaps: SnapshotMap,
  docKey: string,
): SnapshotMap {
  const prev = prevSnaps[docKey];
  const isoToday = new Date().toISOString().slice(0, 10);
  return {
    ...prevSnaps,
    [docKey]: {
      belgeKey: docKey,
      version: (prev?.version ?? 0) + 1,
      savedAt: isoToday,
    },
  };
}

export function applyMockFormPatch(
  prevCtx: DosyaContextDTO,
  patch: Partial<DosyaContextDTO>,
): DosyaContextDTO {
  return applyPatch(prevCtx, patch);
}

/* ───────── Canlı SQLite & Belge Önizleme Adaptörü (hazır entegrasyon) ───────── */

interface DbKomisyonRow extends Record<string, unknown> {
  gorev?: string | null;
  gorevi?: string | null;
  unvan?: string | null;
  komisyon_turu?: string | null;
}

interface DbSnapshotRow {
  sablon_kodu?: string | null;
  sablon_dosya_adi?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
}

interface SablonTercihleriParsed {
  faturaNo?: string;
  faturalar?: Array<{ faturaNo?: string }>;
  kabulTutanaklari?: Array<{ teslimAlan?: string }>;
  teslimAlan?: string;
}

function detectLiveAlimTuru(dosya?: Record<string, unknown> | null): AlimTuru {
  const raw = String(dosya?.tur ?? dosya?.alim_turu ?? dosya?.ihale_tipi ?? "")
    .toLocaleLowerCase("tr-TR")
    .trim();
  if (
    raw.includes("yapim") ||
    raw.includes("yapım") ||
    raw.includes("hakediş") ||
    raw.includes("hakedis")
  ) {
    return "Yapim";
  }
  if (raw.includes("danisman") || raw.includes("danışman")) {
    return "Danismanlik";
  }
  if (raw.includes("hizmet")) return "Hizmet";
  return "Mal";
}

async function invokeDbQuery<T>(sql: string, params: unknown[]): Promise<T[]> {
  const ipc = window.electron?.ipcRenderer;
  if (!ipc) return [];
  const res = (await ipc.invoke("db:query", sql, params)) as {
    success: boolean;
    data?: T[];
  };
  return res?.success && Array.isArray(res.data) ? res.data : [];
}

function parseTercihler(raw: unknown): SablonTercihleriParsed | null {
  if (!raw) return null;
  if (typeof raw === "object") return raw as SablonTercihleriParsed;
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      return parsed && typeof parsed === "object"
        ? (parsed as SablonTercihleriParsed)
        : null;
    } catch {
      return null;
    }
  }
  return null;
}

function isReceiverRoleRow(row: DbKomisyonRow): boolean {
  const combined = [row.gorev, row.gorevi, row.unvan, row.komisyon_turu]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase("tr-TR");
  return (
    combined.includes("taşınır") ||
    combined.includes("tasinir") ||
    combined.includes("ambar") ||
    combined.includes("teslim alan") ||
    combined.includes("tesellüm") ||
    combined.includes("tesellum")
  );
}

function toIsoDate(raw?: string | null): string {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const dt = new Date(raw);
  return Number.isNaN(dt.getTime())
    ? String(raw).slice(0, 10)
    : dt.toISOString().slice(0, 10);
}

function buildLiveSnapshotMap(rows: DbSnapshotRow[]): SnapshotMap {
  const snaps: SnapshotMap = {};
  const counts: Record<string, number> = {};

  for (const row of rows) {
    const tokens = new Set<string>();
    for (const raw of [row.sablon_kodu, row.sablon_dosya_adi]) {
      const norm = normalizeDocToken(raw);
      if (norm) {
        tokens.add(norm);
        const resolved = resolveTemplateKey(norm);
        if (resolved) tokens.add(resolved.replace(/_/g, "-"));
      }
    }
    const savedAt = toIsoDate(row.updated_at ?? row.created_at);
    for (const token of tokens) {
      counts[token] = (counts[token] || 0) + 1;
      if (!snaps[token]) {
        const dto: SnapshotDTO = {
          belgeKey: token,
          version: counts[token],
          savedAt,
        };
        snaps[token] = dto;
      } else {
        snaps[token] = { ...snaps[token]!, version: counts[token] };
      }
    }
  }
  return snaps;
}

export async function loadRealDossierBundle(
  dosyaId: number,
): Promise<DosyaBelgeWorkflowBundle> {
  const [canonical, komisyonRows, snapshotRows] = await Promise.all([
    fetchCanonicalDossierPricing(dosyaId),
    invokeDbQuery<DbKomisyonRow>(
      `SELECT * FROM DATA_TeminKomisyon
       WHERE temin_dosya_id = ? AND (belgede_goster = 1 OR belgede_goster IS NULL)
       ORDER BY id ASC`,
      [dosyaId],
    ),
    invokeDbQuery<DbSnapshotRow>(
      `SELECT s.sablon_kodu, s.updated_at, s.created_at, t.dosya_adi AS sablon_dosya_adi
       FROM DATA_TeminBelgeSnapshot s
       LEFT JOIN TANIM_Sablon t ON s.sablon_id = t.id
       WHERE s.dosya_id = ? AND (s.is_deleted = 0 OR s.is_deleted IS NULL)
       ORDER BY s.updated_at DESC, s.id DESC`,
      [dosyaId],
    ),
  ]);

  const dosya = canonical.dosya as Record<string, unknown> | undefined;
  let birimAdi: string | null =
    typeof dosya?.birim_adi === "string" && dosya.birim_adi.trim()
      ? dosya.birim_adi.trim()
      : null;

  const birimId = Number(dosya?.birim_id || 0);
  if (!birimAdi && birimId > 0) {
    const birimRows = await invokeDbQuery<{ birim_adi?: string | null }>(
      "SELECT COALESCE(NULLIF(birim_adi, ''), ad) AS birim_adi FROM TANIM_Birim WHERE id = ? LIMIT 1",
      [birimId],
    );
    birimAdi = birimRows[0]?.birim_adi?.trim() || null;
  }

  const snaps = buildLiveSnapshotMap(snapshotRows);
  const prefs = parseTercihler(dosya?.sablon_tercihleri);
  const faturaVar = Boolean(prefs?.faturaNo?.trim()) ||
    Boolean(
      prefs?.faturalar?.some((f) => Boolean(String(f?.faturaNo || "").trim())),
    ) ||
    Boolean(typeof dosya?.fatura_no === "string" && dosya.fatura_no.trim());

  const teslimAlanAtandi = komisyonRows.some(isReceiverRoleRow) ||
    Boolean(prefs?.teslimAlan?.trim()) ||
    Boolean(
      prefs?.kabulTutanaklari?.some((k) =>
        Boolean(String(k?.teslimAlan || "").trim())
      ),
    ) ||
    Boolean(snaps["luzum-muzekkeresi-teslim-tesellum"]);

  const gorevliAtandi = resolveDossierCommissionForTemplate(komisyonRows, {
    targetCategory: "maliyet",
    templateId: "piyasa-fiyat-arastirma-gorevlendirmesi",
  }).length > 0;

  const kabulKomisyonuVar = resolveDossierCommissionForTemplate(komisyonRows, {
    targetCategory: "muayene",
    templateId: "muayene-kabul-tutanagi",
  }).length > 0;

  const fiyatlarGirildi =
    Object.values(canonical.bidsMap || {}).some((v) => Number(v) > 0) ||
    canonical.firmalar.some((f) => Number(f.teklif_toplami) > 0) ||
    Number(canonical.toplamYaklasikMaliyet || 0) > 0;

  const kazananBelirli = Boolean(
    canonical.kazananFirma &&
      (Number(canonical.kazananTeklifToplami || 0) > 0 ||
        Number(canonical.kazananFirma.kazandi_mi) === 1 ||
        Number(dosya?.firma_id || 0) > 0),
  );

  const dosyaNo = typeof dosya?.temin_no === "string" && dosya.temin_no.trim()
    ? dosya.temin_no.trim()
    : typeof dosya?.dosya_no === "string" && dosya.dosya_no.trim()
    ? dosya.dosya_no.trim()
    : null;

  return {
    ctx: {
      dosyaId,
      dosyaNo,
      konu: typeof dosya?.konu === "string" && dosya.konu.trim()
        ? dosya.konu.trim()
        : `Dosya #${dosyaId}`,
      alimTuru: detectLiveAlimTuru(dosya),
      harcamaBirimi: birimAdi,
      kalemSayisi: canonical.kalemler.length,
      firmaSayisi: canonical.firmalar.length,
      gorevliAtandi,
      fiyatlarGirildi,
      kazananBelirli,
      teslimAlanAtandi,
      kabulKomisyonuVar,
      faturaVar,
    },
    snaps,
  };
}

export function openLiveDossierDocument(
  docEval: DocEval,
  ctx: DosyaContextDTO,
  navigateToRoute: (route: string) => void,
): void {
  const { node } = docEval;
  if (node.templateId) {
    useGlobalDocumentPreviewStore.getState().openDocument({
      documentId: node.templateId,
      dosyaId: ctx.dosyaId ?? null,
      dosyaNo: ctx.dosyaNo ?? null,
      documentTitle: node.title,
      stage: node.stage,
    });
    return;
  }
  if (node.routeKey) {
    const base = resolveStageRoute(node.routeKey);
    const target = node.routeKey === "BKMYBS_MALI_YONETIM" && ctx.dosyaId
      ? `${base}?tab=mif&dosyaId=${ctx.dosyaId}`
      : base;
    navigateToRoute(target);
  }
}
