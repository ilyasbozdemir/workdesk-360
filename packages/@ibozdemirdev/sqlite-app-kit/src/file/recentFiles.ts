import fs from 'node:fs'
import path from 'node:path'

export interface RecentFileEntry {
  id: string
  name: string
  path: string
  lastOpened: number
  schemaVersion?: number
  appVersion?: string
}

export interface RecentFilesStoreOptions {
  /** JSON dosyasının saklanacağı dizin (örn. Electron app.getPath('userData')) */
  storageDir: string
  fileName?: string
  maxItems?: number
}

/**
 * Electron veya herhangi bir UI çatısına bağımlılığı olmayan son açılan dosyalar deposu.
 */
export class RecentFilesStore {
  private readonly filePath: string
  private readonly maxItems: number

  constructor(options: RecentFilesStoreOptions) {
    this.filePath = path.join(options.storageDir, options.fileName ?? 'recent-files.json')
    this.maxItems = options.maxItems ?? 10
  }

  private readData(): RecentFileEntry[] {
    try {
      if (!fs.existsSync(this.filePath)) return []
      const raw = fs.readFileSync(this.filePath, 'utf-8')
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }

  private writeData(data: RecentFileEntry[]): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true })
    fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf-8')
  }

  getRecentFiles(): RecentFileEntry[] {
    return this.readData().sort((a, b) => b.lastOpened - a.lastOpened)
  }

  addRecentFile(
    filePath: string,
    name: string,
    meta?: { schemaVersion?: number; appVersion?: string }
  ): RecentFileEntry[] {
    const normalized = path.resolve(filePath)
    const id = Buffer.from(normalized).toString('base64url')
    const filtered = this.readData().filter((f) => path.resolve(f.path) !== normalized)

    filtered.unshift({
      id,
      name,
      path: normalized,
      lastOpened: Date.now(),
      ...(meta?.schemaVersion !== undefined ? { schemaVersion: meta.schemaVersion } : {}),
      ...(meta?.appVersion !== undefined ? { appVersion: meta.appVersion } : {})
    })

    const next = filtered.slice(0, this.maxItems)
    this.writeData(next)
    return next
  }

  removeRecentFile(filePath: string): void {
    const normalized = path.resolve(filePath)
    this.writeData(this.readData().filter((f) => path.resolve(f.path) !== normalized))
  }

  pruneMissingFiles(): RecentFileEntry[] {
    const existing = this.readData().filter((f) => fs.existsSync(f.path))
    this.writeData(existing)
    return existing
  }

  clearRecentFiles(): void {
    this.writeData([])
  }
}
