import type { ItemField } from '../models';
import {
  InMemoryDependencyRegistry,
  type CalculationRegistration,
  type DependencyRegistry,
  type DependencyRegistrySnapshot,
  type TemplateRegistration,
} from './dependency-registry';

const COST_TRIGGER_FIELDS: readonly ItemField[] = ['miktar', 'birim', 'kdv'];
const CORE_TABLE_TEXT_FIELDS: readonly ItemField[] = [
  'kalem_adi',
  'aciklama',
  'tasinir_kodu',
];
const WILDCARD_META_FIELDS: readonly ItemField[] = ['okas', 'poz_kodu'];

export const TEMIN360_DEFAULT_CALCULATIONS: readonly CalculationRegistration[] = [
  {
    calcKey: 'bid-total',
    label: 'Teklif Toplamı',
    triggerFields: ['miktar', 'birim'],
    triggerChangeKinds: ['update', 'delete', 'create'],
    externalInputs: ['DATA_TeminKalemTeklif.birim_fiyat'],
    persistedAt: {
      table: 'DATA_TeminFirma',
      column: 'teklif_toplami',
      label: 'Firma Teklif Toplamı (DATA_TeminFirma.teklif_toplami)',
    },
    baseSeverity: 'invalid',
    reasonTemplate:
      '{fields} değişikliği firma teklif satır toplamlarını ({chain}) geçersiz kılar; teklif toplamları yeniden hesaplanmalıdır.',
    producedBy: 'dossierPriceSyncService.ts:270-275',
    verification: {
      status: 'verified',
      evidence: ['dossierPriceSyncService.ts:270-275', 'resolveTableArray.ts:447-509'],
    },
  },
  {
    calcKey: 'estimated-cost',
    label: 'Yaklaşık Maliyet',
    triggerFields: COST_TRIGGER_FIELDS,
    triggerChangeKinds: ['update', 'delete', 'create'],
    externalInputs: ['DATA_TeminKalemTeklif.birim_fiyat'],
    upstreamCalcKey: 'bid-total',
    persistedAt: {
      table: 'DATA_TeminDosyasi',
      column: 'yaklasik_maliyet',
      aliases: ['odenek_tutari'],
      label: 'Yaklaşık Maliyet (DATA_TeminDosyasi.yaklasik_maliyet)',
    },
    baseSeverity: 'invalid',
    reasonTemplate:
      '{fields} değişikliği yaklaşık maliyet hesabını ({chain}) geçersiz kılar; yaklaşık maliyet güncellenmelidir.',
    producedBy: 'dossierPriceSyncService.ts:340,740',
    verification: {
      status: 'verified',
      evidence: [
        'dossierPriceSyncService.ts:340,740',
        'usePiyasaFiyatCalculation.ts:129,190',
        'resolveSingleColumn.ts:81-82',
      ],
      note: 'KDV değişiminin teklif satırlarına otomatik yansıması Aşama 1.5 Madde 2 uyarınca temkinli olarak dahil edilmiştir.',
    },
  },
];

