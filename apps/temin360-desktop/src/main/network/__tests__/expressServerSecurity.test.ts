// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AdmZip from 'adm-zip'

vi.mock('electron', () => ({
  BrowserWindow: { getAllWindows: () => [] }
}))

vi.mock('../database/workspace', () => ({
  workspaceManager: {
    getMeta: () => ({ institution: 'Test Kurum' }),
    getCurrentFilePath: () => null,
    save: vi.fn(),
    close: vi.fn(),
    open: vi.fn()
  }
}))

import {
  resetLanAuthRateLimit,
  startExpressServer,
  stopExpressServer,
  validatePushedTeminBuffer
} from '../expressServer'

describe('WP-2: LAN Express Sunucusu Güvenlik Kontrolleri', () => {
  beforeEach(() => {
    resetLanAuthRateLimit()
  })

  afterEach(() => {
    stopExpressServer()
    resetLanAuthRateLimit()
  })

  it('validatePushedTeminBuffer: geçersiz veya Zip Slip içeren yükleri reddeder, geçerli .temin arşivini kabul eder', () => {
    expect(validatePushedTeminBuffer(Buffer.from('not a zip at all'))).toMatchObject({ valid: false })

    // Zip Slip içeren arşiv (AdmZip.addFile normalize ettiği için entryName ham olarak işaretlenir)
    const evilZip = new AdmZip()
    evilZip.addFile('aa_evil.txt', Buffer.from('x'))
    evilZip.addFile('database.sqlite', Buffer.from('SQLite format 3\0'))
    const rawEvil = evilZip.toBuffer()
    // 'aa_' -> '../' bayt değişimi ile gerçek Zip Slip arşivi üret
    const patchedEvil = Buffer.from(rawEvil)
    const needle = Buffer.from('aa_evil.txt')
    const replacement = Buffer.from('../evil.txt')
    let idx = patchedEvil.indexOf(needle)
    while (idx !== -1) {
      replacement.copy(patchedEvil, idx)
      idx = patchedEvil.indexOf(needle, idx + replacement.length)
    }
    expect(validatePushedTeminBuffer(patchedEvil)).toMatchObject({ valid: false })

    // Veritabanı içermeyen ZIP
    const noDbZip = new AdmZip()
    noDbZip.addFile('meta.json', Buffer.from('{}'))
    expect(validatePushedTeminBuffer(noDbZip.toBuffer())).toMatchObject({ valid: false })

    // Geçerli .temin arşivi
    const validZip = new AdmZip()
    validZip.addFile('meta.json', Buffer.from('{}'))
    validZip.addFile('database.sqlite', Buffer.from('SQLite format 3\0' + 'a'.repeat(64)))
    expect(validatePushedTeminBuffer(validZip.toBuffer())).toEqual({ valid: true })
  })

  it('tokensiz istekleri 401 ile reddeder ve ardışık başarısız denemelerde 429 hız sınırı uygular', async () => {
    const started = (await startExpressServer(41234, 'test-pairing-token-123456')) as {
      success: boolean
      port: number
      pairingToken: string
    }
    expect(started.success).toBe(true)

    const baseUrl = `http://127.0.0.1:${started.port}`

    // Tokensiz -> 401
    const unauthRes = await fetch(`${baseUrl}/api/network/info`)
    expect(unauthRes.status).toBe(401)

    // 9 ek hatalı deneme -> toplam 10 hatalı deneme
    for (let i = 0; i < 9; i++) {
      const r = await fetch(`${baseUrl}/api/network/info`, {
        headers: { Authorization: 'Bearer wrong-token' }
      })
      expect(r.status).toBe(401)
    }

    // 11. deneme -> 429 rate limit
    const rateLimitedRes = await fetch(`${baseUrl}/api/network/info`, {
      headers: { Authorization: `Bearer ${started.pairingToken}` }
    })
    expect(rateLimitedRes.status).toBe(429)
  })
})
