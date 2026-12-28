import { workspaceManager } from '../database/workspace'
import { getSetting } from '../utils/settingsHelper'
import { redactSensitiveText } from '../security/logRedaction'

export interface AiToolContext {
  activeDosyaId?: number | null
  placeholderVault: Map<string, string>
}

export interface AiToolResult {
  success: boolean
  data?: unknown
  error?: string
}

export interface AiToolDefinition {
  name: string
  description: string
  inputSchema: {
    type: 'object'
    properties: Record<string, { type: string; description: string }>
    required?: string[]
  }
  handler: (args: Record<string, unknown>, context: AiToolContext) => Promise<AiToolResult>
}

function sanitizeText(value: unknown): string | null {
  if (value === null || value === undefined) return null
  const str = String(value).trim()
  if (!str) return null
  if (str.startsWith('enc:v1:')) return '[ŞİFRELİ VERİ MASKELENDİ]'
  return redactSensitiveText(str)
}

function registerPlaceholder(
  vault: Map<string, string>,
  token: string,
  realValue: string | undefined | null
): string | null {
  const cleaned = realValue ? String(realValue).trim() : ''
  if (!cleaned) return null
  vault.set(token, cleaned)
  return token
}

/**
 * Dış AI yanıtı kullanıcıya dönmeden önce YALNIZCA yerelde (main süreçte)
 * yer tutucuları gerçek kurum/birim adlarıyla değiştirir.
 */
export function applyPlaceholderVault(text: string, vault: Map<string, string>): string {
  if (!text || vault.size === 0) return text
  let out = text
  for (const [token, realValue] of vault.entries()) {
    out = out.split(token).join(realValue)
  }
  return out
}

function getTableColumns(db: any, tableName: string): Set<string> {
  try {
    const cols = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>
    return new Set(cols.map((c) => c.name))
  } catch {
    return new Set()
  }
}

