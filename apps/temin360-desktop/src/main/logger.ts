import { app, shell, ipcMain } from 'electron'
import { join } from 'path'
import fs from 'fs'
import util from 'util'
import { redactSensitiveText } from './security/logRedaction'
import { validateIpcSender } from './ipc/utils/senderGuard'

class AppLogger {
  private logDir: string = ''
  private logFilePath: string = ''
  private isInitialized = false

  public init(): void {
    if (this.isInitialized) return

    try {
      // In dev mode, keep logs in project root /logs; in packaged mode use userData/logs
      const baseDir = app.isPackaged ? app.getPath('userData') : process.cwd()

      this.logDir = join(baseDir, 'logs')
      if (!fs.existsSync(this.logDir)) {
        fs.mkdirSync(this.logDir, { recursive: true })
      }

      // Legacy migration: If logs were previously saved into logs/logs, move them up
      const legacyNestedLogs = join(this.logDir, 'logs')
      if (fs.existsSync(legacyNestedLogs)) {
        try {
          const files = fs.readdirSync(legacyNestedLogs)
          for (const file of files) {
            const oldPath = join(legacyNestedLogs, file)
            const newPath = join(this.logDir, file)
            if (!fs.existsSync(newPath)) {
              try {
                fs.renameSync(oldPath, newPath)
              } catch {
                // If rename fails (e.g. across drives or locked), try copy and unlink
                fs.copyFileSync(oldPath, newPath)
                fs.unlinkSync(oldPath)
              }
            }
          }
          fs.rmdirSync(legacyNestedLogs)
        } catch {
          // Ignore legacy cleanup errors
        }
      }

      const today = new Date().toISOString().slice(0, 10)
      this.logFilePath = join(this.logDir, `app-${today}.log`)

      // Write session start marker
      const header = `\n==================== [SESSION START ${new Date().toISOString()}] ====================\n`
      fs.appendFileSync(this.logFilePath, header, 'utf-8')

      this.interceptConsole()
      this.isInitialized = true

      console.log(`[Logger] Olay günlükleri dosyaya kaydediliyor: ${this.logFilePath}`)
    } catch (err) {
      // Fallback to basic console
      console.error('[Logger Init Error]:', err)
    }
  }

  private formatMessage(level: string, args: unknown[]): string {
    const timestamp = new Date().toISOString().replace('T', ' ').replace('Z', '')
    const formattedArgs = redactSensitiveText(
      args
        .map((arg) =>
          typeof arg === 'string' ? arg : util.inspect(arg, { depth: 4, colors: false })
        )
        .join(' ')
    )
    return `[${timestamp}] [${level.toUpperCase()}] ${formattedArgs}\n`
  }

  private writeToFile(line: string): void {
    if (!this.logFilePath) return
    try {
      fs.appendFile(this.logFilePath, line, (err) => {
        if (err) process.stderr.write(`[Log File Write Error] ${err.message}\n`)
      })
    } catch {
      // Ignore write errors to prevent infinite error loops
    }
  }

  private interceptConsole(): void {
    const origLog = console.log.bind(console)
    const origInfo = console.info.bind(console)
    const origWarn = console.warn.bind(console)
    const origError = console.error.bind(console)

    console.log = (...args: unknown[]) => {
      origLog(...args)
      this.writeToFile(this.formatMessage('INFO', args))
    }

    console.info = (...args: unknown[]) => {
      origInfo(...args)
      this.writeToFile(this.formatMessage('INFO', args))
    }

    console.warn = (...args: unknown[]) => {
      origWarn(...args)
      this.writeToFile(this.formatMessage('WARN', args))
    }

    console.error = (...args: unknown[]) => {
      origError(...args)
      this.writeToFile(this.formatMessage('ERROR', args))
    }
  }

  public getLogFilePath(): string {
    return this.logFilePath
  }

  public getLogDir(): string {
    return this.logDir
  }

  public readRecentLogs(lineCount = 200): string {
    try {
      if (!this.logFilePath || !fs.existsSync(this.logFilePath)) return ''
      const content = fs.readFileSync(this.logFilePath, 'utf-8')
      const lines = content.split('\n')
      return lines.slice(-lineCount).join('\n')
    } catch (err: unknown) {
      return `Günlükler okunamadı: ${(err as Error)?.message || err}`
    }
  }
}

export const appLogger = new AppLogger()

export function registerLoggerIpcHandlers(): void {
  ipcMain.handle('logs:get-path', (event) => {
    validateIpcSender(event, 'logs:get-path')
    return appLogger.getLogFilePath()
  })

  ipcMain.handle('logs:open-file', async (event) => {
    validateIpcSender(event, 'logs:open-file')
    const path = appLogger.getLogFilePath()
    if (path && fs.existsSync(path)) {
      await shell.openPath(path)
      return { success: true, path }
    }
    return { success: false, message: 'Günlük dosyası henüz bulunamadı.' }
  })

  ipcMain.handle('logs:open-dir', async (event) => {
    validateIpcSender(event, 'logs:open-dir')
    const dir = appLogger.getLogDir()
    if (dir && fs.existsSync(dir)) {
      await shell.openPath(dir)
      return { success: true, dir }
    }
    return { success: false, message: 'Günlük klasörü bulunamadı.' }
  })

  ipcMain.handle('logs:read-recent', (event, lineCount?: number) => {
    validateIpcSender(event, 'logs:read-recent')
    return appLogger.readRecentLogs(lineCount || 200)
  })
}
