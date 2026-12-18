import express from 'express'
import cors from 'cors'
import http from 'http'
import fs from 'fs'
import os from 'os'
import crypto from 'crypto'
import AdmZip from 'adm-zip'
import { BrowserWindow } from 'electron'
import { workspaceManager } from '../database/workspace'

let server: http.Server | null = null
let activePairingToken: string | null = null

const AUTH_FAIL_WINDOW_MS = 60_000
const AUTH_FAIL_LIMIT = 10
const failedAuthAttempts = new Map<string, { count: number; resetAt: number }>()

export function resetLanAuthRateLimit(): void {
  failedAuthAttempts.clear()
}

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const entry = failedAuthAttempts.get(ip)
  if (!entry) return false
  if (now > entry.resetAt) {
    failedAuthAttempts.delete(ip)
    return false
  }
  return entry.count >= AUTH_FAIL_LIMIT
}

function recordAuthFailure(ip: string): void {
  const now = Date.now()
  const entry = failedAuthAttempts.get(ip)
  if (!entry || now > entry.resetAt) {
    failedAuthAttempts.set(ip, { count: 1, resetAt: now + AUTH_FAIL_WINDOW_MS })
  } else {
    entry.count++
  }
}

/**
 * Ağdan push edilen `.temin` dosyasını mevcut çalışma alanının üzerine yazmadan önce doğrular:
 * - Minimum boyut ve ZIP imzası (`PK\x03\x04`)
 * - Zip Slip (`..` veya mutlak yol) reddi
 * - İçerisinde en az bir `.sqlite` veritabanı dosyası bulunması
 */
export function validatePushedTeminBuffer(buffer: Buffer): { valid: boolean; error?: string } {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length < 32) {
    return { valid: false, error: 'Geçersiz veya boş .temin dosya verisi.' }
  }
  if (buffer[0] !== 0x50 || buffer[1] !== 0x4b || buffer[2] !== 0x03 || buffer[3] !== 0x04) {
    return { valid: false, error: 'Geçersiz dosya biçimi: Geçerli bir .temin (ZIP) arşivi değil.' }
  }
  try {
    const zip = new AdmZip(buffer)
    const entries = zip.getEntries()
    let hasSqlite = false
    for (const entry of entries) {
      const name = entry.entryName.replace(/\\/g, '/')
      if (name.startsWith('/') || name.includes('..')) {
        return { valid: false, error: 'Güvenlik ihlali: Arşiv içinde geçersiz dosya yolu tespit edildi.' }
      }
      if (/^database(_\d+)?\.sqlite$/i.test(name)) {
        hasSqlite = true
      }
    }
    if (!hasSqlite) {
      return { valid: false, error: 'Geçersiz .temin paketi: İçerisinde veritabanı dosyası bulunamadı.' }
    }
    return { valid: true }
  } catch (err: any) {
    return { valid: false, error: `Bozuk .temin arşivi: ${err?.message || 'Okunamadı'}` }
  }
}

function verifyPairingRequest(req: express.Request): boolean {
  if (!activePairingToken) return false
  const authHeader = String(req.headers['authorization'] || '').trim()
  const customHeader = String(req.headers['x-temin-pairing-token'] || '').trim()
  const candidate = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : customHeader
  if (!candidate) return false
  const a = crypto.createHash('sha256').update(candidate).digest()
  const b = crypto.createHash('sha256').update(activePairingToken).digest()
  return crypto.timingSafeEqual(a, b)
}

export function getLocalIP() {
  const interfaces = os.networkInterfaces()
  for (const devName in interfaces) {
    const iface = interfaces[devName]
    if (!iface) continue
    for (let i = 0; i < iface.length; i++) {
      const alias = iface[i]
      if (alias.family === 'IPv4' && alias.address !== '127.0.0.1' && !alias.internal)
        return alias.address
    }
  }
  return '0.0.0.0'
}

let activePort: number = 4000

export function getExpressServerStatus(): {
  running: boolean
  ip: string | null
  port: number | null
  pairingToken?: string | null
} {
  if (!server) {
    return { running: false, ip: null, port: null, pairingToken: null }
  }
  const ip = getLocalIP()
  return {
    running: true,
    ip: ip && ip !== '0.0.0.0' ? ip : null,
    port: activePort,
    pairingToken: activePairingToken
  }
}