function createStandardItemListTemplate(
  templateKey: string,
  documentTitle: string,
  options?: {
    readonly aliases?: readonly string[];
    readonly includesCostChain?: boolean;
    readonly sequenceSeverity?: 'info' | 'check' | 'invalid';
    readonly codeSeverity?: 'info' | 'check' | 'invalid';
    readonly evidence?: readonly string[];
  }
): TemplateRegistration {
  const evidence = options?.evidence ?? [`${templateKey}/data.mapping.ts`];
  return {
    templateKey,
    aliases: options?.aliases,
    documentTitle,
    scope: 'dossier-items',
    rules: [
      {
        kind: 'direct',
        sourceTable: 'DATA_TeminKalem',
        sourceFields: COST_TRIGGER_FIELDS,
        triggerChangeKinds: ['update', 'delete', 'create'],
        scope: 'dossier-items',
        severity: 'invalid',
        recalc: options?.includesCostChain ? ['bid-total', 'estimated-cost'] : [],
        reasonTemplate:
          "{fields} değişikliği '{document}' içindeki kalem miktar/birim/KDV değerlerini geçersizleştirir.",
        verification: { status: 'verified', evidence },
      },
      {
        kind: 'direct',
        sourceTable: 'DATA_TeminKalem',
        sourceFields: CORE_TABLE_TEXT_FIELDS,
        triggerChangeKinds: ['update'],
        scope: 'dossier-items',
        severity: options?.codeSeverity ?? 'check',
        reasonTemplate:
          "{fields} değişikliği '{document}' tablosunda gösterilen kalem tanım/kod alanlarını etkiler.",
        verification: { status: 'verified', evidence },
      },
      {
        kind: 'direct',
        sourceTable: 'DATA_TeminKalem',
        sourceFields: WILDCARD_META_FIELDS,
        triggerChangeKinds: ['update'],
        scope: 'dossier-items',
        severity: 'info',
        reasonTemplate:
          "{fields} değişikliği '{document}' kalem verisindeki yardımcı kod alanlarını günceller.",
        verification: { status: 'verified', evidence },
      },
      {
        kind: 'direct',
        sourceTable: 'DATA_TeminKalem',
        sourceFields: ['sira'],
        triggerChangeKinds: ['reorder', 'update'],
        scope: 'dossier-items',
        severity: options?.sequenceSeverity ?? 'info',
        reasonTemplate:
          "Sıralama değişikliği '{document}' içindeki kalem satır dizilimini etkiler.",
        verification: { status: 'verified', evidence },
      },
    ],
  };
}

/**
 * Curated, Stage 1 & Stage 1.5 evidence-backed default registry for TEMİN 360.
 * Pure data only — zero runtime imports from `@temin360/document-templates` or SQLite.
 */
