import { sanitizeHtml as domPurifySanitizeHtml } from '../../../utils/sanitize'

/**
 * Belgelerim Eklentisi - HTML Güvenlik ve Sanitizasyon Modülü
 * DOMPurify tabanlı merkezi sanitizer kullanarak script, on* olay işleyicileri,
 * javascript: bağlantıları ve tehlikeli gömülü etiketleri temizler.
 */
export function sanitizeHtml(html: string): string {
  if (!html || typeof html !== 'string') return ''
  return domPurifySanitizeHtml(html)
}
