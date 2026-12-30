export const TANIM_Firma = {
  name: 'TANIM_Firma',
  description: 'Kayıtlı firmalar ve tedarikçiler havuzu',
  columns: [
    { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
    { name: 'eski_id', type: 'TEXT', description: 'Eski ID' },
    { name: 'firma_kodu', type: 'TEXT', description: 'Firma Kodu' },
    {
      name: 'firma_tipi',
      type: 'TEXT',
      notNull: true,
      default: "'TUZEL'",
      description: 'Firma Tipi (GERCEK | TUZEL)'
    },
    { name: 'unvan', type: 'TEXT', notNull: true, description: 'Unvan' },
    {
      name: 'ilgili_adi',
      type: 'TEXT',
      description: 'Eskimiş: İlgili Adı (TANIM_FirmaKisi tablosuna taşındı)'
    },
    { name: 'uyrugu', type: 'TEXT', description: 'Uyrugu' },
    { name: 'istigal_konusu', type: 'TEXT', description: 'Istigal Konusu' },
    { name: 'sirket_turu', type: 'TEXT', description: 'Şirket Türü (Ltd., A.Ş., Şahıs vb.)' },
    { name: 'mersis_no', type: 'TEXT', description: 'MERSİS Numarası' },
    { name: 'ticaret_sicil_no', type: 'TEXT', description: 'Ticaret Sicil Numarası' },
    { name: 'oda_sicil_no', type: 'TEXT', description: 'Oda Sicil Numarası' },
    { name: 'kep_adresi', type: 'TEXT', description: 'KEP Adresi' },
    { name: 'imza_yetkilisi', type: 'TEXT', description: 'İmza Yetkilisi' },
    {
      name: 'imza_sirkuleri_bitis_tarihi',
      type: 'TEXT',
      description: 'İmza Sirküleri Bitiş Tarihi (ISO YYYY-MM-DD)'
    },
    { name: 'adres', type: 'TEXT', description: 'Adres' },
    { name: 'ilce', type: 'TEXT', description: 'Ilce' },
    { name: 'posta_kodu', type: 'TEXT', description: 'Posta Kodu' },
    { name: 'il', type: 'TEXT', description: 'Il' },
    { name: 'telefon', type: 'TEXT', description: 'Telefon' },
    { name: 'faks', type: 'TEXT', description: 'Faks' },
    { name: 'email', type: 'TEXT', description: 'Email' },
    { name: 'web_adresi', type: 'TEXT', description: 'Web Adresi' },
    {
      name: 'banka_adi',
      type: 'TEXT',
      description: 'Eskimiş: Banka Adı (TANIM_FirmaBankaHesabi tablosuna taşındı)'
    },
    {
      name: 'sube_kodu_adi',
      type: 'TEXT',
      description: 'Eskimiş: Şube Kodu/Adı (TANIM_FirmaBankaHesabi tablosuna taşındı)'
    },
    {
      name: 'hesap_no',
      type: 'TEXT',
      description: 'Eskimiş: Hesap No (TANIM_FirmaBankaHesabi tablosuna taşındı)'
    },
    {
      name: 'iban',
      type: 'TEXT',
      description: 'Eskimiş (geçiş dönemi): IBAN (TANIM_FirmaBankaHesabi tablosuna taşındı)'
    },
    {
      name: 'e_fatura_mukellefi_mi',
      type: 'INTEGER',
      notNull: true,
      default: 0,
      description: 'E-Fatura Mükellefi mi? (0: Hayır, 1: Evet)'
    },
    { name: 'tc_kimlik_no', type: 'TEXT', description: 'T.C. Kimlik Numarası (11 hane / AES-256-GCM)' },
    {
      name: 'tc_kimlik_no_bidx',
      type: 'TEXT',
      description: 'T.C. Kimlik No HMAC-SHA256 Kör İndeksi'
    },
    { name: 'dogum_tarihi', type: 'TEXT', description: 'Doğum Tarihi (ISO YYYY-MM-DD / AES-256-GCM)' },
    { name: 'vergi_dairesi', type: 'TEXT', description: 'Vergi Dairesi' },
    { name: 'vergi_no', type: 'TEXT', description: 'Vergi Numarası (10/11 hane / AES-256-GCM)' },
    { name: 'vergi_no_bidx', type: 'TEXT', description: 'Vergi No HMAC-SHA256 Kör İndeksi' },
    { name: 'iban_bidx', type: 'TEXT', description: 'IBAN HMAC-SHA256 Kör İndeksi' },
    { name: 'aktif_mi', type: 'INTEGER', notNull: true, default: 1, description: 'Aktif mi?' },
    // --- CRM Alanları ---
    { name: 'deneyim_skoru', type: 'INTEGER', default: 0, description: 'Geçmiş Deneyim Skoru (0-5)' },
    { name: 'kalite_skoru', type: 'INTEGER', default: 0, description: 'Ürün/Hizmet Kalite Skoru (0-5)' },
    { name: 'odeme_disiplini', type: 'INTEGER', default: 1, description: 'Ödeme Disiplini (1: Zamanında, 0: Geciktiriyor)' },
    { name: 'kara_liste', type: 'INTEGER', default: 0, description: 'Kara Listede mi? (0: Hayır, 1: Evet)' },
    { name: 'kara_liste_neden', type: 'TEXT', description: 'Kara Liste Nedeni' },
    { name: 'son_iletisim_tarihi', type: 'TEXT', description: 'Son İletişim Tarihi (ISO)' },
    { name: 'sorumlu_personel_id', type: 'INTEGER', description: 'Sorumlu Personel ID (FK → TANIM_Personel)' },
    {
      name: 'created_at',
      type: 'DATETIME',
      default: 'CURRENT_TIMESTAMP',
      description: 'Created At'
    },
    {
      name: 'updated_at',
      type: 'DATETIME',
      default: 'CURRENT_TIMESTAMP',
      description: 'Son Güncelleme'
    }
  ],
  constraints: [
    "CHECK(firma_tipi IN ('GERCEK', 'TUZEL'))",
    "CHECK(tc_kimlik_no IS NULL OR tc_kimlik_no LIKE 'enc:v1:%' OR length(tc_kimlik_no) = 11)",
    "CHECK(vergi_no IS NULL OR vergi_no LIKE 'enc:v1:%' OR length(vergi_no) IN (10, 11))",
    'CHECK(deneyim_skoru IS NULL OR (deneyim_skoru >= 0 AND deneyim_skoru <= 5))',
    'CHECK(kalite_skoru IS NULL OR (kalite_skoru >= 0 AND kalite_skoru <= 5))',
    'CHECK(aktif_mi IN (0, 1))',
    'CHECK(kara_liste IS NULL OR kara_liste IN (0, 1))',
    'CHECK(odeme_disiplini IS NULL OR odeme_disiplini IN (0, 1))',
    'CHECK(e_fatura_mukellefi_mi IN (0, 1))',
    'FOREIGN KEY(sorumlu_personel_id) REFERENCES TANIM_Personel(id) ON DELETE SET NULL'
  ],
  initialData: []
}
