import { GoogleGenAI } from '@google/genai'
import OpenAI from 'openai'
import Anthropic from '@anthropic-ai/sdk'
import { workspaceManager } from '../database/workspace'
import { getSetting } from '../utils/settingsHelper'
import { assertReadOnlyQuery, validateSqlQuery } from '../ipc/utils/sqlGuard'

const AI_FORBIDDEN_TABLES_RE =
  /\b(settings|sys_audit_logs|sys_session_context|WORKFLOW_NotificationOutbox|sqlite_master|sqlite_temp_master)\b/i

/**
 * AI Agent Modu için sıkı tablo izin listesi (allowlist).
 * Kişisel veri (TANIM_Firma, TANIM_Personel, TANIM_FirmaKisi), banka/fatura (TANIM_FirmaBankaHesabi,
 * faturalar), gizli teklif (DATA_TeminFirma, DATA_TeminKalemTeklif), belge snapshot (DATA_TeminBelgeSnapshot)
 * ve sistem/sır tabloları (settings, sys_audit_logs, LOG_*) AI SQL sorgularına kesinlikle kapalıdır.
 */
export const AI_ALLOWED_TABLES = new Set([
  'data_temindosyasi',
  'data_teminkalem',
  'tanim_kalem',
  'tanim_butcekod',
  'tanim_butceodenek',
  'tanim_alimturu',
  'tanim_olcubirimi',
  'tanim_birim',
  'tanim_proje',
  'tanim_tasinirkod',
  'tanim_okaskod',
  'tanim_kiklimitdonemleri'
])

/**
 * AI SQL sorgusunu tokenizer tabanlı sqlGuard + sıkı tablo izin listesiyle doğrular.
 * İzin verilmeyen herhangi bir tablo veya okuma dışı ifade varsa hata fırlatır.
 */
