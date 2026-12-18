import type { LogicalIndex } from '../types';

/**
 * WorkDesk 360 ekosistemi için merkezi indeks kataloğu.
 * packages/database/src/index.ts içindeki hardcoded script indekslerini ve
 * ilişkisel sorgulama için gerekli yabancı anahtar indekslerini içerir.
 */
export const INDEX_REGISTRY: Record<string, LogicalIndex[]> = {
  TANIM_TasinirKod: [
    {
      name: 'idx_tasinirkod_tam_kod',
      tableName: 'TANIM_TasinirKod',
      columns: ['tam_kod'],
      origin: 'explicit_script',
    },
    {
      name: 'idx_tasinirkod_hesap',
      tableName: 'TANIM_TasinirKod',
      columns: ['hesap_kodu'],
      origin: 'explicit_script',
    },
  ],
  TANIM_OkasKod: [
    {
      name: 'idx_okaskod_kod',
      tableName: 'TANIM_OkasKod',
      columns: ['kod'],
      origin: 'explicit_script',
    },
  ],
  DATA_TeminKalem: [
    {
      name: 'idx_teminkalem_dosya_id',
      tableName: 'DATA_TeminKalem',
      columns: ['temin_dosya_id'],
      origin: 'foreign_key_helper',
    },
  ],
  TANIM_Firma: [
    {
      name: 'ux_tanim_firma_kodu',
      tableName: 'TANIM_Firma',
      columns: ['firma_kodu'],
      unique: true,
      filterPredicate: { kind: 'notNull', column: 'firma_kodu' },
      origin: 'table_definition',
    },
    {
      name: 'ux_tanim_firma_vergi_no',
      tableName: 'TANIM_Firma',
      columns: ['vergi_no'],
      unique: true,
      filterPredicate: { kind: 'notNull', column: 'vergi_no' },
      origin: 'table_definition',
    },
    {
      name: 'ux_tanim_firma_tc_kimlik_no',
      tableName: 'TANIM_Firma',
      columns: ['tc_kimlik_no'],
      unique: true,
      filterPredicate: { kind: 'notNull', column: 'tc_kimlik_no' },
      origin: 'table_definition',
    },
    {
      name: 'ux_tanim_firma_vergi_no_bidx',
      tableName: 'TANIM_Firma',
      columns: ['vergi_no_bidx'],
      unique: true,
      filterPredicate: { kind: 'notNull', column: 'vergi_no_bidx' },
      origin: 'table_definition',
    },
    {
      name: 'ux_tanim_firma_tc_kimlik_no_bidx',
      tableName: 'TANIM_Firma',
      columns: ['tc_kimlik_no_bidx'],
      unique: true,
      filterPredicate: { kind: 'notNull', column: 'tc_kimlik_no_bidx' },
      origin: 'table_definition',
    },
    {
      name: 'idx_tanim_firma_iban_bidx',
      tableName: 'TANIM_Firma',
      columns: ['iban_bidx'],
      filterPredicate: { kind: 'notNull', column: 'iban_bidx' },
      origin: 'table_definition',
    },
  ],
  TANIM_FirmaKisi: [
    {
      name: 'idx_firma_kisi_firma_aktif',
      tableName: 'TANIM_FirmaKisi',
      columns: ['firma_id', 'aktif_mi'],
      origin: 'foreign_key_helper',
    },
    {
      name: 'ux_firma_kisi_birincil',
      tableName: 'TANIM_FirmaKisi',
      columns: ['firma_id'],
      unique: true,
      filterPredicate: {
        kind: 'and',
        conditions: [
          { kind: 'compare', column: 'birincil_mi', operator: 'eq', value: 1 },
          { kind: 'compare', column: 'aktif_mi', operator: 'eq', value: 1 },
        ],
      },
      origin: 'table_definition',
    },
  ],
  TANIM_FirmaBankaHesabi: [
    {
      name: 'idx_firma_banka_firma_aktif',
      tableName: 'TANIM_FirmaBankaHesabi',
      columns: ['firma_id', 'aktif_mi'],
      origin: 'foreign_key_helper',
    },
    {
      name: 'ux_firma_banka_varsayilan',
      tableName: 'TANIM_FirmaBankaHesabi',
      columns: ['firma_id', 'para_birimi'],
      unique: true,
      filterPredicate: {
        kind: 'and',
        conditions: [
          { kind: 'compare', column: 'varsayilan_mi', operator: 'eq', value: 1 },
          { kind: 'compare', column: 'aktif_mi', operator: 'eq', value: 1 },
        ],
      },
      origin: 'table_definition',
    },
    {
      name: 'ux_firma_banka_iban_bidx',
      tableName: 'TANIM_FirmaBankaHesabi',
      columns: ['firma_id', 'iban_bidx'],
      unique: true,
      filterPredicate: { kind: 'notNull', column: 'iban_bidx' },
      origin: 'table_definition',
    },
  ],
  TANIM_FirmaIletisimNotu: [
    {
      name: 'idx_firma_not_firma_tarih',
      tableName: 'TANIM_FirmaIletisimNotu',
      columns: ['firma_id', 'iletisim_tarihi'],
      origin: 'foreign_key_helper',
    },
  ],
  DATA_TeminFirma: [
    {
      name: 'idx_teminfirma_dosya_id',
      tableName: 'DATA_TeminFirma',
      columns: ['temin_dosya_id'],
      origin: 'foreign_key_helper',
    },
    {
      name: 'idx_teminfirma_firma_id',
      tableName: 'DATA_TeminFirma',
      columns: ['firma_id'],
      origin: 'foreign_key_helper',
    },
    {
      name: 'idx_teminfirma_teklif_durumu',
      tableName: 'DATA_TeminFirma',
      columns: ['teklif_durumu'],
      origin: 'table_definition',
    },
    {
      name: 'ux_teminfirma_tek_kazanan',
      tableName: 'DATA_TeminFirma',
      columns: ['temin_dosya_id'],
      unique: true,
      filterPredicate: {
        kind: 'and',
        conditions: [
          { kind: 'compare', column: 'teklif_durumu', operator: 'eq', value: 'Kazandı' },
          { kind: 'compare', column: 'aktif_mi', operator: 'eq', value: 1 },
        ],
      },
      origin: 'table_definition',
    },
  ],
  DATA_TeminKalemTeklif: [
    {
      name: 'idx_teminteklif_dosya_kalem',
      tableName: 'DATA_TeminKalemTeklif',
      columns: ['temin_dosya_id', 'temin_kalem_id'],
      origin: 'foreign_key_helper',
    },
    {
      // Aynı dosya + kalem + firma için tek teklif satırı garanti eder.
      // upsertKalemBidPrice bu indeks üzerinden atomik UPSERT yapar.
      name: 'idx_teminteklif_dosya_kalem_firma_unique',
      tableName: 'DATA_TeminKalemTeklif',
      columns: ['temin_dosya_id', 'temin_kalem_id', 'temin_firma_id'],
      unique: true,
      origin: 'table_definition',
    },
  ],
  DATA_TeminBelge: [
    {
      name: 'idx_teminbelge_dosya_id',
      tableName: 'DATA_TeminBelge',
      columns: ['temin_dosya_id'],
      origin: 'foreign_key_helper',
    },
  ],
  DATA_TeminBelgeSnapshot: [
    {
      name: 'idx_snapshot_dosya_sablon',
      tableName: 'DATA_TeminBelgeSnapshot',
      columns: ['dosya_id', 'sablon_kodu'],
      origin: 'foreign_key_helper',
    },
  ],
};
