export const DATA_TeminBelgeRevizyon = {
  name: "DATA_TeminBelgeRevizyon",
  description:
    "Belge örneklerinin (document_id) anlamlı kaydetme, kilit açma, sıfırlama ve silme geçmişini saklar",
  columns: [
    {
      name: "id",
      type: "INTEGER",
      primaryKey: true,
      autoIncrement: true,
      description: "Revizyon birincil anahtarı",
    },
    {
      name: "document_id",
      type: "TEXT",
      notNull: true,
      description: "İlgili belge örneğinin benzersiz UUID kimliği",
    },
    {
      name: "dosya_id",
      type: "INTEGER",
      notNull: true,
      description: "Bağlı olduğu TEMİN dosyası ID (DATA_TeminDosyasi.id)",
    },
    {
      name: "sablon_kodu",
      type: "TEXT",
      notNull: true,
      description: "Şablon kodu",
    },
    {
      name: "version",
      type: "INTEGER",
      notNull: true,
      default: 1,
      description: "Revizyon anındaki belge sürümü",
    },
    {
      name: "change_reason",
      type: "TEXT",
      notNull: true,
      description:
        "Değişiklik nedeni (CREATE, MANUAL_SAVE, LOCK, PRE_UNLOCK, USER_RESET, PRE_DELETE, REFRESH_SOURCE)",
    },
    {
      name: "veri_json",
      type: "TEXT",
      notNull: true,
      description: "Belge anlık görüntü JSON verisi",
    },
    {
      name: "created_by",
      type: "INTEGER",
      default: "NULL",
      description: "İşlemi yapan kullanıcı ID",
    },
    {
      name: "created_at",
      type: "DATETIME",
      default: "CURRENT_TIMESTAMP",
      description: "Revizyon zamanı",
    },
  ],
  constraints: [
    "FOREIGN KEY(dosya_id) REFERENCES DATA_TeminDosyasi(id) ON DELETE CASCADE",
  ],
  initialData: [],
};
