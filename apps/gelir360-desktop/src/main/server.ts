import { Server as SocketIOServer } from 'socket.io'
import http from 'http'
import crypto from 'crypto'
import { BrowserWindow } from 'electron'

let io: SocketIOServer | null = null
let httpServer: http.Server | null = null
let activeSocketToken: string | null = null

export function startServer(
  port: number = 3000,
  pairingToken?: string
): { success: boolean; pairingToken?: string; error?: string } {
  try {
    if (httpServer) {
      return { success: true, pairingToken: activeSocketToken || undefined } // Zaten çalışıyor
    }

    activeSocketToken =
      pairingToken && pairingToken.trim().length >= 12
        ? pairingToken.trim()
        : crypto.randomBytes(24).toString('base64url')

    httpServer = http.createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain' })
      res.end('TEMİN 360 EBYS Server Running')
    })

    io = new SocketIOServer(httpServer, {
      cors: {
        origin: false,
        methods: ['GET', 'POST']
      }
    })

    io.use((socket, next) => {
      const provided = String(
        socket.handshake.auth?.token || socket.handshake.headers['x-temin-pairing-token'] || ''
      ).trim()
      if (!activeSocketToken || !provided) {
        return next(new Error('Yetkisiz bağlantı: Eşleştirme anahtarı gereklidir.'))
      }
      const a = crypto.createHash('sha256').update(provided).digest()
      const b = crypto.createHash('sha256').update(activeSocketToken).digest()
      if (!crypto.timingSafeEqual(a, b)) {
        return next(new Error('Yetkisiz bağlantı: Eşleştirme anahtarı geçersiz.'))
      }
      next()
    })

    io.on('connection', (socket) => {
      console.log('Yeni istemci bağlandı:', socket.id)

      // Evrak güncellendiğinde tüm client'lara duyur
      socket.on('document:updated', (data) => {
        console.log('Evrak güncellendi:', data)
        // Olayı diğer tüm istemcilere yayınla
        socket.broadcast.emit('document:updated', data)

        // Host ekranına da (Eğer Ana Sunucu aynı zamanda client ise) IPC ile bildir
        BrowserWindow.getAllWindows().forEach((win) => {
          if (!win.isDestroyed()) {
            win.webContents.send('sync:document-updated', data)
          }
        })
      })

      socket.on('disconnect', () => {
        console.log('İstemci ayrıldı:', socket.id)
      })
    })

    httpServer.listen(port, () => {
      console.log(`EBYS WebSocket Sunucusu ${port} portunda başlatıldı.`)
    })

    return { success: true, pairingToken: activeSocketToken }
  } catch (error: any) {
    console.error('WebSocket sunucusu başlatılamadı:', error)
    return { success: false, error: error.message }
  }
}

export function stopServer() {
  if (io) {
    io.close()
    io = null
  }
  if (httpServer) {
    httpServer.close()
    httpServer = null
  }
  activeSocketToken = null
}

export function getSocketServer() {
  return io
}
