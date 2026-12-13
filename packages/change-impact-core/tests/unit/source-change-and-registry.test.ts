import { describe, expect, it } from 'vitest';
import { ImpactAnalyzer } from '../../src/domain/analyzer';
import { createTemin360DefaultRegistry } from '../../src/domain/registry';
import type { SourceChange } from '../../src/domain/models';

const ALL_31_TEMPLATE_KEYS = [
  'arastirma-mektubu',
  'birim-fiyat-teklif-mektubu',
  'butce-sorgusu',
  'dogrudan-temin-dosyasi',
  'dogrudan-temin-onay-belgesi',
  'dogrudan-temin-sozlesmesi',
  'fiyat-arastirma-mektubu',
  'harcama-pusulasi',
  'harcama-talimati',
  'ihtiyac-listesi',
  'ihtiyac-talep-formu',
  'kabul-edilen-teklif',
  'kik048-yapim-gecici-kabul-teklif',
  'kik049-yapim-gecici-kabul-tutanagi',
  'kik050-yapim-kesin-kabul-teklif',
  'kik051-yapim-kesin-kabul-tutanagi',
  'komisyon-gorevlendirme-onayi',
  'komisyon-gorevlendirme-onayi-eki',
  'luzum-muzekkeresi',
  'luzum-muzekkeresi-onay-eki',
  'luzum-muzekkeresi-teslim-tesellum',
  'muayene-kabul-komisyonu-gorevlendirmesi',
  'muayene-kabul-tutanagi',
  'odeme-yazisi',
  'piyasa-fiyat-arastirma-gorevlendirmesi',
  'piyasa-fiyat-arastirma-tutanagi',
  'son-alim-fiyat-cetveli',
  'sozlesmeye-davet',
  'tasinir-kayit-yetkilisi-gorusu',
  'teknik-sartname',
  'yaklasik-maliyet-cetveli',
] as const;

