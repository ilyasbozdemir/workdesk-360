import { describe, expect, it, vi } from "vitest";
import {
    evaluateProcurementRule,
    getApplicablePriceDifferenceBasis,
    validateProcurementFeature,
    type Rule,
} from "../priceDifferenceRuleEngine";
import { CompliancePolicyService } from "../../../application/services/CompliancePolicyService";

describe("fiyatFarkiRuleEngine (Issue #115)", () => {
    it("DOGRUDAN_TEMIN için EK_FIYAT_FARKI alanını mevzuat dayanağıyla devre dışı bırakır", () => {
        const res = evaluateProcurementRule({
            procurementType: "DOGRUDAN_TEMIN",
            feature: "EK_FIYAT_FARKI",
            referenceDate: "2026-05-10",
        });

        expect(res.allowed).toBe(false);
        expect(res.disabled).toBe(true);
        expect(res.matchedRuleIds).toEqual(["DT_EK_FF_YOK"]);
        expect(res.messages[0].text).toContain("ek fiyat farkı");
        expect(res.messages[0].legalBasis).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ ref: "4735" }),
                expect.objectContaining({ ref: "KIK" }),
            ]),
        );
        expect(res.auditRecord).toEqual({
            procurementType: "DOGRUDAN_TEMIN",
            feature: "EK_FIYAT_FARKI",
            matchedRuleIds: ["DT_EK_FF_YOK"],
            legalBasisRefs: ["4735", "KIK"],
            evaluatedAtDate: "2026-05-10",
            allowed: false,
        });
    });

    it("DOGRUDAN_TEMIN için sözleşme yoksa FIYAT_FARKI uygulanmasını engeller", () => {
        const res = evaluateProcurementRule({
            procurementType: "DOGRUDAN_TEMIN",
            feature: "FIYAT_FARKI",
            alimKonusu: "mal",
            hasContract: false,
            referenceDate: "2026-05-10",
        });

        expect(res.allowed).toBe(false);
        expect(res.disabled).toBe(true);
        expect(res.requiresCondition).toBe(true);
        expect(res.matchedRuleIds).toContain("DT_FF_SARTLI");
        expect(res.applicableBasisHint).toContain("2013/5216");
    });

    it("DOGRUDAN_TEMIN için sözleşme varsa ve şartlar sağlandıysa FIYAT_FARKI izni verir", () => {
        const res = evaluateProcurementRule({
            procurementType: "DOGRUDAN_TEMIN",
            feature: "FIYAT_FARKI",
            alimKonusu: "hizmet",
            hasContract: true,
            declaredBeforeOffer: true,
            hasContractPriceDiffClause: true,
            referenceDate: "2026-05-10",
        });

        expect(res.allowed).toBe(true);
        expect(res.disabled).toBe(false);
        expect(res.requiresCondition).toBe(true);
        expect(res.applicableBasisHint).toContain("2013/5215");
    });

    it("ACIK_IHALE için EK_FIYAT_FARKI ve FIYAT_FARKI kuralları tarafından engellenmez", () => {
        const ekRes = evaluateProcurementRule({
            procurementType: "ACIK_IHALE",
            feature: "EK_FIYAT_FARKI",
        });
        expect(ekRes.allowed).toBe(true);
        expect(ekRes.disabled).toBe(false);
        expect(ekRes.matchedRuleIds).toEqual([]);
    });

    it("yapım işleri için 2013/5217 esasını önerir", () => {
        expect(getApplicablePriceDifferenceBasis("yapim")).toContain("2013/5217");
    });

    it("geçerlilik tarih aralığı (validFrom/validUntil) dışındaki kuralı işlem tarihine göre uygulamaz", () => {
        const versionedRules: Rule[] = [
            {
                id: "TEMP_RULE",
                appliesTo: ["DOGRUDAN_TEMIN"],
                feature: "EK_FIYAT_FARKI",
                effect: "DISABLE",
                message: "Geçici kural",
                legalBasis: [{ text: "Test", ref: "TEST" }],
                validFrom: "2025-01-01",
                validUntil: "2025-12-31",
            },
        ];

        const inRange = evaluateProcurementRule(
            {
                procurementType: "DOGRUDAN_TEMIN",
                feature: "EK_FIYAT_FARKI",
                referenceDate: "2025-06-15",
            },
            versionedRules,
        );
        expect(inRange.allowed).toBe(false);

        const outOfRange = evaluateProcurementRule(
            {
                procurementType: "DOGRUDAN_TEMIN",
                feature: "EK_FIYAT_FARKI",
                referenceDate: "2026-01-15",
            },
            versionedRules,
        );
        expect(outOfRange.allowed).toBe(true);
    });

    it("validateProcurementFeature engellenen istekte LEGISLATION_RULE_VIOLATION döner", () => {
        const validation = validateProcurementFeature({
            procurementType: "DOGRUDAN_TEMIN",
            feature: "EK_FIYAT_FARKI",
        });

        expect(validation.success).toBe(false);
        if (!validation.success) {
            expect(validation.error.code).toBe("LEGISLATION_RULE_VIOLATION");
            expect(validation.error.details?.matchedRuleIds).toEqual(["DT_EK_FF_YOK"]);
        }
    });

    it("CompliancePolicyService.validatePriceDifferenceRequest audit log yazar", async () => {
        const service = new CompliancePolicyService();
        const writeSpy = vi.fn().mockResolvedValue(undefined);

        const res = await service.validatePriceDifferenceRequest(
            {
                procurementType: "DOGRUDAN_TEMIN",
                feature: "EK_FIYAT_FARKI",
                referenceDate: "2026-05-10",
            },
            { write: writeSpy },
            "USER_1",
        );

        expect(res.success).toBe(false);
        expect(writeSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                title: "PRICE_DIFF_RULE_BLOCKED",
                level: "warning",
                message: expect.stringContaining("DT_EK_FF_YOK"),
            }),
        );
    });
});
