import { ipcMain, BrowserWindow, shell } from 'electron'
import { dirname, extname, isAbsolute, join, resolve } from 'path'
import fs from 'fs'
import { is } from '@electron-toolkit/utils'
import { validateIpcSender } from './utils/senderGuard'

const BLOCKED_OPEN_PATH_EXTENSIONS = new Set([
  '.exe', '.msi', '.msp', '.bat', '.cmd', '.ps1', '.psm1', '.psd1',
  '.vbs', '.vbe', '.js', '.jse', '.wsf', '.wsh', '.scr', '.pif',
  '.com', '.hta', '.lnk', '.reg', '.jar', '.sh', '.bash', '.zsh',
  '.app', '.dll', '.sys', '.drv', '.cpl', '.inf'
])

function isSafeOpenPath(targetPath: string): { safe: boolean; reason?: string; resolved?: string } {
  if (!targetPath || typeof targetPath !== 'string') {
    return { safe: false, reason: 'Geçersiz dosya yolu.' }
  }
  const trimmed = targetPath.trim()
  if (!trimmed || trimmed.includes('\0')) {
    return { safe: false, reason: 'Geçersiz dosya yolu karakteri.' }
  }
  // UNC / ağ paylaşımı yollarını (örn. \\attacker\share\file) engelle
  if (/^(\\\\|\/\/)/.test(trimmed)) {
    return { safe: false, reason: 'Uzak ağ (UNC) yolları shell:openPath ile açılamaz.' }
  }
  if (!isAbsolute(trimmed)) {
    return { safe: false, reason: 'Yalnızca mutlak (absolute) dosya yollarına izin verilir.' }
  }
  const resolved = resolve(trimmed)
  if (!fs.existsSync(resolved)) {
    return { safe: false, reason: 'Dosya veya klasör bulunamadı.' }
  }
  const stat = fs.statSync(resolved)
  if (stat.isFile()) {
    const ext = extname(resolved).toLowerCase()
    if (BLOCKED_OPEN_PATH_EXTENSIONS.has(ext)) {
      return { safe: false, reason: `Güvenlik nedeniyle "${ext}" uzantılı çalıştırılabilir dosyalar açılamaz.` }
    }
  }
  return { safe: true, resolved }
}

export interface WindowIpcOptions {
  getAppIcon: () => Electron.NativeImage | undefined
  closeAllSecondaryWindows: () => void
  secondaryWindows: Set<BrowserWindow>
  dosyaWindows: Map<number, BrowserWindow>
}