export const AI_TOOL_REGISTRY: AiToolDefinition[] = [
  {
    name: 'get_institution_profile',
    description:
      'Kurumun güvenli idari ve mali kod özetini (kurum türü, kurumsal/fonksiyonel/finansman kodu, limit tipi, EKAP kuralı ve anonimleştirilmiş kurum/birim yer tutucularını) getirir.',
    inputSchema: {
      type: 'object',
      properties: {}
    },
    handler: async (_args, context) => {
      const kurumToken = registerPlaceholder(
        context.placeholderVault,
        '[KURUM_ADI]',
        getSetting('kurumAdi') || getSetting('kurum_adi')
      )
      const harcamaToken = registerPlaceholder(
        context.placeholderVault,
        '[HARCAMA_BIRIMI]',
        getSetting('harcamaBirimAdi') || getSetting('harcama_birim_adi')
      )
      const muhasebeToken = registerPlaceholder(
        context.placeholderVault,
        '[MUHASEBE_BIRIMI]',
        getSetting('muhasebeBirimAdi') || getSetting('muhasebe_birim_adi')
      )

      return {
        success: true,
        data: {
          kurum_adi: kurumToken || 'Tanımlı değil',
          harcama_birim_adi: harcamaToken || 'Tanımlı değil',
          muhasebe_birim_adi: muhasebeToken || 'Tanımlı değil',
          kurum_turu: sanitizeText(getSetting('institutionType')),
          alt_kurum_turu: sanitizeText(getSetting('subInstitutionType')),
          kurumsal_kod: sanitizeText(getSetting('kurumsalKod')),
          fonksiyonel_kod: sanitizeText(getSetting('fonksiyonelKod')),
          finansman_kodu: sanitizeText(getSetting('finansmanKodu')),
          harcama_birim_kodu: sanitizeText(getSetting('harcamaBirimKodu')),
          muhasebe_birim_kodu: sanitizeText(getSetting('muhasebeBirimKodu')),
          limit_tipi: sanitizeText(getSetting('limitType')),
          ekap_donem_kurali: sanitizeText(getSetting('ekapDonemKurali')),
          not: 'Kurum ve birim adları gizlilik için yer tutucu olarak verilmiştir; yanıtında bu yer tutucuları aynen kullan.'
        }
      }
    }
  },
  {
    name: 'get_procurement_summary',
    description:
      'Belirtilen bütçe yılı için doğrudan temin dosyalarının özet istatistiklerini (toplam, aktif, tamamlanan dosya sayısı, toplam yaklaşık maliyet ve sözleşme bedeli) getirir.',
    inputSchema: {
      type: 'object',
      properties: {
        year: {
          type: 'number',
          description: 'Bütçe yılı (ör. 2026). Boş bırakılırsa güncel yıl kullanılır.'
        }
      }
    },
    handler: async (args) => {
      const db = workspaceManager.getDb()
      const cols = getTableColumns(db, 'DATA_TeminDosyasi')
      if (!cols.has('id')) {
        return { success: false, error: 'DATA_TeminDosyasi tablosu bulunamadı.' }
      }

      const rawYear = Number(args.year)
      const targetYear =
        Number.isInteger(rawYear) && rawYear >= 2000 && rawYear <= 2100
          ? rawYear
          : new Date().getFullYear()

      const hasClosed = cols.has('dosya_kapali_mi')
      const hasDurum = cols.has('durum')
      const closedExpr = hasClosed
        ? hasDurum
          ? "(COALESCE(dosya_kapali_mi, 0) = 1 OR LOWER(COALESCE(durum, '')) IN ('tamamlandi', 'tamamlandı', 'kapali', 'kapalı', 'arsiv', 'arşiv'))"
          : 'COALESCE(dosya_kapali_mi, 0) = 1'
        : hasDurum
          ? "LOWER(COALESCE(durum, '')) IN ('tamamlandi', 'tamamlandı', 'kapali', 'kapalı', 'arsiv', 'arşiv')"
          : '0 = 1'

      const ymExpr = cols.has('yaklasik_maliyet') ? 'SUM(COALESCE(yaklasik_maliyet, 0))' : '0'
      const sbExpr = cols.has('sozlesme_bedeli') ? 'SUM(COALESCE(sozlesme_bedeli, 0))' : '0'
      const deletedFilter = cols.has('is_deleted') ? 'COALESCE(is_deleted, 0) = 0' : '1 = 1'

      const row = db
        .prepare(
          `SELECT
            COUNT(*) as totalCount,
            SUM(CASE WHEN ${closedExpr} THEN 1 ELSE 0 END) as completedCount,
            SUM(CASE WHEN NOT ${closedExpr} THEN 1 ELSE 0 END) as activeCount,
            ${ymExpr} as totalYaklasikMaliyet,
            ${sbExpr} as totalSozlesmeBedeli
          FROM DATA_TeminDosyasi
          WHERE ${deletedFilter}
            AND (butce_yili = ? OR (butce_yili IS NULL AND CAST(strftime('%Y', dosya_acilis_tarihi) AS INTEGER) = ?))`
        )
        .get(targetYear, targetYear) as any

      return {
        success: true,
        data: {
          butce_yili: targetYear,
          toplam_dosya: Number(row?.totalCount || 0),
          aktif_dosya: Number(row?.activeCount || 0),
          tamamlanan_dosya: Number(row?.completedCount || 0),
          toplam_yaklasik_maliyet: Number(row?.totalYaklasikMaliyet || 0),
          toplam_sozlesme_bedeli: Number(row?.totalSozlesmeBedeli || 0)
        }
      }
    }
  },
  {
    name: 'get_active_file_context',
    description:
      'Aktif veya belirtilen ID numaralı doğrudan temin dosyasının anonimleştirilmiş özet bilgilerini (temin no, konu, durum, yaklaşık maliyet, sözleşme bedeli, alım türü) getirir.',
    inputSchema: {
      type: 'object',
      properties: {
        dosyaId: {
          type: 'number',
          description: 'Dosya ID. Boş bırakılırsa kullanıcının açık olan aktif dosyası kullanılır.'
        }
      }
    },
    handler: async (args, context) => {
      const targetId = Number(args.dosyaId ?? context.activeDosyaId)
      if (!Number.isInteger(targetId) || targetId <= 0) {
        return { success: false, error: 'Geçerli bir aktif dosya ID bulunamadı.' }
      }

      const db = workspaceManager.getDb()
      const cols = getTableColumns(db, 'DATA_TeminDosyasi')
      const pick = ['id', 'temin_no', 'konu', 'durum', 'butce_yili', 'dosya_acilis_tarihi']
      for (const optional of [
        'yaklasik_maliyet',
        'sozlesme_bedeli',
        'dosya_kapali_mi',
        'alim_turu',
        'ihale_turu',
        'mevzuat_maddesi'
      ]) {
        if (cols.has(optional)) pick.push(optional)
      }

      const deletedFilter = cols.has('is_deleted') ? 'AND COALESCE(is_deleted, 0) = 0' : ''
      const row = db
        .prepare(`SELECT ${pick.join(', ')} FROM DATA_TeminDosyasi WHERE id = ? ${deletedFilter}`)
        .get(targetId) as Record<string, unknown> | undefined

      if (!row) {
        return { success: false, error: `#${targetId} numaralı dosya bulunamadı.` }
      }

      return {
        success: true,
        data: {
          ...row,
          konu: sanitizeText(row.konu)
        }
      }
    }
  },
  {
    name: 'list_recent_files',
    description:
      'En son oluşturulan doğrudan temin dosyalarının (en fazla 10 kayıt) anonimleştirilmiş özet listesini getirir.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: {
          type: 'number',
          description: 'Maksimum kayıt sayısı (1-10, varsayılan 5).'
        }
      }
    },
    handler: async (args) => {
      const rawLimit = Number(args.limit)
      const limit = Number.isInteger(rawLimit) ? Math.max(1, Math.min(10, rawLimit)) : 5
      const db = workspaceManager.getDb()
      const cols = getTableColumns(db, 'DATA_TeminDosyasi')
      const pick = ['id', 'temin_no', 'konu', 'durum', 'butce_yili']
      if (cols.has('yaklasik_maliyet')) pick.push('yaklasik_maliyet')
      if (cols.has('sozlesme_bedeli')) pick.push('sozlesme_bedeli')
      if (cols.has('alim_turu')) pick.push('alim_turu')

      const deletedFilter = cols.has('is_deleted') ? 'WHERE COALESCE(is_deleted, 0) = 0' : ''
      const rows = db
        .prepare(`SELECT ${pick.join(', ')} FROM DATA_TeminDosyasi ${deletedFilter} ORDER BY id DESC LIMIT ?`)
        .all(limit) as Array<Record<string, unknown>>

      return {
        success: true,
        data: rows.map((r) => ({ ...r, konu: sanitizeText(r.konu) }))
      }
    }
  }
]

