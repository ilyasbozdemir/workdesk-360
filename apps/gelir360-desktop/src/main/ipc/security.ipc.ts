import { app, ipcMain, dialog } from 'electron'
import fs from 'fs'
import path from 'path'
import { workspaceManager } from '../database/workspace'
import { workspaceKeyring } from '../security/workspaceKeyring'
import { validateIpcSender } from './utils/senderGuard'
import { invalidateActiveDocumentContext } from './procurement.ipc'

/**
 * Alan düzeyinde AES-256-GCM şifreleme durumu ve Acil Kurtarma Anahtarı (`TM36-...`) IPC kanalları.
 *
 * Güvenlik Kuralları:
 * - Ham 256-bit `WorkspaceMasterKey` (WMK) veya türetilmiş alt anahtarlar ASLA renderer'a gönderilmez.
 * - Tüm kanallar `validateIpcSender` ile doğrulanır.
 * - Acil kurtarma anahtarı yalnızca kullanıcının açık talebiyle görüntülenir veya dosyaya aktarılır.
 */
export function registerSecurityIpcHandlers(): void {
  ipcMain.handle('security:get-encryption-status', async (event) => {
    validateIpcSender(event, 'security:get-encryption-status')
    const meta = workspaceKeyring.getActiveEncryptionMeta()
    const wsMeta = workspaceManager.getMeta()
    const pkgInfo = workspaceManager.getPackageSecurityInfo()
    return {
      success: true,
      status: workspaceKeyring.getStatus(),
      isEncrypted: Boolean(meta && meta.version === 1),
      packageFormat: pkgInfo.packageFormat,
      isPackageEncrypted: pkgInfo.isPackageEncrypted,
      minSecureAppVersion: pkgInfo.minSecureAppVersion,
      algorithm: meta?.algorithm || 'AES-256-GCM',
      keyId: meta?.keyId || null,
      projectId: workspaceKeyring.getActiveProjectId() || wsMeta?.project_id || null,
      slots: {
        hasPassphraseSlot: Boolean(meta?.slots?.passphrase),
        hasRecoverySlot: Boolean(meta?.slots?.recovery),
        hasUnprotectedBootstrap: Boolean(meta?.slots?.unprotectedBootstrap)
      }
    }
  })

  ipcMain.handle('security:get-recovery-key', async (event) => {
    validateIpcSender(event, 'security:get-recovery-key')
    if (workspaceKeyring.getStatus() !== 'UNLOCKED') {
      return {
        success: false,
        error: 'Kurtarma anahtarını görüntülemek için çalışma alanının kilidi açık olmalıdır.'
      }
    }
    const recoveryKey = workspaceKeyring.getStoredLocalRecoveryKey()
    if (!recoveryKey) {
      return {
        success: false,
        error: 'Bu cihazda kayıtlı yerel Acil Kurtarma Anahtarı bulunamadı.'
      }
    }
    return {
      success: true,
      recoveryKey,
      keyId: workspaceKeyring.getActiveEncryptionMeta()?.keyId || null
    }
  })

  ipcMain.handle('security:export-recovery-kit', async (event) => {
    validateIpcSender(event, 'security:export-recovery-kit')
    if (workspaceKeyring.getStatus() !== 'UNLOCKED') {
      return {
        success: false,
        error: 'Kurtarma kiti oluşturmak için çalışma alanının kilidi açık olmalıdır.'
      }
    }
    const recoveryKey = workspaceKeyring.getStoredLocalRecoveryKey()
    if (!recoveryKey) {
      return {
        success: false,
        error: 'Bu cihazda kayıtlı yerel Acil Kurtarma Anahtarı bulunamadı.'
      }
    }
    const wsMeta = workspaceManager.getMeta()
    const keyId = workspaceKeyring.getActiveEncryptionMeta()?.keyId || 'unknown'
    const safeInst = (wsMeta?.institution || 'TEMIN360').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40)

    const safeDir = path.join(app.getPath('documents'), 'TEMIN360_Guvenli_Kurtarma')
    if (!fs.existsSync(safeDir)) {
      fs.mkdirSync(safeDir, { recursive: true, mode: 0o700 })
    }

    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'TEMİN 360 Acil Kurtarma Anahtarı Kitini Güvenli Yere Kaydet',
      defaultPath: path.join(safeDir, `${safeInst}_Kurtarma_Anahtari_${keyId.slice(0, 8)}.txt`),
      filters: [{ name: 'Metin Dosyası', extensions: ['txt'] }]
    })
    if (canceled || !filePath) {
      return { success: false, canceled: true }
    }

    // Bulut senkronizasyonu (Google Drive, OneDrive, Dropbox vb.) veya paylaşılan/açık dizin uyarısı
    const normalizedTarget = filePath.toLowerCase()
    const riskySegments = [
      'google drive',
      'gdrive',
      'onedrive',
      'dropbox',
      'icloud',
      '\\downloads\\',
      '/downloads/'
    ]
    const isRiskyLocation = riskySegments.some((seg) => normalizedTarget.includes(seg))
    if (isRiskyLocation) {
      const confirm = await dialog.showMessageBox({
        type: 'warning',
        title: 'Güvenlik Uyarısı — Riskli Kayıt Konumu',
        message: 'Kurtarma anahtarını bulut veya İndirilenler klasörüne kaydetmek üzeresiniz.',
        detail:
          'Bu dosya şifreli verilerinizi açabilen Acil Kurtarma Anahtarını içerir. Harici USB bellek veya şifreli kasa kullanmanız önerilir. Yine de bu konuma kaydedilsin mi?',
        buttons: ['İptal Et', 'Yine de Kaydet'],
        defaultId: 0,
        cancelId: 0
      })
      if (confirm.response !== 1) {
        return { success: false, canceled: true }
      }
    }

    const lines = [
      '============================================================',
      'TEMİN 360 — ACİL KURTARMA ANAHTARI KİTİ',
      '============================================================',
      `Kurum        : ${wsMeta?.institution || '-'}`,
      `Proje Kimliği: ${workspaceKeyring.getActiveProjectId() || wsMeta?.project_id || '-'}`,
      `Anahtar ID   : ${keyId}`,
      `Algoritma    : AES-256-GCM (HKDF-SHA256 / scrypt)`,
      `Tarih        : ${new Date().toISOString()}`,
      '------------------------------------------------------------',
      `KURTARMA ANAHTARI: ${recoveryKey}`,
      '------------------------------------------------------------',
      'ÖNEMLİ GÜVENLİK UYARISI:',
      '1. Bu dosyayı güvenli bir harici ortamda / kasada saklayın.',
      '2. Parolanızı unuttuğunuzda veya dosyayı farklı bir bilgisayara',
      '   taşıdığınızda şifreli alanları bu anahtarla açabilirsiniz.',
      '3. Bu anahtarı e-posta, sohbet veya ortak ağ klasörlerinde paylaşmayın.',
      '4. Hem parolanızı hem bu kurtarma anahtarını kaybederseniz şifreli',
      '   veriler geliştirici dahil kimse tarafından çözülemez.',
      '============================================================',
      ''
    ]
    fs.writeFileSync(filePath, lines.join('\r\n'), { encoding: 'utf-8', mode: 0o600 })
    return { success: true, filePath }
  })

  ipcMain.handle(
    'security:unlock-with-recovery-key',
    async (event, recoveryKey: string, newPassphrase?: string) => {
      validateIpcSender(event, 'security:unlock-with-recovery-key')
      try {
        if (!recoveryKey || typeof recoveryKey !== 'string' || !recoveryKey.trim()) {
          return { success: false, error: 'Geçerli bir Acil Kurtarma Anahtarı girin.' }
        }
        const res = workspaceKeyring.unlockWithRecoveryKey(
          recoveryKey.trim(),
          typeof newPassphrase === 'string' && newPassphrase.length >= 6
            ? newPassphrase
            : undefined
        )
        if (!res.unlocked) {
          return { success: false, error: 'Acil Kurtarma Anahtarı doğrulanamadı.' }
        }
        if (res.metaChanged && res.encryptionMeta) {
          workspaceManager.updateEncryptionMeta(res.encryptionMeta, true)
        }
        workspaceManager.encryptWorkspaceNowIfUnlocked()
        invalidateActiveDocumentContext()
        return {
          success: true,
          status: workspaceKeyring.getStatus(),
          keyId: res.encryptionMeta?.keyId || null
        }
      } catch (err: unknown) {
        return {
          success: false,
          error: err instanceof Error ? err.message : String(err)
        }
      }
    }
  )
}
