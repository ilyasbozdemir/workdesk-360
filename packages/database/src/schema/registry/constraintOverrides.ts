import type { LogicalConstraint } from '../types';

/**
 * Otomatik parser tarafından çözülemeyen veya özel davranış gerektiren
 * kısıtlar için açık override defteri.
 */
export const CONSTRAINT_OVERRIDE_REGISTRY: Record<string, LogicalConstraint[]> = {
  TANIM_Firma: [
    {
      type: 'CHECK',
      name: 'chk_TANIM_Firma_tc_kimlik_no',
      rawDefinition:
        "CHECK(tc_kimlik_no IS NULL OR tc_kimlik_no LIKE 'enc:v1:%' OR length(tc_kimlik_no) = 11)",
      rawEngineOverride: {
        sqlite:
          "CHECK(tc_kimlik_no IS NULL OR tc_kimlik_no LIKE 'enc:v1:%' OR length(tc_kimlik_no) = 11)",
        postgres:
          "CHECK(tc_kimlik_no IS NULL OR tc_kimlik_no LIKE 'enc:v1:%' OR length(tc_kimlik_no) = 11)",
        duckdb:
          "CHECK(tc_kimlik_no IS NULL OR tc_kimlik_no LIKE 'enc:v1:%' OR length(tc_kimlik_no) = 11)",
      },
    },
    {
      type: 'CHECK',
      name: 'chk_TANIM_Firma_vergi_no',
      rawDefinition:
        "CHECK(vergi_no IS NULL OR vergi_no LIKE 'enc:v1:%' OR length(vergi_no) IN (10, 11))",
      rawEngineOverride: {
        sqlite:
          "CHECK(vergi_no IS NULL OR vergi_no LIKE 'enc:v1:%' OR length(vergi_no) IN (10, 11))",
        postgres:
          "CHECK(vergi_no IS NULL OR vergi_no LIKE 'enc:v1:%' OR length(vergi_no) IN (10, 11))",
        duckdb:
          "CHECK(vergi_no IS NULL OR vergi_no LIKE 'enc:v1:%' OR length(vergi_no) IN (10, 11))",
      },
    },
    {
      type: 'CHECK',
      name: 'chk_TANIM_Firma_deneyim_skoru',
      rawDefinition:
        'CHECK(deneyim_skoru IS NULL OR (deneyim_skoru >= 0 AND deneyim_skoru <= 5))',
      predicate: {
        kind: 'or',
        conditions: [
          { kind: 'isNull', column: 'deneyim_skoru' },
          { kind: 'between', column: 'deneyim_skoru', min: 0, max: 5 },
        ],
      },
    },
    {
      type: 'CHECK',
      name: 'chk_TANIM_Firma_kalite_skoru',
      rawDefinition:
        'CHECK(kalite_skoru IS NULL OR (kalite_skoru >= 0 AND kalite_skoru <= 5))',
      predicate: {
        kind: 'or',
        conditions: [
          { kind: 'isNull', column: 'kalite_skoru' },
          { kind: 'between', column: 'kalite_skoru', min: 0, max: 5 },
        ],
      },
    },
    {
      type: 'CHECK',
      name: 'chk_TANIM_Firma_kara_liste',
      rawDefinition: 'CHECK(kara_liste IS NULL OR kara_liste IN (0, 1))',
      predicate: {
        kind: 'or',
        conditions: [
          { kind: 'isNull', column: 'kara_liste' },
          { kind: 'in', column: 'kara_liste', values: [0, 1] },
        ],
      },
    },
    {
      type: 'CHECK',
      name: 'chk_TANIM_Firma_odeme_disiplini',
      rawDefinition: 'CHECK(odeme_disiplini IS NULL OR odeme_disiplini IN (0, 1))',
      predicate: {
        kind: 'or',
        conditions: [
          { kind: 'isNull', column: 'odeme_disiplini' },
          { kind: 'in', column: 'odeme_disiplini', values: [0, 1] },
        ],
      },
    },
  ],
  TANIM_FirmaBankaHesabi: [
    {
      type: 'CHECK',
      name: 'chk_TANIM_FirmaBankaHesabi_iban',
      rawDefinition:
        "CHECK(iban LIKE 'enc:v1:%' OR (length(iban) = 26 AND substr(iban, 1, 2) = 'TR'))",
      rawEngineOverride: {
        sqlite:
          "CHECK(iban LIKE 'enc:v1:%' OR (length(iban) = 26 AND substr(iban, 1, 2) = 'TR'))",
        postgres:
          "CHECK(iban LIKE 'enc:v1:%' OR (length(iban) = 26 AND substr(iban, 1, 2) = 'TR'))",
        duckdb:
          "CHECK(iban LIKE 'enc:v1:%' OR (length(iban) = 26 AND substr(iban, 1, 2) = 'TR'))",
      },
    },
  ],
};
