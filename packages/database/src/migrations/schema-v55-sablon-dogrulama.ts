/**
 * @module v55SablonDogrulama
 * @description Schema v55 migration:
 *  - Belge şablonlarının doğruluk testi (tik/durum) ve yorumlarını saklamak için
 *    DATA_SablonDogrulama tablosunu oluşturur.
 */
export function ensureSablonDogrulamaSchemaObjects(db: any): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS DATA_SablonDogrulama (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sablon_kodu TEXT NOT NULL UNIQUE,
      sablon_adi TEXT DEFAULT '',
      onaylandi_mi INTEGER NOT NULL DEFAULT 0,
      durum TEXT NOT NULL DEFAULT 'bekliyor',
      yorum TEXT DEFAULT '',
      dosya_id INTEGER DEFAULT NULL,
      kontrol_eden TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_sablon_dogrulama_kod
    ON DATA_SablonDogrulama(sablon_kodu);
  `);
}

export function runV55SablonDogrulamaMigration(db: any, fileLabel?: string): void {
  ensureSablonDogrulamaSchemaObjects(db);
  if (fileLabel) {
    console.log(`[migration:v55] DATA_SablonDogrulama hazırlandı: ${fileLabel}`);
  }
}
