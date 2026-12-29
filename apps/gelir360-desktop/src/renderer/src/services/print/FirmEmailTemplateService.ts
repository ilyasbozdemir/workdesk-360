export interface FirmEmailHbsContext {
  kurumAdi: string
  dosyaNo: string
  dosyaKonusu: string
  belgeAdi: string
  firmaAdi: string
  sonTeklifTarihi?: string
  ozelNot?: string
  tarih: string
}

export const DEFAULT_FIRM_EMAIL_HBS = `<div style="font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; max-width: 680px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
  <div style="background: #0f172a; color: #ffffff; padding: 18px 24px;">
    <div style="font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.8;">T.C. {{kurumAdi}}</div>
    <div style="font-size: 16px; font-weight: 700; margin-top: 4px;">4734 Sayılı Kanun Madde 22 — Resmî Evrak Dağıtımı</div>
  </div>
  <div style="padding: 24px; line-height: 1.65; font-size: 14px;">
    <p style="margin-top: 0;">Sayın <strong>{{firmaAdi}}</strong> Yetkilisi,</p>
    <p>
      Kurumumuz tarafından yürütülen <strong>{{dosyaNo}}</strong> numaralı
      <strong>"{{dosyaKonusu}}"</strong> konulu doğrudan temin alımı kapsamında düzenlenen
      <strong>{{belgeAdi}}</strong> ekte tarafınıza iletilmektedir.
    </p>
    {{#if sonTeklifTarihi}}
    <p style="background: #f8fafc; border-left: 4px solid #2563eb; padding: 10px 14px; margin: 16px 0;">
      <strong>Son Teklif / Yanıt Tarihi:</strong> {{sonTeklifTarihi}}
    </p>
    {{/if}}
    {{#if ozelNot}}
    <p><strong>Açıklama / Not:</strong> {{ozelNot}}</p>
    {{/if}}
    <p>Gereğini ve bilgilerinizi rica ederiz.</p>
    <p style="margin-bottom: 0; margin-top: 24px; font-size: 12px; color: #64748b;">
      {{kurumAdi}} · Düzenleme Tarihi: {{tarih}}
    </p>
  </div>
</div>`

function escapeHtml(val: string): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Bağımlılıksız, güvenli Handlebars (.hbs) uyumlu e-posta şablon derleyicisi.
 * `{{#if key}}...{{else}}...{{/if}}` ve `{{key}}` yer tutucularını destekler.
 */
export function renderHbsEmailTemplate(
  template: string,
  context: FirmEmailHbsContext
): string {
  const ctxMap: Record<string, string> = {
    kurumAdi: context.kurumAdi || 'Kurumumuz',
    dosyaNo: context.dosyaNo || '-',
    dosyaKonusu: context.dosyaKonusu || 'Doğrudan Temin Alımı',
    belgeAdi: context.belgeAdi || 'Resmî Belge',
    firmaAdi: context.firmaAdi || 'İstekli Firma',
    sonTeklifTarihi: context.sonTeklifTarihi || '',
    ozelNot: context.ozelNot || '',
    tarih: context.tarih || new Date().toLocaleDateString('tr-TR')
  }

  let output = String(template || DEFAULT_FIRM_EMAIL_HBS)

  // {{#if key}} ... {{else}} ... {{/if}} ve {{#if key}} ... {{/if}}
  output = output.replace(
    /\{\{#if\s+([a-zA-Z0-9_]+)\s*\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_match, key: string, inner: string) => {
      const val = (ctxMap[key] || '').trim()
      const parts = inner.split(/\{\{else\}\}/)
      if (val) return parts[0] ?? ''
      return parts[1] ?? ''
    }
  )

  // {{key}}
  output = output.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    return escapeHtml(ctxMap[key] ?? '')
  })

  return output
}

export const FIRM_EMAIL_HBS_SETTING_KEY = 'firm_distribution_email_hbs_template'

export async function loadFirmEmailHbsTemplate(): Promise<string> {
  try {
    const ipc = (window as any).electron?.ipcRenderer
    if (ipc) {
      const res = await ipc.invoke('db:get-settings')
      const val = res?.success ? res.data?.[FIRM_EMAIL_HBS_SETTING_KEY] : null
      if (typeof val === 'string' && val.trim()) return val
    }
  } catch {
    // ignore
  }
  try {
    const local = localStorage.getItem(FIRM_EMAIL_HBS_SETTING_KEY)
    if (local && local.trim()) return local
  } catch {
    // ignore
  }
  return DEFAULT_FIRM_EMAIL_HBS
}

export async function saveFirmEmailHbsTemplate(hbs: string): Promise<void> {
  try {
    localStorage.setItem(FIRM_EMAIL_HBS_SETTING_KEY, hbs)
  } catch {
    // ignore
  }
  try {
    const ipc = (window as any).electron?.ipcRenderer
    if (ipc) {
      await ipc.invoke('db:save-settings', { [FIRM_EMAIL_HBS_SETTING_KEY]: hbs })
    }
  } catch {
    // ignore
  }
}
