export const ENC_ENVELOPE_PREFIX = 'enc:v1:'
export const BIN_ATTACHMENT_MAGIC = 'TM36ENC1'
export const BIN_PACKAGE_MAGIC = 'TM36PKG1'
export const MIN_SECURE_APP_VERSION = '1.0.0-rc.123'

export type BlindIndexDomain = 'vkn' | 'tckn' | 'iban' | 'sicil' | 'email'

export interface DerivedWorkspaceKeys {
  /** 8 karakterlik kısa anahtar kimliği (hex) */
  keyId: string
  /** Tablo kolonları ve JSON snapshot'ları için 256-bit AES-GCM anahtarı */
  dekField: Buffer
  /** Arama ve tekillik (UNIQUE) kısıtları için 256-bit HMAC-SHA256 kör indeks anahtarı */
  bikIndex: Buffer
  /** Ek dosyalar (`attachments/*`) için 256-bit AES-GCM anahtarı */
  dekAttachment: Buffer
  /** Tüm `.temin` arşiv zarfı (`TM36PKG1`) için 256-bit AES-GCM anahtarı */
  dekArchive: Buffer
  /** Anahtar doğrulama taahhüt etiketi (açık anahtar içermez) */
  commitmentTag: string
}

export interface PassphraseKeySlot {
  kdf: 'scrypt'
  N: number
  r: number
  p: number
  salt: string
  iv: string
  tag: string
  wrappedKey: string
  updatedAt: string
}

export interface RecoveryKeySlot {
  kdf: 'hkdf-sha256'
  salt: string
  iv: string
  tag: string
  wrappedKey: string
  createdAt: string
}

export interface PortableDeviceFallbackSlot {
  /**
   * Yalnızca henüz `adminPassword` tanımlanmamış (parolasız) çalışma dosyalarında,
   * farklı bir süreç veya test ortamı tarafından açılabilmesi için opsiyonel taşınabilir yuva.
   * Kullanıcı yönetici parolası belirlediği anda (`applyPassword` / `db:setup-auth`)
   * bu yuva KALICI OLARAK SİLİNİR ve yalnızca OS Kasası + Parola + Kurtarma Anahtarı kalır.
   */
  kdf: 'hkdf-sha256'
  salt: string
  iv: string
  tag: string
  wrappedKey: string
}

export interface WorkspaceEncryptionMetadata {
  version: 1
  algorithm: 'AES-256-GCM'
  keyId: string
  commitmentTag: string
  slots: {
    passphrase?: PassphraseKeySlot
    recovery?: RecoveryKeySlot
    unprotectedBootstrap?: PortableDeviceFallbackSlot
  }
  createdAt: string
  updatedAt: string
}

export class CryptoIntegrityError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CryptoIntegrityError'
  }
}