export function registerWindowIpcHandlers(options: WindowIpcOptions): void {
  const { getAppIcon, closeAllSecondaryWindows, secondaryWindows, dosyaWindows } = options

  // Basic Window Controls
  ipcMain.on('window-minimize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) win.minimize()
  })

  ipcMain.on('window-maximize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) {
      if (win.isMaximized()) {
        win.unmaximize()
      } else {
        win.maximize()
      }
    }
  })

  ipcMain.on('window-close', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) win.close()
  })

  ipcMain.on('window-toggle-devtools', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) win.webContents.toggleDevTools()
  })

  // Shell / URL Handlers
  const ALLOWED_EXTERNAL_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:']

  const handleOpenExternal = (url: unknown): void => {
    if (url && typeof url === 'string') {
      try {
        const parsed = new URL(url)
        if (ALLOWED_EXTERNAL_PROTOCOLS.includes(parsed.protocol)) {
          console.info(`[shell:openExternal] Açılıyor: ${parsed.protocol} -> ${url}`)
          shell.openExternal(url).catch((err) => {
            console.warn(`[shell:openExternal] Açılamadı (${url}):`, err)
          })
        } else {
          console.warn(`[shell:openExternal] İzin verilmeyen protokol: ${parsed.protocol} (${url})`)
        }
      } catch (err) {
        console.warn(`[shell:openExternal] Geçersiz URL (${url}):`, err)
      }
    }
  }

  ipcMain.on('open-external-url', (_event, url) => {
    handleOpenExternal(url)
  })

  ipcMain.on('open-external', (_event, url) => {
    handleOpenExternal(url)
  })

  ipcMain.handle('shell:openExternal', async (event, url: string) => {
    validateIpcSender(event, 'shell:openExternal')
    if (url && typeof url === 'string') {
      try {
        const parsed = new URL(url)
        if (ALLOWED_EXTERNAL_PROTOCOLS.includes(parsed.protocol)) {
          console.info(`[shell:openExternal] Açılıyor: ${parsed.protocol} -> ${url}`)
          return await shell.openExternal(url)
        }
        console.warn(`[shell:openExternal] İzin verilmeyen protokol: ${parsed.protocol} (${url})`)
      } catch (err) {
        console.warn(`[shell:openExternal] Geçersiz URL (${url}):`, err)
      }
    }
    return Promise.resolve()
  })

  ipcMain.handle('shell:openPath', async (event, targetPath: string) => {
    validateIpcSender(event, 'shell:openPath')
    const check = isSafeOpenPath(targetPath)
    if (!check.safe || !check.resolved) {
      console.warn(`[shell:openPath] Engellendi (${targetPath}): ${check.reason}`)
      return check.reason || 'Güvenlik nedeniyle bu yol açılamadı.'
    }
    return shell.openPath(check.resolved)
  })

  ipcMain.handle('shell:showItemInFolder', async (event, targetPath: string) => {
    validateIpcSender(event, 'shell:showItemInFolder')
    if (!targetPath || typeof targetPath !== 'string') {
      return { success: false, error: 'Geçersiz dosya yolu.' }
    }
    const trimmed = targetPath.trim()
    if (!trimmed || trimmed.includes('\0')) {
      return { success: false, error: 'Geçersiz dosya yolu karakteri.' }
    }
    if (/^(\\\\|\/\/)/.test(trimmed)) {
      return { success: false, error: 'Uzak ağ (UNC) yolları açılamaz.' }
    }
    if (!isAbsolute(trimmed)) {
      return { success: false, error: 'Yalnızca mutlak (absolute) dosya yollarına izin verilir.' }
    }
    const resolved = resolve(trimmed)
    if (fs.existsSync(resolved)) {
      shell.showItemInFolder(resolved)
      return { success: true }
    }
    const parentDir = dirname(resolved)
    if (fs.existsSync(parentDir)) {
      const openErr = await shell.openPath(parentDir)
      if (openErr) {
        return { success: false, error: openErr }
      }
      return { success: true, openedParentOnly: true }
    }
    return { success: false, error: 'Dosya ve bulunduğu klasör bulunamadı.' }
  })

  // Find in page
  ipcMain.on('find-in-page:start', (event, text, opt = {}) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win && text) {
      win.webContents.findInPage(text, {
        forward: opt.forward !== false,
        findNext: opt.findNext === true
      })
    }
  })

  ipcMain.on('find-in-page:stop', (event, action = 'clearSelection') => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) {
      win.webContents.stopFindInPage(action)
    }
  })

  // Secondary Window Management
  ipcMain.on('window:close-secondary-windows', () => {
    closeAllSecondaryWindows()
  })

  ipcMain.on('window:open-external', (_, data: { url: string; title?: string }) => {
    if (!data?.url || typeof data.url !== 'string') return
    try {
      const parsed = new URL(data.url)
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return
      }
    } catch {
      return
    }

    const newWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      minWidth: 800,
      minHeight: 600,
      show: false,
      autoHideMenuBar: false,
      title: data.title || 'Sorgulama Ekranı',
      icon: getAppIcon(),
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    })
    secondaryWindows.add(newWindow)
    newWindow.on('closed', () => secondaryWindows.delete(newWindow))
    newWindow.once('ready-to-show', () => {
      newWindow.show()
      newWindow.focus()
    })
    newWindow.loadURL(data.url)
  })

  ipcMain.on(
    'window:open-secondary',
    (_, data: { path: string; search: string; title?: string }) => {
      const newWindow = new BrowserWindow({
        width: 1000,
        height: 750,
        minWidth: 800,
        minHeight: 600,
        show: false,
        autoHideMenuBar: true,
        title: data.title || 'TEMİN 360 — Detay',
        icon: getAppIcon(),
        webPreferences: {
          preload: join(__dirname, '../preload/index.js'),
          sandbox: false,
          contextIsolation: true,
          nodeIntegration: false
        }
      })

      secondaryWindows.add(newWindow)
      newWindow.on('closed', () => secondaryWindows.delete(newWindow))
      newWindow.once('ready-to-show', () => {
        newWindow.show()
        newWindow.focus()
      })

      if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
        newWindow.loadURL(process.env['ELECTRON_RENDERER_URL'] + data.search + '#' + data.path)
      } else {
        const indexHtml = join(__dirname, '../renderer/index.html')
        newWindow.loadFile(indexHtml, {
          search: data.search.replace(/^\?/, ''),
          hash: data.path
        })
      }
    }
  )

  // Dosya ↔ Window IPC Handlers
  ipcMain.on(
    'window:open-dosya',
    (_, data: { dosyaId: number; path: string; workspacePath: string; title?: string }) => {
      const existingWin = dosyaWindows.get(data.dosyaId)
      if (existingWin && !existingWin.isDestroyed()) {
        if (existingWin.isMinimized()) existingWin.restore()
        existingWin.focus()
        return
      }

      const newWindow = new BrowserWindow({
        width: 1100,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        show: false,
        autoHideMenuBar: true,
        frame: false,
        ...(process.platform === 'darwin' ? { titleBarStyle: 'hidden' as const } : {}),
        title: data.title || `Dosya #${data.dosyaId}`,
        icon: getAppIcon(),
        webPreferences: {
          preload: join(__dirname, '../preload/index.js'),
          sandbox: false,
          contextIsolation: true,
          nodeIntegration: false
        }
      })

      dosyaWindows.set(data.dosyaId, newWindow)
      newWindow.on('closed', () => {
        dosyaWindows.delete(data.dosyaId)
      })
      newWindow.once('ready-to-show', () => {
        newWindow.show()
        newWindow.focus()
      })

      const wpParam = data.workspacePath ? '&wp=' + encodeURIComponent(data.workspacePath) : ''
      const searchParams = `?mode=dosya_window&dosyaId=${data.dosyaId}${wpParam}`

      if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
        newWindow.loadURL(process.env['ELECTRON_RENDERER_URL'] + searchParams + '#' + data.path)
      } else {
        const indexHtml = join(__dirname, '../renderer/index.html')
        newWindow.loadFile(indexHtml, {
          hash: data.path,
          search: searchParams.replace(/^\?/, '')
        })
      }
    }
  )

  // Tab ↔ Window IPC Handlers
  ipcMain.on(
    'tab:open-in-window',
    (_, data: { path: string; title: string; workspacePath?: string; dosyaId?: number }) => {
      const newWindow = new BrowserWindow({
        width: 1000,
        height: 750,
        minWidth: 800,
        minHeight: 600,
        show: false,
        autoHideMenuBar: true,
        frame: false,
        ...(process.platform === 'darwin' ? { titleBarStyle: 'hidden' as const } : {}),
        title: data.title || 'TEMİN 360',
        icon: getAppIcon(),
        webPreferences: {
          preload: join(__dirname, '../preload/index.js'),
          sandbox: false,
          contextIsolation: true,
          nodeIntegration: false
        }
      })

      secondaryWindows.add(newWindow)
      newWindow.on('closed', () => secondaryWindows.delete(newWindow))
      newWindow.once('ready-to-show', () => {
        newWindow.show()
        newWindow.focus()
      })

      const [purePath, tabQuery] = data.path.split('?')
      const wpParam = data.workspacePath ? '&wp=' + encodeURIComponent(data.workspacePath) : ''
      const dosyaParam = data.dosyaId ? '&dosyaId=' + data.dosyaId : ''
      const tabQueryParam = tabQuery ? '&' + tabQuery : ''
      const searchString = '?mode=window' + wpParam + dosyaParam + tabQueryParam

      if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
        newWindow.loadURL(process.env['ELECTRON_RENDERER_URL'] + searchString + '#' + purePath)
      } else {
        const indexHtml = join(__dirname, '../renderer/index.html')
        newWindow.loadFile(indexHtml, {
          hash: purePath,
          search: searchString.replace(/^\?/, '')
        })
      }
    }
  )

  ipcMain.on('tab:return-to-parent', (event, data: { path: string }) => {
    const senderWindow = BrowserWindow.fromWebContents(event.sender)
    const allWindows = BrowserWindow.getAllWindows()
    const mainWindow = allWindows.find((w) => w !== senderWindow) || allWindows[0]

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('tab:returned-from-window', { path: data.path })
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }

    if (senderWindow && !senderWindow.isDestroyed()) {
      senderWindow.close()
    }
  })
}
