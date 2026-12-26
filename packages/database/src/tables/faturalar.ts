export const faturalar = {
  name: 'faturalar',
  description: 'Tedarikçiden alınan e-Fatura, e-Arşiv ve kâğıt faturaları mükerrer kontrolü ile saklar',
  columns: [
    { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true, description: 'Fatura birincil anahtarı' },
    { name: 'temin_dosya_id', type: 'INTEGER', description: 'İlişkili doğrudan temin dosyası ID (DATA_TeminDosyasi.id)' },
    { name: 'firma_id', type: 'INTEGER', description: 'İlişkili tedarikçi firma ID (TANIM_Firma.id)' },
    { name: 'tedarikci_vkn', type: 'TEXT', notNull: true, description: 'Tedarikçi VKN veya TCKN (AES-256-GCM)' },
    {
      name: 'tedarikci_vkn_bidx',
      type: 'TEXT',
      description: 'Tedarikçi VKN/TCKN HMAC-SHA256 Kör İndeksi'
    },
    { name: 'tedarikci_unvan', type: 'TEXT', description: 'Tedarikçi unvanı' },
    { name: 'fatura_turu', type: 'TEXT', notNull: true, default: "'E_FATURA'", description: 'Fatura türü: E_FATURA, E_ARSIV, KAGIT' },
    { name: 'seri_kodu', type: 'TEXT', description: 'Fatura seri kodu (örn. ACA)' },
    { name: 'fatura_yili', type: 'INTEGER', notNull: true, description: 'Fatura tarihinden türetilen takvim yılı' },
    { name: 'sira_no', type: 'TEXT', description: 'Metin olarak sıra numarası (baştaki sıfırlar korunur)' },
    { name: 'fatura_no_orijinal', type: 'TEXT', notNull: true, description: 'Kullanıcının girdiği orijinal fatura numarası' },
    { name: 'fatura_no_normalize', type: 'TEXT', notNull: true, description: 'Mükerrer kontrolü için normalize edilmiş fatura numarası' },
    { name: 'fatura_tarihi', type: 'TEXT', notNull: true, description: 'Fatura tarihi (YYYY-MM-DD)' },
    { name: 'ara_toplam', type: 'TEXT', notNull: true, default: "'0.00'", description: 'KDV hariç ara toplam (TEXT decimal string)' },
    { name: 'kdv_toplam', type: 'TEXT', notNull: true, default: "'0.00'", description: 'KDV toplamı (TEXT decimal string)' },
    { name: 'genel_toplam', type: 'TEXT', notNull: true, default: "'0.00'", description: 'Genel toplam (TEXT decimal string)' },
    { name: 'kdv_durumu', type: 'TEXT', notNull: true, default: "'HARIC'", description: 'Girilen tutarın KDV durumu: HARIC veya DAHIL' },
    { name: 'kdv_orani', type: 'REAL', notNull: true, default: 20, description: 'Uygulanan KDV oranı (%)' },
    { name: 'aciklama', type: 'TEXT', description: 'Fatura açıklaması' },
    { name: 'durum', type: 'TEXT', notNull: true, default: "'AKTIF'", description: 'Kayıt durumu: AKTIF veya IPTAL' },
    { name: 'iptal_nedeni', type: 'TEXT', description: 'İptal nedeni' },
    { name: 'iptal_tarihi', type: 'TEXT', description: 'İptal tarihi' },
    { name: 'created_at', type: 'DATETIME', default: 'CURRENT_TIMESTAMP', description: 'Oluşturulma tarihi' },
    { name: 'updated_at', type: 'DATETIME', default: 'CURRENT_TIMESTAMP', description: 'Son güncellenme tarihi' }
  ],
  constraints: [
    'FOREIGN KEY(temin_dosya_id) REFERENCES DATA_TeminDosyasi(id) ON DELETE SET NULL',
    'FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE SET NULL'
  ],
  indexes: [
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_faturalar_active_unique ON faturalar(tedarikci_vkn, fatura_yili, fatura_no_normalize) WHERE durum = 'AKTIF' AND tedarikci_vkn NOT LIKE 'enc:v1:%'",
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_faturalar_active_bidx_unique ON faturalar(tedarikci_vkn_bidx, fatura_yili, fatura_no_normalize) WHERE durum = 'AKTIF' AND tedarikci_vkn_bidx IS NOT NULL",
    "CREATE INDEX IF NOT EXISTS idx_faturalar_similar_lookup ON faturalar(tedarikci_vkn, fatura_tarihi, genel_toplam) WHERE durum = 'AKTIF'",
    "CREATE INDEX IF NOT EXISTS idx_faturalar_similar_bidx_lookup ON faturalar(tedarikci_vkn_bidx, fatura_tarihi, genel_toplam) WHERE durum = 'AKTIF' AND tedarikci_vkn_bidx IS NOT NULL"
  ],
  initialData: []
}
