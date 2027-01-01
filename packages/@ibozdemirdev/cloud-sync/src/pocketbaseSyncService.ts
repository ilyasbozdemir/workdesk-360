import fs from 'node:fs'
import path from 'node:path'

export interface PocketBaseConfig {
  url: string
  email?: string
  password?: string
  token?: string
}

export interface PocketBaseWorkspaceRecord {
  id: string
  title: string
  file_name: string
  total_amount?: number
  version?: string
  updated?: string
  created?: string
  data_json?: unknown
}

export interface PocketBaseSyncOptions {
  collection?: string
  fallbackCollection?: string
}

export class PocketBaseSyncService {
  private readonly collection: string
  private readonly fallbackCollection: string

  constructor(options: PocketBaseSyncOptions = {}) {
    this.collection = options.collection ?? 'workspaces'
    this.fallbackCollection = options.fallbackCollection ?? 'files'
  }

  private cleanUrl(url: string): string {
    let clean = url.trim()
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
      const isLoopback = /^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(clean)
      clean = (isLoopback ? 'http://' : 'https://') + clean
    }
    return clean.replace(/\/+$/, '')
  }

  private buildHeaders(config: PocketBaseConfig): Record<string, string> {
    const headers: Record<string, string> = {}
    if (config.token) {
      headers['Authorization'] = config.token.startsWith('Bearer ')
        ? config.token
        : `Bearer ${config.token}`
    }
    return headers
  }

  async testConnection(
    config: PocketBaseConfig
  ): Promise<{ success: boolean; token?: string; message: string }> {
    try {
      const baseUrl = this.cleanUrl(config.url)
      const healthRes = await fetch(`${baseUrl}/api/health`)
      if (!healthRes.ok) {
        return { success: false, message: `Unable to reach PocketBase (${healthRes.status}).` }
      }

      if (config.email && config.password) {
        let authRes = await fetch(`${baseUrl}/api/collections/_superusers/auth-with-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identity: config.email, password: config.password })
        })
        if (!authRes.ok) {
          authRes = await fetch(`${baseUrl}/api/collections/users/auth-with-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identity: config.email, password: config.password })
          })
        }

        if (authRes.ok) {
          const data = (await authRes.json()) as { token?: string }
          return { success: true, token: data.token, message: 'PocketBase authenticated.' }
        }
        return { success: false, message: 'Invalid PocketBase credentials.' }
      }

      return { success: true, message: 'PocketBase reachable (anonymous mode).' }
    } catch (err: unknown) {
      return {
        success: false,
        message: `PocketBase connection error: ${err instanceof Error ? err.message : String(err)}`
      }
    }
  }

  async pushWorkspace(
    config: PocketBaseConfig,
    filePath: string,
    workspaceData?: unknown
  ): Promise<{ success: boolean; recordId?: string; message: string }> {
    try {
      if (!fs.existsSync(filePath)) return { success: false, message: 'File not found.' }

      const baseUrl = this.cleanUrl(config.url)
      const fileName = path.basename(filePath)
      const fileBuffer = fs.readFileSync(filePath)
      const blob = new Blob([fileBuffer], { type: 'application/octet-stream' })

      const formData = new FormData()
      formData.append('title', fileName.replace(/\.[^/.]+$/, ''))
      formData.append('file_name', fileName)
      formData.append('file', blob, fileName)
      if (workspaceData !== undefined) {
        formData.append('data_json', JSON.stringify(workspaceData))
      }

      const headers = this.buildHeaders(config)
      let response = await fetch(`${baseUrl}/api/collections/${this.collection}/records`, {
        method: 'POST',
        headers,
        body: formData
      })

      if (!response.ok && response.status === 404 && this.fallbackCollection) {
        response = await fetch(`${baseUrl}/api/collections/${this.fallbackCollection}/records`, {
          method: 'POST',
          headers,
          body: formData
        })
      }

      if (response.ok) {
        const record = (await response.json()) as PocketBaseWorkspaceRecord
        return {
          success: true,
          recordId: record.id,
          message: `Uploaded to PocketBase (${record.id}).`
        }
      }

      const errText = await response.text()
      return { success: false, message: `PocketBase upload failed (${response.status}): ${errText}` }
    } catch (err: unknown) {
      return {
        success: false,
        message: `PocketBase transfer error: ${err instanceof Error ? err.message : String(err)}`
      }
    }
  }

  async listWorkspaces(
    config: PocketBaseConfig
  ): Promise<{ success: boolean; items?: PocketBaseWorkspaceRecord[]; message?: string }> {
    try {
      const baseUrl = this.cleanUrl(config.url)
      const headers = this.buildHeaders(config)

      let res = await fetch(
        `${baseUrl}/api/collections/${this.collection}/records?sort=-updated`,
        { headers }
      )
      if (!res.ok && res.status === 404 && this.fallbackCollection) {
        res = await fetch(
          `${baseUrl}/api/collections/${this.fallbackCollection}/records?sort=-updated`,
          { headers }
        )
      }

      if (res.ok) {
        const data = (await res.json()) as { items?: PocketBaseWorkspaceRecord[] }
        return { success: true, items: data.items || [] }
      }
      return { success: false, message: `PocketBase listing failed: ${res.statusText}` }
    } catch (err: unknown) {
      return {
        success: false,
        message: err instanceof Error ? err.message : String(err)
      }
    }
  }
}

export const pocketBaseSyncService = new PocketBaseSyncService()
