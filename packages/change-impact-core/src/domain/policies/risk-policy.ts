import {
  GUARD_LEVEL_RANK,
  isProtectedDocumentStatus,
  type BelgeRef,
  type ChangeKind,
  type ChangeSource,
  type DossierStage,
  type GuardLevel,
  type ImpactEntry,
  type Irreversible,
  type IrreversibleKind,
  type ItemField,
  type Severity,
} from '../models';

export interface RiskRuleCondition {
  readonly stages?: readonly DossierStage[];
  readonly changeKinds?: readonly ChangeKind[];
  /** Matches if AT LEAST ONE changed field is in this list */
  readonly anyFields?: readonly ItemField[];
  /** Matches ONLY IF ALL changed fields belong to this list (e.g. harmless reorder/visual) */
  readonly onlyFields?: readonly ItemField[];
  readonly sources?: readonly ChangeSource[];
  readonly hasGeneratedOrStaleDocs?: boolean;
  readonly hasProtectedAffectedDocs?: boolean;
  readonly hasUnknownDocs?: boolean;
  readonly hasMaterializedAffectedDocs?: boolean;
  readonly anyIrreversibleKinds?: readonly IrreversibleKind[];
  readonly hasSequenceSensitiveIrreversible?: boolean;
}

export interface RiskPolicyRule {
  readonly id: string;
  readonly description: string;
  readonly when: RiskRuleCondition;
  readonly guardLevel: GuardLevel;
  readonly escalateSeverityTo?: Severity;
  readonly reason: string;
}

export interface RiskPolicyConfig {
  readonly defaultGuardLevel: GuardLevel;
  readonly rules: readonly RiskPolicyRule[];
}

export interface RiskEvaluationContext {
  readonly stage: DossierStage;
  readonly source: ChangeSource;
  readonly changeKinds: readonly ChangeKind[];
  readonly changedFields: readonly ItemField[];
  readonly documents: readonly BelgeRef[];
  readonly irreversibles: readonly Irreversible[];
  readonly entries: readonly ImpactEntry[];
}

export interface RiskEvaluationResult {
  readonly guardLevel: GuardLevel;
  readonly reasons: readonly string[];
  readonly matchedRuleIds: readonly string[];
  readonly escalatedSeverity?: Severity;
}

const SUBSTANTIVE_PROCUREMENT_FIELDS: readonly ItemField[] = [
  'kalem_adi',
  'aciklama',
  'miktar',
  'birim',
  'kdv',
  'tasinir_kodu',
  'okas',
  'poz_kodu',
];

const PROTECTED_FINANCIAL_AND_IDENTITY_FIELDS: readonly ItemField[] = [
  'kalem_adi',
  'miktar',
  'birim',
  'kdv',
  'tasinir_kodu',
];

const HARMLESS_NON_FINANCIAL_FIELDS: readonly ItemField[] = ['sira', 'gorsel'];

/**
 * Declarative default risk policy for TEMİN 360 (Stage 1.5 ADR-2 & Section 7).
 * Evaluated without hardcoded procedural branching; custom rules can be injected.
 */