export const TEMIN360_DEFAULT_TEMPLATES: readonly TemplateRegistration[] = [
  // 1. Direct DATA_TeminKalem table consumers (16 verified templates + 2 folder/ancillary)
  createStandardItemListTemplate('ihtiyac-listesi', 'İhtiyaç Listesi Cetveli', {
    aliases: ['ihtiyac_listesi'],
  }),
  createStandardItemListTemplate('ihtiyac-talep-formu', 'İhtiyaç Talep Formu', {
    aliases: ['ihtiyac_talep_formu'],
  }),
  createStandardItemListTemplate('luzum-muzekkeresi', 'Lüzum Müzekkeresi', {
    aliases: ['luzum_muzekkeresi'],
  }),
  createStandardItemListTemplate('luzum-muzekkeresi-onay-eki', 'Lüzum Müzekkeresi Onay Eki', {
    aliases: ['luzum_onay_eki', 'luzum_muzekkeresi_onay_eki'],
  }),
  createStandardItemListTemplate(
    'luzum-muzekkeresi-teslim-tesellum',
    'Lüzum Müzekkeresi Teslim Tesellüm Tutanağı',
    { aliases: ['luzum_muzekkeresi_teslim_tesellum', 'teslim-tesellum'] }
  ),
  createStandardItemListTemplate(
    'son-alim-fiyat-cetveli',
    'Son Alım Fiyat Araştırma ve Mukayese Cetveli',
    { aliases: ['son_alim_fiyat_cetveli'], sequenceSeverity: 'check' }
  ),
  createStandardItemListTemplate(
    'fiyat-arastirma-mektubu',
    'Birim Fiyat Teklif Mektubu ve Fiyat İsteme Formu',
    { aliases: ['fiyat_arastirma_mektubu'] }
  ),
  createStandardItemListTemplate('birim-fiyat-teklif-mektubu', 'Birim Fiyat Teklif Mektubu', {
    aliases: ['birim_fiyat_teklif_mektubu', 'teklif_cetveli'],
  }),
  createStandardItemListTemplate(
    'arastirma-mektubu',
    'Piyasa Fiyat Araştırma ve Teklif İsteme Mektubu',
    { aliases: ['arastirma_mektubu'] }
  ),
  createStandardItemListTemplate('yaklasik-maliyet-cetveli', 'Yaklaşık Maliyet Hesap Cetveli', {
    aliases: ['yaklasik_maliyet_cetveli', 'yaklasik_maliyet'],
    includesCostChain: true,
    sequenceSeverity: 'check',
    evidence: ['yaklasik-maliyet-cetveli/data.mapping.ts', 'resolveTableArray.ts:447-509'],
  }),
  createStandardItemListTemplate(
    'piyasa-fiyat-arastirma-tutanagi',
    'Piyasa Fiyat Araştırması Tutanağı',
    {
      aliases: ['piyasa_fiyat_arastirma_tutanagi', 'piyasa-fiyat-arastirma'],
      includesCostChain: true,
      evidence: ['piyasa-fiyat-arastirma-tutanagi/data.mapping.ts', 'resolveTableArray.ts:447-509'],
    }
  ),
  createStandardItemListTemplate(
    'kabul-edilen-teklif',
    'Sipariş Mektubu ve Tebliğ-Tebellüğ Belgesi',
    { aliases: ['kabul_edilen_teklif'], includesCostChain: true }
  ),
  createStandardItemListTemplate('sozlesmeye-davet', 'Sözleşmeye Davet Mektubu', {
    aliases: ['sozlesmeye_davet'],
  }),
  createStandardItemListTemplate(
    'muayene-kabul-tutanagi',
    'Mal Alımları Muayene ve Kabul Komisyonu Tutanağı',
    {
      aliases: ['muayene_kabul_tutanagi'],
      sequenceSeverity: 'invalid',
      evidence: ['muayene-kabul-tutanagi/data.mapping.ts', 'AcceptanceJsonMapper.ts:79-86'],
    }
  ),
  createStandardItemListTemplate('teknik-sartname', 'Teknik Şartname', {
    aliases: ['teknik_sartname'],
  }),
  createStandardItemListTemplate('tasinir-islem-fisi', 'Taşınır İşlem Fişi (TİF)', {
    aliases: ['tasinir_islem_fisi'],
    codeSeverity: 'invalid',
    evidence: ['DATA_TIF_Kalem.ts:1-21', 'ancillary-mappings.ts'],
  }),

  // 2. Derived cost chain consumers (Z1: miktar/birim/kdv -> bid-total -> estimated-cost -> document)
  {
    templateKey: 'harcama-talimati',
    aliases: ['harcama_talimati'],
    documentTitle: 'Harcama Talimatı',
    scope: 'dossier-summary',
    rules: [
      {
        kind: 'derived',
        sourceTable: 'DATA_TeminKalem',
        sourceFields: COST_TRIGGER_FIELDS,
        triggerChangeKinds: ['update', 'delete', 'create'],
        calculationChain: ['bid-total', 'estimated-cost'],
        derivedTarget: {
          table: 'DATA_TeminDosyasi',
          column: 'yaklasik_maliyet',
          aliases: ['odenek_tutari'],
          label: 'Yaklaşık Maliyet (DATA_TeminDosyasi.yaklasik_maliyet)',
        },
        scope: 'dossier-summary',
        severity: 'invalid',
        recalc: ['bid-total', 'estimated-cost'],
        reasonTemplate:
          "{fields} değişikliği '{chain}' zinciri üzerinden Harcama Talimatı yaklaşık maliyet ve ödenek tutarını geçersizleştirir.",
        verification: {
          status: 'verified',
          evidence: ['HarcamaTalimati.template.tsx:443,468', 'resolveSingleColumn.ts:81-82'],
        },
      },
    ],
  },
  {
    templateKey: 'dogrudan-temin-onay-belgesi',
    aliases: ['dogrudan_temin_onay_belgesi', 'onay_belgesi'],
    documentTitle: 'Doğrudan Temin Onay Belgesi',
    scope: 'dossier-summary',
    rules: [
      {
        kind: 'derived',
        sourceTable: 'DATA_TeminKalem',
        sourceFields: COST_TRIGGER_FIELDS,
        triggerChangeKinds: ['update', 'delete', 'create'],
        calculationChain: ['bid-total', 'estimated-cost'],
        derivedTarget: {
          table: 'DATA_TeminDosyasi',
          column: 'yaklasik_maliyet',
          aliases: ['odenek_tutari'],
          label: 'Yaklaşık Maliyet (DATA_TeminDosyasi.yaklasik_maliyet)',
        },
        scope: 'dossier-summary',
        severity: 'invalid',
        recalc: ['bid-total', 'estimated-cost'],
        reasonTemplate:
          "{fields} değişikliği '{chain}' üzerinden Onay Belgesi yaklaşık maliyetini etkiler.",
        verification: {
          status: 'verified',
          evidence: ['DogrudanTeminOnayBelgesi.template.tsx:174-227'],
        },
      },
    ],
  },
  {
    templateKey: 'dogrudan-temin-sonuc-onay-belgesi',
    aliases: ['dogrudan_temin_sonuc_onay_belgesi'],
    documentTitle: 'Piyasa Fiyat Araştırması Sonuç Onay Belgesi',
    scope: 'dossier-summary',
    rules: [
      {
        kind: 'derived',
        sourceTable: 'DATA_TeminKalem',
        sourceFields: COST_TRIGGER_FIELDS,
        triggerChangeKinds: ['update', 'delete', 'create'],
        calculationChain: ['bid-total', 'estimated-cost'],
        derivedTarget: {
          table: 'DATA_TeminDosyasi',
          column: 'yaklasik_maliyet',
          label: 'Yaklaşık Maliyet (DATA_TeminDosyasi.yaklasik_maliyet)',
        },
        scope: 'dossier-summary',
        severity: 'invalid',
        recalc: ['bid-total', 'estimated-cost'],
        reasonTemplate:
          "{fields} değişikliği '{chain}' üzerinden Sonuç Onay Belgesi tutarlarını geçersiz kılar.",
        verification: {
          status: 'verified',
          evidence: ['dogrudan-temin-sonuc-onay-belgesi/data.mapping.ts'],
        },
      },
    ],
  },
  {
    templateKey: 'dogrudan-temin-sozlesmesi',
    aliases: ['dogrudan_temin_sozlesmesi'],
    documentTitle: 'Doğrudan Temin Tip Sözleşmesi',
    scope: 'dossier-summary',
    rules: [
      {
        kind: 'derived',
        sourceTable: 'DATA_TeminKalem',
        sourceFields: COST_TRIGGER_FIELDS,
        triggerChangeKinds: ['update', 'delete', 'create'],
        calculationChain: ['bid-total', 'estimated-cost'],
        derivedTarget: {
          table: 'DATA_TeminDosyasi',
          column: 'yaklasik_maliyet',
          label: 'Yaklaşık Maliyet (DATA_TeminDosyasi.yaklasik_maliyet)',
        },
        scope: 'dossier-summary',
        severity: 'invalid',
        recalc: ['bid-total', 'estimated-cost'],
        reasonTemplate:
          "{fields} değişikliği '{chain}' üzerinden Sözleşme genel toplamını etkiler.",
        verification: {
          status: 'contract-gap',
          evidence: ['dogrudan-temin-sozlesmesi/data.mapping.ts:22-26'],
          note: 'TSX bileşeni ayrıca kalem listesi bekler fakat mapping içinde DATA_TeminKalem tanımlı değildir (Aşama 1.5 Madde 20).',
        },
      },
    ],
  },
  {
    templateKey: 'harcama-pusulasi',
    aliases: ['harcama_pusulasi'],
    documentTitle: 'Harcama Pusulası',
    scope: 'dossier-summary',
    rules: [
      {
        kind: 'derived',
        sourceTable: 'DATA_TeminKalem',
        sourceFields: COST_TRIGGER_FIELDS,
        triggerChangeKinds: ['update', 'delete', 'create'],
        calculationChain: ['bid-total', 'estimated-cost'],
        derivedTarget: {
          table: 'DATA_TeminDosyasi',
          column: 'yaklasik_maliyet',
          aliases: ['odenek_tutari'],
          label: 'Yaklaşık Maliyet (DATA_TeminDosyasi.yaklasik_maliyet)',
        },
        scope: 'dossier-summary',
        severity: 'invalid',
        recalc: ['bid-total', 'estimated-cost'],
        reasonTemplate:
          "{fields} değişikliği '{chain}' üzerinden Harcama Pusulası tutarını etkiler.",
        verification: {
          status: 'contract-gap',
          evidence: ['harcama-pusulasi/data.mapping.ts', 'resolveSingleColumn.ts:81-82'],
          note: 'TSX bileşeni kalem dizisi bekler fakat mapping içinde DATA_TeminKalem tanımlı değildir (Aşama 1.5 Madde 28).',
        },
      },
    ],
  },
  {
    templateKey: 'dogrudan-temin-dosyasi',
    aliases: ['dogrudan_temin_dosyasi', 'ihale-kapagi'],
    documentTitle: 'Doğrudan Temin Dosyası (Dosya Kapağı)',
    scope: 'dossier-summary',
    rules: [
      {
        kind: 'derived',
        sourceTable: 'DATA_TeminKalem',
        sourceFields: COST_TRIGGER_FIELDS,
        triggerChangeKinds: ['update', 'delete', 'create'],
        calculationChain: ['bid-total', 'estimated-cost'],
        derivedTarget: {
          table: 'DATA_TeminDosyasi',
          column: 'yaklasik_maliyet',
          label: 'Yaklaşık Maliyet (DATA_TeminDosyasi.yaklasik_maliyet)',
        },
        scope: 'dossier-summary',
        severity: 'check',
        recalc: ['bid-total', 'estimated-cost'],
        reasonTemplate:
          "{fields} değişikliği Dosya Kapağı üzerindeki yaklaşık maliyet bilgisini etkiler.",
        verification: {
          status: 'schema-gap',
          evidence: ['dogrudan-temin-dosyasi/data.mapping.ts'],
          note: 'sozlesme_bedeli sütunu şemada mevcut değildir (Aşama 1.5 Madde 30).',
        },
      },
    ],
  },
  {
    templateKey: 'odeme-yazisi',
    aliases: ['odeme_yazisi'],
    documentTitle: 'Ödeme Gönderme Müzekkeresi',
    scope: 'dossier-summary',
    rules: [
      {
        kind: 'derived',
        sourceTable: 'DATA_TeminKalem',
        sourceFields: COST_TRIGGER_FIELDS,
        triggerChangeKinds: ['update', 'delete', 'create'],
        calculationChain: ['bid-total', 'estimated-cost'],
        derivedTarget: {
          table: 'DATA_TeminDosyasi',
          column: 'yaklasik_maliyet',
          label: 'Yaklaşık Maliyet (DATA_TeminDosyasi.yaklasik_maliyet)',
        },
        scope: 'dossier-summary',
        severity: 'invalid',
        recalc: ['bid-total', 'estimated-cost'],
        reasonTemplate:
          "{fields} değişikliği Ödeme Müzekkeresi tutar dayanağını etkiler.",
        verification: {
          status: 'verified',
          evidence: ['odeme-yazisi/data.mapping.ts'],
        },
      },
    ],
  },

  // 3. KİK Yapım Kabul Tutanakları (Stage 1.5 Madde 24-27: schema-gap on sozlesme_bedeli)
  ...[
    ['kik048-yapim-gecici-kabul-teklif', 'Yapım İşleri Geçici Kabul Teklif Belgesi'],
    ['kik049-yapim-gecici-kabul-tutanagi', 'Yapım İşleri Geçici Kabul Tutanağı'],
    ['kik050-yapim-kesin-kabul-teklif', 'Yapım İşleri Kesin Kabul Teklif Belgesi'],
    ['kik051-yapim-kesin-kabul-tutanagi', 'Yapım İşleri Kesin Kabul Tutanağı'],
  ].map(
    ([key, title]): TemplateRegistration => ({
      templateKey: key!,
      documentTitle: title!,
      scope: 'dossier-summary',
      rules: [
        {
          kind: 'derived',
          sourceTable: 'DATA_TeminKalem',
          sourceFields: COST_TRIGGER_FIELDS,
          triggerChangeKinds: ['update', 'delete', 'create'],
          calculationChain: ['bid-total', 'estimated-cost'],
          derivedTarget: {
            table: 'DATA_TeminDosyasi',
            column: 'yaklasik_maliyet',
            label: 'Yaklaşık Maliyet (DATA_TeminDosyasi.yaklasik_maliyet)',
          },
          scope: 'dossier-summary',
          severity: 'check',
          recalc: ['bid-total', 'estimated-cost'],
          reasonTemplate:
            "{fields} değişikliği yapım kabul belgesindeki sözleşme/maliyet tutarını etkileyebilir.",
          verification: {
            status: 'schema-gap',
            evidence: [`${key}/data.mapping.ts`],
            note: 'DATA_TeminDosyasi.sozlesme_bedeli şema boşluğu içerir (Aşama 1.5 Madde 24-27).',
          },
        },
      ],
    })
  ),

  // 4. Verified item-independent templates (Stage 1.5 Madde 6 — zero false positives!)
  ...[
    ['butce-sorgusu', 'Bütçe Ödenek Kontrol ve Bloke Belgesi', ['butce_sorgusu']],
    [
      'komisyon-gorevlendirme-onayi',
      'Komisyon Görevlendirme Onayı',
      ['komisyon_gorevlendirme_onayi'],
    ],
    [
      'komisyon-gorevlendirme-onayi-eki',
      'Görevlendirilen Komisyon ve Personel Listesi Eki',
      ['komisyon_gorevlendirme_onayi_eki'],
    ],
    [
      'piyasa-fiyat-arastirma-gorevlendirmesi',
      'Piyasa Fiyat Araştırma Görevlendirmesi',
      ['piyasa_fiyat_arastirma_gorevlendirmesi', 'piyasa-arastirma-gorevlendirmesi'],
    ],
    [
      'muayene-kabul-komisyonu',
      'Muayene ve Kabul Komisyonu Görevlendirmesi',
      ['muayene_kabul_komisyonu', 'muayene_kabul'],
    ],
    ['kapak-ici-indeks-sablonu', 'Kapak İçi İndeks Şablonu', []],
    ['klasor-sirtligi-3cm', 'Klasör Sırtlığı (3 cm)', []],
    ['klasor-sirtligi-5cm', 'Klasör Sırtlığı (5 cm)', []],
    ['klasor-sirtligi-7-5cm', 'Klasör Sırtlığı (7.5 cm)', []],
  ].map(
    ([key, title, aliases]): TemplateRegistration => ({
      templateKey: key as string,
      aliases: aliases as readonly string[],
      documentTitle: title as string,
      scope: 'dossier-summary',
      independent: true,
      rules: [],
    })
  ),
];

export function createTemin360DefaultRegistrySnapshot(): DependencyRegistrySnapshot {
  return {
    calculations: TEMIN360_DEFAULT_CALCULATIONS,
    templates: TEMIN360_DEFAULT_TEMPLATES,
  };
}

export function createTemin360DefaultRegistry(): DependencyRegistry {
  return new InMemoryDependencyRegistry(createTemin360DefaultRegistrySnapshot());
}
