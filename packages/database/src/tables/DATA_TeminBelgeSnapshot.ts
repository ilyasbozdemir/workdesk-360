export const DATA_TeminBelgeSnapshot = {
  name: "DATA_TeminBelgeSnapshot",
  description:
    "Her belge örneğine ait bağımsız document_id, kapsam, sürüm ve JSON anlık görüntüsü verilerini tutar",
  columns: [
    {
      name: "id",
      type: "INTEGER",
      primaryKey: true,
      autoIncrement: true,
      description: "Snapshot birincil anahtarı",
    },
    {
      name: "document_id",
      type: "TEXT",
      notNull: true,
      description: "Benzersiz ve değişmez belge örneği UUID kimliği",
    },
    {
      name: "dosya_id",
      type: "INTEGER",
      notNull: true,
      description:
        "Bağlı olduğu TEMİN dosyasının ID referansı (DATA_TeminDosyasi.id)",
    },
    {
      name: "sablon_id",
      type: "INTEGER",
      description: "Şablon ID (TANIM_Sablon referansı)",
    },
    {
      name: "sablon_kodu",
      type: "TEXT",
      notNull: true,
      description:
        "Belge şablonunun benzersiz kodu (Örn: luzum_muzekkeresi, ihtiyac_listesi)",
    },
    {
      name: "scope_type",
      type: "TEXT",
      notNull: true,
      default: "'general'",
      description: "Belge kapsam türü (general | firm | custom)",
    },
    {
      name: "scope_id",
      type: "TEXT",
      default: "NULL",
      description: "Kapsam varlık kimliği (Örn: firma_id)",
    },
    {
      name: "scope_key",
      type: "TEXT",
      notNull: true,
      default: "'default'",
      description:
        "Deterministik kapsam arama anahtarı (Örn: default, firma:45, default#copy:...)",
    },
    {
      name: "title",
      type: "TEXT",
      default: "NULL",
      description: "Opsiyonel kullanıcı belge başlığı / kopya etiketi",
    },
    {
      name: "veri_json",
      type: "TEXT",
      notNull: true,
      description: "Anlık Görüntü JSON verisi",
    },
    {
      name: "version",
      type: "INTEGER",
      notNull: true,
      default: 1,
      description: "Optimistic concurrency sürüm numarası",
    },
    {
      name: "sablon_versiyon",
      type: "INTEGER",
      default: 1,
      description: "Şablon sürümü",
    },
    {
      name: "is_locked",
      type: "INTEGER",
      notNull: true,
      default: 0,
      description: "Kanonik belge kilit durumu (0: açık, 1: kilitli)",
    },
    {
      name: "created_at",
      type: "DATETIME",
      default: "CURRENT_TIMESTAMP",
      description: "Oluşturulma tarihi",
    },
    {
      name: "updated_at",
      type: "DATETIME",
      default: "CURRENT_TIMESTAMP",
      description: "Son güncellenme tarihi",
    },
    {
      name: "created_by",
      type: "INTEGER",
      default: "NULL",
      description: "Oluşturan kullanıcı ID",
    },
    {
      name: "updated_by",
      type: "INTEGER",
      default: "NULL",
      description: "Güncelleyen kullanıcı ID",
    },
    {
      name: "is_active",
      type: "INTEGER",
      default: 1,
      description: "Aktiflik durumu (1: aktif, 0: pasif)",
    },
    {
      name: "is_deleted",
      type: "INTEGER",
      default: 0,
      description: "Soft delete durumu (0: silinmemiş, 1: silinmiş)",
    },
  ],
  constraints: [
    "FOREIGN KEY(dosya_id) REFERENCES DATA_TeminDosyasi(id) ON DELETE CASCADE",
    "UNIQUE(document_id)",
  ],
  initialData: [],
};
