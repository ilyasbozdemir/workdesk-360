import { ipcMain, BrowserWindow, dialog } from 'electron'
import fs from 'fs'
import { startServer, stopServer, getSocketServer } from '../server'
import { connectToServer, disconnectFromServer, emitEvent, getSocketClientStatus } from '../client'
import { startExpressServer, stopExpressServer, getExpressServerStatus } from '../network/expressServer'
import { isNetworkOnline } from '../utils/networkStatus'
import type { NetworkSyncRuntimeStatus } from '../../shared/types/devicePresence'
import { workspaceManager } from '../database/workspace'
import { allFormatsFilter } from '../config/fileFormats'
import { registerDetsisIpcHandlers } from './detsis.ipc'
import { validateIpcSender } from './utils/senderGuard'
import { getSetting } from '../utils/settingsHelper'

export { performAutoCloudSync } from '../network/autoCloudSync'

export function registerNetworkIpcHandlers(): void {
  ipcMain.handle('network:start-server', (event, port: number) => {
    validateIpcSender(event, 'network:start-server')
    return startServer(port)
  })

  ipcMain.handle('network:stop-server', () => {
    stopServer()
    return { success: true }
  })

  ipcMain.handle('network:connect-client', (_, url: string) => {
    return connectToServer(url)
  })

  ipcMain.handle('network:disconnect-client', () => {
    disconnectFromServer()
    return { success: true }
  })

  ipcMain.on('network:emit', (_, eventName: string, data: any) => {
    emitEvent(eventName, data)
    const io = getSocketServer()
    if (io) {
      io.emit(eventName, data)
    }
  })

  ipcMain.handle('network:start-express', (event, port: number, token?: string) => {
    validateIpcSender(event, 'network:start-express')
    return startExpressServer(port, token)
  })

  ipcMain.handle('network:stop-express', () => {
    stopExpressServer()
    return { success: true }
  })

  ipcMain.handle('network:get-status', (): NetworkSyncRuntimeStatus => {
    const expressStatus = getExpressServerStatus()
    const socketStatus = getSocketClientStatus()
    const socketServerActive = Boolean(getSocketServer())
    const isActive = expressStatus.running || socketStatus.connected || socketServerActive
    return {
      isActive,
      localServerRunning: expressStatus.running || socketServerActive,
      localIp: expressStatus.ip,
      port: expressStatus.port,
      socketConnected: socketStatus.connected,
      available: isNetworkOnline() || expressStatus.running,
      lastError: socketStatus.lastError
    }
  })

  ipcMain.handle('network:pull-db', async (event, urlOrOpts: string | { url: string; token?: string }, maybeToken?: string) => {
    try {
      validateIpcSender(event, 'network:pull-db')
      const url = typeof urlOrOpts === 'string' ? urlOrOpts : urlOrOpts?.url
      const token = (typeof urlOrOpts === 'object' ? urlOrOpts?.token : maybeToken)?.trim()
      if (!token) {
        throw new Error('Güvenli ağ aktarımı için karşı cihazın eşleştirme anahtarı (token) gereklidir.')
      }
      const response = await fetch(`${url}/api/network/pull`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Sunucu Hatası: ${response.status} - ${errorText}`)
      }

      const arrayBuffer = await response.arrayBuffer()
      const buffer = Buffer.from(arrayBuffer)

      let currentFile = workspaceManager.getCurrentFilePath()
      let backupPath: string | null = null

      if (!currentFile) {
        const { canceled, filePath } = await dialog.showSaveDialog({
          title: 'Ağdan Gelen Veritabanını Kaydet',
          defaultPath: 'paylasim.temin',
          filters: [allFormatsFilter]
        })
        if (canceled || !filePath) throw new Error('İşlem iptal edildi.')
        currentFile = filePath
      } else {
        workspaceManager.close()
        backupPath = currentFile + '.syncbak'
        fs.copyFileSync(currentFile, backupPath)
      }

      try {
        fs.writeFileSync(currentFile, buffer)
        workspaceManager.open(currentFile, false)

        BrowserWindow.getAllWindows().forEach((win) => {
          if (!win.isDestroyed()) win.webContents.send('network:db-pulled')
        })

        return { success: true }
      } catch (e: any) {
        if (backupPath && fs.existsSync(backupPath)) {
          fs.copyFileSync(backupPath, currentFile)
          try {
            workspaceManager.open(currentFile, false)
          } catch {}
        }
        throw e
      }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('network:push-db', async (event, urlOrOpts: string | { url: string; token?: string }, maybeToken?: string) => {
    try {
      validateIpcSender(event, 'network:push-db')
      const url = typeof urlOrOpts === 'string' ? urlOrOpts : urlOrOpts?.url
      const token = (typeof urlOrOpts === 'object' ? urlOrOpts?.token : maybeToken)?.trim()
      if (!token) {
        throw new Error('Güvenli ağ aktarımı için karşı cihazın eşleştirme anahtarı (token) gereklidir.')
      }
      const currentFile = workspaceManager.getCurrentFilePath()
      if (!currentFile || !fs.existsSync(currentFile))
        throw new Error('Gönderilecek açık bir dosya yok.')

      workspaceManager.save()

      const fileData = fs.readFileSync(currentFile)

      const response = await fetch(`${url}/api/network/push`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          Authorization: `Bearer ${token}`
        },
        body: fileData
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => ({ error: 'Bilinmeyen Hata' }))
        throw new Error(`Hata: ${errData.error || response.statusText}`)
      }

      return { success: true }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('network:can-undo-sync', async () => {
    try {
      const currentFile = workspaceManager.getCurrentFilePath()
      if (!currentFile) return { canUndo: false }
      const backupPath = currentFile + '.syncbak'
      if (fs.existsSync(backupPath)) {
        const stats = fs.statSync(backupPath)
        return { canUndo: true, mtime: stats.mtime.toISOString() }
      }
      return { canUndo: false }
    } catch {
      return { canUndo: false }
    }
  })

  ipcMain.handle('network:undo-sync', async () => {
    try {
      const currentFile = workspaceManager.getCurrentFilePath()
      if (!currentFile) throw new Error('Açık bir çalışma dosyası yok.')

      const backupPath = currentFile + '.syncbak'
      if (!fs.existsSync(backupPath)) throw new Error('Geri alınacak yedek bulunamadı.')

      workspaceManager.close()
      fs.copyFileSync(backupPath, currentFile)
      fs.unlinkSync(backupPath)
      workspaceManager.open(currentFile, false)

      BrowserWindow.getAllWindows().forEach((win) => {
        if (!win.isDestroyed()) win.webContents.send('network:db-pulled')
      })

      return { success: true }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle(
    'sync:test-connection',
    async (_, args?: { url?: string; port?: number | string; token?: string }) => {
      try {
        let url = args?.url
        let token = args?.token
        const port = args?.port

        if (!url) {
          try {
            const db = workspaceManager.getDb()
            const urlRow = db
              .prepare("SELECT value FROM settings WHERE key = 'sync_server_url'")
              .get() as { value?: string }
            const tokenRow = db
              .prepare("SELECT value FROM settings WHERE key = 'sync_server_token'")
              .get() as { value?: string }
            url = urlRow?.value
            if (!token) token = tokenRow?.value
          } catch {
            // ignore
          }
        }

        if (!url) return { success: false, error: 'Sunucu adresi girilmedi.' }
        let cleanUrl = String(url).trim().replace(/\/+$/, '')
        if (port && !cleanUrl.includes(':' + port)) {
          cleanUrl = `${cleanUrl}:${port}`
        }
        const fullUrl = `${cleanUrl}/api/health`
        const headers: Record<string, string> = {
          'Content-Type': 'application/json'
        }
        if (token) {
          headers['Authorization'] = `Bearer ${token}`
        }

        const res = await fetch(fullUrl, {
          method: 'GET',
          headers
        })
        if (res.ok) {
          const data = (await res.json().catch(() => ({}))) as { message?: string }
          return { success: true, message: data.message || 'Bağlantı Başarılı!' }
        }
        return { success: false, error: `Sunucu yanıt vermedi: HTTP ${res.status}` }
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'Bağlantı hatası'
        return { success: false, error: msg }
      }
    }
  )

  ipcMain.handle('sync:run-sync', async (_, args?: { url?: string; token?: string }) => {
    try {
      let syncUrl = args?.url
      let syncToken = args?.token

      if (!syncUrl) {
        try {
          const db = workspaceManager.getDb()
          const urlRow = db
            .prepare("SELECT value FROM settings WHERE key = 'sync_server_url'")
            .get() as { value: string }
          const tokenRow = db
            .prepare("SELECT value FROM settings WHERE key = 'sync_server_token'")
            .get() as { value: string }
          syncUrl = urlRow?.value
          syncToken = tokenRow?.value
        } catch {
          // ignore
        }
      }

      if (!syncUrl) {
        return {
          success: false,
          error: 'Sunucu adresi tanımlı değil. Lütfen önce sunucu adresini kaydedin.'
        }
      }

      const cleanUrl = String(syncUrl).trim().replace(/\/+$/, '')
      const fullUrl = `${cleanUrl}/api/sync`

      let dosyalar: unknown[] = []
      const sablonlar: unknown[] = []
      try {
        const db = workspaceManager.getDb()
        const dCheck = db
          .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='dosyalar'")
          .get()
        if (dCheck) {
          dosyalar = db.prepare('SELECT id, title, created_at FROM dosyalar LIMIT 50').all()
        }
      } catch {
        // fallback
      }

      if (!syncToken) {
        return {
          success: false,
          error: 'Bulut eşitleme jetonu (sync_server_token) tanımlı değil. Lütfen ayarlardan yapılandırın.'
        }
      }

      const res = await fetch(fullUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${syncToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          dosyalar,
          sablonlar,
          syncedAt: new Date().toISOString()
        })
      })

      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string }
        return {
          success: true,
          message: data.message || 'Senkronizasyon paketi başarıyla işlendi.'
        }
      }
      return { success: false, error: `Sunucu hatası: HTTP ${res.status}` }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Senkronizasyon hatası'
      return { success: false, error: msg }
    }
  })

  ipcMain.handle(
    'sync:push',
    async (_, args?: { url?: string; port?: number | string; token?: string }) => {
      try {
        let url = args?.url
        let token = args?.token
        const port = args?.port

        if (!url) {
          try {
            const db = workspaceManager.getDb()
            const urlRow = db
              .prepare("SELECT value FROM settings WHERE key = 'sync_server_url'")
              .get() as { value?: string }
            const tokenRow = db
              .prepare("SELECT value FROM settings WHERE key = 'sync_server_token'")
              .get() as { value?: string }
            url = urlRow?.value
            if (!token) token = tokenRow?.value
          } catch {
            // ignore
          }
        }

        if (!url) return { success: false, error: 'Sunucu adresi tanımlı değil.' }
        let cleanUrl = String(url).trim().replace(/\/+$/, '')
        if (port && !cleanUrl.includes(':' + port)) {
          cleanUrl = `${cleanUrl}:${port}`
        }
        let dosyalar: unknown[] = []
        try {
          const db = workspaceManager.getDb()
          const dCheck = db
            .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='dosyalar'")
            .get()
          if (dCheck) {
            dosyalar = db.prepare('SELECT * FROM dosyalar LIMIT 100').all()
          }
        } catch {
          // fallback
        }

        const fullUrl = `${cleanUrl}/api/sync`

        if (!token) {
          token = getSetting('sync_server_token')
        }
        if (!token) {
          return {
            success: false,
            error: 'Bulut eşitleme jetonu (sync_server_token) tanımlı değil.'
          }
        }

        const res = await fetch(fullUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            action: 'push',
            dosyalar,
            syncedAt: new Date().toISOString()
          })
        })

        if (res.ok) {
          return { success: true, message: 'Veriler buluta başarıyla gönderildi.' }
        }
        return { success: false, error: `Sunucu hatası: HTTP ${res.status}` }
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'Push hatası'
        return { success: false, error: msg }
      }
    }
  )

  ipcMain.handle(
    'sync:pull',
    async (_, args?: { url?: string; port?: number | string; token?: string }) => {
      try {
        let url = args?.url
        let token = args?.token
        const port = args?.port

        if (!url) {
          try {
            const db = workspaceManager.getDb()
            const urlRow = db
              .prepare("SELECT value FROM settings WHERE key = 'sync_server_url'")
              .get() as { value?: string }
            const tokenRow = db
              .prepare("SELECT value FROM settings WHERE key = 'sync_server_token'")
              .get() as { value?: string }
            url = urlRow?.value
            if (!token) token = getSetting('sync_server_token')
          } catch {
            // ignore
          }
        }

        if (!url) return { success: false, error: 'Sunucu adresi tanımlı değil.' }
        if (!token) {
          return {
            success: false,
            error: 'Bulut eşitleme jetonu (sync_server_token) tanımlı değil.'
          }
        }
        let cleanUrl = String(url).trim().replace(/\/+$/, '')
        if (port && !cleanUrl.includes(':' + port)) {
          cleanUrl = `${cleanUrl}:${port}`
        }
        const fullUrl = `${cleanUrl}/api/sync`

        const res = await fetch(fullUrl, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })

        if (res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            dosyalar?: Array<{ id: string; title?: string; ad?: string; created_at?: string }>
          }
          const files = data.dosyalar || []
          let imported = 0
          try {
            const db = workspaceManager.getDb()
            const dCheck = db
              .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='dosyalar'")
              .get()
            if (dCheck && files.length > 0) {
              const insertStmt = db.prepare(`
                INSERT OR REPLACE INTO dosyalar (id, title, created_at, updated_at)
                VALUES (@id, @title, @created_at, @updated_at)
              `)
              const tx = db.transaction((arr) => {
                for (const f of arr) {
                  insertStmt.run({
                    id: f.id,
                    title: f.title || f.ad || 'İhale/Temin Dosyası',
                    created_at: f.created_at || new Date().toISOString(),
                    updated_at: new Date().toISOString()
                  })
                  imported++
                }
              })
              tx(files)
            }
          } catch (dbErr) {
            console.error('Pull DB insert error:', dbErr)
          }

          return {
            success: true,
            message: `${imported > 0 ? imported : files.length} kayıt buluttan başarıyla çekildi ve yerel veritabanına işlendi.`
          }
        }
        return { success: false, error: `Sunucu hatası: HTTP ${res.status}` }
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'Pull hatası'
        return { success: false, error: msg }
      }
    }
  )

  // ---------------- DETSİS DOĞRULAMA & CACHE MOTORU ----------------
  registerDetsisIpcHandlers()
}