export const DEFAULT_TEMIN360_RISK_POLICY: RiskPolicyConfig = {
  defaultGuardLevel: 'free',
  rules: [
    {
      id: 'R01_IRREVERSIBLE_SUBSTANTIVE_LOCK',
      description:
        'Geri alınamaz işlem (TİF, stok, kabul, ödeme, sonuç onayı) sonrası esaslı kalem değişikliği engellenir.',
      when: {
        anyIrreversibleKinds: [
          'stock-posted',
          'tif-approved',
          'acceptance-approved',
          'payment-completed',
          'result-approved',
        ],
        anyFields: SUBSTANTIVE_PROCUREMENT_FIELDS,
      },
      guardLevel: 'locked',
      escalateSeverityTo: 'blocked',
      reason:
        'Dosyada tamamlanmış geri alınamaz işlem (kabul, TİF, stok veya ödeme) bulunduğundan esaslı kalem alanları kilitlidir.',
    },
    {
      id: 'R02_IRREVERSIBLE_STRUCTURAL_LOCK',
      description:
        'Geri alınamaz işlem sonrası yeni kalem ekleme veya kalem silme engellenir.',
      when: {
        anyIrreversibleKinds: [
          'stock-posted',
          'tif-approved',
          'acceptance-approved',
          'payment-completed',
          'result-approved',
        ],
        changeKinds: ['create', 'delete'],
      },
      guardLevel: 'locked',
      escalateSeverityTo: 'blocked',
      reason:
        'Geri alınamaz işlem tamamlandıktan sonra dosyaya kalem eklenemez veya mevcut kalem silinemez.',
    },
    {
      id: 'R03_ACCEPTANCE_SEQUENCE_REORDER_LOCK',
      description:
        'Kabul tutanağı siraNo üzerinden eşleştiğinden (K6) kabul sonrası sıra değişikliği engellenir.',
      when: {
        hasSequenceSensitiveIrreversible: true,
        anyFields: ['sira'],
      },
      guardLevel: 'locked',
      escalateSeverityTo: 'blocked',
      reason:
        'Muayene ve kabul kayıtları kalem sıra numarası (siraNo) ile eşleştiğinden kabul sonrası sıralama değiştirilemez.',
    },
    {
      id: 'R04_ACCEPTED_STAGE_SUBSTANTIVE_LOCK',
      description:
        'Kabul/stok aşamasındaki dosyada esaslı kalem değişiklikleri engellenir.',
      when: {
        stages: ['accepted-stock-posted'],
        anyFields: SUBSTANTIVE_PROCUREMENT_FIELDS,
      },
      guardLevel: 'locked',
      escalateSeverityTo: 'blocked',
      reason:
        'Dosya kabul ve ambar/stok aşamasına geçtiği için esaslı kalem değişiklikleri kilitlenmiştir.',
    },
    {
      id: 'R05_ACCEPTED_STAGE_STRUCTURAL_LOCK',
      description: 'Kabul/stok aşamasındaki dosyada kalem ekleme/silme engellenir.',
      when: {
        stages: ['accepted-stock-posted'],
        changeKinds: ['create', 'delete'],
      },
      guardLevel: 'locked',
      escalateSeverityTo: 'blocked',
      reason: 'Kabul ve stok aşamasındaki dosyada kalem ekleme veya silme yapılamaz.',
    },
    {
      id: 'R06_APPROVED_STAGE_PROTECTED_FIELDS_LOCK',
      description:
        'Onay aşamasından sonra korunan miktar, birim, KDV, kalem adı ve taşınır kodu değişiklikleri engellenir.',
      when: {
        stages: ['approved'],
        anyFields: PROTECTED_FINANCIAL_AND_IDENTITY_FIELDS,
      },
      guardLevel: 'locked',
      escalateSeverityTo: 'blocked',
      reason:
        'Onaylanmış dosyada miktar, birim, KDV, kalem adı veya taşınır kodu değişikliği doğrudan yapılamaz.',
    },
    {
      id: 'R07_APPROVED_STAGE_STRUCTURAL_LOCK',
      description: 'Onay aşamasından sonra kalem ekleme veya silme engellenir.',
      when: {
        stages: ['approved'],
        changeKinds: ['create', 'delete'],
      },
      guardLevel: 'locked',
      escalateSeverityTo: 'blocked',
      reason: 'Onaylanmış dosyada kalem ekleme veya silme işlemi engellenmiştir.',
    },
    {
      id: 'R08_PROTECTED_SIGNED_DOC_LOCK',
      description:
        'İmzalanmış veya tamamlanmış bir belgeyi geçersizleştiren esaslı değişiklikler engellenir.',
      when: {
        hasProtectedAffectedDocs: true,
        anyFields: PROTECTED_FINANCIAL_AND_IDENTITY_FIELDS,
      },
      guardLevel: 'locked',
      escalateSeverityTo: 'blocked',
      reason:
        'Değişiklik imzalanmış/tamamlanmış resmî belgeleri etkilediği için işlem kilitlenmiştir.',
    },
    {
      id: 'R09_APPROVED_EDITORIAL_OR_HARMLESS_WARN',
      description:
        'Onay sonrası zararsız sıralama veya görsel/açıklama güncellemeleri kilitlenmez; uyarı ile kontrol edilir.',
      when: {
        stages: ['approved', 'accepted-stock-posted'],
        onlyFields: ['aciklama', 'okas', 'poz_kodu', ...HARMLESS_NON_FINANCIAL_FIELDS],
      },
      guardLevel: 'warn',
      reason:
        'Onay sonrası ikincil/görsel veya sıralama değişikliği yapılıyor; ilgili belgeleri kontrol ediniz.',
    },
    {
      id: 'R10_UNKNOWN_TEMPLATE_CONSERVATIVE_WARN',
      description:
        'Bağımlılık sicilinde tanımı bulunmayan belge varsa temkinli uyarı verilir.',
      when: {
        hasUnknownDocs: true,
      },
      guardLevel: 'warn',
      reason:
        'Dosyada bağımlılık tanımı bilinmeyen belge mevcut; değişiklik öncesi etkisini doğrulayınız.',
    },
    {
      id: 'R11_GENERATED_DOCS_SUBSTANTIVE_WARN',
      description:
        'Belge üretildikten sonra belgeleri veya maliyeti etkileyen değişiklikler uyarı gerektirir.',
      when: {
        stages: ['documents-generated'],
        anyFields: SUBSTANTIVE_PROCUREMENT_FIELDS,
      },
      guardLevel: 'warn',
      reason:
        'Üretilmiş belgeler mevcut; bu değişiklik mevcut belge ve maliyet hesaplarını bayatlatacaktır.',
    },
    {
      id: 'R12_GENERATED_DOCS_STRUCTURAL_WARN',
      description:
        'Belge üretildikten sonra kalem ekleme veya silme uyarı gerektirir.',
      when: {
        stages: ['documents-generated'],
        changeKinds: ['create', 'delete'],
      },
      guardLevel: 'warn',
      reason:
        'Üretilmiş belgeler mevcutken kalem ekleme/silme yapılması belgelerin yeniden üretilmesini gerektirir.',
    },
    {
      id: 'R13_MATERIALIZED_AFFECTED_DOCS_WARN',
      description:
        'Taslak aşamada bile üretilmiş bir belge etkileniyorsa (zararsız sıralama hariç) kullanıcı uyarılır.',
      when: {
        hasMaterializedAffectedDocs: true,
        anyFields: SUBSTANTIVE_PROCUREMENT_FIELDS,
      },
      guardLevel: 'warn',
      reason: 'Etkilenen üretilmiş belgeler yeniden kontrol edilmeli veya güncellenmelidir.',
    },
  ],
};

