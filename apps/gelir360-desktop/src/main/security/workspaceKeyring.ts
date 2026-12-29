import {
  deriveWorkspaceSubkeys,
  generateEmergencyRecoveryKey,
  generateWorkspaceMasterKey,
  unwrapMasterKeyFromPasswordlessBootstrap,
  unwrapMasterKeyWithPassphrase,
  unwrapMasterKeyWithRecoveryKey,
  verifyMasterKeyCommitment,
  wrapMasterKeyForPasswordlessBootstrap,
  wrapMasterKeyWithPassphrase,
  wrapMasterKeyWithRecoveryKey,
  zeroizeBuffer,
  zeroizeDerivedKeys,
  type DerivedWorkspaceKeys,
  type WorkspaceEncryptionMetadata
} from '@dt/database'
import { LocalSecretVault, localSecretVault } from './localSecretVault'

export type KeyringStatus = 'CLOSED' | 'UNLOCKED' | 'LOCKED_PENDING_AUTH'

export interface ActivateKeyringParams {
  projectId: string
  encryptionMeta?: WorkspaceEncryptionMetadata | null
  hasAdminPassword: boolean
  passphrase?: string
  recoveryKey?: string
}

export interface ActivateKeyringOutcome {
  status: KeyringStatus
  encryptionMeta: WorkspaceEncryptionMetadata
  metaChanged: boolean
  newlyGeneratedRecoveryKey?: string
}

/**
 * Aktif açık `.temin` çalışma alanının şifreleme anahtarı yaşam döngüsünü yönetir.
 *
 * Güvenlik Kuralları:
 * 1. Ham 256-bit `WorkspaceMasterKey` (WMK) yalnızca çalışma alanı açıkken Main süreci RAM'inde tutulur.
 * 2. Yetkili cihazlarda WMK, Electron `safeStorage` (Windows DPAPI / macOS Keychain / Linux Secret Service)
 *    ile mühürlenerek `.temin` DIŞINDA `LocalSecretVault` (`workspaceKey:<projectId>`) altında saklanır.
 * 3. Taşınabilirlik ve felaket kurtarma için `meta.json -> encryption.slots` içinde yalnızca
 *    KDF (`scrypt` / `HKDF-SHA256`) + `AES-256-GCM` ile sarılmış (wrapped) anahtar yuvaları bulunur.
 * 4. Çalışma alanı kapatıldığında (`clearActiveKeys`) tüm anahtar tamponları `fill(0)` ile bellekten silinir.
 */
export class WorkspaceKeyringService {
  private activeProjectId: string | null = null
  private activeMasterKey: Buffer | null = null
  private activeDerivedKeys: DerivedWorkspaceKeys | null = null
  private activeMeta: WorkspaceEncryptionMetadata | null = null
  private status: KeyringStatus = 'CLOSED'

  constructor(private readonly vault: LocalSecretVault = localSecretVault) {}

  private deviceKeyVaultId(projectId: string): string {
    return `workspaceKey:${projectId}`
  }

  private recoveryKeyVaultId(projectId: string): string {
    return `workspaceRecoveryKey:${projectId}`
  }

  public getStatus(): KeyringStatus {
    return this.status
  }

  public getActiveProjectId(): string | null {
    return this.activeProjectId
  }

  public getActiveKeys(): DerivedWorkspaceKeys | null {
    return this.activeDerivedKeys
  }

  public getActiveEncryptionMeta(): WorkspaceEncryptionMetadata | null {
    return this.activeMeta
  }

  public getStoredLocalRecoveryKey(projectId?: string): string | null {
    const targetId = projectId || this.activeProjectId
    if (!targetId) return null
    return this.vault.getSecret(this.recoveryKeyVaultId(targetId))
  }

  private setUnlockedState(
    projectId: string,
    masterKey: Buffer,
    meta: WorkspaceEncryptionMetadata
  ): void {
    this.clearActiveKeys()
    this.activeProjectId = projectId
    this.activeMasterKey = Buffer.from(masterKey)
    this.activeDerivedKeys = deriveWorkspaceSubkeys(this.activeMasterKey)
    this.activeMeta = meta
    this.status = 'UNLOCKED'
  }

