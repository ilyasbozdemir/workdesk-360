import crypto from 'crypto'
import {
  CryptoIntegrityError,
  type DerivedWorkspaceKeys,
  type PassphraseKeySlot,
  type PortableDeviceFallbackSlot,
  type RecoveryKeySlot
} from './types'

const MASTER_KEY_BYTES = 32
const SCRYPT_N = 32768
const SCRYPT_R = 8
const SCRYPT_P = 1
const SCRYPT_MAXMEM = 64 * 1024 * 1024

// Karışıklığa yol açmayan (0/O, 1/I/L çıkarılmış) Base32 karakter kümesi
const RECOVERY_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'

const BOOTSTRAP_CONTEXT_PEPPER = 'temin360:v1:passwordless-workspace-envelope'

export function generateWorkspaceMasterKey(): Buffer {
  return crypto.randomBytes(MASTER_KEY_BYTES)
}

export function deriveWorkspaceSubkeys(masterKey: Buffer): DerivedWorkspaceKeys {
  if (!Buffer.isBuffer(masterKey) || masterKey.length !== MASTER_KEY_BYTES) {
    throw new Error('WorkspaceMasterKey tam olarak 32 byte (256-bit) olmalıdır.')
  }

  const salt = Buffer.from('temin360:hkdf:v1:subkey-derivation', 'utf8')
  const keyIdBuf = Buffer.from(
    crypto.hkdfSync('sha256', masterKey, salt, Buffer.from('temin360:v1:key-id', 'utf8'), 16)
  )
  const dekField = Buffer.from(
    crypto.hkdfSync(
      'sha256',
      masterKey,
      salt,
      Buffer.from('temin360:v1:field-aes256gcm', 'utf8'),
      32
    )
  )
  const bikIndex = Buffer.from(
    crypto.hkdfSync(
      'sha256',
      masterKey,
      salt,
      Buffer.from('temin360:v1:blind-index-hmac', 'utf8'),
      32
    )
  )
  const dekAttachment = Buffer.from(
    crypto.hkdfSync(
      'sha256',
      masterKey,
      salt,
      Buffer.from('temin360:v1:attachment-aes256gcm', 'utf8'),
      32
    )
  )
  const dekArchive = Buffer.from(
    crypto.hkdfSync(
      'sha256',
      masterKey,
      salt,
      Buffer.from('temin360:v1:archive-aes256gcm', 'utf8'),
      32
    )
  )
  const commitmentBuf = Buffer.from(
    crypto.hkdfSync(
      'sha256',
      masterKey,
      salt,
      Buffer.from('temin360:v1:key-commitment', 'utf8'),
      32
    )
  )

  return {
    keyId: keyIdBuf.toString('hex').slice(0, 8),
    dekField,
    bikIndex,
    dekAttachment,
    dekArchive,
    commitmentTag: commitmentBuf.toString('hex')
  }
}

export function verifyMasterKeyCommitment(masterKey: Buffer, expectedCommitmentTag: string): boolean {
  const derived = deriveWorkspaceSubkeys(masterKey)
  try {
    const a = Buffer.from(derived.commitmentTag, 'hex')
    const b = Buffer.from(expectedCommitmentTag, 'hex')
    return a.length === b.length && crypto.timingSafeEqual(a, b)
  } catch {
    return false
  } finally {
    zeroizeDerivedKeys(derived)
  }
}

export function zeroizeBuffer(buf: Buffer | null | undefined): void {
  if (buf && Buffer.isBuffer(buf)) {
    buf.fill(0)
  }
}

export function zeroizeDerivedKeys(keys: DerivedWorkspaceKeys | null | undefined): void {
  if (!keys) return
  zeroizeBuffer(keys.dekField)
  zeroizeBuffer(keys.bikIndex)
  zeroizeBuffer(keys.dekAttachment)
  zeroizeBuffer(keys.dekArchive)
}

export function wrapMasterKeyWithPassphrase(
  masterKey: Buffer,
  passphrase: string
): PassphraseKeySlot {
  if (!passphrase || passphrase.length === 0) {
    throw new Error('Anahtar sarma işlemi için boş olmayan bir parola gereklidir.')
  }
  const salt = crypto.randomBytes(32)
  const kek = crypto.scryptSync(passphrase, salt, 32, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: SCRYPT_MAXMEM
  })
  try {
    const iv = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv('aes-256-gcm', kek, iv)
    cipher.setAAD(Buffer.from('temin360:v1:slot:passphrase', 'utf8'))
    const wrapped = Buffer.concat([cipher.update(masterKey), cipher.final()])
    const tag = cipher.getAuthTag()
    return {
      kdf: 'scrypt',
      N: SCRYPT_N,
      r: SCRYPT_R,
      p: SCRYPT_P,
      salt: salt.toString('base64url'),
      iv: iv.toString('base64url'),
      tag: tag.toString('base64url'),
      wrappedKey: wrapped.toString('base64url'),
      updatedAt: new Date().toISOString()
    }
  } finally {
    kek.fill(0)
  }
}

export function unwrapMasterKeyWithPassphrase(
  slot: PassphraseKeySlot,
  passphrase: string
): Buffer {
  const salt = Buffer.from(slot.salt, 'base64url')
  const iv = Buffer.from(slot.iv, 'base64url')
  const tag = Buffer.from(slot.tag, 'base64url')
  const wrapped = Buffer.from(slot.wrappedKey, 'base64url')
  const kek = crypto.scryptSync(passphrase, salt, 32, {
    N: slot.N || SCRYPT_N,
    r: slot.r || SCRYPT_R,
    p: slot.p || SCRYPT_P,
    maxmem: SCRYPT_MAXMEM
  })
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', kek, iv)
    decipher.setAAD(Buffer.from('temin360:v1:slot:passphrase', 'utf8'))
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(wrapped), decipher.final()])
  } catch {
    throw new CryptoIntegrityError('Parola ile çalışma alanı şifreleme anahtarı çözülemedi.')
  } finally {
    kek.fill(0)
  }
}

