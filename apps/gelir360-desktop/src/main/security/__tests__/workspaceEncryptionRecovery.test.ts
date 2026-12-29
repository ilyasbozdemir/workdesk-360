import { describe, expect, it } from 'vitest'
import {
  CryptoIntegrityError,
  decryptFieldValue,
  deriveWorkspaceSubkeys,
  encryptFieldValue,
  generateWorkspaceMasterKey,
  wrapMasterKeyWithPassphrase,
  unwrapMasterKeyWithPassphrase,
  isEncryptedEnvelope
} from '@dt/database'
import { WorkspaceKeyringService } from '../workspaceKeyring'
import type { LocalSecretVault } from '../localSecretVault'

function createInMemoryVault(): LocalSecretVault {
  const strings = new Map<string, string>()
  const buffers = new Map<string, Buffer>()
  return {
    getSecret: (k: string) => strings.get(k) ?? null,
    setSecret: (k: string, v: string) => {
      strings.set(k, v)
    },
    getSecretBuffer: (k: string) => {
      const b = buffers.get(k)
      return b ? Buffer.from(b) : null
    },
    setSecretBuffer: (k: string, v: Buffer) => {
      buffers.set(k, Buffer.from(v))
    },
    deleteSecret: (k: string) => {
      strings.delete(k)
      buffers.delete(k)
    }
  } as unknown as LocalSecretVault
}

describe('WorkspaceEncryption & Cross-PC Recovery Proof', () => {
  const projectId = 'proj-proof-001'
  const originalIban = 'TR330006100519786457841326'
  const scope = 'TANIM_Firma.iban'

  it('encrypts on PC-A, opens on PC-B with password, rejects wrong password, and recovers with recoveryKey', () => {
    // 1. PC-A: Workspace created with password
    const vaultA = createInMemoryVault()
    const keyringA = new WorkspaceKeyringService(vaultA)

    const activatedA = keyringA.activateForWorkspace({
      projectId,
      encryptionMeta: null,
      hasAdminPassword: true,
      passphrase: 'IsYeriSifresi!2026'
    })

    expect(activatedA.status).toBe('UNLOCKED')
    expect(activatedA.newlyGeneratedRecoveryKey).toBeTruthy()
    expect(activatedA.encryptionMeta.slots.passphrase).toBeDefined()
    expect(activatedA.encryptionMeta.slots.recovery).toBeDefined()
    expect(activatedA.encryptionMeta.slots.unprotectedBootstrap).toBeUndefined()

    const recoveryKey = activatedA.newlyGeneratedRecoveryKey!
    const keysA = keyringA.getActiveKeys()!
    const ciphertext = encryptFieldValue(originalIban, keysA, scope)!

    // Ciphertext on disk / Google Drive is NOT plaintext
    expect(isEncryptedEnvelope(ciphertext)).toBe(true)
    expect(ciphertext).not.toContain(originalIban)
    expect(ciphertext).not.toContain('IsYeriSifresi')

    // 2. PC-B (empty OS vault, simulates home PC downloading from Google Drive)
    const vaultB = createInMemoryVault()
    const keyringB = new WorkspaceKeyringService(vaultB)

    // Without password or recovery key -> LOCKED_PENDING_AUTH
    const lockedB = keyringB.activateForWorkspace({
      projectId,
      encryptionMeta: activatedA.encryptionMeta,
      hasAdminPassword: true
    })
    expect(lockedB.status).toBe('LOCKED_PENDING_AUTH')
    expect(keyringB.getActiveKeys()).toBeNull()

    // With WRONG password -> cannot unlock (throws CryptoIntegrityError)
    expect(() =>
      keyringB.activateForWorkspace({
        projectId,
        encryptionMeta: activatedA.encryptionMeta,
        hasAdminPassword: true,
        passphrase: 'YanlisSifre!'
      })
    ).toThrow()

    // With CORRECT password -> UNLOCKED on PC-B and decrypts exact original IBAN
    const unlockedByPassB = keyringB.activateForWorkspace({
      projectId,
      encryptionMeta: activatedA.encryptionMeta,
      hasAdminPassword: true,
      passphrase: 'IsYeriSifresi!2026'
    })
    expect(unlockedByPassB.status).toBe('UNLOCKED')
    const decryptedOnB = decryptFieldValue(ciphertext, keyringB.getActiveKeys()!, {
      expectedScope: scope
    })
    expect(decryptedOnB).toBe(originalIban)

    // 3. PC-C (forgot password -> recover using Emergency Recovery Key)
    const vaultC = createInMemoryVault()
    const keyringC = new WorkspaceKeyringService(vaultC)
    const unlockedByRecoveryC = keyringC.activateForWorkspace({
      projectId,
      encryptionMeta: activatedA.encryptionMeta,
      hasAdminPassword: true,
      recoveryKey
    })
    expect(unlockedByRecoveryC.status).toBe('UNLOCKED')
    const decryptedOnC = decryptFieldValue(ciphertext, keyringC.getActiveKeys()!, {
      expectedScope: scope
    })
    expect(decryptedOnC).toBe(originalIban)

    // 4. Attacker / developer with source code + ciphertext + random key CANNOT decrypt
    const randomMaster = generateWorkspaceMasterKey()
    const attackerKeys = deriveWorkspaceSubkeys(randomMaster)
    expect(() =>
      decryptFieldValue(ciphertext, attackerKeys, { expectedScope: scope, strict: true })
    ).toThrow(CryptoIntegrityError)
  })

  it('allows rotating to a new password so the new password works and old password fails', () => {
    const master = generateWorkspaceMasterKey()
    const wrappedWithNew = wrapMasterKeyWithPassphrase(master, 'YeniEvSifresi#2026')

    // New password unwraps exact same master key
    const unwrappedNew = unwrapMasterKeyWithPassphrase(wrappedWithNew, 'YeniEvSifresi#2026')
    expect(unwrappedNew.equals(master)).toBe(true)

    // Old password cannot unwrap the rotated slot
    expect(() => unwrapMasterKeyWithPassphrase(wrappedWithNew, 'IsYeriSifresi!2026')).toThrow()
  })
})
