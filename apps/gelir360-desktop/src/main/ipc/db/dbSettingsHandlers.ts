import { ipcMain, dialog } from 'electron'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { workspaceManager } from '../../database/workspace'
import { getSetting, getSmtpProfileConfig } from '../../utils/settingsHelper'
import {
  mergeLocalProfile,
  partitionSettingsMap,
  readLocalProfile,
  seedLocalProfileFromSettings,
  writeLocalProfile
} from '../../utils/localProfile'
import { applyPassword } from './dbAuthHandlers'
import { isSmtpRequiredForPassword, SMTP_REQUIRED_SETTING_KEY } from './passwordPolicy'
import { verifyPassword } from './authCrypto'
import {
  isVaultSecretKey,
  localSecretVault,
  VAULT_SECRET_SETTING_KEYS
} from '../../security/localSecretVault'
import { gdriveSyncStore } from '../../database/gdriveSyncDb'
import { validateIpcSender } from '../utils/senderGuard'

// Kimlik bilgisi anahtarları genel ayar IPC'si üzerinden okunamaz/yazılamaz.
const PROTECTED_KEY_RE = /^(adminPassword|passwordHistory|additionalUsers|rememberedPassword|pcPass_.*|pcSession_.*)$/

/**
 * Sistem Ayarları ve SMTP Konfigürasyonu IPC İşleyicileri
 * Sistem ayarlarını getirme, kaydetme, SMTP ayarlarını JSON olarak dışa/içe aktarma işleyicilerini içerir.
 */
