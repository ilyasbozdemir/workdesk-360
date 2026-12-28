import { GoogleGenAI } from '@google/genai'
import OpenAI from 'openai'
import Anthropic from '@anthropic-ai/sdk'
import { workspaceManager } from '../database/workspace'
import { getSetting } from '../utils/settingsHelper'
import { assertReadOnlyQuery, validateSqlQuery } from '../ipc/utils/sqlGuard'
import { redactSensitiveText } from '../security/logRedaction'
import {
  applyPlaceholderVault,
  buildToolPromptSection,
  executeAiTool,
  parseToolCall
} from './aiTools'

const AI_FORBIDDEN_TABLES_RE =
  /\b(settings|sys_audit_logs|sys_session_context|WORKFLOW_NotificationOutbox)\b/i

const AI_REDACTED_FIELD_NAMES = new Set([
  'tc_kimlik_no',
  'tc_kimlik_no_bidx',
  'dogum_tarihi',
  'vergi_no',
  'vergi_no_bidx',
  'tedarikci_vkn',
  'tedarikci_vkn_bidx',
  'iban',
  'iban_bidx',
  'hesap_no',
  'sube_kodu_adi',
  'sicil_no',
  'sicil_no_bidx',
  'telefon',
  'cep_telefonu',
  'faks',
  'email',
  'email_bidx',
  'eposta',
  'eposta_bidx',
  'kep_adresi',
  'adres',
  'avatar',
  'veri_json',
  'icerik_html',
  'belge_snapshot_json',
  'snapshot_data',
  'old_values',
  'new_values',
  'ad_soyad',
  'yetkili_adi',
  'yetkili_ad_soyad',
  'personel_adi',
  'firma_adi',
  'tedarikci_adi',
  'kurum_adi',
  'unvan',
  'firma_unvani',
  'imza_ad_soyad',
  'vergi_dairesi',
  'mersis_no',
  'ticaret_sicil_no'
])

export function sanitizePromptForExternalAi(input: string): string {
  if (!input) return input
  return redactSensitiveText(input).replace(/enc:v1:[A-Za-z0-9+/=:_-]+/g, '[ŞİFRELİ VERİ MASKELENDİ]')
}

export function redactRowsForExternalAi(rows: unknown[]): Record<string, unknown>[] {
  return rows.map((row) => {
    if (!row || typeof row !== 'object') return {}
    const safeRow: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(row as Record<string, unknown>)) {
      if (AI_REDACTED_FIELD_NAMES.has(k.toLowerCase()) || k.toLowerCase().endsWith('_bidx')) {
        safeRow[k] = v ? '[GİZLİ VERİ MASKELENDİ]' : null
      } else if (typeof v === 'string' && v.startsWith('enc:v1:')) {
        safeRow[k] = '[ŞİFRELİ VERİ MASKELENDİ]'
      } else if (typeof v === 'string') {
        safeRow[k] = redactSensitiveText(v)
      } else {
        safeRow[k] = v
      }
    }
    return safeRow
  })
}

export interface AIGenerateOptions {
  prompt: string
  systemInstruction?: string
  enableDatabaseAccess?: boolean
  activeDosyaId?: number | null
}

export interface AIResult {
  success: boolean
  data?: string
  error?: string
}

// ─── Gemini ────────────────────────────────────────────────────────────────
async function generateWithGemini(options: AIGenerateOptions, apiKey: string): Promise<AIResult> {
  const ai = new GoogleGenAI({ apiKey })
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: options.prompt,
    config: options.systemInstruction ? { systemInstruction: options.systemInstruction } : undefined
  })
  return { success: true, data: response.text }
}

// ─── OpenAI ────────────────────────────────────────────────────────────────
async function generateWithOpenAI(options: AIGenerateOptions, apiKey: string): Promise<AIResult> {
  const client = new OpenAI({ apiKey })
  const messages: OpenAI.ChatCompletionMessageParam[] = []
  if (options.systemInstruction) {
    messages.push({ role: 'system', content: options.systemInstruction })
  }
  messages.push({ role: 'user', content: options.prompt })

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages
  })
  return { success: true, data: response.choices[0]?.message?.content ?? '' }
}

// ─── Anthropic ─────────────────────────────────────────────────────────────
async function generateWithAnthropic(
  options: AIGenerateOptions,
  apiKey: string
): Promise<AIResult> {
  const client = new Anthropic({ apiKey })
  const response = await client.messages.create({
    model: 'claude-haiku-4-5',
    max_tokens: 4096,
    system: options.systemInstruction,
    messages: [{ role: 'user', content: options.prompt }]
  })
  const text = response.content
    .filter((b) => b.type === 'text')
    .map((b) => (b as Anthropic.TextBlock).text)
    .join('')
  return { success: true, data: text }
}

