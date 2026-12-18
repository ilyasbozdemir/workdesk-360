export const DATA_TeminFirma = {
  name: 'DATA_TeminFirma',
  description: 'Dosyaya davet edilen veya teklif veren istekli firmalar',
  columns: [
    {
      name: 'id',
      type: 'INTEGER',
      primaryKey: true,
      autoIncrement: true,
      description: 'Sıra / ID'
    },
    {
      name: 'temin_dosya_id',
      type: 'INTEGER',
      notNull: true,
      description: 'Bağlı Olduğu Dosya ID'
    },
    {
      name: 'firma_id',
      type: 'INTEGER',
      notNull: true,
      description: 'Firma ID (FK → TANIM_Firma)'
    },
    {
      name: 'ilgili_kisi_id',
      type: 'INTEGER',
      description: 'İlgili Kişi ID (FK → TANIM_FirmaKisi)'
    },
    { name: 'unvan', type: 'TEXT', notNull: true, description: 'Firma Unvanı (Teklif anı snapshot)' },
    { name: 'ilgili_kisi', type: 'TEXT', description: 'İlgili Kişi (Snapshot)' },
    { name: 'telefon', type: 'TEXT', description: 'Firma Telefonu (Snapshot)' },
    { name: 'email', type: 'TEXT', description: 'Firma E-Posta Adresi (Snapshot)' },
    {
      name: 'teklif_durumu',
      type: 'TEXT',
      notNull: true,
      default: "'Davet Edildi'",
      description: 'Teklif Durumu (Tek kaynak)'
    },
    {
      name: 'teklif_toplami_kurus',
      type: 'INTEGER',
      description: 'Firmanın Toplam Teklif Tutarı (Kuruş, INTEGER)'
    },
    {
      name: 'para_birimi',
      type: 'TEXT',
      notNull: true,
      default: "'TRY'",
      description: 'Para Birimi'
    },
    {
      name: 'kur',
      type: 'REAL',
      default: 1,
      description: 'Döviz Kuru (TRY için 1)'
    },
    {
      name: 'teklif_toplami_try_kurus',
      type: 'INTEGER',
      description: 'TRY Karşılığı Teklif Tutarı (Kuruş, INTEGER)'
    },
    {
      name: 'kdv_dahil_mi',
      type: 'INTEGER',
      notNull: true,
      default: 0,
      description: 'Teklif KDV Dahil mi? (0/1)'
    },
    {
      name: 'iskonto_orani',
      type: 'REAL',
      default: 0,
      description: 'İskonto Oranı (%)'
    },
    { name: 'davet_tarihi', type: 'TEXT', description: 'Davet Tarihi (ISO YYYY-MM-DD)' },
    { name: 'davet_yontemi', type: 'TEXT', description: 'Davet Yöntemi (E-posta, Telefon, KEP, EKAP, Elden)' },
    { name: 'cevap_tarihi', type: 'TEXT', description: 'Cevap Tarihi (ISO YYYY-MM-DD)' },
    { name: 'teklif_tarihi', type: 'TEXT', description: 'Teklif Tarihi (ISO YYYY-MM-DD)' },
    { name: 'teklif_gecerlilik_tarihi', type: 'TEXT', description: 'Teklif Geçerlilik Tarihi (ISO YYYY-MM-DD)' },
    { name: 'teklif_belgesi_yolu', type: 'TEXT', description: 'Teklif Belgesi Dosya Yolu' },
    { name: 'teslim_suresi', type: 'TEXT', description: 'Teslim Süresi' },
    {
      name: 'teknik_uygunluk',
      type: 'TEXT',
      notNull: true,
      default: "'Değerlendirilmedi'",
      description: 'Teknik Uygunluk (Uygun | Uygun Değil | Değerlendirilmedi)'
    },
    { name: 'teknik_uygunluk_notu', type: 'TEXT', description: 'Teknik Uygunluk Değerlendirme Notu' },
    { name: 'siralama', type: 'INTEGER', description: 'Fiyat Karşılaştırma Sıralaması (TRY bazlı)' },
    { name: 'kazanma_nedeni', type: 'TEXT', description: 'Kazanma / Tercih Nedeni' },
    { name: 'red_nedeni', type: 'TEXT', description: 'Elenme / Red Nedeni' },
    { name: 'notlar', type: 'TEXT', description: 'Genel Notlar' },
    {
      name: 'yasaklilik_durumu',
      type: 'TEXT',
      notNull: true,
      default: "'Sorgulanmadı'",
      description: 'Yasaklılık Durumu (Sorgulanmadı | Yasaklı Değil | Yasaklı | Belirsiz)'
    },
    { name: 'yasaklilik_sorgu_tarihi', type: 'TEXT', description: 'Yasaklılık Sorgu Tarihi (ISO YYYY-MM-DD)' },
    {
      name: 'yasaklilik_sorgulayan_id',
      type: 'INTEGER',
      description: 'Yasaklılık Sorgulayan Personel ID (FK → TANIM_Personel)'
    },
    { name: 'yasaklilik_kaynagi', type: 'TEXT', description: 'Yasaklılık Sorgu Kaynağı (EKAP vb.)' },
    { name: 'yasaklilik_belgesi', type: 'TEXT', description: 'Yasaklılık Belgesi Dosya Yolu' },
    {
      name: 'yasaklilik_belge_gecerlilik',
      type: 'TEXT',
      description: 'Yasaklılık Belgesi Geçerlilik Tarihi (ISO YYYY-MM-DD)'
    },
    {
      name: 'aktif_mi',
      type: 'INTEGER',
      notNull: true,
      default: 1,
      description: 'Kayıt Aktif mi? (0/1)'
    },
    {
      name: 'created_at',
      type: 'DATETIME',
      default: 'CURRENT_TIMESTAMP',
      description: 'Oluşturulma Tarihi'
    },
    {
      name: 'updated_at',
      type: 'DATETIME',
      default: 'CURRENT_TIMESTAMP',
      description: 'Güncellenme Tarihi'
    }
  ],
  constraints: [
    'UNIQUE(temin_dosya_id, firma_id)',
    "CHECK(teklif_durumu IN ('Davet Edildi', 'Teklif Bekleniyor', 'Teklif Verdi', 'Teklif Vermedi', 'Davet Reddedildi', 'Kazandı', 'Elendi'))",
    "CHECK(teknik_uygunluk IN ('Uygun', 'Uygun Değil', 'Değerlendirilmedi'))",
    "CHECK(yasaklilik_durumu IN ('Sorgulanmadı', 'Yasaklı Değil', 'Yasaklı', 'Belirsiz'))",
    'CHECK(kdv_dahil_mi IN (0, 1))',
    'CHECK(aktif_mi IN (0, 1))',
    'FOREIGN KEY(temin_dosya_id) REFERENCES DATA_TeminDosyasi(id) ON DELETE CASCADE',
    'FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE RESTRICT',
    'FOREIGN KEY(ilgili_kisi_id) REFERENCES TANIM_FirmaKisi(id) ON DELETE SET NULL',
    'FOREIGN KEY(yasaklilik_sorgulayan_id) REFERENCES TANIM_Personel(id) ON DELETE SET NULL'
  ],
  initialData: []
}