/**
 * 256-bit entropili okunabilir Acil Kurtarma Anahtarı üretir:
 * Örn: TM36-ABCD-EFGH-JKLM-NPQR-STUV-WXYZ-2345-6789
 */
export function generateEmergencyRecoveryKey(): string {
  const random = crypto.randomBytes(32)
  const chars: string[] = []
  for (let i = 0; i < 32; i++) {
    chars.push(RECOVERY_ALPHABET[random[i]! % RECOVERY_ALPHABET.length]!)
  }
  random.fill(0)
  const groups: string[] = ['TM36']
  for (let i = 0; i < 32; i += 4) {
    groups.push(chars.slice(i, i + 4).join(''))
  }
  return groups.join('-')
}

export function normalizeRecoveryKey(raw: string): string {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
}

export function wrapMasterKeyWithRecoveryKey(
  masterKey: Buffer,
  recoveryKey: string
): RecoveryKeySlot {
  const clean = normalizeRecoveryKey(recoveryKey)
  if (clean.length < 20) {
    throw new Error('Geçersiz Acil Kurtarma Anahtarı uzunluğu.')
  }
  const salt = crypto.randomBytes(32)
  const kek = Buffer.from(
    crypto.hkdfSync(
      'sha256',
      Buffer.from(clean, 'utf8'),
      salt,
      Buffer.from('temin360:v1:recovery-kek', 'utf8'),
      32
    )
  )
  try {
    const iv = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv('aes-256-gcm', kek, iv)
    cipher.setAAD(Buffer.from('temin360:v1:slot:recovery', 'utf8'))
    const wrapped = Buffer.concat([cipher.update(masterKey), cipher.final()])
    const tag = cipher.getAuthTag()
    return {
      kdf: 'hkdf-sha256',
      salt: salt.toString('base64url'),
      iv: iv.toString('base64url'),
      tag: tag.toString('base64url'),
      wrappedKey: wrapped.toString('base64url'),
      createdAt: new Date().toISOString()
    }
  } finally {
    kek.fill(0)
  }
}

export function unwrapMasterKeyWithRecoveryKey(
  slot: RecoveryKeySlot,
  recoveryKey: string
): Buffer {
  const clean = normalizeRecoveryKey(recoveryKey)
  const salt = Buffer.from(slot.salt, 'base64url')
  const iv = Buffer.from(slot.iv, 'base64url')
  const tag = Buffer.from(slot.tag, 'base64url')
  const wrapped = Buffer.from(slot.wrappedKey, 'base64url')
  const kek = Buffer.from(
    crypto.hkdfSync(
      'sha256',
      Buffer.from(clean, 'utf8'),
      salt,
      Buffer.from('temin360:v1:recovery-kek', 'utf8'),
      32
    )
  )
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', kek, iv)
    decipher.setAAD(Buffer.from('temin360:v1:slot:recovery', 'utf8'))
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(wrapped), decipher.final()])
  } catch {
    throw new CryptoIntegrityError('Acil Kurtarma Anahtarı geçersiz veya bozuk.')
  } finally {
    kek.fill(0)
  }
}

export function wrapMasterKeyForPasswordlessBootstrap(
  masterKey: Buffer,
  projectId: string
): PortableDeviceFallbackSlot {
  const salt = crypto.randomBytes(32)
  const kek = Buffer.from(
    crypto.hkdfSync(
      'sha256',
      Buffer.from(`${BOOTSTRAP_CONTEXT_PEPPER}:${projectId}`, 'utf8'),
      salt,
      Buffer.from('temin360:v1:bootstrap-kek', 'utf8'),
      32
    )
  )
  try {
    const iv = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv('aes-256-gcm', kek, iv)
    cipher.setAAD(Buffer.from(`temin360:v1:slot:bootstrap:${projectId}`, 'utf8'))
    const wrapped = Buffer.concat([cipher.update(masterKey), cipher.final()])
    const tag = cipher.getAuthTag()
    return {
      kdf: 'hkdf-sha256',
      salt: salt.toString('base64url'),
      iv: iv.toString('base64url'),
      tag: tag.toString('base64url'),
      wrappedKey: wrapped.toString('base64url')
    }
  } finally {
    kek.fill(0)
  }
}

export function unwrapMasterKeyFromPasswordlessBootstrap(
  slot: PortableDeviceFallbackSlot,
  projectId: string
): Buffer {
  const salt = Buffer.from(slot.salt, 'base64url')
  const iv = Buffer.from(slot.iv, 'base64url')
  const tag = Buffer.from(slot.tag, 'base64url')
  const wrapped = Buffer.from(slot.wrappedKey, 'base64url')
  const kek = Buffer.from(
    crypto.hkdfSync(
      'sha256',
      Buffer.from(`${BOOTSTRAP_CONTEXT_PEPPER}:${projectId}`, 'utf8'),
      salt,
      Buffer.from('temin360:v1:bootstrap-kek', 'utf8'),
      32
    )
  )
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', kek, iv)
    decipher.setAAD(Buffer.from(`temin360:v1:slot:bootstrap:${projectId}`, 'utf8'))
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(wrapped), decipher.final()])
  } catch {
    throw new CryptoIntegrityError('Parolasız başlangıç anahtar yuvası doğrulanamadı.')
  } finally {
    kek.fill(0)
  }
}
