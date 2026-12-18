// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { hashPassword } from '../authCrypto'

const handlers = new Map<string, (...args: any[]) => Promise<any>>()
let testDb: DatabaseSync

vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, fn: (...args: any[]) => Promise<any>) => {
      handlers.set(channel, fn)
    }
  }
}))

vi.mock('../../../database/workspace', () => ({
  workspaceManager: {
    getDb: () => testDb,
    recordMutation: vi.fn(),
    save: vi.fn()
  }
}))

vi.mock('@dt/database', () => ({
  initSessionContext: vi.fn()
}))

import { registerDbAuthHandlers, REMEMBERED_SESSION_SENTINEL } from '../dbAuthHandlers'

const fakeEvent = {
  sender: { getURL: () => 'file:///app/index.html' },
  senderFrame: { url: 'file:///app/index.html' }
}

describe('WP-4: Beni Hatırla (Remember Me) Güvenlik Kontrolleri', () => {
  beforeEach(() => {
    handlers.clear()
    testDb = new DatabaseSync(':memory:')
    testDb.exec('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);')
    testDb
      .prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
      .run('adminUsername', 'admin')
    testDb
      .prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
      .run('adminPassword', hashPassword('DogruParola123!'))
    registerDbAuthHandlers()
  })

  it('1. db:set-remember-me yanlış veya boş parolayla oturum jetonu üretmeyi reddeder (auth bypass kapalı)', async () => {
    const setRemember = handlers.get('db:set-remember-me')!
    const badRes = await setRemember(fakeEvent, 'admin', '', true)
    expect(badRes.success).toBe(false)
    expect(badRes.error).toMatch(/parola doğrulaması/i)

    const wrongRes = await setRemember(fakeEvent, 'admin', 'YanlisParola', true)
    expect(wrongRes.success).toBe(false)
  })

  it('2. geçerli parolayla db:set-remember-me SQLite settings içine düz metin rememberedPassword yazmaz; db:check-auth-setup yalnızca sentinel döner', async () => {
    const setRemember = handlers.get('db:set-remember-me')!
    const checkAuth = handlers.get('db:check-auth-setup')!

    const okRes = await setRemember(fakeEvent, 'admin', 'DogruParola123!', true)
    expect(okRes.success).toBe(true)

    const plainRow = testDb
      .prepare("SELECT value FROM settings WHERE key = 'rememberedPassword'")
      .get()
    expect(plainRow).toBeUndefined()

    const status = await checkAuth(fakeEvent)
    expect(status.rememberMe).toBe(true)
    expect(status.rememberedPass).toBe(REMEMBERED_SESSION_SENTINEL)
    expect(status.rememberedPass).not.toBe('DogruParola123!')

    // Temizleme testi
    const clearRes = await setRemember(fakeEvent, 'admin', '', false)
    expect(clearRes.success).toBe(true)
    const statusAfterClear = await checkAuth(fakeEvent)
    expect(statusAfterClear.rememberMe).toBe(false)
    expect(statusAfterClear.rememberedPass).toBe('')
  })
})
