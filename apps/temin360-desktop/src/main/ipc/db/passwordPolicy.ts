/**
 * Parola değişikliğinde e-posta (SMTP) yapılandırmasının zorunlu olup
 * olmadığını belirleyen yönetim anahtarı.
 *
 * Varsayılan GÜVENLİ taraftır: ayar hiç yoksa SMTP zorunludur. Yönetici
 * "requireSmtpForPassword" değerini 'false' yaparsa parola değişikliği SMTP
 * olmadan da yapılabilir (kurtarma e-postası riski kullanıcıya bildirilir).
 */
export const SMTP_REQUIRED_SETTING_KEY = 'requireSmtpForPassword'

export function isSmtpRequiredForPassword(value?: string | null): boolean {
  return String(value ?? '').trim().toLowerCase() !== 'false'
}
