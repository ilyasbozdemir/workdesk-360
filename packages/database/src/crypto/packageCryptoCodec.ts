import crypto from 'crypto'
import {
  BIN_PACKAGE_MAGIC,
  CryptoIntegrityError,
  type DerivedWorkspaceKeys,
  type WorkspaceEncryptionMetadata
} from './types'

const MAGIC_BUF = Buffer.from(BIN_PACKAGE_MAGIC, 'ascii') // 8 bytes
const IV_BYTES = 12
const TAG_BYTES = 16
const MAX_HEADER_BYTES = 1024 * 64 // 64 KB güvenlik sınırı

export interface EncryptedPackageHeader {
  v: 1
  alg: 'AES-256-GCM'
  projectId: string
  encryption: WorkspaceEncryptionMetadata
}

/**
 * Verilen tamponun `TM36PKG1` opak şifreli `.temin` paketi olup olmadığını kontrol eder.
 */
export function isEncryptedPackageBuffer(buf: Buffer | null | undefined): boolean {
  if (!buf || !Buffer.isBuffer(buf) || buf.length < MAGIC_BUF.length + 4 + IV_BYTES + TAG_BYTES) {
    return false
  }
  return buf.subarray(0, MAGIC_BUF.length).equals(MAGIC_BUF)
}

/**
 * Şifreli `.temin` paketinin (`TM36PKG1`) açıkta yalnızca kriptografik anahtar yuvalarını
 * içeren başlığını (`projectId` + `encryption.slots`) çözer; gövdeyi açmaz.
 */
export function parseEncryptedPackageHeader(rawPackage: Buffer): {
  header: EncryptedPackageHeader
  headerEndOffset: number
  aad: Buffer
} {
  if (!isEncryptedPackageBuffer(rawPackage)) {
    throw new CryptoIntegrityError('Geçersiz TM36PKG1 şifreli paket formatı.')
  }
  const headerLen = rawPackage.readUInt32BE(MAGIC_BUF.length)
  if (headerLen === 0 || headerLen > MAX_HEADER_BYTES) {
    throw new CryptoIntegrityError('Şifreli paket başlık uzunluğu geçersiz.')
  }
  const headerStart = MAGIC_BUF.length + 4
  const headerEndOffset = headerStart + headerLen
  if (rawPackage.length < headerEndOffset + IV_BYTES + TAG_BYTES) {
    throw new CryptoIntegrityError('Şifreli paket eksik veya bozuk.')
  }

  let parsed: EncryptedPackageHeader
  try {
    parsed = JSON.parse(rawPackage.subarray(headerStart, headerEndOffset).toString('utf8'))
  } catch {
    throw new CryptoIntegrityError('Şifreli paket başlığı JSON olarak okunamadı.')
  }

  if (
    !parsed ||
    parsed.v !== 1 ||
    parsed.alg !== 'AES-256-GCM' ||
    !parsed.projectId ||
    !parsed.encryption ||
    parsed.encryption.version !== 1
  ) {
    throw new CryptoIntegrityError('Desteklenmeyen veya bozuk TM36PKG1 başlık yapısı.')
  }

  return {
    header: parsed,
    headerEndOffset,
    aad: rawPackage.subarray(0, headerEndOffset)
  }
}

/**
 * Ham ZIP `.temin` arşivini `TM36PKG1` opak AES-256-GCM zarfına sarar.
 * Diskte veya Google Drive'da `.zip`, `meta.json`, `database.sqlite`, kurum adı veya tablo adı görünmez.
 *
 * İkili Düzen:
 * `[8B 'TM36PKG1'][4B headerLen BE][headerJson UTF-8][12B IV][16B AuthTag][Ciphertext]`
 */
export function encryptPackageBuffer(
  zipBuffer: Buffer,
  keys: DerivedWorkspaceKeys,
  projectId: string,
  encryption: WorkspaceEncryptionMetadata
): Buffer {
  if (!Buffer.isBuffer(zipBuffer) || zipBuffer.length === 0) {
    throw new Error('Şifrelenecek arşiv verisi boş.')
  }
  if (!projectId) {
    throw new Error('TM36PKG1 paketi için geçerli projectId gereklidir.')
  }

  const header: EncryptedPackageHeader = {
    v: 1,
    alg: 'AES-256-GCM',
    projectId,
    encryption
  }
  const headerBytes = Buffer.from(JSON.stringify(header), 'utf8')
  const lenBuf = Buffer.alloc(4)
  lenBuf.writeUInt32BE(headerBytes.length, 0)

  const aad = Buffer.concat([MAGIC_BUF, lenBuf, headerBytes])
  const iv = crypto.randomBytes(IV_BYTES)
  const cipher = crypto.createCipheriv('aes-256-gcm', keys.dekArchive, iv)
  cipher.setAAD(aad)
  const ct = Buffer.concat([cipher.update(zipBuffer), cipher.final()])
  const tag = cipher.getAuthTag()

  return Buffer.concat([aad, iv, tag, ct])
}

/**
 * `TM36PKG1` opak AES-256-GCM zarfını doğrular ve içindeki ham ZIP tamponunu döndürür.
 * Herhangi bir başlık veya gövde baytı değiştirilirse `CryptoIntegrityError` fırlatılır.
 */
export function decryptPackageBuffer(rawPackage: Buffer, keys: DerivedWorkspaceKeys): Buffer {
  const { headerEndOffset, aad } = parseEncryptedPackageHeader(rawPackage)
  const iv = rawPackage.subarray(headerEndOffset, headerEndOffset + IV_BYTES)
  const tag = rawPackage.subarray(headerEndOffset + IV_BYTES, headerEndOffset + IV_BYTES + TAG_BYTES)
  const ct = rawPackage.subarray(headerEndOffset + IV_BYTES + TAG_BYTES)

  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', keys.dekArchive, iv)
    decipher.setAAD(aad)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(ct), decipher.final()])
  } catch {
    throw new CryptoIntegrityError(
      'Şifreli .temin paketi doğrulanamadı (anahtar uyuşmuyor veya dosya değiştirilmiş).'
    )
  }
}

/**
 * Basit semver karşılaştırması ile arşiv sürümünün `1.0.0-rc.123` öncesi olup olmadığını kontrol eder.
 * (`<= 1.0.0-rc.122` dosyalar düz ZIP / korumasız olabileceğinden güvenlik yükseltme uyarısı üretilir.)
 */
export function isLegacyInsecureAppVersion(version: string | null | undefined): boolean {
  if (!version || typeof version !== 'string') return true
  const v = version.trim().toLowerCase()
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-rc\.(\d+))?/.exec(v)
  if (!match) return true
  const major = parseInt(match[1]!, 10)
  const minor = parseInt(match[2]!, 10)
  const patch = parseInt(match[3]!, 10)
  const rc = match[4] !== undefined ? parseInt(match[4], 10) : null

  if (major > 1) return false
  if (major < 1) return true
  if (minor > 0) return false
  if (patch > 0) return false
  // 1.0.0 kararlı sürüm veya >= rc.123 güvenli kabul edilir
  if (rc === null) return false
  return rc < 123
}