  /**
   * Çalışma alanı oluşturulduğunda veya açıldığında ilgili anahtarı OS kasasından / yuvalardan çözer
   * ya da ilk kez şifreleniyorsa yeni 256-bit WMK + Acil Kurtarma Anahtarı üretir.
   */
  public activateForWorkspace(params: ActivateKeyringParams): ActivateKeyringOutcome {
    const { projectId, hasAdminPassword, passphrase, recoveryKey } = params
    if (!projectId) {
      throw new Error('WorkspaceKeyringService için geçerli bir projectId gereklidir.')
    }

    // 1. İlk kez şifreleme kurulumu (yeni çalışma alanı veya v54 öncesi düz metin .temin göçü)
    if (!params.encryptionMeta || params.encryptionMeta.version !== 1) {
      // Eğer bu projectId için yerel kasada daha önceden üretilmiş anahtar varsa onu koru
      let masterKey = this.vault.getSecretBuffer(this.deviceKeyVaultId(projectId))
      if (!masterKey || masterKey.length !== 32) {
        masterKey = generateWorkspaceMasterKey()
      }

      const generatedRecoveryKey =
        this.vault.getSecret(this.recoveryKeyVaultId(projectId)) || generateEmergencyRecoveryKey()
      const derived = deriveWorkspaceSubkeys(masterKey)
      const nowIso = new Date().toISOString()

      const slots: WorkspaceEncryptionMetadata['slots'] = {
        recovery: wrapMasterKeyWithRecoveryKey(masterKey, generatedRecoveryKey)
      }
      if (passphrase && passphrase.length > 0) {
        slots.passphrase = wrapMasterKeyWithPassphrase(masterKey, passphrase)
      } else if (!hasAdminPassword) {
        slots.unprotectedBootstrap = wrapMasterKeyForPasswordlessBootstrap(masterKey, projectId)
      }

      const newMeta: WorkspaceEncryptionMetadata = {
        version: 1,
        algorithm: 'AES-256-GCM',
        keyId: derived.keyId,
        commitmentTag: derived.commitmentTag,
        slots,
        createdAt: nowIso,
        updatedAt: nowIso
      }

      zeroizeDerivedKeys(derived)
      this.vault.setSecretBuffer(this.deviceKeyVaultId(projectId), masterKey)
      this.vault.setSecret(this.recoveryKeyVaultId(projectId), generatedRecoveryKey)
      this.setUnlockedState(projectId, masterKey, newMeta)
      zeroizeBuffer(masterKey)

      return {
        status: 'UNLOCKED',
        encryptionMeta: newMeta,
        metaChanged: true,
        newlyGeneratedRecoveryKey: generatedRecoveryKey
      }
    }

    // 2. Mevcut şifreli çalışma alanı: Öncelik sırasına göre WMK'yı çöz
    const existingMeta: WorkspaceEncryptionMetadata = {
      ...params.encryptionMeta,
      slots: { ...(params.encryptionMeta.slots || {}) }
    }
    let metaChanged = false

    // Öncelik A: Bu bilgisayardaki OS kasası (`safeStorage` / DPAPI / Keychain)
    const cachedDeviceKey = this.vault.getSecretBuffer(this.deviceKeyVaultId(projectId))
    if (
      cachedDeviceKey &&
      cachedDeviceKey.length === 32 &&
      verifyMasterKeyCommitment(cachedDeviceKey, existingMeta.commitmentTag)
    ) {
      if (hasAdminPassword && existingMeta.slots.unprotectedBootstrap) {
        // Parola tanımlanmışsa parolasız başlangıç yuvasını temizle (yalnızca parola/kurtarma/OS kasası kalsın)
        if (existingMeta.slots.passphrase || passphrase) {
          if (passphrase && !existingMeta.slots.passphrase) {
            existingMeta.slots.passphrase = wrapMasterKeyWithPassphrase(cachedDeviceKey, passphrase)
          }
          delete existingMeta.slots.unprotectedBootstrap
          existingMeta.updatedAt = new Date().toISOString()
          metaChanged = true
        }
      }
      this.setUnlockedState(projectId, cachedDeviceKey, existingMeta)
      zeroizeBuffer(cachedDeviceKey)
      return { status: 'UNLOCKED', encryptionMeta: existingMeta, metaChanged }
    }
    zeroizeBuffer(cachedDeviceKey)

    // Öncelik B: Sağlanan yönetici parolası (`slots.passphrase`)
    if (passphrase && existingMeta.slots.passphrase) {
      const unwrapped = unwrapMasterKeyWithPassphrase(existingMeta.slots.passphrase, passphrase)
      if (verifyMasterKeyCommitment(unwrapped, existingMeta.commitmentTag)) {
        this.vault.setSecretBuffer(this.deviceKeyVaultId(projectId), unwrapped)
        if (existingMeta.slots.unprotectedBootstrap) {
          delete existingMeta.slots.unprotectedBootstrap
          existingMeta.updatedAt = new Date().toISOString()
          metaChanged = true
        }
        this.setUnlockedState(projectId, unwrapped, existingMeta)
        zeroizeBuffer(unwrapped)
        return { status: 'UNLOCKED', encryptionMeta: existingMeta, metaChanged }
      }
      zeroizeBuffer(unwrapped)
    }

    // Öncelik C: Sağlanan Acil Kurtarma Anahtarı (`slots.recovery`)
    if (recoveryKey && existingMeta.slots.recovery) {
      const unwrapped = unwrapMasterKeyWithRecoveryKey(existingMeta.slots.recovery, recoveryKey)
      if (verifyMasterKeyCommitment(unwrapped, existingMeta.commitmentTag)) {
        this.vault.setSecretBuffer(this.deviceKeyVaultId(projectId), unwrapped)
        this.vault.setSecret(this.recoveryKeyVaultId(projectId), recoveryKey)
        this.setUnlockedState(projectId, unwrapped, existingMeta)
        zeroizeBuffer(unwrapped)
        return { status: 'UNLOCKED', encryptionMeta: existingMeta, metaChanged }
      }
      zeroizeBuffer(unwrapped)
    }

    // Öncelik D: Henüz yönetici parolası konulmamış çalışma alanı (`slots.unprotectedBootstrap`)
    if (!hasAdminPassword && existingMeta.slots.unprotectedBootstrap) {
      const unwrapped = unwrapMasterKeyFromPasswordlessBootstrap(
        existingMeta.slots.unprotectedBootstrap,
        projectId
      )
      if (verifyMasterKeyCommitment(unwrapped, existingMeta.commitmentTag)) {
        this.vault.setSecretBuffer(this.deviceKeyVaultId(projectId), unwrapped)
        this.setUnlockedState(projectId, unwrapped, existingMeta)
        zeroizeBuffer(unwrapped)
        return { status: 'UNLOCKED', encryptionMeta: existingMeta, metaChanged }
      }
      zeroizeBuffer(unwrapped)
    }

    // Yeni bir cihaza taşınmış parolalı `.temin` dosyası: Kullanıcı LockScreen'de parolasını girene kadar kilitli bekle
    this.clearActiveKeys()
    this.activeProjectId = projectId
    this.activeMeta = existingMeta
    this.status = 'LOCKED_PENDING_AUTH'
    return {
      status: 'LOCKED_PENDING_AUTH',
      encryptionMeta: existingMeta,
      metaChanged: false
    }
  }

