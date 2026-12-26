export const TANIM_FirmaIletisimNotu = {
  name: 'TANIM_FirmaIletisimNotu',
  description: 'Firmalarla yapılan görüşmeler ve iletişim notları',
  columns: [
    { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true },
    { name: 'firma_id', type: 'INTEGER', notNull: true, description: 'Firma ID (FK → TANIM_Firma)' },
    {
      name: 'temin_dosya_id',
      type: 'INTEGER',
      description: 'İlgili Temin Dosyası ID (FK → DATA_TeminDosyasi)'
    },
    {
      name: 'iletisim_turu',
      type: 'TEXT',
      notNull: true,
      default: "'Telefon'",
      description: 'İletişim Türü (Telefon, E-posta, Toplantı, Ziyaret, Yazışma, Diğer)'
    },
    { name: 'not_metni', type: 'TEXT', notNull: true, description: 'Not İçeriği' },
    { name: 'gorusen_kisi', type: 'TEXT', description: 'Görüşmeyi Yapan Kişi / Personel (Metin)' },
    { name: 'gorusulen_kisi', type: 'TEXT', description: 'Firma Tarafında Görüşülen Kişi' },
    {
      name: 'gorusen_personel_id',
      type: 'INTEGER',
      description: 'Görüşen Kurum Personeli ID (FK → TANIM_Personel)'
    },
    { name: 'iletisim_tarihi', type: 'TEXT', description: 'İletişim Tarihi (YYYY-MM-DD)' },
    { name: 'sonraki_adim', type: 'TEXT', description: 'Sonraki Adım / Takip Notu' },
    { name: 'sonraki_adim_tarihi', type: 'TEXT', description: 'Sonraki Adım Tarihi (YYYY-MM-DD)' },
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
      description: 'Güncellenme Tarihi'
    }
  ],
  constraints: [
    'FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE CASCADE',
    'FOREIGN KEY(temin_dosya_id) REFERENCES DATA_TeminDosyasi(id) ON DELETE SET NULL',
    'FOREIGN KEY(gorusen_personel_id) REFERENCES TANIM_Personel(id) ON DELETE SET NULL',
    "CHECK(iletisim_turu IN ('Telefon', 'E-posta', 'Toplantı', 'Ziyaret', 'Yazışma', 'Diğer'))"
  ],
  initialData: []
}