export function getAiToolManifest(): Array<Omit<AiToolDefinition, 'handler'>> {
  return AI_TOOL_REGISTRY.map(({ name, description, inputSchema }) => ({
    name,
    description,
    inputSchema
  }))
}

export function buildToolPromptSection(): string {
  const manifest = getAiToolManifest()
  return `\n\nGÜVENLİ ARAÇ ÇAĞRISI (MCP-Uyumlu Tool Calling):\nKurum profili, bütçe yılı özeti, aktif dosya veya son dosyalar hakkında sorularda ham SQL yazmak yerine öncelikle aşağıdaki güvenli araçları kullan:\n${JSON.stringify(manifest, null, 2)}\n\nBir aracı çağırmak için cevabına SADECE şu formatta yaz:\n<TOOL>{"name":"get_institution_profile","args":{}}</TOOL>\n\nAraç yanıtı sana JSON olarak verilecektir. Kurum veya birim adları [KURUM_ADI] gibi yer tutucu olarak verilirse cevabında aynen kullan (uygulama ekranda yerelde gerçek adıyla gösterecektir).`
}

export interface ParsedToolCall {
  name: string
  args: Record<string, unknown>
}

export function parseToolCall(responseText: string): ParsedToolCall | null {
  if (!responseText || !responseText.includes('<TOOL>')) return null
  const match = responseText.match(/<TOOL>([\s\S]*?)<\/TOOL>/)
  if (!match) return null
  try {
    const parsed = JSON.parse(match[1].trim())
    if (!parsed || typeof parsed.name !== 'string') return null
    const args =
      parsed.args && typeof parsed.args === 'object' && !Array.isArray(parsed.args)
        ? (parsed.args as Record<string, unknown>)
        : {}
    return { name: parsed.name, args }
  } catch {
    return null
  }
}

export async function executeAiTool(
  call: ParsedToolCall,
  context: AiToolContext
): Promise<AiToolResult> {
  const tool = AI_TOOL_REGISTRY.find((t) => t.name === call.name)
  if (!tool) {
    return { success: false, error: `Bilinmeyen araç: ${call.name}` }
  }
  try {
    return await tool.handler(call.args, context)
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Araç çalıştırılırken hata oluştu.'
    return { success: false, error: msg }
  }
}
