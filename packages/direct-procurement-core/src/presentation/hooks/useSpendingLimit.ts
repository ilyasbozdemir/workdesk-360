"use client";

import { useMemo } from "react";
import {
    KIK_LIMIT_PERIODS,
    getKikLimitForDate,
    type AuthorityType,
    type KikLimitPeriod,
} from "../../domain/kik/limits";

export interface SpendingLimitClientLike {
    getActiveKikLimitPeriod?(isoDate: string): Promise<{
        success: boolean;
        data?: KikLimitPeriod;
        error?: { message?: string };
    }>;
}

export interface UseSpendingLimitOptions {
    authorityType: AuthorityType;
    referenceDate?: string;
}

export interface ResolvedSpendingLimit {
    period: KikLimitPeriod;
    authorityType: AuthorityType;
    md22dLimitTL: number;
    md21fLimitTL: number;
    kaynak: string;
    isFallbackPeriod: boolean;
}

export interface UseSpendingLimitResult extends ResolvedSpendingLimit {}

/**
 * Verilen tarih ve idare türü için yürürlükteki KİK 4734 Md. 22/d ve 21/f limitlerini
 * `@temin360/direct-procurement-core` tek otoritesinden (KIK_LIMIT_PERIODS) çözümler.
 * Tarih tanımlı dönem aralığı dışındaysa en güncel döneme düşer ve `isFallbackPeriod: true` döner.
 */
export function resolveSpendingLimit(
    authorityType: AuthorityType,
    referenceDate?: string,
): ResolvedSpendingLimit {
    const isoDate = (referenceDate ?? new Date().toISOString().slice(0, 10)).slice(0, 10);
    let period: KikLimitPeriod;
    let isFallbackPeriod = false;

    try {
        period = getKikLimitForDate(isoDate);
    } catch {
        period = KIK_LIMIT_PERIODS[KIK_LIMIT_PERIODS.length - 1];
        isFallbackPeriod = true;
    }

    const md22dMoney = period.md22d[authorityType];
    const md21fMoney = period.md21f;

    return {
        period,
        authorityType,
        md22dLimitTL: Number(md22dMoney.kurus) / 100,
        md21fLimitTL: Number(md21fMoney.kurus) / 100,
        kaynak: period.kaynak,
        isFallbackPeriod,
    };
}

export function useSpendingLimit(
    options: UseSpendingLimitOptions,
): UseSpendingLimitResult {
    const { authorityType, referenceDate } = options;

    return useMemo(
        () => resolveSpendingLimit(authorityType, referenceDate),
        [authorityType, referenceDate],
    );
}