export function validateAiSqlQuery(sql: string): void {
  validateSqlQuery(sql, [])
  assertReadOnlyQuery(sql)
  if (AI_FORBIDDEN_TABLES_RE.test(sql)) {
    throw new Error('Sistem ve güvenlik tablolarına yapay zeka erişimi yasaktır.')
  }

  // FROM ve JOIN sonrasındaki tüm tablo tanımlayıcılarını çıkar ve allowlist ile doğrula
  const stripped = sql
    .replace(/'(?:''|[^'])*'/g, "''")
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
  const tableRefRe = /\b(?:FROM|JOIN)\s+(?:["`\[]?([A-Za-z_][A-Za-z0-9_]*)["`\]]?)/gi
  const referencedTables: string[] = []
  let m: RegExpExecArray | null
  while ((m = tableRefRe.exec(stripped)) !== null) {
    if (m[1]) referencedTables.push(m[1])
  }

  if (referencedTables.length === 0) {
    throw new Error('AI sorgusu en az bir izinli tablo içermelidir.')
  }

  for (const tbl of referencedTables) {
    if (!AI_ALLOWED_TABLES.has(tbl.toLowerCase())) {
      throw new Error(`Yapay zeka erişimine kapalı tablo: ${tbl}`)
    }
  }
}

const AI_REDACTED_FIELD_NAMES = new Set([
  'tc_kimlik',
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
  'unvan',
  'ad_soyad',
  'ilgili_kisi',
  'imza_yetkilisi',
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
  'yaklasik_maliyet',
  'teklif_toplami_kurus',
  'teklif_toplami_try_kurus',
  'birim_fiyat',
  'genel_toplam',
  'not_metni',
  'kara_liste_neden',
  'veri_json',
  'icerik_html',
  'belge_snapshot_json',
  'snapshot_data',
  'old_values',
  'new_values'
])

/**
 * SQL alias atlatmalarına (`SELECT tc_kimlik_no AS x`) karşı değer-deseni bazlı redaksiyon.
 */
export function redactSensitiveValueForAi(val: unknown): unknown {
  if (typeof val !== 'string') return val
  if (val.startsWith('enc:v1:')) return '[ŞİFRELİ VERİ MASKELENDİ]'
  return val
    .replace(/\bTR\d{2}(?:\s?\d{4}){5}\s?\d{2}\b/gi, '[IBAN MASKELENDİ]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[EPOSTA MASKELENDİ]')
    .replace(/(?<!\d)(?:\+90|0)?\s?\(?5\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}(?!\d)/g, '[TELEFON MASKELENDİ]')
    .replace(/(?<!\d)\d{11}(?!\d)/g, '[KIMLIK MASKELENDİ]')
}

export function redactRowsForExternalAi(rows: unknown[]): Record<string, unknown>[] {
  return rows.map((row) => {
    if (!row || typeof row !== 'object') return {}
    const safeRow: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(row as Record<string, unknown>)) {
      if (AI_REDACTED_FIELD_NAMES.has(k.toLowerCase()) || k.toLowerCase().endsWith('_bidx')) {
        safeRow[k] = v ? '[GİZLİ VERİ MASKELENDİ]' : null
      } else {
        safeRow[k] = redactSensitiveValueForAi(v)
      }
    }
    return safeRow
  })
}

export interface AIGenerateOptions {
  prompt: string
  systemInstruction?: string
  enableDatabaseAccess?: boolean
  consentAccepted?: boolean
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
    // Merkezi gizlilik onayı kapısı: onay verilmeden harici AI servisine veri gönderilemez
    const hasConsent =
      options.consentAccepted === true || getSetting('ai_consent_accepted') === 'true'
    if (!hasConsent) {
      return {
        success: false,
        error:
          'Yapay zeka gizlilik ve veri işleme onayı verilmeden harici AI servisleri kullanılamaz. Lütfen AI Gizlilik Onayını kabul edin.'
      }
    }

    const finalOptions = { ...options }

    const aiIdentity =
      'Sen bir Kamu İhale ve Muhasebe Uzmanısın (Doğrudan Temin - DT). Kullanıcı sana soru sorduğunda veya form incelemesi yaptığında, muhasebe diline (ekonomik kod, bütçe türü, fonksiyonel kod, KDV hesabı vb.) ve Kamu İhale Kanununa (özellikle 22/d) hakim olduğunu göstererek profesyonelce yanıt ver. Analizlerinde tutarsızlıkları bul ve net öneriler sun.'

    finalOptions.systemInstruction = finalOptions.systemInstruction
      ? `${aiIdentity}\n\nEk Talimat: ${finalOptions.systemInstruction}`
      : aiIdentity

    if (options.enableDatabaseAccess) {
      const schema = workspaceManager.getDatabaseSchema()
      if (schema) {
        const dbInstruction = `\n\nVERİTABANI ERİŞİMİ (Agent Modu):\nAşağıdaki SQLite veritabanı şemasına sahipsin:\n${schema}\n\nEğer kullanıcının isteğine cevap verebilmek veya analiz yapabilmek için veritabanında sorgulama yapman GEREKİYORSA, cevabına SADECE aşağıdaki formatta bir SQL sorgusu yaz:\n<SQL>SELECT * FROM dosyalar LIMIT 50</SQL>\n\nKurallar:\n1. Sorguyu <SQL> ve </SQL> etiketleri arasına al. Başka hiçbir kelime veya açıklama yazma.\n2. Sistem arka planda bu sorguyu senin yerine çalıştıracak ve sana sonucunu (JSON olarak) yeni bir mesajda iletecektir.\n3. Sonucu aldıktan sonra, o verilere dayanarak kullanıcıya detaylı, okunabilir, asıl istediği nihai cevabı üret (Markdown kullan).\n4. Güvenlik: Sadece SELECT sorgusu atabilirsin. UPDATE, INSERT, DELETE, DROP gibi sorgular KESİNLİKLE yasaktır!\n5. Performans: Çok fazla veri dönmemesi için liste veya detay isterse sorgularına otomatik LIMIT 50 ekle. Sadece Toplam, Ortalama, Sayı vs gerekiyorsa (SUM, COUNT vb) LIMIT koymana gerek yok.\n\nEğer soru veritabanı gerektirmiyorsa veya sana zaten "Sorgu Sonucu" verilmişse, doğrudan normal cevabını yaz.`
        finalOptions.systemInstruction = (finalOptions.systemInstruction || '') + dbInstruction
      }
    }

    let result = await callProvider(finalOptions)

    // Check for <SQL> block ONLY when enableDatabaseAccess is explicitly true
    if (
      options.enableDatabaseAccess === true &&
      result.success &&
      result.data &&
      result.data.includes('<SQL>')
    ) {
      const sqlMatch = result.data.match(/<SQL>([\s\S]*?)<\/SQL>/)
      if (sqlMatch) {
        const sql = sqlMatch[1].trim()

        // Tokenizer tabanlı tam SQL güvenlik doğrulaması + sıkı tablo izin listesi
        try {
          validateAiSqlQuery(sql)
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
          const secondPrompt = `Kullanıcının asıl isteği: "${options.prompt}"\n\nSenin çalıştırdığın arka plan SQL sorgusu: "${sql}"\n\nSorgu Sonucu: ${dbResultStr}\n\nLütfen sadece yukarıdaki "Sorgu Sonucu" verilerini kullanarak, kullanıcının asıl isteğine okunabilir, detaylı bir cevap üret. Sonuçları listelerken veya analiz ederken şık bir Markdown (listeler, tablolar veya kalın/italik) kullanabilirsin.`

          finalOptions.prompt = secondPrompt
          result = await callProvider(finalOptions)
        } catch (dbErr: any) {
          // If DB throws an error (e.g. syntax error), ask AI to explain it or try without DB
          const errorPrompt = `Kullanıcının isteği: "${options.prompt}"\n\nYazdığın SQL sorgusu (${sql}) sistemde şu hatayı verdi: ${dbErr.message}\n\nLütfen hatanın nedenini kendi kendine analiz et ve soruyu veritabanı olmadan yanıtla veya kullanıcıya uygun bir dille açıklama yap.`
          finalOptions.prompt = errorPrompt
          result = await callProvider(finalOptions)
        }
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