export class RiskPolicyEvaluator {
  private readonly config: RiskPolicyConfig;

  constructor(config: RiskPolicyConfig = DEFAULT_TEMIN360_RISK_POLICY) {
    this.config = config;
  }

  getConfig(): RiskPolicyConfig {
    return this.config;
  }

  evaluate(ctx: RiskEvaluationContext): RiskEvaluationResult {
    if (ctx.changeKinds.length === 0 && ctx.changedFields.length === 0) {
      return {
        guardLevel: 'free',
        reasons: [],
        matchedRuleIds: [],
      };
    }

    let highestGuard: GuardLevel = this.config.defaultGuardLevel;
    let escalatedSeverity: Severity | undefined;
    const reasons: string[] = [];
    const matchedRuleIds: string[] = [];

    const hasGeneratedOrStaleDocs = ctx.documents.some(
      (d) => d.status !== 'missing' && d.status !== 'draft'
    );
    const hasUnknownDocs = ctx.entries.some((e) => e.dependencyKind === 'unknown');
    const hasMaterializedAffectedDocs = ctx.entries.some(
      (e) =>
        e.targetKind === 'document' &&
        e.currentDocStatus !== undefined &&
        e.currentDocStatus !== 'missing' &&
        e.severity !== 'info'
    );
    const hasProtectedAffectedDocs = ctx.entries.some(
      (e) =>
        e.targetKind === 'document' &&
        Boolean(e.isProtectedDocument) &&
        (e.severity === 'invalid' || e.severity === 'blocked' || e.severity === 'check')
    );
    const hasSequenceSensitiveIrreversible = ctx.irreversibles.some(
      (ir) =>
        ir.kind === 'acceptance-approved' && ir.usesSequenceMatching !== false
    );

    for (const rule of this.config.rules) {
      const matched = matchesCondition(rule.when, {
        ctx,
        hasGeneratedOrStaleDocs,
        hasUnknownDocs,
        hasMaterializedAffectedDocs,
        hasProtectedAffectedDocs,
        hasSequenceSensitiveIrreversible,
      });

      if (!matched) continue;

      matchedRuleIds.push(rule.id);
      if (!reasons.includes(rule.reason)) {
        reasons.push(rule.reason);
      }

      if (GUARD_LEVEL_RANK[rule.guardLevel] > GUARD_LEVEL_RANK[highestGuard]) {
        highestGuard = rule.guardLevel;
      }
      if (rule.escalateSeverityTo === 'blocked') {
        escalatedSeverity = 'blocked';
      }
    }

    return {
      guardLevel: highestGuard,
      reasons,
      matchedRuleIds,
      escalatedSeverity,
    };
  }
}

