import { ipcMain } from 'electron'

export interface SablonDogrulamaRecord {
  id?: number
  sablon_kodu: string
  sablon_adi: string
  onaylandi_mi: number
  durum: 'bekliyor' | 'gecti' | 'kaldi'
  yorum: string
  dosya_id: number | null
  kontrol_eden: string
  created_at?: string
  updated_at?: string
}

export interface SaveSablonDogrulamaInput {
  sablonKodu: string
  sablonAdi?: string
  onaylandiMi?: boolean
  durum?: 'bekliyor' | 'gecti' | 'kaldi'
  yorum?: string
  dosyaId?: number | null
  kontrolEden?: string
}

function ensureTable(db: any): void {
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
  `)
}

export function registerSablonDogrulamaHandlers(getDb: () => any): void {
  ipcMain.handle('sablon-dogrulama:get', (_event, sablonKodu: string) => {
    try {
      const db = getDb()
      if (!db || !sablonKodu) return { success: true, data: null }
      ensureTable(db)
      const row = db
        .prepare('SELECT * FROM DATA_SablonDogrulama WHERE sablon_kodu = ?')
        .get(String(sablonKodu).trim())
      return { success: true, data: row || null }
    } catch (err: any) {
      return { success: false, error: err?.message || 'Kayıt okunamadı' }
    }
  })

  ipcMain.handle('sablon-dogrulama:list', () => {
    try {
      const db = getDb()
      if (!db) return { success: true, data: [] }
      ensureTable(db)
      const rows = db
        .prepare('SELECT * FROM DATA_SablonDogrulama ORDER BY updated_at DESC')
        .all()
      return { success: true, data: rows || [] }
    } catch (err: any) {
      return { success: false, error: err?.message || 'Kayıtlar okunamadı' }
    }
  })

  ipcMain.handle(
    'sablon-dogrulama:save',
    (_event, input: SaveSablonDogrulamaInput) => {
      try {
        const db = getDb()
        if (!db) {
          return { success: false, error: 'Aktif veritabanı bağlantısı yok' }
        }
        const sablonKodu = String(input?.sablonKodu || '').trim()
        if (!sablonKodu) {
          return { success: false, error: 'Şablon kodu boş olamaz' }
        }
        ensureTable(db)

        const durum =
          input.durum === 'gecti' || input.durum === 'kaldi'
            ? input.durum
            : input.onaylandiMi
              ? 'gecti'
              : 'bekliyor'
        const onaylandiMi = durum === 'gecti' ? 1 : input.onaylandiMi ? 1 : 0
        const sablonAdi = String(input.sablonAdi || '')
        const yorum = String(input.yorum || '')
        const dosyaId =
          typeof input.dosyaId === 'number' && Number.isFinite(input.dosyaId)
            ? input.dosyaId
            : null
        const kontrolEden = String(input.kontrolEden || '')

        db.prepare(
          `
          INSERT INTO DATA_SablonDogrulama (
            sablon_kodu, sablon_adi, onaylandi_mi, durum, yorum, dosya_id, kontrol_eden, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(sablon_kodu) DO UPDATE SET
            sablon_adi = excluded.sablon_adi,
            onaylandi_mi = excluded.onaylandi_mi,
            durum = excluded.durum,
            yorum = excluded.yorum,
            dosya_id = excluded.dosya_id,
            kontrol_eden = excluded.kontrol_eden,
            updated_at = CURRENT_TIMESTAMP
          `
        ).run(sablonKodu, sablonAdi, onaylandiMi, durum, yorum, dosyaId, kontrolEden)

        const saved = db
          .prepare('SELECT * FROM DATA_SablonDogrulama WHERE sablon_kodu = ?')
          .get(sablonKodu)

        return { success: true, data: saved }
      } catch (err: any) {
        return { success: false, error: err?.message || 'Kayıt kaydedilemedi' }
      }
    }
  )
}
