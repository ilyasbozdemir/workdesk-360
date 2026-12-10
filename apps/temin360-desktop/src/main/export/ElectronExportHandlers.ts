import { BrowserWindow, dialog, ipcMain } from 'electron'
import * as fs from 'node:fs/promises'
import { sanitizeFileNameSegment } from '@worksuite-360/export'

export interface ExportSaveFilePayload {
  fileName: string
  extension: string
  mimeType: string
  content: string | number[]
  isBinary?: boolean
}

export function registerExportIpcHandlers(): void {
  ipcMain.handle('export:save-file', async (_event, payload: ExportSaveFilePayload) => {
    try {
      const safeExt = String(payload.extension || 'bin')
        .replace(/^\.+/, '')
        .toLowerCase()
      const rawBase = String(payload.fileName || 'export').replace(
        new RegExp(`\\.${safeExt}$`, 'i'),
        '',
      )
      const defaultPath = `${sanitizeFileNameSegment(rawBase)}.${safeExt}`

      const mainWindow = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
      const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
        title: 'Dışa Aktar',
        defaultPath,
        filters: [
          {
            name: `${safeExt.toUpperCase()} Dosyası (*.${safeExt})`,
            extensions: [safeExt],
          },
          { name: 'Tüm Dosyalar', extensions: ['*'] },
        ],
      })

      if (canceled || !filePath) {
        return { success: false, canceled: true }
      }

      let bytesWritten = 0
      if (payload.isBinary && Array.isArray(payload.content)) {
        const buffer = Buffer.from(payload.content)
        await fs.writeFile(filePath, buffer)
        bytesWritten = buffer.byteLength
      } else {
        const text = typeof payload.content === 'string' ? payload.content : ''
        await fs.writeFile(filePath, text, 'utf8')
        bytesWritten = Buffer.byteLength(text, 'utf8')
      }

      return {
        success: true,
        canceled: false,
        filePath,
        bytesWritten,
      }
    } catch (error) {
      return {
        success: false,
        canceled: false,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  })
}