// ─── Internal Provider Wrapper ───────────────────────────────────────────────
async function callProvider(options: AIGenerateOptions): Promise<AIResult> {
  const provider = getSetting('ai_provider') || 'gemini'

  if (provider === 'gemini') {
    const apiKey = getSetting('ai_gemini_api_key')
    if (!apiKey)
      return {
        success: false,
        error: 'Google Gemini API Anahtarı bulunamadı. Lütfen ayarlardan yapılandırın.'
      }
    return await generateWithGemini(options, apiKey)
  }

  if (provider === 'openai') {
    const apiKey = getSetting('ai_openai_api_key')
    if (!apiKey)
      return {
        success: false,
        error: 'OpenAI API Anahtarı bulunamadı. Lütfen ayarlardan yapılandırın.'
      }
    return await generateWithOpenAI(options, apiKey)
  }

  if (provider === 'anthropic') {
    const apiKey = getSetting('ai_anthropic_api_key')
    if (!apiKey)
      return {
        success: false,
        error: 'Anthropic API Anahtarı bulunamadı. Lütfen ayarlardan yapılandırın.'
      }
    return await generateWithAnthropic(options, apiKey)
  }

  return { success: false, error: 'Seçili yapay zeka sağlayıcısı desteklenmiyor.' }
}

