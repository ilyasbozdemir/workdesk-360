import { AppError, failure, type Result, success } from "@worksuite-360/core";
import type { ProcurementFileType } from "../../domain/procurement-file/ProcurementFile";
import {
    evaluateProcurementRule,
    type RuleEvaluationContext,
    type RuleEvaluationResult,
    validateProcurementFeature,
} from "../../domain/rules/priceDifferenceRuleEngine";
import type { AuditLogPort } from "../ports";
import {
    type AuthorityType,
    getDirectProcurementLimit,
} from "../../domain/kik/limits";
import { Money } from "../../domain/money";

export interface LimitCheckResult {
    isWithinLimit: boolean;
    currentLimit: number;
    estimatedCost: number;
    utilizationRate: number; // Yüzde (örn: 85.5)
    isWarningThresholdExceeded: boolean; // %90 üzerinde ise uyarı
    message: string;
}

export interface SeparationOfDutiesCheck {
    isValid: boolean;
    conflicts: Array<{
        personnelId: number;
        personnelName?: string;
        roles: string[];
        violationReason: string;
    }>;
    warnings: string[];
}

export interface RequiredAcceptanceDocumentsResult {
    procurementType: ProcurementFileType;
    requiredDocuments: string[];
    hasDeliveryReceipt: boolean; // Teslim-tesellüm (yalnızca mal alımı)
    hasTimesheet: boolean; // Puantaj cetveli (hizmet alımı)
    deliveryReceiverAuthority: string; // Ambar Memuru / Taşınır Kayıt Yetkilisi
    note: string;
}

/**
 * CompliancePolicyService
 *
 * 4734 Sayılı Kamu İhale Kanunu Madde 22/d ve 11.07.2023 tarihli Doğrudan Temin Tebliği
 * (Mevzuat No: 40666) hükümlerini denetleyen bağımsız mevzuat politikası servisidir.
 *
 * Veritabanından bağımsız (DB-agnostic) çalışır; kural motoru olarak görev yapar.
 */
export class CompliancePolicyService {
    private resolveMd22dLimit(
        isMetropolitan: boolean,
        budgetYear: number,
        referenceDate?: string,
    ): Result<number, AppError> {
        const idare: AuthorityType = isMetropolitan ? "buyuksehir" : "diger";
        const dosyaTarihi = referenceDate?.trim() || undefined;
        try {
            const limit = getDirectProcurementLimit({
                bent: "22/d",
                idare,
                dosyaTarihi,
                butceYili: budgetYear,
            });
            if (!limit) {
                throw new RangeError("22/d parasal limiti çözümlenemedi.");
            }
            return success(limit.toDecimal().toNumber());
        } catch (err) {
            return failure(
                new AppError({
                    code: "KIK_LIMIT_PERIOD_NOT_FOUND",
                    message: err instanceof Error
                        ? err.message
                        : `${
                            dosyaTarihi ?? budgetYear
                        } için tanımlı KİK parasal limit dönemi bulunamadı.`,
                }),
            );
        }
    }

    /**
     * Dosya yaklaşık maliyetinin 22/d parasal limitleri dahilinde olup olmadığını denetler.
     *
     * ÖNEMLİ: 4734 sayılı Kanun md. 67 uyarınca KİK limitleri takvim yılına değil,
     * 1 Şubat – 31 Ocak dönemine göre uygulanır. Ocak ayı alımlarında doğru dönemin
     * (bir önceki yılın Tebliği) seçilmesi için mutlaka `referenceDate` (YYYY-MM-DD) geçin.
     * Tanımlı bir dönem yoksa sessizce eski limit kullanılmaz; `KIK_LIMIT_PERIOD_NOT_FOUND` hatası döner.
     */
    checkMd22dLimit(
        estimatedCost: number,
        isMetropolitan = true,
        budgetYear = new Date().getFullYear(),
        referenceDate?: string,
    ): Result<LimitCheckResult, AppError> {
        if (estimatedCost < 0) {
            return failure(
                new AppError({
                    code: "INVALID_ESTIMATED_COST",
                    message: "Yaklaşık maliyet negatif olamaz.",
                }),
            );
        }

        const limitRes = this.resolveMd22dLimit(
            isMetropolitan,
            budgetYear,
            referenceDate,
        );
        if (!limitRes.success) return limitRes;
        const currentLimit = limitRes.data;

        const utilizationBasisPuan = Money.fromDecimal(
            estimatedCost,
            "yariYukari",
        ).ratioBasisPoints(
            Money.fromDecimal(currentLimit, "yariYukari"),
        );
        const utilizationRate = Number(utilizationBasisPuan) / 100;
        const isWithinLimit = estimatedCost <= currentLimit;
        const isWarningThresholdExceeded = utilizationRate >= 90;

        let message =
            `Yaklaşık maliyet limit dahilindedir (%${utilizationRate}).`;
        if (!isWithinLimit) {
            message = `Yaklaşık maliyet (${
                estimatedCost.toLocaleString("tr-TR")
            } ₺), 4734 sayılı KİK Md. 22/d yasal sınırını (${
                currentLimit.toLocaleString("tr-TR")
            } ₺) aşmaktadır. Açık ihale usulü değerlendirilmelidir.`;
        } else if (isWarningThresholdExceeded) {
            message =
                `DİKKAT: Yaklaşık maliyet limitin %${utilizationRate}'ine ulaşmıştır. Yıl içi limit aşımlarına dikkat ediniz.`;
        }

        return success({
            isWithinLimit,
            currentLimit,
            estimatedCost,
            utilizationRate,
            isWarningThresholdExceeded,
            message,
        });
    }

