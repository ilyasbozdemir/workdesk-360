export const TANIM_FirmaKisi = {
  name: 'TANIM_FirmaKisi',
  description: 'Firmalara ait ilgili kişiler ve yetkililer (firma başına N adet)',
  columns: [
    { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
    { name: 'firma_id', type: 'INTEGER', notNull: true, description: 'Firma ID (FK → TANIM_Firma)' },
    { name: 'ad_soyad', type: 'TEXT', notNull: true, description: 'Ad Soyad' },
    { name: 'gorev', type: 'TEXT', description: 'Görev / Unvan' },
    { name: 'departman', type: 'TEXT', description: 'Departman' },
    {
      name: 'kisi_rolu',
      type: 'TEXT',
      notNull: true,
      default: "'Yetkili'",
      description: 'Kişi Rolü (Yetkili, Satış, Teknik, Muhasebe, Satın Alma, Diğer)'
    },
    {
      name: 'imza_yetkilisi_mi',
      type: 'INTEGER',
      notNull: true,
      default: 0,
      description: 'İmza Yetkilisi mi? (0/1)'
    },
    {
      name: 'imza_sirkuleri_bitis_tarihi',
      type: 'TEXT',
      description: 'İmza Sirküleri Bitiş Tarihi (ISO YYYY-MM-DD)'
    },
    {
      name: 'birincil_mi',
      type: 'INTEGER',
      notNull: true,
      default: 0,
      description: 'Birincil İletişim Kişisi mi? (0/1)'
    },
    { name: 'telefon', type: 'TEXT', description: 'Sabit Telefon' },
    { name: 'dahili', type: 'TEXT', description: 'Dahili No' },
    { name: 'cep_telefonu', type: 'TEXT', description: 'Cep Telefonu' },
    { name: 'email', type: 'TEXT', description: 'E-Posta Adresi (AES-256-GCM)' },
    { name: 'email_bidx', type: 'TEXT', description: 'E-Posta HMAC-SHA256 Kör İndeksi' },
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
    "CHECK(kisi_rolu IN ('Yetkili', 'Satış', 'Teknik', 'Muhasebe', 'Satın Alma', 'Diğer'))",
    'CHECK(imza_yetkilisi_mi IN (0, 1))',
    'CHECK(birincil_mi IN (0, 1))',
    'CHECK(aktif_mi IN (0, 1))'
  ],
  initialData: []
}