// ─── Ana üretim fonksiyonu (Agentic Loop eklendi) ──────────────────────────
export async function generateContent(options: AIGenerateOptions): Promise<AIResult> {
  try {
    const safePrompt = sanitizePromptForExternalAi(options.prompt)
    const safeSystemInstruction = options.systemInstruction
      ? sanitizePromptForExternalAi(options.systemInstruction)
      : undefined
    const finalOptions: AIGenerateOptions = {
      ...options,
      prompt: safePrompt
    }

    const aiIdentity =
      'Sen bir Kamu İhale ve Muhasebe Uzmanısın (Doğrudan Temin - DT). Kullanıcı sana soru sorduğunda veya form incelemesi yaptığında, muhasebe diline (ekonomik kod, bütçe türü, fonksiyonel kod, KDV hesabı vb.) ve Kamu İhale Kanununa (özellikle 22/d) hakim olduğunu göstererek profesyonelce yanıt ver. Analizlerinde tutarsızlıkları bul ve net öneriler sun.'

    finalOptions.systemInstruction = safeSystemInstruction
      ? `${aiIdentity}\n\nEk Talimat: ${safeSystemInstruction}`
      : aiIdentity

    if (options.enableDatabaseAccess) {
      finalOptions.systemInstruction =
        (finalOptions.systemInstruction || '') + buildToolPromptSection()

      const schema = workspaceManager.getDatabaseSchema()
      if (schema) {
        const dbInstruction = `\n\nVERİTABANI ERİŞİMİ (Yedek Salt-Okunur Mod):\nAşağıdaki SQLite veritabanı şemasına sahipsin:\n${schema}\n\nEğer yukarıdaki araçlar yetersiz kalıyorsa ve veritabanında sorgulama yapman GEREKİYORSA, cevabına SADECE aşağıdaki formatta bir SQL sorgusu yaz:\n<SQL>SELECT * FROM DATA_TeminDosyasi LIMIT 50</SQL>\n\nKurallar:\n1. Sorguyu <SQL> ve </SQL> etiketleri arasına al. Başka hiçbir kelime veya açıklama yazma.\n2. Sistem arka planda bu sorguyu senin yerine çalıştıracak ve sana sonucunu (JSON olarak) yeni bir mesajda iletecektir.\n3. Sonucu aldıktan sonra, o verilere dayanarak kullanıcıya detaylı, okunabilir, asıl istediği nihai cevabı üret (Markdown kullan).\n4. Güvenlik: Sadece SELECT sorgusu atabilirsin. UPDATE, INSERT, DELETE, DROP gibi sorgular KESİNLİKLE yasaktır!\n5. Performans: Çok fazla veri dönmemesi için liste veya detay isterse sorgularına otomatik LIMIT 50 ekle. Sadece Toplam, Ortalama, Sayı vs gerekiyorsa (SUM, COUNT vb) LIMIT koymana gerek yok.\n\nEğer soru veritabanı gerektirmiyorsa veya sana zaten "Araç Sonucu" / "Sorgu Sonucu" verilmişse, doğrudan normal cevabını yaz.`
        finalOptions.systemInstruction = (finalOptions.systemInstruction || '') + dbInstruction
      }
    }

    const placeholderVault = new Map<string, string>()
    let result = await callProvider(finalOptions)

    // MCP-uyumlu güvenli araç çağrısı (<TOOL>{...}</TOOL>)
    if (options.enableDatabaseAccess && result.success && result.data?.includes('<TOOL>')) {
      const toolCall = parseToolCall(result.data)
      if (toolCall) {
        const toolResult = await executeAiTool(toolCall, {
          activeDosyaId: options.activeDosyaId ?? null,
          placeholderVault
        })
        let toolResultStr = JSON.stringify(toolResult)
        if (toolResultStr.length > 20000) {
          toolResultStr =
            toolResultStr.substring(0, 20000) + '... (veri çok uzun olduğu için kesildi)'
        }
        finalOptions.prompt = `Kullanıcının asıl isteği: "${safePrompt}"\n\nÇalıştırılan araç: "${toolCall.name}"\n\nAraç Sonucu: ${toolResultStr}\n\nLütfen yalnızca yukarıdaki "Araç Sonucu" verilerini kullanarak kullanıcıya açık, okunabilir bir yanıt üret. Eğer [KURUM_ADI], [HARCAMA_BIRIMI] veya [MUHASEBE_BIRIMI] yer tutucusu varsa yanıtında aynen kullan.`
        result = await callProvider(finalOptions)
      }
    }

    // Check for <SQL> block if success
    if (result.success && result.data && result.data.includes('<SQL>')) {
      const sqlMatch = result.data.match(/<SQL>([\s\S]*?)<\/SQL>/)
      if (sqlMatch) {
        const sql = sqlMatch[1].trim()

        // Tokenizer tabanlı tam SQL güvenlik doğrulaması (settings/audit tabloları, DDL, PRAGMA ve çoklu ifade engeli)
        try {
          validateSqlQuery(sql, [])
          assertReadOnlyQuery(sql)
          if (AI_FORBIDDEN_TABLES_RE.test(sql)) {
            throw new Error('Sistem ve güvenlik tablolarına yapay zeka erişimi yasaktır.')
          }
        } catch (guardErr: any) {
          return {
            success: false,
            error: `Güvenlik İhlali: ${guardErr?.message || 'AI yalnızca izinli tablolarda SELECT sorgusu çalıştırabilir.'}`
          }
        }

        try {
          const db = workspaceManager.getDb()
          const stmt = db.prepare(sql)
          if (stmt.reader === false) {
            return {
              success: false,
              error: 'Güvenlik İhlali: AI yalnızca okuma (SELECT) sorgusu çalıştırabilir.'
            }
          }
          const rawDbResult = stmt.all()
          const dbResult = redactRowsForExternalAi(rawDbResult)

          // Limit response length to prevent token overflow
          let dbResultStr = JSON.stringify(dbResult)
          if (dbResultStr.length > 20000) {
            dbResultStr =
              dbResultStr.substring(0, 20000) + '... (veri çok uzun olduğu için kesildi)'
          }

          // Trigger Loop: Send DB results back to AI
          const secondPrompt = `Kullanıcının asıl isteği: "${safePrompt}"\n\nSenin çalıştırdığın arka plan SQL sorgusu: "${sql}"\n\nSorgu Sonucu: ${dbResultStr}\n\nLütfen sadece yukarıdaki "Sorgu Sonucu" verilerini kullanarak, kullanıcının asıl isteğine okunabilir, detaylı bir cevap üret. Sonuçları listelerken veya analiz ederken şık bir Markdown (listeler, tablolar veya kalın/italik) kullanabilirsin.`

          finalOptions.prompt = secondPrompt
          result = await callProvider(finalOptions)
        } catch (dbErr: any) {
          // If DB throws an error (e.g. syntax error), ask AI to explain it or try without DB
          const errorPrompt = `Kullanıcının isteği: "${safePrompt}"\n\nYazdığın SQL sorgusu (${sql}) sistemde şu hatayı verdi: ${dbErr.message}\n\nLütfen hatanın nedenini kendi kendine analiz et ve soruyu veritabanı olmadan yanıtla veya kullanıcıya uygun bir dille açıklama yap.`
          finalOptions.prompt = errorPrompt
          result = await callProvider(finalOptions)
        }
      }
    }

    if (result.success && result.data && placeholderVault.size > 0) {
      result = {
        ...result,
        data: applyPlaceholderVault(result.data, placeholderVault)
      }
    }

    return result
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Yapay zeka ile iletişim kurulurken hata.'
    console.error('AI Generate Error:', error)
    return { success: false, error: msg }
  }
}

// ─── Bağlantı testi ────────────────────────────────────────────────────────
export interface AITestOptions {
  provider: string
  apiKey: string
}

export async function testConnection(opts: AITestOptions): Promise<AIResult> {
  const { provider, apiKey } = opts
  const testPrompt = 'Merhaba! Bağlantı testi. Sadece "OK" yaz.'

  try {
    if (provider === 'gemini') {
      return await generateWithGemini({ prompt: testPrompt }, apiKey)
    }
    if (provider === 'openai') {
      return await generateWithOpenAI({ prompt: testPrompt }, apiKey)
    }
    if (provider === 'anthropic') {
      return await generateWithAnthropic({ prompt: testPrompt }, apiKey)
    }
    return { success: false, error: 'Bilinmeyen sağlayıcı.' }
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Bağlantı testi başarısız.'
    console.error('AI Test Error:', error)
    return { success: false, error: msg }
  }
}
