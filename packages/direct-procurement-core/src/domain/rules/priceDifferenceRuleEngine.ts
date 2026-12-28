import { AppError, failure, success, type Result } from "@worksuite-360/core";

export type ProcurementType =
    | "DOGRUDAN_TEMIN"
    | "ACIK_IHALE"
    | "BELLI_ISTEKLILER"
    | "PAZARLIK";

export type ProcurementFeature = "EK_FIYAT_FARKI" | "FIYAT_FARKI";

export type RuleEffect = "DISABLE" | "REQUIRE_CONDITION" | "WARN";

export type ProcurementSubject = "mal" | "hizmet" | "yapim" | "danismanlik";

export interface LegalBasis {
    text: string;
    ref: string;
}

export interface Rule {
    id: string;
    appliesTo: ProcurementType[];
    feature: ProcurementFeature;
    effect: RuleEffect;
    message: string;
    legalBasis: LegalBasis[];
    /** ISO YYYY-MM-DD — Kuralın yürürlük başlangıç tarihi (opsiyonel) */
    validFrom?: string;
    /** ISO YYYY-MM-DD — Kuralın yürürlük bitiş tarihi (opsiyonel) */
    validUntil?: string;
}

export interface RuleEvaluationContext {
    procurementType: ProcurementType;
    feature: ProcurementFeature;
    alimKonusu?: ProcurementSubject | string;
    /** Sözleşme düzenlenip düzenlenmediği (Doğrudan teminde fiyat farkı için ön şart) */
    hasContract?: boolean;
    /** Fiyat farkı verileceğinin teklif aşamasından önce ortaya konup konmadığı */
    declaredBeforeOffer?: boolean;
    /** Sözleşmede fiyat farkı hesabına ilişkin açık hüküm bulunup bulunmadığı */
    hasContractPriceDiffClause?: boolean;
    /** Değerlendirmede esas alınacak işlem / sözleşme / ihale tarihi (ISO YYYY-MM-DD) */
    referenceDate?: string;
}

export interface RuleMessage {
    ruleId: string;
    effect: RuleEffect;
    text: string;
    legalBasis: LegalBasis[];
}

export interface RuleAuditRecord {
    procurementType: ProcurementType;
    feature: ProcurementFeature;
    matchedRuleIds: string[];
    legalBasisRefs: string[];
    evaluatedAtDate: string;
    allowed: boolean;
}

export interface RuleEvaluationResult {
    allowed: boolean;
    disabled: boolean;
    requiresCondition: boolean;
    matchedRuleIds: string[];
    messages: RuleMessage[];
    /** Alım konusuna göre önerilen fiyat farkı kararnamesi/esası */
    applicableBasisHint?: string;
    auditRecord: RuleAuditRecord;
}

export const DEFAULT_PROCUREMENT_RULES: ReadonlyArray<Rule> = [
    {
        id: "DT_EK_FF_YOK",
        appliesTo: ["DOGRUDAN_TEMIN"],
        feature: "EK_FIYAT_FARKI",
        effect: "DISABLE",
        message:
            "4734 sayılı Kanun 22. maddesi kapsamında doğrudan temin alımları ek fiyat farkı kapsamına girmez.",
        legalBasis: [
            { text: "4735 sayılı Kanun geçici madde 5-6", ref: "4735" },
            { text: "Kamu İhale Kurulu düzenleyici kararı", ref: "KIK" },
        ],
    },
    {
        id: "DT_FF_SARTLI",
        appliesTo: ["DOGRUDAN_TEMIN"],
        feature: "FIYAT_FARKI",
        effect: "REQUIRE_CONDITION",
        message:
            "Doğrudan teminde fiyat farkı zorunlu değildir; verilebilmesi için teklif aşamasından önce öngörülmüş olması, sözleşme düzenlenmesi ve sözleşmede fiyat farkı hesabına ilişkin açık hüküm bulunması gerekir.",
        legalBasis: [
            {
                text: "4734 sayılı Kanun Md. 22 ve Doğrudan Temin Tebliği",
                ref: "40666",
            },
            {
                text: "4734 Sayılı KİK Fiyat Farkına İlişkin Esaslar (2013/5215-5216-5217)",
                ref: "BKK",
            },
        ],
    },
];

function normalizeIsoDate(raw?: string): string {
    if (!raw) {
        return new Date().toISOString().slice(0, 10);
    }
    const trimmed = raw.trim();
    const isoMatch = trimmed.match(/^\d{4}-\d{2}-\d{2}/);
    if (isoMatch) {
        return isoMatch[0];
    }
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
        return parsed.toISOString().slice(0, 10);
    }
    return new Date().toISOString().slice(0, 10);
}

function isRuleValidAtDate(rule: Rule, isoDate: string): boolean {
    if (rule.validFrom && isoDate < rule.validFrom) {
        return false;
    }
    if (rule.validUntil && isoDate > rule.validUntil) {
        return false;
    }
    return true;
}

