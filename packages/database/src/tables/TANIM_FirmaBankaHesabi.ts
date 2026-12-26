export const TANIM_FirmaBankaHesabi = {
  name: 'TANIM_FirmaBankaHesabi',
  description: 'Firmalara ait banka hesapları ve IBAN bilgileri (firma başına N adet)',
  columns: [
    { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
    { name: 'firma_id', type: 'INTEGER', notNull: true, description: 'Firma ID (FK → TANIM_Firma)' },
    { name: 'banka_adi', type: 'TEXT', notNull: true, description: 'Banka Adı' },
    { name: 'sube_kodu_adi', type: 'TEXT', description: 'Şube Kodu / Adı' },
    { name: 'hesap_no', type: 'TEXT', description: 'Hesap Numarası' },
    { name: 'iban', type: 'TEXT', notNull: true, description: 'IBAN (TR + 24 hane / AES-256-GCM)' },
    { name: 'iban_bidx', type: 'TEXT', description: 'IBAN HMAC-SHA256 Kör İndeksi' },
    {
      name: 'para_birimi',
      type: 'TEXT',
      notNull: true,
      default: "'TRY'",
      description: 'Para Birimi (TRY, USD, EUR vb.)'
    },
    { name: 'hesap_sahibi', type: 'TEXT', description: 'Hesap Sahibi' },
    {
      name: 'varsayilan_mi',
      type: 'INTEGER',
      notNull: true,
      default: 0,
      description: 'Para Birimi İçin Varsayılan Hesap mı? (0/1)'
    },
    { name: 'notlar', type: 'TEXT', description: 'Notlar' },
    {
      name: 'aktif_mi',
      type: 'INTEGER',
      notNull: true,
      default: 1,
      description: 'Aktif mi? (0/1)'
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
    'FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE CASCADE',
    'UNIQUE(firma_id, iban)',
    "CHECK(iban LIKE 'enc:v1:%' OR (length(iban) = 26 AND substr(iban, 1, 2) = 'TR'))",
    'CHECK(varsayilan_mi IN (0, 1))',
    'CHECK(aktif_mi IN (0, 1))'
  ],
  initialData: []
}
