import { describe, expect, it } from 'vitest';
import {
  createTemin360DefaultRegistry,
  createTemin360DefaultRegistrySnapshot,
  ImpactAnalyzer,
  InMemoryDependencyRegistry,
  SEVERITY_RANK,
  type BelgeRef,
  type ItemChange,
} from '../../src';

describe('ImpactAnalyzer — Domain Impact Analysis Suite', () => {
  const analyzer = new ImpactAnalyzer();
  const defaultRegistry = createTemin360DefaultRegistry();

  const sampleDocuments: readonly BelgeRef[] = [
    { templateKey: 'ihtiyac-listesi', title: 'İhtiyaç Listesi', status: 'generated' },
    { templateKey: 'yaklasik-maliyet-cetveli', title: 'Yaklaşık Maliyet Cetveli', status: 'generated' },
    { templateKey: 'harcama-talimati', title: 'Harcama Talimatı', status: 'generated' },
    { templateKey: 'dogrudan-temin-onay-belgesi', title: 'Onay Belgesi', status: 'generated' },
    { templateKey: 'butce-sorgusu', title: 'Bütçe Sorgusu', status: 'generated' },
    { templateKey: 'muayene-kabul-komisyonu', title: 'Muayene Komisyonu', status: 'generated' },
  ];

  it('1. Kalem adı değişikliği kalem tablolu belgeleri etkiler ancak maliyet hesaplarını tetiklemez', () => {
    const report = analyzer.analyze({
      dossierId: 101,
      stage: 'documents-generated',
      registry: defaultRegistry,
      documents: sampleDocuments,
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [
            { field: 'kalem_adi', previousValue: 'Eski Ad', nextValue: 'Yeni Ad' },
          ],
        },
      ],
    });

    expect(report.documentImpacts.map((d) => d.templateKey)).toContain('ihtiyac-listesi');
    expect(report.documentImpacts.map((d) => d.templateKey)).toContain('yaklasik-maliyet-cetveli');
    // Derived-only cost documents are NOT affected by kalem_adi alone
    expect(report.documentImpacts.map((d) => d.templateKey)).not.toContain('harcama-talimati');
    expect(report.documentImpacts.map((d) => d.templateKey)).not.toContain('butce-sorgusu');
    expect(report.calculationImpacts).toHaveLength(0);
    expect(report.requiredRecalcs).toEqual([]);
  });

  it('2. Miktar değişikliği teklif toplamı ve yaklaşık maliyet zincirini etkiler', () => {
    const report = analyzer.analyze({
      dossierId: 101,
      stage: 'documents-generated',
      registry: defaultRegistry,
      documents: sampleDocuments,
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [{ field: 'miktar', previousValue: 10, nextValue: 25 }],
        },
      ],
    });

    expect(report.calculationImpacts.map((c) => c.calcKey)).toEqual([
      'bid-total',
      'estimated-cost',
    ]);
    expect(report.requiredRecalcs).toEqual(['bid-total', 'estimated-cost']);
    expect(report.documentImpacts.map((d) => d.templateKey)).toContain('harcama-talimati');
    expect(report.documentImpacts.map((d) => d.templateKey)).toContain('dogrudan-temin-onay-belgesi');
    expect(report.maxSeverity).toBe('invalid');
  });

  it('3. Birim değişikliği hem doğrudan kalem belgelerini hem de teklif/maliyet bağımlılıklarını çıkarır', () => {
    const report = analyzer.analyze({
      dossierId: 101,
      stage: 'documents-generated',
      registry: defaultRegistry,
      documents: sampleDocuments,
      changes: [
        {
          kind: 'update',
          itemId: 2,
          fieldDeltas: [{ field: 'birim', previousValue: 'Adet', nextValue: 'Kutu' }],
        },
      ],
    });

    expect(report.changedFields).toEqual(['birim']);
    expect(report.requiredRecalcs).toEqual(['bid-total', 'estimated-cost']);
    expect(report.documentImpacts.some((d) => d.templateKey === 'ihtiyac-listesi')).toBe(true);
    expect(report.documentImpacts.some((d) => d.templateKey === 'harcama-talimati')).toBe(true);
  });

  it('4. KDV değişikliği yaklaşık maliyet hesaplamalarını ve maliyet belgelerini etkiler', () => {
    const report = analyzer.analyze({
      dossierId: 101,
      stage: 'documents-generated',
      registry: defaultRegistry,
      documents: sampleDocuments,
      changes: [
        {
          kind: 'update',
          itemId: 3,
          fieldDeltas: [{ field: 'kdv', previousValue: 10, nextValue: 20 }],
        },
      ],
    });

    expect(report.calculationImpacts.map((c) => c.calcKey)).toContain('estimated-cost');
    expect(report.requiredRecalcs).toContain('estimated-cost');
    expect(report.documentImpacts.some((d) => d.templateKey === 'harcama-talimati')).toBe(true);
    expect(report.documentImpacts.some((d) => d.templateKey === 'dogrudan-temin-onay-belgesi')).toBe(true);
  });

  it('5. Sıralama (reorder / sira) değişikliği yalnızca ilgili sıralı kalem belgelerini etkiler', () => {
    const report = analyzer.analyze({
      dossierId: 101,
      stage: 'documents-generated',
      registry: defaultRegistry,
      documents: sampleDocuments,
      changes: [
        {
          kind: 'reorder',
          itemId: 1,
          previousSira: 1,
          nextSira: 2,
        },
      ],
    });

    expect(report.calculationImpacts).toHaveLength(0);
    expect(report.requiredRecalcs).toEqual([]);
    const affectedTemplates = report.documentImpacts.map((d) => d.templateKey);
    expect(affectedTemplates).toContain('ihtiyac-listesi');
    expect(affectedTemplates).toContain('yaklasik-maliyet-cetveli');
    expect(affectedTemplates).not.toContain('harcama-talimati');
    expect(affectedTemplates).not.toContain('dogrudan-temin-onay-belgesi');
    expect(affectedTemplates).not.toContain('butce-sorgusu');
  });

  it('6. Görsel alanı yalnızca görsel bağımlılığı tanımlı belgeleri etkiler', () => {
    const baseSnapshot = createTemin360DefaultRegistrySnapshot();
    const registryWithVisualCatalog = new InMemoryDependencyRegistry({
      calculations: baseSnapshot.calculations,
      templates: [
        ...baseSnapshot.templates,
        {
          templateKey: 'urun-gorsel-katalogu',
          documentTitle: 'Ürün Görsel Kataloğu',
          scope: 'dossier-items',
          rules: [
            {
              kind: 'direct',
              sourceTable: 'DATA_TeminKalem',
              sourceFields: ['gorsel'],
              scope: 'dossier-items',
              severity: 'check',
              reasonTemplate: 'Görsel değişti: {document}',
              verification: { status: 'verified', evidence: ['test-visual-spec'] },
            },
          ],
        },
      ],
    });

    const report = analyzer.analyze({
      dossierId: 101,
      stage: 'documents-generated',
      registry: registryWithVisualCatalog,
      documents: [
        ...sampleDocuments,
        { templateKey: 'urun-gorsel-katalogu', title: 'Ürün Görsel Kataloğu', status: 'generated' },
      ],
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [
            { field: 'gorsel', previousValue: 'old.png', nextValue: 'new.png' },
          ],
        },
      ],
    });

    expect(report.calculationImpacts).toHaveLength(0);
    expect(report.documentImpacts).toHaveLength(1);
    expect(report.documentImpacts[0]?.templateKey).toBe('urun-gorsel-katalogu');
  });

  it('7. Dolaylı dependency chain kaynak alandan ara hesaplamalara ve hedef belgeye tam zincir üretir', () => {
    const report = analyzer.analyze({
      dossierId: 101,
      stage: 'documents-generated',
      registry: defaultRegistry,
      documents: [{ templateKey: 'harcama-talimati', status: 'generated' }],
      changes: [
        {
          kind: 'update',
          itemId: 5,
          fieldDeltas: [{ field: 'miktar', previousValue: 2, nextValue: 4 }],
        },
      ],
    });

    const harcamaImpact = report.documentImpacts.find(
      (d) => d.templateKey === 'harcama-talimati'
    );
    expect(harcamaImpact).toBeDefined();
    expect(harcamaImpact?.dependencyKind).toBe('derived');
    expect(harcamaImpact?.chains[0]?.steps.map((s) => s.nodeKind)).toEqual([
      'source-field',
      'calculation',
      'derived-field',
      'calculation',
      'derived-field',
      'document',
    ]);
    expect(harcamaImpact?.chains[0]?.formattedPath).toContain('DATA_TeminKalem.miktar');
    expect(harcamaImpact?.chains[0]?.formattedPath).toContain('Teklif Toplamı');
    expect(harcamaImpact?.chains[0]?.formattedPath).toContain('Yaklaşık Maliyet');
    expect(harcamaImpact?.chains[0]?.formattedPath).toContain('Harcama Talimatı');
  });

  it('8. Registry içinde bulunmayan aktif belgeyi temkinli kural gereği unknown olarak raporlar', () => {
    const report = analyzer.analyze({
      dossierId: 101,
      stage: 'documents-generated',
      registry: defaultRegistry,
      documents: [
        { templateKey: 'ihtiyac-listesi', status: 'generated' },
        { templateKey: 'kuruma-ozel-ek-cizelge', title: 'Özel Ek Çizelge', status: 'generated' },
      ],
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [{ field: 'kalem_adi', previousValue: 'A', nextValue: 'B' }],
        },
      ],
    });

    expect(report.unknownImpacts).toHaveLength(1);
    expect(report.unknownImpacts[0]?.templateKey).toBe('kuruma-ozel-ek-cizelge');
    expect(report.unknownImpacts[0]?.severity).toBe('unknown');
    expect(report.unknownImpacts[0]?.recommendedAction).toBe('inspect-unknown-template');
    expect(report.summary.totalUnknownDocuments).toBe(1);
  });

  it('9. Bulk (toplu) değişiklikler tek bir birleşik ImpactReport altında değerlendirilir', () => {
    const bulkChanges: readonly ItemChange[] = [
      {
        kind: 'update',
        itemId: 1,
        fieldDeltas: [{ field: 'kalem_adi', previousValue: 'Kalem 1', nextValue: 'Kalem 1A' }],
        source: 'excel-grid',
      },
      {
        kind: 'update',
        itemId: 2,
        fieldDeltas: [{ field: 'miktar', previousValue: 1, nextValue: 10 }],
        source: 'excel-grid',
      },
      {
        kind: 'create',
        tempId: 'tmp-3',
        values: { kalem_adi: 'Yeni Kalem', miktar: 5, birim: 'Adet', kdv: 20 },
        source: 'excel-grid',
      },
    ];

    const report = analyzer.analyze({
      dossierId: 101,
      stage: 'documents-generated',
      registry: defaultRegistry,
      documents: sampleDocuments,
      changes: bulkChanges,
    });

    expect(report.summary.totalChanges).toBe(3);
    expect(report.source).toBe('excel-grid');
    expect(report.changeKinds).toEqual(['create', 'update']);
    const ihtiyacImpact = report.documentImpacts.find(
      (d) => d.templateKey === 'ihtiyac-listesi'
    );
    expect(ihtiyacImpact?.affectedItemIds).toEqual([1, 2, 'tmp-3']);
  });

  it('10. Severity sıralaması ve çıktı üretimi farklı girdi sıralarında bile %100 deterministiktir', () => {
    const docsForward: readonly BelgeRef[] = [
      { templateKey: 'ihtiyac-listesi', status: 'generated' },
      { templateKey: 'bilinmeyen-form', status: 'generated' },
      { templateKey: 'harcama-talimati', status: 'generated' },
    ];
    const docsReversed = [...docsForward].reverse();

    const reportA = analyzer.analyze({
      dossierId: 101,
      stage: 'documents-generated',
      registry: defaultRegistry,
      documents: docsForward,
      analyzedAt: '2026-12-03T12:00:00.000Z',
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [{ field: 'miktar', previousValue: 3, nextValue: 6 }],
        },
        {
          kind: 'reorder',
          itemId: 2,
          previousSira: 2,
          nextSira: 1,
        },
      ],
    });

    const reportB = analyzer.analyze({
      dossierId: 101,
      stage: 'documents-generated',
      registry: defaultRegistry,
      documents: docsReversed,
      analyzedAt: '2026-12-03T12:00:00.000Z',
      changes: [
        {
          kind: 'reorder',
          itemId: 2,
          previousSira: 2,
          nextSira: 1,
        },
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [{ field: 'miktar', previousValue: 3, nextValue: 6 }],
        },
      ],
    });

    // Verify monotonic non-increasing severity order
    for (let i = 1; i < reportA.entries.length; i++) {
      const prevRank = SEVERITY_RANK[reportA.entries[i - 1]!.severity];
      const currRank = SEVERITY_RANK[reportA.entries[i]!.severity];
      expect(prevRank).toBeGreaterThanOrEqual(currRank);
    }

    expect(reportA.entries).toEqual(reportB.entries);
    expect(reportA.requiredRecalcs).toEqual(reportB.requiredRecalcs);
    expect(reportA.maxSeverity).toBe(reportB.maxSeverity);
  });
});
