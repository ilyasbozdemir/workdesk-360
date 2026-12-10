/**
 * @temin360/change-impact-core — Domain Model Types
 *
 * Pure TypeScript domain contracts. Zero external runtime dependencies
 * (no Electron, React, SQLite, or desktop app imports).
 */

export type DossierId = number | string;
export type ItemId = number | string;

/**
 * Canonical item fields tracked by the Change Impact engine.
 * Physical column aliases (e.g. `poz_tanimi -> aciklama`, `olcu_birimi -> birim`,
 * `gorsel_url -> gorsel`) are normalized via `column-mapping.ts`.
 */
export type ItemField =
  | 'kalem_adi'
  | 'aciklama'
  | 'miktar'
  | 'birim'
  | 'kdv'
  | 'tasinir_kodu'
  | 'okas'
  | 'poz_kodu'
  | 'sira'
  | 'gorsel';

export type SourceTable =
  | 'DATA_TeminKalem'
  | 'DATA_TeminKalemTeklif'
  | 'DATA_TeminKomisyon'
  | 'DATA_TeminDosyasi'
  | 'TANIM_Kurum'
  | 'TANIM_Birim'
  | 'TANIM_Personel'
  | 'TANIM_Firma'
  | 'TANIM_Komisyon';

export type BidSourceField = 'birim_fiyat';

export type CommissionSourceField =
  | 'ad_soyad'
  | 'unvan'
  | 'gorev'
  | 'personel_id'
  | 'komisyon_id'
  | 'belgede_goster';

export type DossierSourceField =
  | 'konu'
  | 'isin_aciklamasi'
  | 'yaklasik_maliyet'
  | 'odenek_tutari'
  | 'butce_tertibi'
  | 'butce_yili'
  | 'evrak_sayisi'
  | 'dosya_acilis_tarihi'
  | 'temin_no'
  | 'ihale_sekli'
  | 'tur'
  | 'usul'
  | 'sunulacak_makam'
  | 'ihtiyac_yeri'
  | 'birim_id'
  | 'hazirlayan_personel_id'
  | 'talep_eden_personel_id'
  | 'sozlesme_bedeli'
  | 'sozlesme_tarihi'
  | 'teslim_tarihi'
  | 'hesaplama_esasi';

export type InstitutionSourceField =
  | 'kurum_adi'
  | 'ust_kurum_adi'
  | 'kurum_anteti'
  | 'logo_sol'
  | 'logo_sag'
  | 'adres'
  | 'telefon'
  | 'faks'
  | 'eposta'
  | 'web_sitesi'
  | 'kep_adresi'
  | 'detsis_kodu';

export type UnitSourceField =
  | 'birim_adi'
  | 'birim_anteti'
  | 'makam_adi'
  | 'antet_ek_satir'
  | 'harcama_yetkilisi_id';

export type PersonnelSourceField = 'ad_soyad' | 'unvan' | 'telefon' | 'eposta';

export type FirmSourceField = 'unvan' | 'vergi_no' | 'adres' | 'telefon';

export type CommissionDefSourceField = 'ad' | 'komisyon_turu';

export type SourceField =
  | ItemField
  | BidSourceField
  | CommissionSourceField
  | DossierSourceField
  | InstitutionSourceField
  | UnitSourceField
  | PersonnelSourceField
  | FirmSourceField
  | CommissionDefSourceField;

export type ConditionalBindingKind =
  | 'dossier-birim'
  | 'birim-harcama-yetkilisi'
  | 'commission-personel'
  | 'commission-def'
  | 'dossier-hazirlayan'
  | 'dossier-talep-eden'
  | 'dossier-firma';

export interface SourceRelationContext {
  readonly dossierBirimId?: number | string | null;
  readonly birimHarcamaYetkilisiId?: number | string | null;
  readonly commissionPersonelIds?: readonly (number | string)[];
  readonly commissionDefIds?: readonly (number | string)[];
  readonly dossierHazirlayanPersonelId?: number | string | null;
  readonly dossierTalepEdenPersonelId?: number | string | null;
  readonly dossierFirmaIds?: readonly (number | string)[];
}

export interface SourceFieldDelta<F extends SourceField = SourceField> {
  readonly field: F;
  readonly previousValue?: unknown;
  readonly nextValue?: unknown;
}

export interface SourceChange<T extends SourceTable = SourceTable> {
  readonly sourceTable: T;
  readonly kind: ChangeKind;
  readonly recordId?: string | number;
  readonly dossierId?: DossierId | null;
  readonly changedFields: readonly SourceField[];
  readonly fieldDeltas?: readonly SourceFieldDelta[];
  readonly source?: ChangeSource;
  readonly relationContext?: SourceRelationContext;
}

