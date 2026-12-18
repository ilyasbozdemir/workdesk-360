import crypto from 'crypto'
import {
  BIN_ATTACHMENT_MAGIC,
  CryptoIntegrityError,
  ENC_ENVELOPE_PREFIX,
  type DerivedWorkspaceKeys
} from './types'

const IV_BYTES = 12
const TAG_BYTES = 16
const MAGIC_BUF = Buffer.from(BIN_ATTACHMENT_MAGIC, 'ascii') // 8 bytes

export function isEncryptedEnvelope(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(ENC_ENVELOPE_PREFIX)
}

export function buildFieldScope(tableName: string, columnName: string): string {
  return `${tableName}.${columnName}`
}

/**
 * Tek bir metin/JSON değerini AES-256-GCM + AAD (`enc:v1:<kid>:<scope_b64url>`) ile şifreler.
 * - `null`, `undefined` ve boş metin (`''`) olduğu gibi korunur (SQL `IS NULL` ve `!= ''` uyumu).
 * - Zaten `enc:v1:` zarfındaysa çift şifreleme yapılmaz (idempotent).
 */
export function encryptFieldValue(
  plaintext: string | null | undefined,
  keys: DerivedWorkspaceKeys,
  scope: string
): string | null | undefined {
  if (plaintext === null || plaintext === undefined) return plaintext
  const str = String(plaintext)
  if (str.length === 0) return ''
  if (isEncryptedEnvelope(str)) return str

  const scopeB64 = Buffer.from(scope, 'utf8').toString('base64url')
  const header = `enc:v1:${keys.keyId}:${scopeB64}`
  const iv = crypto.randomBytes(IV_BYTES)

  const cipher = crypto.createCipheriv('aes-256-gcm', keys.dekField, iv)
  cipher.setAAD(Buffer.from(header, 'utf8'))
  const ciphertext = Buffer.concat([cipher.update(str, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()

  return `${header}:${iv.toString('base64url')}:${tag.toString('base64url')}:${ciphertext.toString('base64url')}`
}

export interface DecryptFieldOptions {
  /** Doğrudan tablo okumasında şifreli hücrenin başka kolondan kopyalanmadığını doğrular */
  expectedScope?: string
  /** Anahtar uyuşmazlığında veya bozuk zarfta hata fırlat (varsayılan: true) */
  strict?: boolean
}

/**
 * `enc:v1:<kid>:<scope_b64url>:<iv>:<tag>:<ct>` zarfını doğrular ve çözer.
 * Düz metin kayıtları (migrasyon öncesi dual-read) dokunmadan döndürür.
 */
export function decryptFieldValue(
  value: string | null | undefined,
  keys: DerivedWorkspaceKeys,
  options?: DecryptFieldOptions
): string | null | undefined {
  if (value === null || value === undefined) return value
  if (!isEncryptedEnvelope(value)) return value

  const strict = options?.strict !== false
  const parts = value.split(':')
  // parts: ['enc', 'v1', kid, scopeB64, ivB64, tagB64, ctB64]
  if (parts.length !== 7 || parts[0] !== 'enc' || parts[1] !== 'v1') {
    if (strict) {
      throw new CryptoIntegrityError('Geçersiz şifreli veri zarfı formatı.')
    }
    return value
  }

  const [, , kid, scopeB64, ivB64, tagB64, ctB64] = parts as [
    string,
    string,
    string,
    string,
    string,
    string,
    string
  ]

  let decodedScope = ''
  try {
    decodedScope = Buffer.from(scopeB64, 'base64url').toString('utf8')
  } catch {
    if (strict) throw new CryptoIntegrityError('Şifreli veri kapsam başlığı bozuk.')
    return value
  }

  if (options?.expectedScope && decodedScope !== options.expectedScope) {
    throw new CryptoIntegrityError(
      `Kriptografik bağlam uyuşmazlığı (Ciphertext Transplanting engellendi): beklenen '${options.expectedScope}', bulunan '${decodedScope}'.`
    )
  }

  try {
    const header = `enc:v1:${kid}:${scopeB64}`
    const iv = Buffer.from(ivB64, 'base64url')
    const tag = Buffer.from(tagB64, 'base64url')
    const ct = Buffer.from(ctB64, 'base64url')
    if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
      throw new CryptoIntegrityError('Geçersiz IV veya GCM etiket uzunluğu.')
    }

    const decipher = crypto.createDecipheriv('aes-256-gcm', keys.dekField, iv)
    decipher.setAAD(Buffer.from(header, 'utf8'))
    decipher.setAuthTag(tag)
    const plainBuf = Buffer.concat([decipher.update(ct), decipher.final()])
    return plainBuf.toString('utf8')
  } catch (err) {
    if (strict) {
      if (err instanceof CryptoIntegrityError) throw err
      throw new CryptoIntegrityError(
        `Şifreli alan doğrulanamadı veya anahtar uyuşmuyor (${decodedScope}).`
      )
    }
    return value
  }
}

/**
 * Ek dosyaların (`attachments/*`) şifreli ikili zarf formatında olup olmadığını kontrol eder.
 * İkili Düzen: [8B 'TM36ENC1'][8B keyId][12B IV][16B AuthTag][N byte Ciphertext]
 */
export function isEncryptedAttachmentBuffer(buf: Buffer | null | undefined): boolean {
  if (!buf || !Buffer.isBuffer(buf) || buf.length < 44) return false
  return buf.subarray(0, 8).equals(MAGIC_BUF)
}

export function encryptAttachmentBuffer(plainBuffer: Buffer, keys: DerivedWorkspaceKeys): Buffer {
  if (isEncryptedAttachmentBuffer(plainBuffer)) return plainBuffer
  const kidBuf = Buffer.from(keys.keyId.padEnd(8, '0').slice(0, 8), 'ascii')
  const iv = crypto.randomBytes(IV_BYTES)
  const aad = Buffer.concat([MAGIC_BUF, kidBuf])
  const cipher = crypto.createCipheriv('aes-256-gcm', keys.dekAttachment, iv)
  cipher.setAAD(aad)
  const ct = Buffer.concat([cipher.update(plainBuffer), cipher.final()])
  const tag = cipher.getAuthTag()
  return Buffer.concat([MAGIC_BUF, kidBuf, iv, tag, ct])
}

export function decryptAttachmentBuffer(rawBuffer: Buffer, keys: DerivedWorkspaceKeys): Buffer {
  if (!isEncryptedAttachmentBuffer(rawBuffer)) {
    // Geriye dönük uyumluluk: henüz şifrelenmemiş eski ek dosya
    return rawBuffer
  }
  const kidBuf = rawBuffer.subarray(8, 16)
  const iv = rawBuffer.subarray(16, 28)
  const tag = rawBuffer.subarray(28, 44)
  const ct = rawBuffer.subarray(44)
  const aad = Buffer.concat([MAGIC_BUF, kidBuf])
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', keys.dekAttachment, iv)
    decipher.setAAD(aad)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(ct), decipher.final()])
  } catch {
    throw new CryptoIntegrityError('Şifreli ek dosya doğrulanamadı veya anahtar uyuşmuyor.')
  }
}