export function registerDbSettingsHandlers(): void {
  /**
   * Sistem ve Kurum Ayarlarını Getirme İşleyicisi (`db:get-settings`)
   * @returns Kurum adı, logosu, yönetici ve tema ayarları
   */
  ipcMain.handle('db:get-settings', async () => {
    try {
      const db = workspaceManager.getDb()
      try {
        localSecretVault.migrateAndScrubDatabaseSecrets(db)
      } catch {
        // ignore secret scrub errors on read-only DB
      }
      const rows = db.prepare('SELECT key, value FROM settings').all() as {
        key: string
        value: string
      }[]
      const sanitizeSettingValue = (val: unknown, depth = 0): string => {
        if (val === null || val === undefined || depth > 4) return ''
        if (Array.isArray(val)) {
          const items = val
            .map((item) => sanitizeSettingValue(item, depth + 1))
            .filter(Boolean)
          return items[items.length - 1] || ''
        }
        const trimmed = String(val).trim()
        if (
          !trimmed ||
          trimmed === '""' ||
          trimmed === "''" ||
          trimmed === '[]' ||
          trimmed === '["[]"]' ||
          trimmed === 'null' ||
          trimmed === 'undefined'
        ) {
          return ''
        }
        if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
          try {
            const parsed = JSON.parse(trimmed)
            if (typeof parsed === 'string') return sanitizeSettingValue(parsed, depth + 1)
          } catch {
            // keep trimmed
          }
        }
        return trimmed
      }

      const settingsObj: Record<string, string | string[] | undefined> = {}
      for (const r of rows) {
        if (r.key && !PROTECTED_KEY_RE.test(r.key) && r.value !== undefined && r.value !== null) {
          const rawVal = String(r.value)
          // JSON obje/dizi saklayan ayar anahtarlarını bozmadan yalnızca boş/çift-tırnak çöp değerlerini temizle
          const isJsonSetting =
            r.key === 'disclaimerHistory' ||
            r.key === 'itemChangeAlertSettings' ||
            r.key === 'themeLightVars' ||
            r.key === 'themeDarkVars'
          settingsObj[r.key] = isJsonSetting ? rawVal : sanitizeSettingValue(rawVal)
        }
      }

      // LocalSecretVault içinde OS korumalı saklanan entegrasyon sırlarını (Google Drive OAuth,
      // SMTP parolası, AI API anahtarları vb.) bellek içinde ayar yanıtına geri birleştir.
      // Bu anahtarlar SQLite settings tablosuna YAZILMAZ; yalnızca çalışma zamanı yanıtında döner.
      for (const secretKey of VAULT_SECRET_SETTING_KEYS) {
        const secretVal = localSecretVault.getSecret(secretKey)
        if (secretVal !== null && secretVal !== '') {
          settingsObj[secretKey] = secretVal
        }
      }

      // Bilinen yüklenmiş Google Drive yedek ID'lerini topla
      try {
        const historyRows = db
          .prepare(
            "SELECT gdrive_file_id FROM LOG_YedekGecmisi WHERE gdrive_file_id IS NOT NULL AND gdrive_file_id != ''"
          )
          .all() as { gdrive_file_id?: string }[]
        const knownBackupIds = historyRows
          .map((h) => h.gdrive_file_id)
          .filter((id): id is string => !!id)
        if (typeof settingsObj.lastBackupFileId === 'string' && settingsObj.lastBackupFileId) {
          knownBackupIds.push(settingsObj.lastBackupFileId)
        }
        settingsObj.knownBackupFileIds = Array.from(new Set(knownBackupIds))
      } catch {
        settingsObj.knownBackupFileIds =
          typeof settingsObj.lastBackupFileId === 'string' && settingsObj.lastBackupFileId
            ? [settingsObj.lastBackupFileId]
            : []
      }

      // Fallback from TANIM_Kurum if not present in settings
      try {
        let kurumRow:
          | {
              kurum_adi?: string
              kurum_anteti?: string
              logo_kurum?: string
              logo_sol?: string
              logo_sag?: string
              kurum_baskani?: string
              baskan_unvani?: string
              harcama_yetkilisi?: string
              sunulacak_makam_secimi?: string
              sunulacak_kurum_adi?: string
              makam_adi_custom?: string
              makam_adi?: string
            }
          | undefined

        try {
          kurumRow = db
            .prepare(
              'SELECT kurum_adi, kurum_anteti, logo_kurum, logo_sol, logo_sag, kurum_baskani, baskan_unvani, harcama_yetkilisi, sunulacak_makam_secimi, sunulacak_kurum_adi, makam_adi_custom, makam_adi FROM TANIM_Kurum WHERE is_deleted = 0 OR is_deleted IS NULL ORDER BY id ASC LIMIT 1'
            )
            .get() as any
        } catch {
          try {
            kurumRow = db
              .prepare(
                'SELECT kurum_adi, kurum_anteti, logo_kurum, logo_sol, logo_sag, kurum_baskani, baskan_unvani, harcama_yetkilisi, sunulacak_makam_secimi, sunulacak_kurum_adi, makam_adi_custom, makam_adi FROM TANIM_Kurum ORDER BY id ASC LIMIT 1'
              )
              .get() as any
          } catch {}
        }

        if (kurumRow) {
          const cleanKurumAdi = sanitizeSettingValue(kurumRow.kurum_adi)
          let cleanAntetName = ''
          if (kurumRow.kurum_anteti) {
            try {
              const parsedAntet = JSON.parse(kurumRow.kurum_anteti)
              cleanAntetName = sanitizeSettingValue(parsedAntet)
            } catch {
              cleanAntetName = sanitizeSettingValue(kurumRow.kurum_anteti)
            }
          }
          if (!settingsObj.institutionName || settingsObj.institutionName === 'Bilinmeyen Kurum') {
            settingsObj.institutionName = cleanKurumAdi || cleanAntetName || 'Bilinmeyen Kurum'
          }
          if (!settingsObj.institutionLogo && kurumRow.logo_kurum) {
            settingsObj.institutionLogo = kurumRow.logo_kurum
          }
          if (!settingsObj.logoLeft && kurumRow.logo_sol) {
            settingsObj.logoLeft = kurumRow.logo_sol
          }
          if (!settingsObj.logoRight && kurumRow.logo_sag) {
            settingsObj.logoRight = kurumRow.logo_sag
          }
          if (!settingsObj.kurumBaskani && kurumRow.kurum_baskani) {
            settingsObj.kurumBaskani = kurumRow.kurum_baskani
          }
          if (!settingsObj.baskanUnvani && kurumRow.baskan_unvani) {
            settingsObj.baskanUnvani = kurumRow.baskan_unvani
          }
          if (!settingsObj.harcamaYetkilisi && kurumRow.harcama_yetkilisi) {
            settingsObj.harcamaYetkilisi = kurumRow.harcama_yetkilisi
          }
          if (!settingsObj.sunulacakMakamSecimi && kurumRow.sunulacak_makam_secimi) {
            settingsObj.sunulacakMakamSecimi = kurumRow.sunulacak_makam_secimi
          }
          if (!settingsObj.sunulacakKurumAdi && kurumRow.sunulacak_kurum_adi) {
            settingsObj.sunulacakKurumAdi = kurumRow.sunulacak_kurum_adi
          }
          if (!settingsObj.makamAdiCustom && kurumRow.makam_adi_custom) {
            settingsObj.makamAdiCustom = kurumRow.makam_adi_custom
          }
          if (!settingsObj.makamAdi && kurumRow.makam_adi) {
            settingsObj.makamAdi = kurumRow.makam_adi
          }
        }
      } catch {
        // TANIM_Kurum table may not exist yet
      }

      // PC'ye özel lokal profil (yönetici adı/unvan, EKAP girişleri):
      // Çalışma dosyasıyla gezmez; bu cihazın kendi değeri kazanır. İlk açılışta
      // lokal profil boşsa paylaşılan değerlerle bir kez tohumlanır.
      try {
        const localBefore = readLocalProfile()
        const seeded = seedLocalProfileFromSettings(settingsObj, localBefore)
        const seededChanged =
          Object.keys(seeded).length !== Object.keys(localBefore).length ||
          Object.entries(seeded).some(
            ([k, v]) => localBefore[k as keyof typeof localBefore] !== v
          )
        if (seededChanged) writeLocalProfile(seeded)
        Object.assign(settingsObj, mergeLocalProfile(settingsObj, seeded))
        settingsObj.localProfileDevice = os.hostname()
        try {
          settingsObj.localProfileOsUser = os.userInfo().username
        } catch {
          settingsObj.localProfileOsUser = ''
        }
      } catch (localErr) {
        console.warn('[localProfile] Lokal profil uygulanamadı:', localErr)
      }

      return {
        activeKurumId: settingsObj.activeKurumId || '1',
        institutionName: settingsObj.institutionName || 'Bilinmeyen Kurum',
        institutionLogo: settingsObj.institutionLogo || null,
        logoLeft: settingsObj.logoLeft || null,
        logoRight: settingsObj.logoRight || null,
        adminName: settingsObj.adminName || 'Sistem Yöneticisi',
        adminTitle: settingsObj.adminTitle || 'Destek Sorumlusu',
        adminUsername: settingsObj.adminUsername || 'admin',
        eButceKodu: settingsObj.eButceKodu || '',
        say2000iKodu: settingsObj.say2000iKodu || '',
        themeLightVars: settingsObj.themeLightVars || '',
        themeDarkVars: settingsObj.themeDarkVars || '',
        ...settingsObj
      }
    } catch {
      return {
        activeKurumId: '1',
        institutionName: null,
        institutionLogo: null,
        logoLeft: null,
        logoRight: null,
        adminName: 'Sistem Yöneticisi',
        adminTitle: 'Destek Sorumlusu',
        adminUsername: 'admin',
        eButceKodu: '',
        say2000iKodu: '',
        themeLightVars: '',
        themeDarkVars: ''
      }
    }
  })

  /**
   * Sistem Ayarlarını Kaydetme İşleyicisi (`db:save-settings`)
   * @param settingsMap Anahtar-değer çiftlerinden oluşan ayarlar nesnesi
   */
  ipcMain.handle('db:save-settings', async (_, settingsMap: Record<string, string>) => {
    try {
      const db = workspaceManager.getDb()

      // PC'ye özel alanlar (yönetici adı/unvan, EKAP girişleri) çalışma dosyasına
      // YAZILMAZ; yalnızca bu cihazdaki lokal profile kaydedilir. Böylece X PC'de
      // yazılan ad Drive/Ağ ile Y PC'ye sızmaz, Y PC'deki ad X'i ezmez.
      const { local: localPart, workspace: workspacePart } = partitionSettingsMap(settingsMap)
      if (Object.keys(localPart).length > 0) {
        writeLocalProfile(localPart)
      }

      const insertStmt = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
      const deleteStmt = db.prepare('DELETE FROM settings WHERE key = ?')
      const transaction = db.transaction((settings: Record<string, string>) => {
        for (const [key, value] of Object.entries(settings)) {
          if (PROTECTED_KEY_RE.test(key)) continue
          if (isVaultSecretKey(key)) {
            const secretVal = String(value ?? '').trim()
            localSecretVault.setSecret(key, secretVal)
            if (
              secretVal &&
              (key === 'gdriveAccessToken' ||
                key === 'gdriveRefreshToken' ||
                key === 'gdriveClientId' ||
                key === 'gdriveClientSecret')
            ) {
              try {
                gdriveSyncStore.deleteConfig('disconnected_at')
              } catch {
                // ignore sync store error
              }
            }
            deleteStmt.run(key)
            continue
          }
          insertStmt.run(key, value)
        }
      })
      transaction(workspacePart)

      // Parola değişikliği: yalnızca yeni (boş olmayan) parola gönderildiyse ve mevcut parolayla
      // aynı değilse hashlenerek kaydedilir.
      if (settingsMap.adminPassword) {
        const hostname = os.hostname()
        const user = settingsMap.adminUsername || getSetting('adminUsername') || 'admin'
        const pass = settingsMap.adminPassword
        const current = db
          .prepare("SELECT value FROM settings WHERE key = 'adminPassword'")
          .get() as { value?: string } | undefined
        if (!verifyPassword(pass, current?.value)) {
          // 1. Minimum 6 karakter kontrolü
          if (typeof pass !== 'string' || pass.length < 6) {
            return {
              success: false,
              error: 'Parola en az 6 karakter uzunluğunda olmalıdır.'
            }
          }

          // 2. E-posta (SMTP) ayarı kontrolü
          // Yönetici "requireSmtpForPassword" ayarını kapatmadıkça SMTP zorunludur.
          const smtpHost =
            getSetting('smtpHost') ||
            getSetting('smtp_host') ||
            settingsMap.smtpHost ||
            settingsMap.smtp_host
          const smtpUser =
            getSetting('smtpUser') ||
            getSetting('smtp_user') ||
            settingsMap.smtpUser ||
            settingsMap.smtp_user
          const smtpRequired = isSmtpRequiredForPassword(
            getSetting(SMTP_REQUIRED_SETTING_KEY) ?? settingsMap[SMTP_REQUIRED_SETTING_KEY]
          )
          if ((!smtpHost || !smtpUser) && smtpRequired) {
            return {
              success: false,
              error:
                'E-posta (SMTP) ayarları yapılandırılmadan güvenlik parolası belirlenemez! E-posta sunucusu kurulmazsa parolanızı unuttuğunuzda sistem kurtarma e-postası gönderemez ve verilerinizi yazılım ekibi dahil hiç kimse kurtaramaz. Lütfen önce Ayarlar > E-Posta sekmesinden SMTP kurulumunu tamamlayın (veya yönetici olarak Profil > Giriş ve Yönetici Bilgileri bölümünden "Parola değişikliği e-postaya bağlı" ayarını kapatın).'
            }
          }
          if ((!smtpHost || !smtpUser) && !smtpRequired) {
            console.warn(
              '[Güvenlik] SMTP zorunluluğu yönetici tarafından kapatıldı; parola değişikliği e-posta yapılandırması olmadan yapılıyor. Parola unutulursa kurtarma e-postası gönderilemez.'
            )
          }

          applyPassword(db, user, pass, hostname)
        }
      }

      workspaceManager.recordMutation('SETTINGS')
      workspaceManager.save()
      return { success: true }
    } catch (error: any) {
      console.error('Save settings error:', error)
      return { success: false, error: error.message }
    }
  })

  /**
   * SMTP Ayarlarını JSON Dosyasına Dışa Aktarma İşleyicisi (`db:export-smtp`)
   */
  ipcMain.handle('db:export-smtp', async () => {
    try {
      const smtpHost = getSetting('smtpHost') || getSetting('smtp_host')
      const smtpPort = getSetting('smtpPort') || getSetting('smtp_port') || '587'
      const smtpUser = getSetting('smtpUser') || getSetting('smtp_user')
      const smtpPass = getSetting('smtpPass') || getSetting('smtp_pass')
      const smtpReceiver = getSetting('smtpReceiver') || getSetting('smtp_receiver')
      const smtpSecure = getSetting('smtpSecure') || getSetting('smtp_secure') || 'false'

      const smtpBackupUseSeparate =
        getSetting('smtpBackupUseSeparate') || getSetting('smtp_backup_use_separate') || 'false'
      const smtpBackupHost = getSetting('smtpBackupHost') || getSetting('smtp_backup_host')
      const smtpBackupPort = getSetting('smtpBackupPort') || getSetting('smtp_backup_port') || '587'
      const smtpBackupUser = getSetting('smtpBackupUser') || getSetting('smtp_backup_user')
      const smtpBackupPass = getSetting('smtpBackupPass') || getSetting('smtp_backup_pass')
      const smtpBackupReceiver =
        getSetting('smtpBackupReceiver') || getSetting('smtp_backup_receiver')
      const smtpBackupSecure =
        getSetting('smtpBackupSecure') || getSetting('smtp_backup_secure') || 'false'

      const smtpData = {
        _exportType: 'temin360_smtp_config',
        version: '2.0',
        exportedAt: new Date().toISOString(),
        smtpHost,
        smtp_host: smtpHost,
        smtpPort,
        smtp_port: smtpPort,
        smtpUser,
        smtp_user: smtpUser,
        smtpPass,
        smtp_pass: smtpPass,
        smtpReceiver,
        smtp_receiver: smtpReceiver,
        smtpSecure,
        smtp_secure: smtpSecure,
        smtpBackupUseSeparate,
        smtp_backup_use_separate: smtpBackupUseSeparate,
        smtpBackupHost,
        smtp_backup_host: smtpBackupHost,
        smtpBackupPort,
        smtp_backup_port: smtpBackupPort,
        smtpBackupUser,
        smtp_backup_user: smtpBackupUser,
        smtpBackupPass,
        smtp_backup_pass: smtpBackupPass,
        smtpBackupReceiver,
        smtp_backup_receiver: smtpBackupReceiver,
        smtpBackupSecure,
        smtp_backup_secure: smtpBackupSecure
      }

      const { canceled, filePath } = await dialog.showSaveDialog({
        title: 'SMTP Ayarlarını Dışa Aktar',
        defaultPath: 'temin360_smtp_ayarlari.json',
        filters: [{ name: 'JSON Dosyası (*.json)', extensions: ['json'] }]
      })

      if (canceled || !filePath) {
        return { success: false, error: 'İptal edildi' }
      }

      fs.writeFileSync(filePath, JSON.stringify(smtpData, null, 2), 'utf-8')
      return { success: true, filePath }
    } catch (error: any) {
      console.error('Export SMTP error:', error)
      return { success: false, error: error.message }
    }
  })

  /**
   * SMTP Ayarlarını JSON Dosyasından İçe Aktarma İşleyicisi (`db:import-smtp`)
   */
  ipcMain.handle('db:import-smtp', async () => {
    try {
      const { canceled, filePaths } = await dialog.showOpenDialog({
        title: 'SMTP Ayarlarını İçe Aktar',
        filters: [{ name: 'JSON Dosyası (*.json)', extensions: ['json'] }],
        properties: ['openFile']
      })

      if (canceled || !filePaths || filePaths.length === 0) {
        return { success: false, error: 'İptal edildi' }
      }

      const content = fs.readFileSync(filePaths[0], 'utf-8')
      const data = JSON.parse(content)

      if (!data || typeof data !== 'object') {
        return { success: false, error: 'Geçersiz ayar dosyası formatı!' }
      }

      const host = String(data.smtpHost || data.smtp_host || data.host || '').trim()
      const port = String(data.smtpPort || data.smtp_port || data.port || '587').trim()
      const user = String(
        data.smtpUser || data.smtp_user || data.user || data.username || ''
      ).trim()
      const pass = String(
        data.smtpPass || data.smtp_pass || data.pass || data.password || ''
      ).trim()
      const receiver = String(data.smtpReceiver || data.smtp_receiver || data.receiver || '').trim()

      let secureVal = 'false'
      if (data.smtpSecure !== undefined) secureVal = String(data.smtpSecure)
      else if (data.smtp_secure !== undefined) secureVal = String(data.smtp_secure)
      else if (data.secure !== undefined) secureVal = String(data.secure)

      const db = workspaceManager.getDb()
      const stmt = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')

      const entries: [string, string][] = [
        ['smtpHost', host],
        ['smtp_host', host],
        ['smtpPort', port],
        ['smtp_port', port],
        ['smtpUser', user],
        ['smtp_user', user],
        ['smtpPass', pass],
        ['smtp_pass', pass],
        ['smtpReceiver', receiver],
        ['smtp_receiver', receiver],
        ['smtpSecure', secureVal],
        ['smtp_secure', secureVal]
      ]

      const hasBackupSection =
        data.smtpBackupUseSeparate !== undefined ||
        data.smtp_backup_use_separate !== undefined ||
        data.smtpBackupHost !== undefined ||
        data.smtp_backup_host !== undefined ||
        data.smtpBackupUser !== undefined ||
        data.smtp_backup_user !== undefined ||
        data.smtpBackupReceiver !== undefined ||
        data.smtp_backup_receiver !== undefined

      if (hasBackupSection) {
        const bUseSeparate =
          data.smtpBackupUseSeparate !== undefined
            ? String(data.smtpBackupUseSeparate)
            : data.smtp_backup_use_separate !== undefined
              ? String(data.smtp_backup_use_separate)
              : 'false'
        const bHost = String(data.smtpBackupHost || data.smtp_backup_host || '').trim()
        const bPort = String(data.smtpBackupPort || data.smtp_backup_port || '587').trim()
        const bUser = String(data.smtpBackupUser || data.smtp_backup_user || '').trim()
        const bPass = String(data.smtpBackupPass || data.smtp_backup_pass || '').trim()
        const bReceiver = String(
          data.smtpBackupReceiver || data.smtp_backup_receiver || ''
        ).trim()
        const bSecure =
          data.smtpBackupSecure !== undefined
            ? String(data.smtpBackupSecure)
            : data.smtp_backup_secure !== undefined
              ? String(data.smtp_backup_secure)
              : 'false'

        entries.push(
          ['smtpBackupUseSeparate', bUseSeparate],
          ['smtp_backup_use_separate', bUseSeparate],
          ['smtpBackupHost', bHost],
          ['smtp_backup_host', bHost],
          ['smtpBackupPort', bPort],
          ['smtp_backup_port', bPort],
          ['smtpBackupUser', bUser],
          ['smtp_backup_user', bUser],
          ['smtpBackupPass', bPass],
          ['smtp_backup_pass', bPass],
          ['smtpBackupReceiver', bReceiver],
          ['smtp_backup_receiver', bReceiver],
          ['smtpBackupSecure', bSecure],
          ['smtp_backup_secure', bSecure]
        )
      }

      const insertMany = db.transaction(() => {
        for (const [k, v] of entries) {
          stmt.run(k, v)
        }
      })
      insertMany()

      workspaceManager.recordMutation('SETTINGS')
      workspaceManager.save()
      return { success: true }
    } catch (error: any) {
      console.error('Import SMTP error:', error)
      return { success: false, error: error.message }
    }
  })

  /**
   * Gönderici E-Posta (SMTP) Hesabı Bağlantı Testi (`email:verify-smtp`)
   */
  ipcMain.handle('email:verify-smtp', async (_event, overrides?: {
    profile?: 'default' | 'backup'
    smtpHost?: string
    smtpPort?: string | number
    smtpUser?: string
    smtpPass?: string
    smtpSecure?: boolean
  }) => {
    try {
      const profile: 'default' | 'backup' = overrides?.profile === 'backup' ? 'backup' : 'default'
      const fallback = getSmtpProfileConfig(profile)
      const host = String(overrides?.smtpHost ?? fallback.host ?? '').trim()
      const port = Number(overrides?.smtpPort ?? fallback.port ?? 587)
      const user = String(overrides?.smtpUser ?? fallback.user ?? '').trim()
      const pass = String(overrides?.smtpPass ?? fallback.pass ?? '')
      const secureRaw = overrides?.smtpSecure !== undefined
        ? String(overrides.smtpSecure)
        : String(fallback.secure)
      const secure = secureRaw === 'true' || port === 465
      const profileLabel = profile === 'backup' ? 'Yedekleme' : 'Normal'

      if (!host || !user || !pass) {
        return {
          success: false,
          error: `${profileLabel} SMTP profili için Host, Kullanıcı Adı ve Şifre alanları eksiksiz doldurulmalıdır.`
        }
      }

      const nodemailer = await import('nodemailer')
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
        connectionTimeout: 10000
      })

      await transporter.verify()
      return {
        success: true,
        message: `${user} (${profileLabel} hesabı — ${host}:${port}) doğrulandı.`
      }
    } catch (error: any) {
      return { success: false, error: error?.message || 'SMTP bağlantısı doğrulanamadı.' }
    }
  })

  /**
   * Resmî Firma Dağıtım E-Postası Gönderimi (`email:send-firm-distribution`)
   * Yapılandırılmış gönderici mail hesabı üzerinden .hbs HTML gövde + opsiyonel PDF eki ile gönderir.
   */
  ipcMain.handle(
    'email:send-firm-distribution',
    async (
      event,
      payload: {
        to: string
        subject: string
        html: string
        pdfHtml?: string
        pdfFileName?: string
        attachmentPath?: string
      }
    ) => {
      validateIpcSender(event, 'email:send-firm-distribution')
      try {
        const to = String(payload?.to || '').trim()
        if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
          return { success: false, error: 'Geçerli bir alıcı e-posta adresi belirtin.' }
        }

        const host = String(getSetting('smtpHost') || getSetting('smtp_host') || '').trim()
        const port = Number(getSetting('smtpPort') || getSetting('smtp_port') || 587)
        const user = String(getSetting('smtpUser') || getSetting('smtp_user') || '').trim()
        const pass = String(getSetting('smtpPass') || getSetting('smtp_pass') || '')
        const secureRaw = String(getSetting('smtpSecure') || getSetting('smtp_secure') || 'false')
        const secure = secureRaw === 'true' || port === 465
        const kurumAdi = String(getSetting('institutionName') || getSetting('kurumAdi') || 'TEMİN 360')

        if (!host || !user || !pass) {
          return {
            success: false,
            error:
              'Gönderici e-posta hesabı (SMTP) yapılandırılmamış. Lütfen Ayarlar > E-Posta (SMTP) sekmesinden gönderici mail hesabınızı ekleyin.'
          }
        }

        const attachments: Array<{ filename: string; content?: Buffer; path?: string }> = []

        if (payload.pdfHtml && payload.pdfHtml.trim()) {
          const { BrowserWindow } = await import('electron')
          const win = new BrowserWindow({
            show: false,
            width: 794,
            height: 1123,
            webPreferences: {
              offscreen: true,
              javascript: false,
              sandbox: true,
              nodeIntegration: false,
              contextIsolation: true
            }
          })
          try {
            const fullHtml = `<!doctype html><html><head><meta charset="utf-8" /></head><body>${payload.pdfHtml}</body></html>`
            await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(fullHtml)}`)
            const pdfBuffer = await win.webContents.printToPDF({
              printBackground: true,
              pageSize: 'A4'
            })
            attachments.push({
              filename: path.basename(payload.pdfFileName || 'resmi-belge.pdf'),
              content: pdfBuffer
            })
          } finally {
            win.destroy()
          }
        } else if (payload.attachmentPath) {
          const resolvedAtt = path.resolve(payload.attachmentPath)
          const blockedExt = new Set(['.db', '.sqlite', '.sqlite3', '.temin', '.vault', '.key', '.env', '.json'])
          const attExt = path.extname(resolvedAtt).toLowerCase()
          const isSensFile = blockedExt.has(attExt) || /local-secrets|machine-keystore/i.test(resolvedAtt)
          if (isSensFile) {
            return { success: false, error: 'Güvenlik nedeniyle bu dosya türü e-posta eki olarak gönderilemez.' }
          }
          if (fs.existsSync(resolvedAtt) && fs.statSync(resolvedAtt).isFile()) {
            attachments.push({
              filename: path.basename(resolvedAtt),
              path: resolvedAtt
            })
          }
        }

        const nodemailer = await import('nodemailer')
        const transporter = nodemailer.createTransport({
          host,
          port,
          secure,
          auth: { user, pass }
        })

        const info = await transporter.sendMail({
          from: `"${kurumAdi}" <${user}>`,
          to,
          subject: payload.subject || 'TEMİN 360 — Resmî Evrak Dağıtımı',
          html: payload.html,
          attachments
        })

        return { success: true, messageId: info.messageId }
      } catch (error: any) {
        console.error('Firm distribution email error:', error)
        return { success: false, error: error?.message || 'E-posta gönderilemedi.' }
      }
    }
  )
}