export const ALL_ITEM_FIELDS: readonly ItemField[] = [
  'kalem_adi',
  'aciklama',
  'miktar',
  'birim',
  'kdv',
  'tasinir_kodu',
  'okas',
  'poz_kodu',
  'sira',
  'gorsel',
] as const;

export const ITEM_FIELD_LABELS_TR: Readonly<Record<ItemField, string>> = {
  kalem_adi: 'Kalem Adı',
  aciklama: 'Açıklama / Teknik Özellik',
  miktar: 'Miktar',
  birim: 'Ölçü Birimi',
  kdv: 'KDV Oranı',
  tasinir_kodu: 'Taşınır Kodu',
  okas: 'OKAS Kodu',
  poz_kodu: 'Poz Kodu',
  sira: 'Sıra Numarası',
  gorsel: 'Görsel',
};

export interface Item {
  readonly id: ItemId;
  readonly dossierId: DossierId;
  readonly kalem_adi: string;
  readonly aciklama?: string | null;
  readonly miktar: number;
  readonly birim: string;
  readonly kdv?: number | null;
  readonly tasinir_kodu?: string | null;
  readonly okas?: string | null;
  readonly poz_kodu?: string | null;
  readonly sira?: number | null;
  readonly gorsel?: string | null;
  /** Optional optimistic revision token if persisted by an adapter */
  readonly revision?: string | number;
}

export type ChangeKind = 'update' | 'delete' | 'create' | 'reorder';

export type ChangeSource =
  | 'single-edit'
  | 'delete'
  | 'bulk-delete'
  | 'excel-grid'
  | 'excel-import'
  | 'catalog-sync'
  | 'reorder'
  | 'create'
  | 'ihtiyac-link'
  | 'external-import'
  | 'api';

export interface FieldDelta<F extends ItemField = ItemField> {
  readonly field: F;
  readonly previousValue: unknown;
  readonly nextValue: unknown;
}

export interface UpdateItemChange {
  readonly kind: 'update';
  readonly itemId: ItemId;
  readonly fieldDeltas: readonly FieldDelta[];
  readonly source?: ChangeSource;
}

export interface ReorderItemChange {
  readonly kind: 'reorder';
  readonly itemId: ItemId;
  readonly previousSira: number | null;
  readonly nextSira: number;
  readonly source?: ChangeSource;
}

export interface DeleteItemChange {
  readonly kind: 'delete';
  readonly itemId: ItemId;
  readonly snapshot?: Partial<Item>;
  readonly source?: ChangeSource;
}

export interface CreateItemChange {
  readonly kind: 'create';
  readonly tempId?: string;
  readonly values: Omit<Item, 'id' | 'dossierId'> & { readonly id?: ItemId };
  readonly source?: ChangeSource;
}

export type ItemChange =
  | UpdateItemChange
  | ReorderItemChange
  | DeleteItemChange
  | CreateItemChange;

export type DossierStage =
  | 'draft'
  | 'documents-generated'
  | 'approved'
  | 'accepted-stock-posted';

export type GuardLevel = 'free' | 'warn' | 'locked';

export const GUARD_LEVEL_RANK: Readonly<Record<GuardLevel, number>> = {
  free: 0,
  warn: 1,
  locked: 2,
};

export type Severity = 'info' | 'check' | 'invalid' | 'blocked' | 'unknown';

/**
 * Deterministic severity precedence:
 * blocked (5) > invalid (4) > unknown (3) > check (2) > info (1)
 */
export const SEVERITY_RANK: Readonly<Record<Severity, number>> = {
  info: 1,
  check: 2,
  unknown: 3,
  invalid: 4,
  blocked: 5,
};

export function compareSeverityDesc(a: Severity, b: Severity): number {
  return SEVERITY_RANK[b] - SEVERITY_RANK[a];
}

export function pickHigherSeverity(a: Severity, b: Severity): Severity {
  return SEVERITY_RANK[a] >= SEVERITY_RANK[b] ? a : b;
}

export type DocumentLifecycleStatus =
  | 'missing'
  | 'draft'
  | 'generated'
  | 'stale'
  | 'signed'
  | 'completed';

export function isProtectedDocumentStatus(status: DocumentLifecycleStatus): boolean {
  return status === 'signed' || status === 'completed';
}

export interface BelgeRef {
  readonly templateKey: string;
  readonly documentId?: string | number;
  readonly title?: string;
  readonly status: DocumentLifecycleStatus;
  /** Optional single-item binding if the document belongs to a single item */
  readonly itemId?: ItemId;
  readonly isSigned?: boolean;
  readonly revision?: string | number;
  readonly updatedAt?: string;
}

