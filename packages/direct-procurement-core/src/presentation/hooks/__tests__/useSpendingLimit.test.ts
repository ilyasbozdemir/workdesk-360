import { describe, expect, it } from "vitest";
import { resolveSpendingLimit } from "../useSpendingLimit";

describe("resolveSpendingLimit", () => {
    it("2026 dönemi için büyükşehir ve diğer idare limitlerini doğru döner", () => {
        const buyuksehir = resolveSpendingLimit("buyuksehir", "2026-06-15");
        expect(buyuksehir.md22dLimitTL).toBe(1021827);
        expect(buyuksehir.md21fLimitTL).toBe(3406508);
        expect(buyuksehir.isFallbackPeriod).toBe(false);
        expect(buyuksehir.kaynak).toContain("2026/1");

        const diger = resolveSpendingLimit("diger", "2026-06-15");
        expect(diger.md22dLimitTL).toBe(340391);
        expect(diger.md21fLimitTL).toBe(3406508);
        expect(diger.isFallbackPeriod).toBe(false);
    });

    it("2025 dönemi için eski Tebliğ limitlerini doğru döner", () => {
        const buyuksehir = resolveSpendingLimit("buyuksehir", "2025-06-15");
        expect(buyuksehir.md22dLimitTL).toBe(800366);
        expect(buyuksehir.isFallbackPeriod).toBe(false);

        const diger = resolveSpendingLimit("diger", "2025-06-15");
        expect(diger.md22dLimitTL).toBe(266618);
        expect(diger.isFallbackPeriod).toBe(false);
    });

    it("tanımlı dönem aralığı dışındaki tarihte en güncel döneme düşer", () => {
        const future = resolveSpendingLimit("buyuksehir", "2030-05-01");
        expect(future.md22dLimitTL).toBe(1021827);
        expect(future.isFallbackPeriod).toBe(true);
    });
});
