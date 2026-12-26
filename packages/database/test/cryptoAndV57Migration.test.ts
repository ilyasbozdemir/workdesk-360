import { describe, expect, it } from 'vitest'
import Database from 'better-sqlite3'
import {
  AuditIntegrityVerifier,
  computeBlindIndex,
  decryptFieldValue,
  decryptQueryResultRow,
  deriveWorkspaceSubkeys,
  encryptAttachmentBuffer,
  decryptAttachmentBuffer,
  encryptExistingDatabaseRecords,
  encryptFieldValue,
  generateEmergencyRecoveryKey,
  generateWorkspaceMasterKey,
  initializeDatabase,
  isEncryptedEnvelope,
  isEncryptedPackageBuffer,
  isLegacyInsecureAppVersion,
  parseEncryptedPackageHeader,
  encryptPackageBuffer,
  decryptPackageBuffer,
  rewriteParameterizedSqlForCrypto,
  unwrapMasterKeyWithPassphrase,
  unwrapMasterKeyWithRecoveryKey,
  verifyMasterKeyCommitment,
  wrapMasterKeyWithPassphrase,
  wrapMasterKeyWithRecoveryKey
} from '../src/index'

describe('v57 Field-Level AES-256-GCM Encryption & Blind Indexing', () => {
  it('encrypts/decrypts field values and rejects cross-column ciphertext transplanting', () => {
    const wmk = generateWorkspaceMasterKey()
    const keys = deriveWorkspaceSubkeys(wmk)

    const ct = encryptFieldValue('TR330006100519786457841326', keys, 'TANIM_Firma.iban')
    expect(isEncryptedEnvelope(ct)).toBe(true)
    expect(ct).not.toContain('TR330006100519786457841326')

    expect(decryptFieldValue(ct, keys, { expectedScope: 'TANIM_Firma.iban' })).toBe(
      'TR330006100519786457841326'
    )
    expect(() =>
      decryptFieldValue(ct, keys, { expectedScope: 'TANIM_FirmaBankaHesabi.iban' })
    ).toThrow()
    // Without expectedScope, self-describing AAD still allows COALESCE/alias decryption
    expect(decryptFieldValue(ct, keys)).toBe('TR330006100519786457841326')

    // Tampered ciphertext must fail GCM authentication
    const parts = ct.split(':')
    const last = parts[parts.length - 1]!
    parts[parts.length - 1] = (last[0] === 'A' ? 'B' : 'A') + last.slice(1)
    expect(() => decryptFieldValue(parts.join(':'), keys, { expectedScope: 'TANIM_Firma.iban' })).toThrow()
  })

  it('encrypts/decrypts attachment buffers with magic header and rejects tampering', () => {
    const wmk = generateWorkspaceMasterKey()
    const keys = deriveWorkspaceSubkeys(wmk)
    const plain = Buffer.from('%PDF-1.4 gizli teklif icerigi 12345678901', 'utf-8')
    const enc = encryptAttachmentBuffer(plain, keys)

    expect(enc.subarray(0, 8).toString('ascii')).toBe('TM36ENC1')
    expect(enc.includes(Buffer.from('gizli teklif'))).toBe(false)
    expect(decryptAttachmentBuffer(enc, keys).equals(plain)).toBe(true)
    const corrupted = Buffer.from(enc)
    corrupted[corrupted.length - 1] = corrupted[corrupted.length - 1]! ^ 0xff
    expect(() => decryptAttachmentBuffer(corrupted, keys)).toThrow()
  })

  it('wraps and unwraps WMK with passphrase and emergency recovery key', () => {
    const wmk = generateWorkspaceMasterKey()
    const keys = deriveWorkspaceSubkeys(wmk)
    const recovery = generateEmergencyRecoveryKey()
    expect(recovery.startsWith('TM36-')).toBe(true)

    const passSlot = wrapMasterKeyWithPassphrase(wmk, 'CokGucluParola!2026')
    const unwrappedByPass = unwrapMasterKeyWithPassphrase(passSlot, 'CokGucluParola!2026')
    expect(verifyMasterKeyCommitment(unwrappedByPass, keys.commitmentTag)).toBe(true)
    expect(() => unwrapMasterKeyWithPassphrase(passSlot, 'YanlisParola')).toThrow()

    const recSlot = wrapMasterKeyWithRecoveryKey(wmk, recovery)
    const unwrappedByRec = unwrapMasterKeyWithRecoveryKey(recSlot, recovery)
    expect(verifyMasterKeyCommitment(unwrappedByRec, keys.commitmentTag)).toBe(true)
  })

  it('produces deterministic normalized HMAC blind indexes and enforces uniqueness on encrypted TANIM_Firma', () => {
    const db = new Database(':memory:')
    try {
      db.pragma('foreign_keys = ON')
      initializeDatabase(db, 'Güvenlik Test Belediyesi', '1.0.0-rc.122', 'temin360-desktop')

      const wmk = generateWorkspaceMasterKey()
      const keys = deriveWorkspaceSubkeys(wmk)

      const insertSql = `INSERT INTO TANIM_Firma (unvan, vergi_no, iban, telefon, email, adres) VALUES (?, ?, ?, ?, ?, ?)`
      const t1 = rewriteParameterizedSqlForCrypto(
        insertSql,
        [
          'Örnek Teknoloji A.Ş.',
          '1234567890',
          'TR33 0006 1005 1978 6457 8413 26',
          '0532 111 22 33',
          'info@ornekteknoloji.example',
          'Atatürk Cad. No: 42 Çankaya'
        ],
        keys
      )
      db.prepare(t1.sql).run(...t1.params)

      // Raw DB row must store encrypted envelopes and blind indexes, never plaintext secrets
      const rawRow = db.prepare('SELECT * FROM TANIM_Firma LIMIT 1').get() as Record<string, unknown>
      expect(rawRow.unvan).toBe('Örnek Teknoloji A.Ş.')
      expect(isEncryptedEnvelope(rawRow.vergi_no)).toBe(true)
      expect(isEncryptedEnvelope(rawRow.iban)).toBe(true)
      expect(isEncryptedEnvelope(rawRow.telefon)).toBe(true)
      expect(isEncryptedEnvelope(rawRow.email)).toBe(true)
      expect(isEncryptedEnvelope(rawRow.adres)).toBe(true)
      expect(rawRow.vergi_no_bidx).toBe(computeBlindIndex('1234567890', keys, 'vkn'))
      expect(rawRow.iban_bidx).toBe(
        computeBlindIndex('TR33 0006 1005 1978 6457 8413 26', keys, 'iban')
      )

      // Parameterized WHERE lookup transparently uses blind index
      const findSql = rewriteParameterizedSqlForCrypto(
        `SELECT * FROM TANIM_Firma WHERE vergi_no = ?`,
        ['1234567890'],
        keys
      )
      expect(findSql.sql).toContain('vergi_no_bidx')
      const foundRaw = db.prepare(findSql.sql).get(...findSql.params) as Record<string, unknown>
      const found = decryptQueryResultRow(foundRaw, keys)
      expect(found.vergi_no).toBe('1234567890')
      expect(found.iban).toBe('TR33 0006 1005 1978 6457 8413 26')
      expect(found.email).toBe('info@ornekteknoloji.example')

      // Duplicate VKN must be rejected by partial unique blind index
      const dup = rewriteParameterizedSqlForCrypto(
        `INSERT INTO TANIM_Firma (unvan, vergi_no) VALUES (?, ?)`,
        ['İkinci Firma Ltd.', '1234567890'],
        keys
      )
      expect(() => db.prepare(dup.sql).run(...dup.params)).toThrow(/UNIQUE/)
    } finally {
      db.close()
    }
  })

  it('encrypts existing plaintext records in place, strips leaks from raw sqlite buffer, and keeps audit chain valid', () => {
    const db = new Database(':memory:')
    try {
      db.pragma('foreign_keys = ON')
      db.pragma('secure_delete = ON')
      initializeDatabase(db, 'Migrasyon Test Belediyesi', '1.0.0-rc.122', 'temin360-desktop')

      // Insert legacy plaintext data
      db.prepare(
        `INSERT INTO TANIM_Firma (unvan, vergi_no, iban, telefon, email, adres) VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        'Eski Tedarikçi Ltd.',
        '9876543210',
        'TR330006100519786457841326',
        '05339998877',
        'gizli@tedarik.example',
        'Gizli Sokak No:99'
      )
      db.prepare(
        `INSERT INTO TANIM_Personel (ad_soyad, sicil_no, telefon, eposta) VALUES (?, ?, ?, ?)`
      ).run('Ayşe Demir', 'SCL-4455', '05441234567', 'ayse.demir@kurum.example')

      const wmk = generateWorkspaceMasterKey()
      const keys = deriveWorkspaceSubkeys(wmk)
      const res = encryptExistingDatabaseRecords(db, keys)
      expect(res.encryptedCells).toBeGreaterThanOrEqual(8)

      // Calling twice must be idempotent (0 newly encrypted cells)
      const res2 = encryptExistingDatabaseRecords(db, keys)
      expect(res2.encryptedCells).toBe(0)

      // Raw binary database scan (with VACUUM) must contain zero plaintext secrets
      db.exec('VACUUM;')
      const rawDbBytes = db.serialize()
      for (const secret of [
        '9876543210',
        'TR330006100519786457841326',
        '05339998877',
        'gizli@tedarik.example',
        'Gizli Sokak No:99',
        'SCL-4455',
        '05441234567',
        'ayse.demir@kurum.example'
      ]) {
        expect(rawDbBytes.includes(Buffer.from(secret, 'utf-8')), `Leak found: ${secret}`).toBe(
          false
        )
      }

      // Audit chain must still verify as valid after PII encryption + reseal
      const verify = AuditIntegrityVerifier.verifyChain(db)
      expect(verify.isValid).toBe(true)
    } finally {
      db.close()
    }
  })

  it('wraps workspace archive in opaque TM36PKG1 envelope with zero ZIP/SQLite/institution leakage and detects tampering', () => {
    const wmk = generateWorkspaceMasterKey()
    const keys = deriveWorkspaceSubkeys(wmk)
    const recovery = generateEmergencyRecoveryKey()
    const passSlot = wrapMasterKeyWithPassphrase(wmk, 'CokGucluParola!2026')
    const recSlot = wrapMasterKeyWithRecoveryKey(wmk, recovery)
    const encMeta = {
      version: 1 as const,
      algorithm: 'AES-256-GCM' as const,
      keyId: keys.keyId,
      commitmentTag: keys.commitmentTag,
      slots: { passphrase: passSlot, recovery: recSlot },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
    const fakeZip = Buffer.from(
      'PK\x03\x04meta.json database.sqlite Kadikoy Belediyesi DENIZ REKLAM URUNLERI',
      'utf8'
    )
    const pkg = encryptPackageBuffer(fakeZip, keys, '11111111-2222-3333-4444-555555555555', encMeta)

    expect(isEncryptedPackageBuffer(pkg)).toBe(true)
    // Must not start with ZIP magic or leak filenames/content
    expect(pkg.subarray(0, 2).toString('ascii')).not.toBe('PK')
    expect(pkg.includes(Buffer.from('database.sqlite'))).toBe(false)
    expect(pkg.includes(Buffer.from('meta.json'))).toBe(false)
    expect(pkg.includes(Buffer.from('Kadikoy Belediyesi'))).toBe(false)
    expect(pkg.includes(Buffer.from('DENIZ REKLAM'))).toBe(false)

    // Header exposes only cryptographic slot metadata
    const parsed = parseEncryptedPackageHeader(pkg)
    expect(parsed.header.projectId).toBe('11111111-2222-3333-4444-555555555555')
    expect(parsed.header.encryption.slots.passphrase).toBeDefined()

    // Roundtrip succeeds
    expect(decryptPackageBuffer(pkg, keys).equals(fakeZip)).toBe(true)

    // Tampering ciphertext fails GCM auth tag
    const tampered = Buffer.from(pkg)
    tampered[tampered.length - 1] = tampered[tampered.length - 1]! ^ 0xff
    expect(() => decryptPackageBuffer(tampered, keys)).toThrow()

    // Legacy version check: <= 1.0.0-rc.122 is insecure
    expect(isLegacyInsecureAppVersion('1.0.0-rc.122')).toBe(true)
    expect(isLegacyInsecureAppVersion('1.0.0-rc.10')).toBe(true)
    expect(isLegacyInsecureAppVersion('1.0.0-rc.123')).toBe(false)
    expect(isLegacyInsecureAppVersion('1.0.0')).toBe(false)
  })
})