export type IrreversibleKind =
  | 'stock-posted'
  | 'tif-approved'
  | 'acceptance-approved'
  | 'payment-completed'
  | 'result-approved';

export interface Irreversible {
  readonly id: string;
  readonly kind: IrreversibleKind;
  readonly dossierId: DossierId;
  /** Present only when an operation has an explicit item-level FK (e.g. DATA_TIF_Kalem.temin_kalem_id) */
  readonly itemId?: ItemId | null;
  /**
   * True when item linkage relies on fragile sequence numbers (`siraNo`) rather than `temin_kalem_id`
   * (verified in Stage 1.5 K6: AcceptanceJsonMapper matches by `siraNo`).
   */
  readonly usesSequenceMatching?: boolean;
  readonly referenceCode?: string;
  readonly recordedAt?: string;
  readonly description?: string;
}

export type CalculationKey = 'bid-total' | 'estimated-cost' | 'contract-amount';

export type DependencyScope = 'dossier-items' | 'single-item' | 'dossier-summary';

export type DependencyKind = 'direct' | 'derived' | 'unknown';

export type VerificationState = 'verified' | 'contract-gap' | 'schema-gap' | 'unverified';

export interface VerificationInfo {
  readonly status: VerificationState;
  readonly evidence: readonly string[];
  readonly note?: string;
}

export type RecommendedAction =
  | 'none'
  | 'review-document'
  | 'regenerate-document'
  | 'recalculate-and-regenerate'
  | 'amendment-or-unlock-required'
  | 'inspect-unknown-template';

export interface DependencyChainStep {
  readonly nodeId: string;
  readonly nodeKind: 'source-field' | 'calculation' | 'derived-field' | 'document';
  readonly label: string;
  readonly reference?: string;
}

export interface DependencyChain {
  readonly steps: readonly DependencyChainStep[];
  /** Human-readable chain, e.g. "DATA_TeminKalem.miktar → Teklif Toplamı → Yaklaşık Maliyet → Harcama Talimatı" */
  readonly formattedPath: string;
  readonly affectedJsonFields?: readonly string[];
}

export interface ImpactEntry {
  readonly id: string;
  readonly targetKind: 'document' | 'calculation';
  readonly templateKey?: string;
  readonly calcKey?: CalculationKey;
  readonly title: string;
  readonly dependencyKind: DependencyKind;
  readonly scope: DependencyScope;
  readonly severity: Severity;
  readonly currentDocStatus?: DocumentLifecycleStatus;
  readonly isProtectedDocument?: boolean;
  readonly recommendedAction: RecommendedAction;
  readonly recalc: readonly CalculationKey[];
  readonly triggeredByFields: readonly ItemField[];
  readonly triggeredBySourceFields?: readonly SourceField[];
  readonly sourceTables?: readonly SourceTable[];
  readonly affectedJsonFields?: readonly string[];
  readonly triggeredByChangeKinds: readonly ChangeKind[];
  readonly affectedItemIds: readonly ItemId[];
  readonly chains: readonly DependencyChain[];
  readonly verification: VerificationInfo;
  readonly reason: string;
}

export interface ImpactSummary {
  readonly totalChanges: number;
  readonly totalAffectedDocuments: number;
  readonly totalAffectedCalculations: number;
  readonly totalUnknownDocuments: number;
  readonly hasBlockedImpacts: boolean;
  readonly hasInvalidImpacts: boolean;
  readonly requiresRecalculation: boolean;
}

export interface ImpactReport {
  readonly dossierId: DossierId;
  readonly stage: DossierStage;
  readonly source: ChangeSource;
  readonly guardLevel: GuardLevel;
  readonly guardReasons: readonly string[];
  readonly matchedPolicyRuleIds: readonly string[];
  readonly maxSeverity: Severity | 'none';
  readonly changes: readonly ItemChange[];
  readonly sourceChanges?: readonly SourceChange[];
  readonly changedFields: readonly ItemField[];
  readonly changedSourceFields?: readonly SourceField[];
  readonly changeKinds: readonly ChangeKind[];
  readonly entries: readonly ImpactEntry[];
  readonly documentImpacts: readonly ImpactEntry[];
  readonly calculationImpacts: readonly ImpactEntry[];
  readonly unknownImpacts: readonly ImpactEntry[];
  readonly requiredRecalcs: readonly CalculationKey[];
  readonly irreversibles: readonly Irreversible[];
  readonly summary: ImpactSummary;
  readonly analyzedAt: string;
}