    /**
     * Doğrudan Temin Tebliği (40666) Madde 5 uyarınca Rol İzolasyonunu (Separation of Duties) denetler.
     *
     * Kurallar:
     * 1. Harcama Yetkilisi, Muayene ve Kabul Komisyonu üyesi olamaz.
     * 2. Piyasa Fiyat Araştırması görevlisi olan kişi, Muayene ve Kabul Komisyonu başkanı olamaz.
     * 3. Gerçekleştirme Görevlisi, Harcama Yetkilisi ile aynı kişi olamaz.
     */
    validateSeparationOfDuties(params: {
        spendingAuthorizerId?: number;
        realizationOfficerId?: number;
        pfaMembers: Array<{ id: number; name?: string }>;
        acceptanceMembers: Array<
            { id: number; name?: string; isChairman?: boolean }
        >;
    }): Result<SeparationOfDutiesCheck, AppError> {
        const conflicts: SeparationOfDutiesCheck["conflicts"] = [];
        const warnings: string[] = [];

        const {
            spendingAuthorizerId,
            realizationOfficerId,
            pfaMembers,
            acceptanceMembers,
        } = params;

        // Kural 1: Gerçekleştirme Görevlisi == Harcama Yetkilisi kontrolü
        if (
            spendingAuthorizerId &&
            realizationOfficerId &&
            spendingAuthorizerId === realizationOfficerId
        ) {
            conflicts.push({
                personnelId: spendingAuthorizerId,
                roles: ["Harcama Yetkilisi", "Gerçekleştirme Görevlisi"],
                violationReason:
                    "Harcama Yetkilisi ile Gerçekleştirme Görevlisi aynı kişi olamaz (5018 Sayılı Kanun Md. 31-33).",
            });
        }

        // Kural 2: Harcama Yetkilisi Muayene Kabul Komisyonunda yer alamaz
        if (spendingAuthorizerId) {
            const inAcceptance = acceptanceMembers.find(
                (m) => m.id === spendingAuthorizerId,
            );
            if (inAcceptance) {
                conflicts.push({
                    personnelId: spendingAuthorizerId,
                    personnelName: inAcceptance.name,
                    roles: [
                        "Harcama Yetkilisi",
                        "Muayene Kabul Komisyon Üyesi",
                    ],
                    violationReason:
                        "Harcama Yetkilisi kabul komisyonunda üye olarak görev alamaz (Tebliğ No: 40666).",
                });
            }
        }

        // Kural 3: PFA üyesi Kabul Komisyonu Başkanı olamaz
        for (const pfa of pfaMembers) {
            const inAcceptanceChairman = acceptanceMembers.find(
                (m) => m.id === pfa.id && m.isChairman,
            );
            if (inAcceptanceChairman) {
                conflicts.push({
                    personnelId: pfa.id,
                    personnelName: pfa.name,
                    roles: [
                        "Piyasa Fiyat Araştırma Görevlisi",
                        "Muayene Kabul Komisyon Başkanı",
                    ],
                    violationReason:
                        "Piyasa fiyat araştırması yapan personel, muayene kabul komisyonuna başkanlık edemez.",
                });
            }
        }

        return success({
            isValid: conflicts.length === 0,
            conflicts,
            warnings,
        });
    }

