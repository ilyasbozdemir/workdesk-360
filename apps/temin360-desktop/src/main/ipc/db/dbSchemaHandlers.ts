import { dialog, ipcMain } from 'electron'
import path from 'path'
import { workspaceManager, ensureSchemaIntegrity } from '../../database/workspace'
import { validateIpcSender } from '../utils/senderGuard'

/**
 * <summary>
 * Veritabanı Şema ve Placeholder (Alan Değişkenleri) Sözlüğü IPC İşleyicileri
 * </summary>
 * <description>
 * Şablon editörü için dinamik alan sözlüğü sağlama ve veritabanı bütünlük/placeholder tanımlarını sıfırlama işlevlerini sunar.
 * </description>
 */
export function registerDbSchemaHandlers(): void {
  /**
   * <summary>
   * Veritabanı Şema Sözlüğü ve Placeholder Listesini Getirme
   * </summary>
   * <returns>Şablon editöründe kullanılabilecek alan etiketleri ve sözlük nesnesi</returns>
   */
  ipcMain.handle('db:export-sqlite', async (event) => {
    validateIpcSender(event, 'db:export-sqlite')
    try {
      const db = workspaceManager.getDb()
      if (!db) {
        return { success: false, error: 'Aktif veritabanı bulunamadı.' }
      }

      const curFile = workspaceManager.getCurrentFilePath()
      const baseName = curFile
        ? path.basename(curFile).replace(/\.temin$/i, '')
        : 'temin360-export'
      const timestamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)

      const saveResult = await dialog.showSaveDialog({
        title: 'Ham SQLite Veritabanını Dışa Aktar (.sqlite / .db)',
        defaultPath: `${baseName}_${timestamp}.sqlite`,
        filters: [
          { name: 'SQLite Veritabanı', extensions: ['sqlite', 'db'] },
          { name: 'Tüm Dosyalar', extensions: ['*'] }
        ]
      })

      if (saveResult.canceled || !saveResult.filePath) {
        return { success: false, canceled: true }
      }

      // Consistent snapshot preserving exact on-disk values (enc:v1:... encrypted cells stay encrypted)
      await db.backup(saveResult.filePath)
      return { success: true, filePath: saveResult.filePath }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'SQLite dışa aktarma hatası.'
      }
    }
  })

  ipcMain.handle('db:get-schema-dict', async () => {
    try {
      const schemaDict = {
        DATA_TeminDosyasi: {
          label: 'Doğrudan Temin Dosyası',
          columns: {
            temin_no: 'Doğrudan Temin / Dosya No',
            konu: 'İşin Adı / Konu (Örn: Mal Alımı)',
            isin_tanimi: 'İşin Tanımı (Örn: Demirbaş Alımı)',
            isin_aciklamasi: 'Açıklama (Harcamaya ilişkin açıklamalar)',
            butce_yili: 'Bütçe Yılı',
            tarih: 'Dosya Tarihi',
            karar_no: 'Karar No',
            fatura_no: 'Fatura No',
            fatura_tarihi: 'Fatura Tarihi',
            yaklasik_maliyet: 'Yaklaşık Maliyet Tutarı',
            teslim_gun: 'Teslim Süresi (Gün)',
            teslim_tarihi: 'Teslim Tarihi',
            harcama_birimi: 'Harcama Birimi'
          }
        },
        TANIM_Kurum: {
          label: 'Kurum Bilgileri',
          columns: {
            kurum_adi: 'Kurum Adı',
            ust_kurum_adi: 'Üst Kurum Adı',
            makam_adi: 'Sunum / Makam Adı',
            adres: 'Kurum Adresi',
            il: 'İl',
            ilce: 'İlçe',
            telefon: 'Telefon',
            eposta: 'E-posta',
            vergi_dairesi: 'Vergi Dairesi',
            vergi_no: 'Vergi No'
          }
        },
        TANIM_Firma: {
          label: 'Yüklenici / İstekli Firma',
          columns: {
            unvan: 'Firma Unvanı',
            yetkili_ad_soyad: 'Yetkili Adı Soyadı',
            adres: 'Firma Adresi',
            ilce: 'İlçe',
            il: 'İl',
            telefon: 'Telefon',
            vergi_dairesi: 'Vergi Dairesi',
            vergi_no: 'Vergi / TC No',
            banka_adi: 'Banka Adı',
            iban: 'IBAN Numarası'
          }
        },
        TANIM_Personel: {
          label: 'Personel',
          columns: {
            ad_soyad: 'Personel Adı Soyadı',
            unvan: 'Unvanı',
            birim: 'Birimi / Görevi',
            sicil_no: 'Sicil No',
            telefon: 'Telefon',
            eposta: 'E-posta'
          }
        }
      }
      return { success: true, data: schemaDict }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  /**
   * <summary>
   * Placeholder Listesini Sıfırlama ve Şema Bütünlüğünü Doğrulama
   * </summary>
   */
  ipcMain.handle('db:resetPlaceholders', async () => {
    try {
      const db = workspaceManager.getDb()
      ensureSchemaIntegrity(db)
      workspaceManager.save()
      return { success: true }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })
}
