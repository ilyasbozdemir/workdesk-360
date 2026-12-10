import { describe, expect, it } from 'vitest';
import {
  createTemin360DefaultRegistry,
  ImpactAnalyzer,
  type RiskPolicyConfig,
} from '../../src';

describe('RiskPolicyEvaluator & Guard Levels', () => {
  const registry = createTemin360DefaultRegistry();
  const analyzer = new ImpactAnalyzer();

  it('1. Draft aşamasında belge ve geri alınamaz işlem yokken miktar değişikliği serbesttir (free)', () => {
    const report = analyzer.analyze({
      dossierId: 1,
      stage: 'draft',
      registry,
      documents: [],
      irreversibles: [],
      changes: [
        {
          kind: 'update',
          itemId: 10,
          fieldDeltas: [{ field: 'miktar', previousValue: 2, nextValue: 5 }],
        },
      ],
    });

    expect(report.guardLevel).toBe('free');
    expect(report.guardReasons).toHaveLength(0);
  });

  it('2. Belge üretildikten sonra (documents-generated) miktar veya kalem adı değişikliği uyarı verir (warn)', () => {
    const report = analyzer.analyze({
      dossierId: 1,
      stage: 'documents-generated',
      registry,
      documents: [{ templateKey: 'ihtiyac-listesi', status: 'generated' }],
      irreversibles: [],
      changes: [
        {
          kind: 'update',
          itemId: 10,
          fieldDeltas: [{ field: 'miktar', previousValue: 2, nextValue: 5 }],
        },
      ],
    });

    expect(report.guardLevel).toBe('warn');
    expect(report.guardReasons.length).toBeGreaterThan(0);
  });

  it('3. Onay sonrası (approved) korunan alan (miktar, birim, kdv, kalem_adi, tasinir_kodu) değişikliği engellenir (locked)', () => {
    const report = analyzer.analyze({
      dossierId: 1,
      stage: 'approved',
      registry,
      documents: [{ templateKey: 'dogrudan-temin-onay-belgesi', status: 'signed', isSigned: true }],
      irreversibles: [],
      changes: [
        {
          kind: 'update',
          itemId: 10,
          fieldDeltas: [{ field: 'miktar', previousValue: 2, nextValue: 5 }],
        },
      ],
    });

    expect(report.guardLevel).toBe('locked');
    expect(report.maxSeverity).toBe('blocked');
    expect(report.summary.hasBlockedImpacts).toBe(true);
  });

  it('4. Geri alınamaz işlem (TİF / stok / ödeme / kabul) sonrası esaslı değişiklik taslak görünse bile engellenir (locked)', () => {
    const report = analyzer.analyze({
      dossierId: 1,
      stage: 'documents-generated',
      registry,
      documents: [{ templateKey: 'tasinir-islem-fisi', status: 'generated' }],
      irreversibles: [
        {
          id: 'tif-1',
          kind: 'tif-approved',
          dossierId: 1,
          itemId: 10,
          referenceCode: 'TIF-2026-004',
        },
      ],
      changes: [
        {
          kind: 'update',
          itemId: 10,
          fieldDeltas: [{ field: 'tasinir_kodu', previousValue: '150.01', nextValue: '255.02' }],
        },
      ],
    });

    expect(report.guardLevel).toBe('locked');
    expect(report.maxSeverity).toBe('blocked');
  });

  it('5. Zararsız sıralama (reorder) değişikliği ayrı değerlendirilir; siraNo bağımlı kabul varsa kilitlenir', () => {
    // 5a. documents-generated aşamasında kabul kaydı yokken saf sıralama -> free
    const freeReorder = analyzer.analyze({
      dossierId: 1,
      stage: 'documents-generated',
      registry,
      documents: [{ templateKey: 'ihtiyac-listesi', status: 'generated' }],
      irreversibles: [],
      changes: [{ kind: 'reorder', itemId: 10, previousSira: 1, nextSira: 2 }],
    });
    expect(freeReorder.guardLevel).toBe('free');

    // 5b. approved aşamasında kabul kaydı yokken saf sıralama -> warn (kilitlenmez!)
    const warnReorderAfterApproval = analyzer.analyze({
      dossierId: 1,
      stage: 'approved',
      registry,
      documents: [{ templateKey: 'dogrudan-temin-onay-belgesi', status: 'signed', isSigned: true }],
      irreversibles: [],
      changes: [{ kind: 'reorder', itemId: 10, previousSira: 1, nextSira: 2 }],
    });
    expect(warnReorderAfterApproval.guardLevel).toBe('warn');

    // 5c. siraNo eşleşmeli muayene-kabul kaydı varken sıralama -> locked!
    const lockedReorderWithAcceptance = analyzer.analyze({
      dossierId: 1,
      stage: 'approved',
      registry,
      documents: [{ templateKey: 'muayene-kabul-tutanagi', status: 'signed', isSigned: true }],
      irreversibles: [
        {
          id: 'acc-1',
          kind: 'acceptance-approved',
          dossierId: 1,
          usesSequenceMatching: true,
        },
      ],
      changes: [{ kind: 'reorder', itemId: 10, previousSira: 1, nextSira: 2 }],
    });
    expect(lockedReorderWithAcceptance.guardLevel).toBe('locked');
    expect(lockedReorderWithAcceptance.maxSeverity).toBe('blocked');
  });

  it('6. Özel deklaratif RiskPolicyConfig dışarıdan enjekte edilerek kurum politikası özelleştirilebilir', () => {
    const customPolicy: RiskPolicyConfig = {
      defaultGuardLevel: 'free',
      rules: [
        {
          id: 'CUSTOM_CATALOG_SYNC_LOCK',
          description: 'Katalog senkronizasyonu onay aşamasında kilitli',
          when: {
            stages: ['documents-generated'],
            sources: ['catalog-sync'],
            anyFields: ['birim'],
          },
          guardLevel: 'locked',
          escalateSeverityTo: 'blocked',
          reason: 'Kurum politikası gereği belge üretimi sonrası katalogdan birim değişimi kilitlidir.',
        },
      ],
    };

    const customAnalyzer = new ImpactAnalyzer(customPolicy);
    const report = customAnalyzer.analyze({
      dossierId: 1,
      stage: 'documents-generated',
      source: 'catalog-sync',
      registry,
      documents: [{ templateKey: 'ihtiyac-listesi', status: 'generated' }],
      changes: [
        {
          kind: 'update',
          itemId: 10,
          source: 'catalog-sync',
          fieldDeltas: [{ field: 'birim', previousValue: 'Adet', nextValue: 'Paket' }],
        },
      ],
    });

    expect(report.guardLevel).toBe('locked');
    expect(report.matchedPolicyRuleIds).toEqual(['CUSTOM_CATALOG_SYNC_LOCK']);
  });
});