describe('Stage 2: Multi-source SourceChange, DependencyChain, Role Isolation & 31-Template Registry', () => {
  const registry = createTemin360DefaultRegistry();
  const analyzer = new ImpactAnalyzer();

  it('1. 31 şablonun tamamı registry içinde çözümlenir ve sahte teklif bağımlılığı eklenmez', () => {
    for (const key of ALL_31_TEMPLATE_KEYS) {
      expect(registry.hasTemplate(key), `Missing templateKey: ${key}`).toBe(true);
    }

    const bidChange: SourceChange<'DATA_TeminKalemTeklif'> = {
      sourceTable: 'DATA_TeminKalemTeklif',
      kind: 'update',
      recordId: 99,
      dossierId: 1,
      changedFields: ['birim_fiyat'],
    };

    const report = analyzer.analyze({
      dossierId: 1,
      sourceChanges: [bidChange],
      registry,
      stage: 'documents-generated',
    });

    const affectedKeys = report.documentImpacts.map((d) => d.templateKey);
    expect(affectedKeys).toContain('yaklasik-maliyet-cetveli');
    expect(affectedKeys).toContain('piyasa-fiyat-arastirma-tutanagi');
    expect(affectedKeys).toContain('kabul-edilen-teklif');
    expect(affectedKeys).toContain('harcama-talimati');
    // arastirma-mektubu ve sozlesmeye-davet sahte teklif bağımlılığı taşımaz
    expect(affectedKeys).not.toContain('arastirma-mektubu');
    expect(affectedKeys).not.toContain('sozlesmeye-davet');
  });

  it('2. Dokuz kaynak tablo SourceChange analizini çalıştırır ve onay_personel_id bağımlılığı üretmez', () => {
    const tablesAndFields: Array<{ table: SourceChange['sourceTable']; field: any }> = [
      { table: 'DATA_TeminKalem', field: 'miktar' },
      { table: 'DATA_TeminKalemTeklif', field: 'birim_fiyat' },
      { table: 'DATA_TeminKomisyon', field: 'gorev' },
      { table: 'DATA_TeminDosyasi', field: 'konu' },
      { table: 'TANIM_Kurum', field: 'kurum_anteti' },
      { table: 'TANIM_Birim', field: 'birim_anteti' },
      { table: 'TANIM_Personel', field: 'unvan' },
      { table: 'TANIM_Firma', field: 'unvan' },
      { table: 'TANIM_Komisyon', field: 'ad' },
    ];

    for (const { table, field } of tablesAndFields) {
      const report = analyzer.analyze({
        dossierId: 5,
        sourceChanges: [{ sourceTable: table, kind: 'update', recordId: 1, changedFields: [field] }],
        relationContext: {
          dossierBirimId: 1,
          birimHarcamaYetkilisiId: 1,
          commissionPersonelIds: [1],
          commissionDefIds: [1],
          dossierHazirlayanPersonelId: 1,
          dossierFirmaIds: [1],
        },
        registry,
        stage: 'documents-generated',
      });
      expect(report.documentImpacts.length, `No impacts for ${table}.${field}`).toBeGreaterThan(0);
    }

    // onay_personel_id artık bağımlılık modelinde yer almaz
    const onayReport = analyzer.analyze({
      dossierId: 5,
      sourceChanges: [
        { sourceTable: 'DATA_TeminDosyasi', kind: 'update', recordId: 5, changedFields: ['onay_personel_id' as any] },
      ],
      registry,
      stage: 'documents-generated',
    });
    expect(onayReport.documentImpacts).toHaveLength(0);
  });

  it('3. SourceRelationContext koşullu eşleştirmesi ve rol izolasyonunu korur', () => {
    // Personel #77 yalnızca hazırlayan; komisyon üyesi veya birim harcama yetkilisi değil
    const reportPreparerOnly = analyzer.analyze({
      dossierId: 10,
      sourceChanges: [
        { sourceTable: 'TANIM_Personel', kind: 'update', recordId: 77, changedFields: ['unvan'] },
      ],
      relationContext: {
        dossierHazirlayanPersonelId: 77,
        commissionPersonelIds: [101, 102],
        birimHarcamaYetkilisiId: 201,
      },
      registry,
      stage: 'documents-generated',
    });

    const preparerImpact = reportPreparerOnly.documentImpacts.find(
      (d) => d.templateKey === 'ihtiyac-listesi'
    );
    expect(preparerImpact).toBeDefined();
    expect(preparerImpact?.affectedJsonFields).toContain('hazirlayanPersonelUnvan');
    expect(preparerImpact?.affectedJsonFields).not.toContain('komisyonUyeleri');

    // Komisyon belgesi olan piyasa-fiyat-arastirma-gorevlendirmesi #77'den etkilenmemeli
    const komImpact = reportPreparerOnly.documentImpacts.find(
      (d) => d.templateKey === 'piyasa-fiyat-arastirma-gorevlendirmesi'
    );
    expect(komImpact).toBeUndefined();

    // İlişkisiz personel #999 hiçbir belgeyi etkilememeli
    const unrelatedReport = analyzer.analyze({
      dossierId: 10,
      sourceChanges: [
        { sourceTable: 'TANIM_Personel', kind: 'update', recordId: 999, changedFields: ['ad_soyad'] },
      ],
      relationContext: {
        dossierHazirlayanPersonelId: 77,
        commissionPersonelIds: [101],
        birimHarcamaYetkilisiId: 201,
      },
      registry,
      stage: 'documents-generated',
    });
    expect(unrelatedReport.documentImpacts).toHaveLength(0);
  });

  it('4. DependencyChain nedensel yolunu korur ve affectedJsonFields union/tekilleştirme uygular', () => {
    const report = analyzer.analyze({
      dossierId: 12,
      changes: [
        {
          kind: 'update',
          itemId: 1,
          fieldDeltas: [{ field: 'miktar', previousValue: 2, nextValue: 5 }],
        },
      ],
      registry,
      stage: 'documents-generated',
    });

    const ymEntry = report.documentImpacts.find(
      (d) => d.templateKey === 'yaklasik-maliyet-cetveli'
    );
    expect(ymEntry).toBeDefined();
    // Hem direct (miktar) hem derived (bid-total -> estimated-cost) zincirleri korunur
    expect(ymEntry?.chains.length).toBeGreaterThanOrEqual(2);
    expect(ymEntry?.chains.some((c) => c.formattedPath.includes('Teklif Toplamı'))).toBe(true);
    expect(ymEntry?.chains.some((c) => c.affectedJsonFields?.includes('yaklasikMaliyet'))).toBe(true);
    expect(ymEntry?.chains.some((c) => c.affectedJsonFields?.includes('ihtiyacKalemleri[].miktar'))).toBe(
      true
    );
    // Özet union tekilleştirilmiş olarak tüm alanları içerir
    expect(ymEntry?.affectedJsonFields).toContain('ihtiyacKalemleri[].miktar');
    expect(ymEntry?.affectedJsonFields).toContain('yaklasikMaliyet');
    expect(new Set(ymEntry?.affectedJsonFields).size).toBe(ymEntry?.affectedJsonFields?.length);
  });
});