    /**
     * Doğrudan Temin Tebliği (40666) gereğince Alım Türüne göre zorunlu kabul belgelerini belirler.
     *
     * - Mal Alımı: Teslim Tesellüm Belgesi (Taşınır/Ambar) + Muayene ve Kabul Tutanağı.
     * - Hizmet Alımı: Hizmet İşleri Kabul Tutanağı + Puantaj Cetveli (Teslim-tesellüm DÜZENLENMEZ).
     * - Yapım İşi: KİK048/051 Geçici/Kesin Kabul Tutanağı.
     * - Danışmanlık: Danışmanlık Kabul Tutanağı.
     */
    getRequiredAcceptanceDocuments(
        procurementType: ProcurementFileType,
    ): RequiredAcceptanceDocumentsResult {
        switch (procurementType) {
            case "mal":
                return {
                    procurementType: "mal",
                    requiredDocuments: [
                        "Teslim Tesellüm Belgesi",
                        "Muayene ve Kabul Komisyonu Tutanağı",
                    ],
                    hasDeliveryReceipt: true,
                    hasTimesheet: false,
                    deliveryReceiverAuthority:
                        "Taşınır Kayıt ve Kontrol Yetkilisi / Ambar Memuru (Tek Yetkili)",
                    note:
                        "Fiziki teslimatta tek ambar görevlisi teslim alır; komisyon daha sonra muayene eder.",
                };
            case "hizmet":
                return {
                    procurementType: "hizmet",
                    requiredDocuments: [
                        "Hizmet İşleri Kabul Tutanağı",
                        "Puantaj Cetveli / Hizmet İfa Çizelgesi",
                    ],
                    hasDeliveryReceipt: false,
                    hasTimesheet: true,
                    deliveryReceiverAuthority:
                        "Kontrol Teşkilatı / Hizmet Denetim Görevlisi",
                    note:
                        "Tebliğ 40666 gereği hizmet alımlarında teslim-tesellüm düzenlenmez; puantaj esastır.",
                };
            case "yapim_isi":
                return {
                    procurementType: "yapim_isi",
                    requiredDocuments: [
                        "KİK048 Geçici Kabul Tutanağı",
                        "KİK051 Kesin Kabul Tutanağı",
                        "İş Sonu Pursantaj / Hakediş Raporu",
                    ],
                    hasDeliveryReceipt: false,
                    hasTimesheet: false,
                    deliveryReceiverAuthority:
                        "Yapım Denetim Heyeti / Şantiye Şefi",
                    note:
                        "Yapım işlerinde KİK standart formları esastır; fen kurallarına uygunluk aranır.",
                };
            case "danismanlik":
            default:
                return {
                    procurementType: "danismanlik",
                    requiredDocuments: [
                        "Danışmanlık Hizmetleri Kabul Tutanağı",
                        "Rapor ve Çıktı Teslim Formu",
                    ],
                    hasDeliveryReceipt: false,
                    hasTimesheet: false,
                    deliveryReceiverAuthority:
                        "Proje Yöneticisi / İlgili Şube Müdürü",
                    note:
                        "Danışmanlık çıktısı (rapor, proje vb.) incelenerek kabul tutanağı bağlanır.",
                };
        }
    }

    /**
     * Fiyat farkı ve ek fiyat farkı kurallarını merkezi mevzuat motoru üzerinden değerlendirir.
     */
    evaluatePriceDifferenceRule(
        context: RuleEvaluationContext,
    ): RuleEvaluationResult {
        return evaluateProcurementRule(context);
    }

    /**
     * Backend / API seviyesinde fiyat farkı veya ek fiyat farkı talebini doğrular;
     * eşleşen kural kimliği, mevzuat dayanağı ve işlem tarihini denetim kaydına (AuditLogPort) yazar.
     */
    async validatePriceDifferenceRequest(
        context: RuleEvaluationContext,
        auditPort?: AuditLogPort,
        actor = "SYSTEM",
    ): Promise<Result<RuleEvaluationResult, AppError>> {
        const validation = validateProcurementFeature(context);
        const auditRecord = validation.success
            ? validation.data.auditRecord
            : (validation.error.details?.auditRecord as
                | RuleEvaluationResult["auditRecord"]
                | undefined);

        if (auditPort && auditRecord) {
            try {
                await auditPort.write({
                    title: validation.success
                        ? "PRICE_DIFF_RULE_ALLOWED"
                        : "PRICE_DIFF_RULE_BLOCKED",
                    message: JSON.stringify({
                        actor,
                        ...auditRecord,
                        errorMessage: validation.success
                            ? undefined
                            : validation.error.message,
                    }),
                    level: validation.success ? "info" : "warning",
                });
            } catch {
                // Audit yazımı ana doğrulamayı bozmamalı
            }
        }

        return validation;
    }
}
