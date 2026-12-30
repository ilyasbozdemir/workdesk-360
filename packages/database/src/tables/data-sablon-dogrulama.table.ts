export const DATA_SablonDogrulama = {
  name: "DATA_SablonDogrulama",
  description:
    "Belge şablonlarının önizleme doğruluk test sonuçlarını (tik/durum) ve test yorumlarını saklar",
  columns: [
    {
      name: "id",
      type: "INTEGER",
      primaryKey: true,
      autoIncrement: true,
      description: "Birincil anahtar",
    },
    {
      name: "sablon_kodu",
      type: "TEXT",
      notNull: true,
      unique: true,
      description:
        "Şablon benzersiz anahtarı (Örn: sozlesmeye-davet, dogrudan-temin-sozlesmesi, dogrudan-temin-sozlesmesi:uzun)",
    },
    {
      name: "sablon_adi",
      type: "TEXT",
      default: "''",
      description: "Şablonun görünen adı",
    },
    {
      name: "onaylandi_mi",
      type: "INTEGER",
      notNull: true,
      default: 0,
      description: "Testten geçme durumu (1: geçti/tikli, 0: geçmedi/bekliyor)",
    },
    {
      name: "durum",
      type: "TEXT",
      notNull: true,
      default: "'bekliyor'",
      description: "Test durumu (bekliyor | gecti | kaldi)",
    },
    {
      name: "yorum",
      type: "TEXT",
      default: "''",
      description: "Test ve doğrulama notu / yorumu",
    },
    {
      name: "dosya_id",
      type: "INTEGER",
      default: "NULL",
      description: "İsteğe bağlı son test edilen dosya ID",
    },
    {
      name: "kontrol_eden",
      type: "TEXT",
      default: "''",
      description: "Kontrol eden kullanıcı adı",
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
  ],
  constraints: ["UNIQUE(sablon_kodu)"],
  initialData: [],
};
