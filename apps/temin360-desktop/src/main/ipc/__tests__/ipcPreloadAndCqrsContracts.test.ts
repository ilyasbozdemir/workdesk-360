// @vitest-environment node
import { describe, expect, it } from 'vitest'
import fs from 'fs'
import path from 'path'
import { IPC_PROCUREMENT_CHANNELS } from '@temin360/direct-procurement-core'

const ROOT_SRC = path.resolve(__dirname, '../../../')
const PRELOAD_PATH = path.resolve(ROOT_SRC, 'preload/index.ts')
const RENDERER_SRC = path.resolve(ROOT_SRC, 'renderer/src')

function extractAllowedChannels(): Set<string> {
  const src = fs.readFileSync(PRELOAD_PATH, 'utf8')
  const match = src.match(/const allowedChannels = new Set\(\[([\s\S]*?)\]\)/)
  if (!match) {
    throw new Error('allowedChannels Set tanımı preload/index.ts içinde bulunamadı')
  }
  const channels = new Set<string>()
  const itemRe = /['"]([^'"]+)['"]/g
  let m: RegExpExecArray | null
  while ((m = itemRe.exec(match[1]!)) !== null) {
    channels.add(m[1]!)
  }
  return channels
}

function walkFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(full, out)
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.includes('.test.')) {
      out.push(full)
    }
  }
  return out
}

describe('IPC / Preload Sözleşme ve Veri Bütünlüğü Regresyon Kontrolleri', () => {
  it('IPC_PROCUREMENT_CHANNELS içindeki tüm kanallar preload allowedChannels listesinde tanımlıdır', () => {
    const allowed = extractAllowedChannels()
    const missing = Object.values(IPC_PROCUREMENT_CHANNELS).filter((ch) => !allowed.has(ch))
    expect(missing).toEqual([])
  })

  it('Renderer kullandığı belge, dosya eki ve audit kanalları preload whitelist tarafından engellenmez', () => {
    const allowed = extractAllowedChannels()
    const criticalChannels = [
      'audit:seal-pending',
      'db:get-mutation-log',
      'belge:import-docx',
      'belge:convert-docx-to-pdf',
      'belge:convert-images-to-pdf',
      'belge:save-base64-file',
      'workspace:read-attachment-base64',
      'workspace:upload-file-buffer',
      'workspace:delete-attachment',
      'procurement:files:next-number',
      'procurement:files:counts',
      'procurement:files:clone'
    ]
    for (const ch of criticalChannels) {
      expect(allowed.has(ch), `Eksik preload whitelist kanalı: ${ch}`).toBe(true)
    }
  })

  it('Renderer kodunda db:query ile DML (INSERT/UPDATE/DELETE) çağrısı kalmamıştır', () => {
    const files = walkFiles(RENDERER_SRC)
    const violations: string[] = []
    const invokeRe = /invoke\(\s*['"]db:query['"]\s*,\s*(['"`])([\s\S]*?)\1/gi
    const dmlStartRe = /^\s*(INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|REPLACE\s+INTO|CREATE\s+TABLE|ALTER\s+TABLE)\b/i

    for (const f of files) {
      const content = fs.readFileSync(f, 'utf8')
      let m: RegExpExecArray | null
      while ((m = invokeRe.exec(content)) !== null) {
        const sqlText = m[2] ?? ''
        if (dmlStartRe.test(sqlText)) {
          const line = content.slice(0, m.index).split('\n').length
          violations.push(`${path.relative(ROOT_SRC, f)}:${line}`)
        }
      }
    }

    expect(violations).toEqual([])
  })
})