export function startExpressServer(port: number = 4000, explicitToken?: string) {
  return new Promise((resolve) => {
    if (server) {
      resolve({
        success: true,
        port: activePort,
        ip: getLocalIP(),
        pairingToken: activePairingToken
      })
      return
    }

    activePairingToken =
      explicitToken && explicitToken.trim().length >= 12
        ? explicitToken.trim()
        : crypto.randomBytes(24).toString('base64url')

    const expressApp = express()
    expressApp.use(cors({ origin: false }))
    expressApp.use(express.json())

    // Tüm yerel ağ uçlarında eşleştirme jetonu (pairing token) + kaba kuvvet hız sınırı zorunludur
    expressApp.use('/api/network', (req, res, next) => {
      const clientIp = req.ip || req.socket?.remoteAddress || 'unknown'
      if (isRateLimited(clientIp)) {
        res.status(429).json({
          error: 'Çok fazla başarısız yerel ağ kimlik doğrulama denemesi. Lütfen 1 dakika sonra tekrar deneyin.'
        })
        return
      }
      if (!verifyPairingRequest(req)) {
        recordAuthFailure(clientIp)
        res.status(401).json({
          error: 'Yetkisiz yerel ağ erişimi: Geçerli eşleştirme anahtarı (pairing token) gereklidir.'
        })
        return
      }
      failedAuthAttempts.delete(clientIp)
      next()
    })

    expressApp.get('/api/network/info', (_req, res) => {
      try {
        const meta = workspaceManager.getMeta()
        const currentFile = workspaceManager.getCurrentFilePath()
        if (!meta || !currentFile) {
          res.status(404).json({ error: 'Açık bir dosya yok.' })
          return
        }
        res.json({
          success: true,
          meta,
          fileSize: fs.existsSync(currentFile) ? fs.statSync(currentFile).size : 0
        })
      } catch (err: any) {
        res.status(500).json({ error: err.message })
      }
    })

    expressApp.get('/api/network/pull', (_req, res) => {
      try {
        const currentFile = workspaceManager.getCurrentFilePath()
        if (!currentFile || !fs.existsSync(currentFile)) {
          res.status(404).json({ error: 'Açık bir dosya yok.' })
          return
        }

        // Before downloading, make sure it's saved.
        workspaceManager.save()

        res.download(currentFile, 'paylasim.temin')
      } catch (err: any) {
        res.status(500).json({ error: err.message })
      }
    })

    expressApp.post(
      '/api/network/push',
      express.raw({ type: 'application/octet-stream', limit: '100mb' }),
      (req, res) => {
        try {
          const currentFile = workspaceManager.getCurrentFilePath()

          if (!currentFile) {
            // Hedef makinede açık dosya yoksa push yapılamaz
            res.status(400).json({ error: 'Karşı tarafta açık bir dosya yok.' })
            return
          }

          const buffer = req.body
          const validation = validatePushedTeminBuffer(buffer)
          if (!validation.valid) {
            res.status(400).json({ error: validation.error })
            return
          }

          // Close the DB before overwriting
          workspaceManager.close()

          // Backup the old file for Undo
          const backupPath = currentFile + '.syncbak'
          fs.copyFileSync(currentFile, backupPath)

          try {
            // Overwrite
            fs.writeFileSync(currentFile, buffer)

            // Reopen DB via manager
            workspaceManager.open(currentFile, false)

            // Broadcast change to renderer to reload data
            BrowserWindow.getAllWindows().forEach((win) => {
              if (!win.isDestroyed()) {
                win.webContents.send('network:db-pushed')
              }
            })

            res.json({ success: true, message: 'Dosya başarıyla yüklendi ve güncellendi.' })
          } catch (err: any) {
            // Restore from backup
            if (fs.existsSync(backupPath)) {
              fs.copyFileSync(backupPath, currentFile)
              fs.unlinkSync(backupPath)

              try {
                workspaceManager.open(currentFile, false)
              } catch (e) {}
            }
            res.status(500).json({ error: 'Yükleme sırasında hata: ' + err.message })
          }
        } catch (err: any) {
          res.status(500).json({ error: err.message })
        }
      }
    )

    const tryListen = (currentPort: number) => {
      const tempServer = http.createServer(expressApp)

      tempServer.on('error', (err: any) => {
        if (err.code === 'EADDRINUSE') {
          console.log(`Port ${currentPort} is in use, trying next port...`)
          tryListen(currentPort + 1)
        } else {
          resolve({ success: false, port: currentPort, ip: getLocalIP(), error: err.message })
        }
      })

      tempServer.listen(currentPort, '0.0.0.0', () => {
        server = tempServer
        activePort = currentPort
        console.log(`Express server started on port ${currentPort} IP ${getLocalIP()}`)
        resolve({
          success: true,
          port: currentPort,
          ip: getLocalIP(),
          pairingToken: activePairingToken
        })
      })
    }

    tryListen(port)
  })
}

export function stopExpressServer() {
  if (server) {
    server.close()
    server = null
  }
  activePairingToken = null
}