function matchesCondition(
  cond: RiskRuleCondition,
  derived: {
    readonly ctx: RiskEvaluationContext;
    readonly hasGeneratedOrStaleDocs: boolean;
    readonly hasUnknownDocs: boolean;
    readonly hasMaterializedAffectedDocs: boolean;
    readonly hasProtectedAffectedDocs: boolean;
    readonly hasSequenceSensitiveIrreversible: boolean;
  }
): boolean {
  const { ctx } = derived;

  if (cond.stages && !cond.stages.includes(ctx.stage)) {
    return false;
  }
  if (
    cond.changeKinds &&
    !cond.changeKinds.some((k) => ctx.changeKinds.includes(k))
  ) {
    return false;
  }
  if (
    cond.sources &&
    !cond.sources.includes(ctx.source)
  ) {
    return false;
  }
  if (cond.anyFields) {
    if (!cond.anyFields.some((f) => ctx.changedFields.includes(f))) {
      return false;
    }
  }
  if (cond.onlyFields) {
    if (
      ctx.changedFields.length === 0 ||
      !ctx.changedFields.every((f) => cond.onlyFields!.includes(f))
    ) {
      return false;
    }
  }
  if (
    cond.hasGeneratedOrStaleDocs !== undefined &&
    cond.hasGeneratedOrStaleDocs !== derived.hasGeneratedOrStaleDocs
  ) {
    return false;
  }
  if (
    cond.hasProtectedAffectedDocs !== undefined &&
    cond.hasProtectedAffectedDocs !== derived.hasProtectedAffectedDocs
  ) {
    return false;
  }
  if (
    cond.hasUnknownDocs !== undefined &&
    cond.hasUnknownDocs !== derived.hasUnknownDocs
  ) {
    return false;
  }
  if (
    cond.hasMaterializedAffectedDocs !== undefined &&
    cond.hasMaterializedAffectedDocs !== derived.hasMaterializedAffectedDocs
  ) {
    return false;
  }
  if (cond.anyIrreversibleKinds) {
    const presentKinds = new Set(ctx.irreversibles.map((i) => i.kind));
    if (!cond.anyIrreversibleKinds.some((k) => presentKinds.has(k))) {
      return false;
    }
  }
  if (
    cond.hasSequenceSensitiveIrreversible !== undefined &&
    cond.hasSequenceSensitiveIrreversible !== derived.hasSequenceSensitiveIrreversible
  ) {
    return false;
  }

  return true;
}