  /**
   * Kullanıcı `db:login`, `db:setup-auth` veya parola değiştirme (`applyPassword`) akışında
   * doğrulandığında parola yuvasını (`slots.passphrase`) açar veya günceller ve `unprotectedBootstrap` yuvasını siler.
   */
  public bindOrUnlockWithPassphrase(
    passphrase: string
  ): { unlocked: boolean; metaChanged: boolean; encryptionMeta: WorkspaceEncryptionMetadata | null } {
    if (!this.activeProjectId || !this.activeMeta || !passphrase) {
      return { unlocked: this.status === 'UNLOCKED', metaChanged: false, encryptionMeta: this.activeMeta }
    }

    const projectId = this.activeProjectId
    const nextMeta: WorkspaceEncryptionMetadata = {
      ...this.activeMeta,
      slots: { ...(this.activeMeta.slots || {}) }
    }

    // Durum 1: Anahtar zaten bellekte açık (ilk parola kurulumu veya parola değişikliği -> O(1) yeniden sarma)
    if (this.status === 'UNLOCKED' && this.activeMasterKey) {
      nextMeta.slots.passphrase = wrapMasterKeyWithPassphrase(this.activeMasterKey, passphrase)
      if (nextMeta.slots.unprotectedBootstrap) {
        delete nextMeta.slots.unprotectedBootstrap
      }
      nextMeta.updatedAt = new Date().toISOString()
      this.activeMeta = nextMeta
      this.vault.setSecretBuffer(this.deviceKeyVaultId(projectId), this.activeMasterKey)
      return { unlocked: true, metaChanged: true, encryptionMeta: nextMeta }
    }

    // Durum 2: Yeni bir bilgisayarda (`LOCKED_PENDING_AUTH`) parola ile açma ve cihazı OS kasasına kaydetme
    if (nextMeta.slots.passphrase) {
      const unwrapped = unwrapMasterKeyWithPassphrase(nextMeta.slots.passphrase, passphrase)
      try {
        if (!verifyMasterKeyCommitment(unwrapped, nextMeta.commitmentTag)) {
          return { unlocked: false, metaChanged: false, encryptionMeta: this.activeMeta }
        }
        let metaChanged = false
        if (nextMeta.slots.unprotectedBootstrap) {
          delete nextMeta.slots.unprotectedBootstrap
          nextMeta.updatedAt = new Date().toISOString()
          metaChanged = true
        }
        this.vault.setSecretBuffer(this.deviceKeyVaultId(projectId), unwrapped)
        this.setUnlockedState(projectId, unwrapped, nextMeta)
        return { unlocked: true, metaChanged, encryptionMeta: nextMeta }
      } finally {
        zeroizeBuffer(unwrapped)
      }
    }

    return { unlocked: false, metaChanged: false, encryptionMeta: this.activeMeta }
  }