export function getApplicablePriceDifferenceBasis(
    alimKonusu?: ProcurementSubject | string,
): string {
    const normalized = (alimKonusu || "mal").toLowerCase();
    if (normalized.includes("yapim") || normalized.includes("yapım")) {
        return "2013/5217 Sayılı Yapım İşleri Fiyat Farkı Esasları";
    }
    if (
        normalized.includes("hizmet") ||
        normalized.includes("danisman") ||
        normalized.includes("danışman")
    ) {
        return "2013/5215 Sayılı Hizmet Alımı Fiyat Farkı Esasları";
    }
    return "2013/5216 Sayılı Mal Alımı Fiyat Farkı Esasları";
}

/**
 * Merkezi Mevzuat Kural Motoru:
 * Alım türü, özellik (FIYAT_FARKI / EK_FIYAT_FARKI), sözleşme durumu ve işlem tarihini
 * değerlendirerek izin, devre dışı bırakma nedeni ve mevzuat dayanağını döner.
 */
export function evaluateProcurementRule(
    context: RuleEvaluationContext,
    rules: ReadonlyArray<Rule> = DEFAULT_PROCUREMENT_RULES,
): RuleEvaluationResult {
    const evaluatedDate = normalizeIsoDate(context.referenceDate);

    const matchedRules = rules.filter(
        (rule) =>
            rule.feature === context.feature &&
            rule.appliesTo.includes(context.procurementType) &&
            isRuleValidAtDate(rule, evaluatedDate),
    );

    const hasDisableRule = matchedRules.some((r) => r.effect === "DISABLE");
    const hasConditionRule = matchedRules.some(
        (r) => r.effect === "REQUIRE_CONDITION",
    );

    let conditionBlocked = false;
    const messages: RuleMessage[] = matchedRules.map((rule) => ({
        ruleId: rule.id,
        effect: rule.effect,
        text: rule.message,
        legalBasis: rule.legalBasis,
    }));

    if (
        !hasDisableRule &&
        hasConditionRule &&
        context.procurementType === "DOGRUDAN_TEMIN" &&
        context.feature === "FIYAT_FARKI"
    ) {
        const missingConditions: string[] = [];
        if (context.hasContract === false) {
            missingConditions.push("sözleşme düzenlenmemiş (sipariş usulü)");
        }
        if (context.declaredBeforeOffer === false) {
            missingConditions.push("teklif aşamasından önce belirtilmemiş");
        }
        if (context.hasContractPriceDiffClause === false) {
            missingConditions.push("sözleşmede fiyat farkı hükmü yer almıyor");
        }

        if (missingConditions.length > 0) {
            conditionBlocked = true;
            messages.push({
                ruleId: "DT_FF_SARTLI",
                effect: "DISABLE",
                text: `Fiyat farkı uygulanamaz: ${missingConditions.join(", ")}.`,
                legalBasis: matchedRules[0]?.legalBasis ?? [],
            });
        }
    }

    const disabled = hasDisableRule || conditionBlocked;
    const allowed = !disabled;
    const matchedRuleIds = Array.from(new Set(matchedRules.map((r) => r.id)));
    const legalBasisRefs = Array.from(
        new Set(matchedRules.flatMap((r) => r.legalBasis.map((b) => b.ref))),
    );

    return {
        allowed,
        disabled,
        requiresCondition: hasConditionRule,
        matchedRuleIds,
        messages,
        applicableBasisHint:
            context.feature === "FIYAT_FARKI"
                ? getApplicablePriceDifferenceBasis(context.alimKonusu)
                : undefined,
        auditRecord: {
            procurementType: context.procurementType,
            feature: context.feature,
            matchedRuleIds,
            legalBasisRefs,
            evaluatedAtDate: evaluatedDate,
            allowed,
        },
    };
}

/**
 * Backend / API doğrulaması: Geçersiz veya engellenen fiyat farkı / ek fiyat farkı
 * talebini reddeder ve mevzuat dayanağıyla birlikte AppError döner.
 */
export function validateProcurementFeature(
    context: RuleEvaluationContext,
    rules: ReadonlyArray<Rule> = DEFAULT_PROCUREMENT_RULES,
): Result<RuleEvaluationResult, AppError> {
    const result = evaluateProcurementRule(context, rules);
    if (!result.allowed) {
        const primary = result.messages[result.messages.length - 1] ?? result.messages[0];
        return failure(
            new AppError({
                code: "LEGISLATION_RULE_VIOLATION",
                message:
                    primary?.text ??
                    "Seçilen işlem mevcut mevzuat kuralları gereği engellendi.",
                details: {
                    matchedRuleIds: result.matchedRuleIds,
                    legalBasis: primary?.legalBasis ?? [],
                    auditRecord: result.auditRecord,
                },
            }),
        );
    }
    return success(result);
}