  /**
   * Acil Kurtarma Anahtarı (`TM36-...`) ile çalışma alanı şifresini açar ve opsiyonel yeni parolayı bağlar.
   */
  public unlockWithRecoveryKey(
    recoveryKey: string,
    newPassphrase?: string
  ): { unlocked: boolean; metaChanged: boolean; encryptionMeta: WorkspaceEncryptionMetadata | null } {
    if (!this.activeProjectId || !this.activeMeta?.slots?.recovery) {
      throw new Error('Bu çalışma alanında kurtarma anahtarı yuvası bulunamadı.')
    }
    const projectId = this.activeProjectId
    const recoverySlot = this.activeMeta.slots.recovery
    const nextMeta: WorkspaceEncryptionMetadata = {
      ...this.activeMeta,
      slots: { ...this.activeMeta.slots }
    }

    const unwrapped = unwrapMasterKeyWithRecoveryKey(recoverySlot, recoveryKey)
    try {
      if (!verifyMasterKeyCommitment(unwrapped, nextMeta.commitmentTag)) {
        throw new Error('Acil Kurtarma Anahtarı bu çalışma alanı ile eşleşmiyor.')
      }
      let metaChanged = false
      if (newPassphrase && newPassphrase.length > 0) {
        nextMeta.slots.passphrase = wrapMasterKeyWithPassphrase(unwrapped, newPassphrase)
        delete nextMeta.slots.unprotectedBootstrap
        nextMeta.updatedAt = new Date().toISOString()
        metaChanged = true
      }
      this.vault.setSecretBuffer(this.deviceKeyVaultId(projectId), unwrapped)
      this.vault.setSecret(this.recoveryKeyVaultId(projectId), recoveryKey)
      this.setUnlockedState(projectId, unwrapped, nextMeta)
      return { unlocked: true, metaChanged, encryptionMeta: nextMeta }
    } finally {
      zeroizeBuffer(unwrapped)
    }
  }

  /**
   * Bellek içindeki tüm ham ve türetilmiş şifreleme anahtarlarını sıfırlayarak kapatır.
   */
  public clearActiveKeys(): void {
    zeroizeBuffer(this.activeMasterKey)
    zeroizeDerivedKeys(this.activeDerivedKeys)
    this.activeMasterKey = null
    this.activeDerivedKeys = null
    this.activeProjectId = null
    this.activeMeta = null
    this.status = 'CLOSED'
  }
}

export const workspaceKeyring = new WorkspaceKeyringService()
